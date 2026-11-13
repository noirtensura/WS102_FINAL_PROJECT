"""Identity upload integration checks against loopback provider fixtures only.

Run: python tests/identity_smoke.py
Uses and drops only the random database created by backend_smoke.Sandbox.
No identity image or credential is sent to an internet service.
"""
from __future__ import annotations

import copy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import secrets
import struct
import threading
import zlib

import backend_smoke as backend


def png_image(width=640, height=400):
    def chunk(kind, data):
        return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!IIBBBBB', width, height, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress((b'\x00' + b'\xa0\xc0\xe0' * width) * height)) + chunk(b'IEND', b''))


IMAGE = png_image()
NAME = 'Maria Santos'
LICENSE = 'N01-23-456789'


def didit_response(**changes):
    """Direct ID Verification fixture; never a claim of an official registry hit."""
    document = {
        'status': 'Approved', 'document_type': 'Driving License', 'issuing_state': 'PHL',
        'document_number': LICENSE, 'first_name': 'Maria', 'last_name': 'Santos',
        'full_name': NAME, 'expiration_date': '2099-12-31', 'warnings': [],
    }
    document.update(changes)
    return {'request_id': 'fixture-didit-request', 'id_verification': document}


class ProviderFixture:
    def __init__(self):
        self.responses = {}
        self.requests = []
        self.lock = threading.Lock()
        fixture = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                payload = self.rfile.read(int(self.headers.get('Content-Length', '0')))
                with fixture.lock:
                    fixture.requests.append({'path': self.path, 'headers': dict(self.headers), 'body': payload})
                    code, body = fixture.responses.get(self.path, (500, {'message': 'Unexpected fixture request'}))
                encoded = body if isinstance(body, bytes) else json.dumps(body).encode()
                self.send_response(code)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(encoded)))
                self.end_headers()
                self.wfile.write(encoded)

            def log_message(self, *_):
                pass

        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)

    def __enter__(self):
        self.thread.start()
        self.base = 'http://127.0.0.1:' + str(self.server.server_port)
        return self

    def set(self, path, body, code=200):
        with self.lock:
            self.responses[path] = (code, copy.deepcopy(body))

    def __exit__(self, *_):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)


def multipart(fields, files=None):
    boundary = 'ehuli-identity-test-' + secrets.token_hex(12)
    parts = []
    for name, value in fields.items():
        parts.extend([b'--' + boundary.encode(),
                      f'Content-Disposition: form-data; name="{name}"'.encode(), b'', str(value).encode()])
    for name, (filename, mime, data) in (files or {}).items():
        parts.extend([b'--' + boundary.encode(),
                      f'Content-Disposition: form-data; name="{name}"; filename="{filename}"'.encode(),
                      ('Content-Type: ' + mime).encode(), b'', data])
    parts.extend([b'--' + boundary.encode() + b'--', b''])
    return b'\r\n'.join(parts), 'multipart/form-data; boundary=' + boundary


def upload(client, *, expect=200, fields=None, files=None, headers=None):
    values = {'role': 'owner', 'name': NAME, 'license': LICENSE,
              'documentType': 'driving_license', 'consent': '1'}
    values.update(fields or {})
    images = {'frontImage': ('front.png', 'image/png', IMAGE), 'backImage': ('back.png', 'image/png', IMAGE)}
    images = images if files is None else files
    payload, content_type = multipart(values, images)
    return client.call('identity_check', raw=payload, expect=expect,
                       headers={'Content-Type': content_type, **(headers or {})})


def owner_registration(sandbox, token=None, **changes):
    body = {'role': 'owner', 'name': NAME, 'email': 'identity-owner@example.test',
            'phone': '09123456789', 'password': sandbox.password, 'license': LICENSE,
            'plate': 'IDENTITY-001', 'mv': 'IDENTITY-MV-001', 'vehicleType': 'Sedan', 'makeModel': 'Fixture vehicle'}
    if token is not None:
        body['identityToken'] = token
    body.update(changes)
    return body


def clear_attempts(sandbox):
    # Keep individual scenarios independent from the deliberate request throttle.
    sandbox.sql('DELETE FROM auth_attempts')


def workflows(sandbox, fixture):
    check = backend.check
    disabled = backend.Client(sandbox.base)
    session = disabled.session()
    info = session['identityVerification']
    check(not info['enabled'] and not info['required'], 'Missing key must disable automatic checks')
    check(info['provider'] == 'Didit' and info['maxFileBytes'] == 2097152, 'Invalid public identity capabilities')
    upload(disabled, expect=503)
    check(not fixture.requests, 'Disabled identity mode contacted a provider')

    sandbox.env.update(EHULI_IDENTITY_DIDIT_API_KEY='fixture-didit-secret',
                       EHULI_IDENTITY_VERIHUBS_APP_ID='', EHULI_IDENTITY_VERIHUBS_API_KEY='',
                       EHULI_IDENTITY_TEST_MODE='1',
                       EHULI_IDENTITY_DIDIT_ENDPOINT=fixture.base + '/didit',
                       EHULI_IDENTITY_VERIHUBS_ENDPOINT=fixture.base + '/verihubs')
    base = sandbox.start_server()
    guest = backend.Client(base)
    info = guest.session()['identityVerification']
    check(info['enabled'] and info['required'] and not info['ltoRegistryEnabled'], 'Configured provider not advertised safely')
    fixture.set('/didit', didit_response())

    upload(guest, expect=419, headers={'X-CSRF-Token': 'invalid'})
    upload(guest, expect=403, headers={'Origin': 'https://untrusted.example'})
    guest.call('identity_check', {}, expect=415)
    upload(guest, expect=422, fields={'consent': '0'})
    upload(guest, expect=422, fields={'role': 'admin'})
    upload(guest, expect=422, fields={'documentType': 'passport'})
    upload(guest, expect=422, files={})
    upload(guest, expect=422, files={'frontImage': ('front.png', 'image/png', IMAGE)})
    upload(guest, expect=422, files={'frontImage': ('fake.png', 'image/png', b'<?php echo "not an image";'),
                                  'backImage': ('back.png', 'image/png', IMAGE)})
    upload(guest, expect=422, files={'frontImage': ('front.svg', 'image/svg+xml', b'<svg/>'),
                                  'backImage': ('back.png', 'image/png', IMAGE)})
    upload(guest, expect=422, files={'frontImage': ('large.png', 'image/png', IMAGE + b'x' * 2097152),
                                  'backImage': ('back.png', 'image/png', IMAGE)})
    check(not fixture.requests, 'Invalid upload reached the provider')
    clear_attempts(sandbox)

    result = upload(guest)
    check(len(result['token']) >= 32, 'Identity token has insufficient entropy')
    summary = result['check']
    check(summary['status'] == 'Passed' and summary['nameMatch'] and summary['licenseMatch'], 'Approved matching document did not pass')
    check(summary['registryStatus'] == 'Not configured', 'Document-only check falsely claimed registry verification')
    check(LICENSE not in json.dumps(summary) and LICENSE.replace('-', '') not in json.dumps(summary), 'Full document number leaked in summary')
    recorded = fixture.requests[-1]
    check(recorded['path'] == '/didit' and IMAGE in recorded['body'], 'Real uploaded bytes were not forwarded to Didit fixture')
    check(recorded['headers'].get('X-Api-Key', recorded['headers'].get('x-api-key')) == 'fixture-didit-secret', 'Didit key missing from server-side request')
    check(re.search(rb'name="save_api_request"\r\n\r\nfalse\r\n', recorded['body']) is not None, 'Provider request persistence was not disabled')
    check(re.search(rb'name="perform_document_liveness"\r\n\r\ntrue\r\n', recorded['body']) is not None, 'Document liveness check was not requested')
    check('fixture-didit-secret' not in json.dumps(result), 'API key leaked to browser')

    guest.call('register', owner_registration(sandbox), expect=422)
    guest.call('register', owner_registration(sandbox, result['token'], name='Another Person'), expect=422)
    guest.call('register', owner_registration(sandbox, result['token'], license='OTHER-LICENSE'), expect=422)
    another = backend.Client(base)
    another.session()
    another.call('register', owner_registration(sandbox, result['token']), expect=422)
    guest.call('register', {'role': 'personnel', 'name': NAME, 'email': 'role-swap@example.test',
                           'phone': '09123456789', 'password': sandbox.password, 'badgeId': 'FIXTURE-OFFICER',
                           'agency': 'LTO', 'position': 'Traffic Officer', 'municipality': 'Sibalom',
                           'identityToken': result['token']}, expect=422)
    clear_attempts(sandbox)
    guest.call('register', owner_registration(sandbox, result['token']), expect=201)
    stored = json.loads(sandbox.sql("SELECT id_check FROM users WHERE email='identity-owner@example.test'"))
    check(stored['status'] == 'Passed' and LICENSE not in json.dumps(stored), 'Safe identity summary was not persisted')
    check(sandbox.sql("SELECT CONCAT(status,':',verification) FROM users WHERE email='identity-owner@example.test'") == 'Pending:Pending', 'ID check activated an account')
    owner = next(user for user in sandbox.admin.call('bootstrap')['users'] if user['email'] == 'identity-owner@example.test')
    check(owner['idCheck'] == stored, 'Admin did not receive the safe identity summary')
    changed = sandbox.admin.call('user_save', {**owner, 'phone': '09987654321'})['user']
    check(changed['idCheck'] == stored, 'Contact edit incorrectly cleared the document check')
    changed = sandbox.admin.call('user_save', {**changed, 'name': 'Maria Updated Santos'})['user']
    check(changed['idCheck'] is None, 'Name edit retained a stale document check')
    guest.call('register', owner_registration(sandbox, result['token'], email='replay@example.test'), expect=422)
    guest.login('identity-owner@example.test', sandbox.password, 'owner', expect=401)
    clear_attempts(sandbox)

    for document, label in [
        (didit_response(first_name='Different', last_name='Person', full_name='Different Person'), 'name mismatch'),
        (didit_response(document_number='OTHER-LICENSE'), 'license mismatch'),
        (didit_response(status='Declined'), 'declined document'),
        (didit_response(expiration_date='2020-01-01'), 'expired document'),
        (didit_response(document_type='Passport'), 'wrong document type'),
        (didit_response(issuing_state='USA'), 'non-Philippine license'),
        (didit_response(warnings=[{'message': 'Fixture warning'}]), 'provider warning'),
        ({'id_verification': {'status': 'Approved'}}, 'missing provider fields'),
    ]:
        fixture.set('/didit', document)
        summary = upload(guest)['check']
        check(summary['status'] == 'Needs review', label + ' incorrectly passed')
        clear_attempts(sandbox)

    fixture.set('/didit', didit_response(document_number='OTHER-LICENSE'))
    review = upload(guest)
    guest.call('register', owner_registration(sandbox, review['token'], email='review@example.test', license=LICENSE), expect=409)
    clear_attempts(sandbox)
    # Use a second document number so the manual-review account remains unique.
    fixture.set('/didit', didit_response(document_number='UNRELATED-001'))
    review = upload(guest, fields={'license': 'M01-23-456789'})
    guest.call('register', owner_registration(sandbox, review['token'], email='review@example.test', license='M01-23-456789'), expect=201)
    check(sandbox.sql("SELECT CONCAT(status,':',verification) FROM users WHERE email='review@example.test'") == 'Pending:Pending', 'Inconclusive ID check bypassed admin approval')
    review_owner = next(user for user in sandbox.admin.call('bootstrap')['users'] if user['email'] == 'review@example.test')
    check(review_owner['idCheck']['status'] == 'Needs review', 'Review summary missing from admin view')
    changed = sandbox.admin.call('user_save', {**review_owner, 'license': 'L01-23-456789'})['user']
    check(changed['idCheck'] is None, 'License edit retained a stale document check')
    clear_attempts(sandbox)

    for status, body in [(401, {'message': 'fixture invalid key'}), (429, {'message': 'fixture rate limit'}),
                         (503, {'message': 'fixture outage'}), (200, b'{invalid json'),
                         (200, {'id_verification': {'status': 'Unknown'}}), (200, 'invalid schema')]:
        fixture.set('/didit', body, status)
        response = upload(guest, expect=503)
        check('token' not in response and 'fixture invalid key' not in response.get('message', ''), 'Provider failure leaked internal details or minted a token')
        clear_attempts(sandbox)

    fixture.set('/didit', didit_response())
    receipt = upload(guest)
    session_id = next(cookie.value for cookie in guest.cookies if cookie.name == 'EHULISESSID')
    check(bool(re.fullmatch('[A-Za-z0-9,-]+', session_id)), 'Unexpected fixture session identifier')
    session_file = Path(sandbox.temp.name) / ('sess_' + session_id)
    content = session_file.read_bytes()
    expired, count = re.subn(rb's:7:"expires";i:\d+;', b's:7:"expires";i:1;', content)
    check(count == 1, 'Could not expire fixture receipt')
    session_file.write_bytes(expired)
    guest.call('register', owner_registration(sandbox, receipt['token'], email='expired@example.test'), expect=422)
    clear_attempts(sandbox)

    fixture.set('/didit', didit_response(document_type='Passport', document_number='P1234567'))
    passport = upload(guest, fields={'role': 'personnel', 'documentType': 'passport'},
                      files={'frontImage': ('passport.png', 'image/png', IMAGE)})
    check(passport['check']['status'] == 'Passed' and passport['check']['licenseMatch'] is None,
          'Personnel passport photo-page check failed')
    check(passport['check']['registryStatus'] == 'Not applicable', 'Passport was sent to a license registry')
    guest.call('register', {'role': 'personnel', 'name': NAME, 'email': 'passport-officer@example.test',
                           'phone': '09123456789', 'password': sandbox.password, 'badgeId': 'PASSPORT-OFFICER',
                           'agency': 'LTO', 'position': 'Traffic Officer', 'municipality': 'Sibalom',
                           'identityToken': passport['token']}, expect=201)
    check(sandbox.sql("SELECT CONCAT(status,':',verification) FROM users WHERE email='passport-officer@example.test'") == 'Pending:Pending',
          'Personnel identity check activated an account')
    clear_attempts(sandbox)

    fixture.set('/didit', didit_response())
    sandbox.env.update(EHULI_IDENTITY_VERIHUBS_APP_ID='fixture-app', EHULI_IDENTITY_VERIHUBS_API_KEY='fixture-verihubs-secret')
    registry_base = sandbox.start_server()
    registry_guest = backend.Client(registry_base)
    check(registry_guest.session()['identityVerification']['ltoRegistryEnabled'], 'Registry capability not enabled with both credentials')
    for registry, expected in [({'message': 'Successfully verified driver license', 'data': {'card_no': True}}, 'Found'),
                               ({'message': 'Successfully verified driver license', 'data': {'card_no': False}}, 'Not found')]:
        fixture.set('/verihubs', registry)
        summary = upload(registry_guest)['check']
        check(summary['registryStatus'] == expected, 'Registry result mapped incorrectly')
        if expected != 'Found':
            check(summary['status'] == 'Needs review', 'Missing registry record incorrectly passed')
        clear_attempts(sandbox)
    fixture.set('/verihubs', {'message': 'fixture outage'}, 503)
    upload(registry_guest, expect=503)
    clear_attempts(sandbox)
    fixture.set('/verihubs', {'data': {'card_no': 'true'}})
    upload(registry_guest, expect=503)
    registry_request = next(request for request in fixture.requests if request['path'] == '/verihubs')
    check(json.loads(registry_request['body']) == {'card_no': LICENSE}, 'Registry looked up a different license number')
    check(registry_request['headers'].get('App-ID') == 'fixture-app' and registry_request['headers'].get('API-Key') == 'fixture-verihubs-secret',
          'Registry credentials were not sent in server-side headers')
    clear_attempts(sandbox)
    before = len(fixture.requests)
    sandbox.sql("INSERT INTO auth_attempts (purpose,ip_address,identifier_hash,successful) VALUES "
                + ','.join("('register','127.0.0.1','" + '0' * 64 + "',0)" for _ in range(10)))
    upload(registry_guest, expect=429)
    check(len(fixture.requests) == before, 'Rate-limited check still contacted paid providers')
    clear_attempts(sandbox)

    sandbox.env['EHULI_IDENTITY_DIDIT_ENDPOINT'] = 'https://untrusted.example/identity'
    invalid_endpoint_guest = backend.Client(sandbox.start_server())
    invalid_endpoint_guest.session()
    upload(invalid_endpoint_guest, expect=503)
    check(len(fixture.requests) == before, 'Invalid provider configuration used the test fixture unexpectedly')
    check(all(request['path'] in ('/didit', '/verihubs') for request in fixture.requests), 'Unexpected external provider destination')


def main():
    with ProviderFixture() as fixture:
        with backend.Sandbox() as sandbox:
            workflows(sandbox, fixture)
    print(f'PASS: {backend.CHECKS} identity integration assertions; loopback providers only.')


if __name__ == '__main__':
    main()
