"""Real PHP/MariaDB integration checks. Uses and drops only a random test database.

Run: python tests/backend_smoke.py [--browser]
Requires running MariaDB, PHP with pdo_mysql, and the mysql CLI.
The optional browser suite requires Playwright and Chrome (see ehuli.md).
"""
from __future__ import annotations

import argparse
import concurrent.futures
import http.cookiejar
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
PHP = os.environ.get('EHULI_TEST_PHP', r'C:\xampp\php\php.exe' if os.name == 'nt' else 'php')
MYSQL = os.environ.get('EHULI_TEST_MYSQL', r'C:\xampp\mysql\bin\mysql.exe' if os.name == 'nt' else 'mysql')
CHECKS = 0


def check(condition, message):
    global CHECKS
    CHECKS += 1
    if not condition:
        raise AssertionError(message)


class Client:
    def __init__(self, base):
        self.base = base
        self.cookies = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cookies))
        self.csrf = ''

    def call(self, action, body=None, *, expect=200, method=None, headers=None, raw=None, **query):
        url = self.base + 'api/index.php?' + urllib.parse.urlencode({'action': action, **query})
        method = method or ('POST' if body is not None or raw is not None else 'GET')
        request_headers = {'Accept': 'application/json'}
        if method == 'POST':
            request_headers.update({'Content-Type': 'application/json', 'X-CSRF-Token': self.csrf})
        request_headers.update(headers or {})
        payload = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(url, data=payload, headers=request_headers, method=method)
        try:
            response = self.opener.open(request, timeout=15)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            status, response_headers, content = response.status, response.headers, response.read()
        try:
            result = json.loads(content)
        except ValueError:
            raise AssertionError(f'{action}: HTTP {status}, non-JSON response') from None
        check(status == expect, f'{action}: expected HTTP {expect}, got {status}: {result}')
        if expect < 400:
            check('data' in result, f'{action}: missing data envelope')
            data = result['data']
            if isinstance(data, dict) and data.get('csrfToken'):
                self.csrf = data['csrfToken']
            return data
        check('error' in result, f'{action}: missing error envelope')
        check('password_hash' not in content.decode(), 'Password hash leaked in response')
        return result['error']

    def session(self):
        return self.call('session')

    def login(self, identifier, password, role='admin', agency=None, expect=200):
        self.session()
        body = {'identifier': identifier, 'password': password, 'role': role}
        if agency:
            body['agency'] = agency
        return self.call('login', body, expect=expect)


class Sandbox:
    """Reusable by browser checks. Never imports into the configured app database."""
    def __init__(self, fixture_admin=False):
        self.name = 'ehuli_test_' + secrets.token_hex(8)
        self.password = 'TestOnly!9a' + secrets.token_hex(10)
        self.processes = []
        self.temp = tempfile.TemporaryDirectory(prefix='ehuli-integration-')
        self.log = None
        self.created = False
        self.fixture_admin = fixture_admin

    def sql(self, command, *, database=True):
        args = [MYSQL, '--protocol=TCP', '--host=' + str(self.cfg['host']), '--port=' + str(self.cfg['port']),
                '--user=' + str(self.cfg['user']), '--default-character-set=utf8mb4', '--batch', '--skip-column-names']
        if database:
            args.append(self.name)
            command = "SET time_zone = '+08:00';\n" + command
        env = dict(os.environ, MYSQL_PWD=str(self.cfg['password']))
        result = subprocess.run(args, input=command, encoding='utf-8', capture_output=True, env=env, timeout=30)
        if result.returncode:
            raise RuntimeError('Test database operation failed: ' + result.stderr.strip())
        return result.stdout.strip()

    def cli_admin(self):
        return subprocess.run([PHP, str(ROOT / 'scripts/create-admin.php'), '--username=integration_admin',
                               '--name=Integration Administrator', '--email=admin@example.test', '--password-stdin'],
                              input=self.password + '\n', encoding='utf-8', capture_output=True, env=self.env, timeout=20)

    def start_server(self):
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
        base = f'http://127.0.0.1:{port}/'
        process = subprocess.Popen([PHP, '-d', 'session.save_path=' + self.temp.name,
                                    '-S', f'127.0.0.1:{port}', '-t', str(ROOT)],
                                   env=self.env, stdout=self.log, stderr=self.log,
                                   creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        self.processes.append(process)
        for _ in range(100):
            if process.poll() is not None:
                raise RuntimeError('Test PHP server stopped unexpectedly.')
            try:
                with urllib.request.urlopen(base + 'api/index.php?action=session', timeout=1):
                    return base
            except urllib.error.HTTPError as error:
                raise RuntimeError('Test PHP server could not load its database: HTTP ' + str(error.code)) from None
            except (urllib.error.URLError, TimeoutError):
                time.sleep(.1)
        raise RuntimeError('Test PHP server did not start.')

    def __enter__(self):
        try:
            result = subprocess.run([PHP, '-r', 'echo json_encode(require "config/database.php");'],
                                    cwd=ROOT, capture_output=True, text=True, check=True)
            self.cfg = json.loads(result.stdout)
            self.env = dict(os.environ, **{'EHULI_DB_' + k.upper(): str(v) for k, v in self.cfg.items()})
            self.env['EHULI_DB_NAME'] = self.name
            # Tests must never use a developer's real SMTP credentials/provider.
            self.env.update(EHULI_SMTP_HOST='', EHULI_SMTP_USERNAME='', EHULI_SMTP_PASSWORD='', EHULI_SMTP_FROM_EMAIL='', EHULI_SMTP_SECURITY='tls')
            # Existing suites never upload documents to a real identity provider.
            self.env.update(EHULI_IDENTITY_DIDIT_API_KEY='', EHULI_IDENTITY_VERIHUBS_APP_ID='', EHULI_IDENTITY_VERIHUBS_API_KEY='')
            script = (ROOT / 'database/ehuli.sql').read_text(encoding='utf-8')
            self.schema = re.sub(r'\behuli\b', self.name, script)
            self.sql(self.schema, database=False)
            self.created = True
            self.log = open(Path(self.temp.name) / 'php.log', 'w', encoding='utf-8')
            self.base = self.start_server()
            self.admin = Client(self.base)
            check(self.admin.session()['setupRequired'], 'Fresh database unexpectedly contains an administrator')
            check(self.sql('SELECT COUNT(*) FROM users') == '0', 'SQL import seeded accounts')
            check(self.sql('SELECT COUNT(*) FROM vehicles') == '0', 'SQL import seeded vehicles')
            check(self.sql('SELECT COUNT(*) FROM violations') == '0', 'SQL import seeded violations')
            if self.fixture_admin:
                # Explicit browser diagnostics only. This does not test CLI setup.
                result = subprocess.run([PHP, '-r', 'echo password_hash(rtrim(stream_get_contents(STDIN), "\\r\\n"), PASSWORD_DEFAULT);'],
                                        input=self.password, text=True, capture_output=True, check=True)
                password_hash = result.stdout
                if not re.fullmatch(r'\$2y\$\d{2}\$[./A-Za-z0-9]{53}', password_hash):
                    raise RuntimeError('Invalid diagnostic password hash.')
                self.sql("INSERT INTO users (username,email,password_hash,full_name,group_key,status,verification) VALUES ('integration_admin','admin@example.test','" + password_hash + "','Integration Administrator','admin','Active','Verified')")
                print('Diagnostic fixture: first-administrator CLI and maintenance are NOT being verified.', flush=True)
            else:
                result = self.cli_admin()
                check(result.returncode == 0, f'First-administrator CLI failed (exit {result.returncode}): ' + result.stderr + result.stdout)
                check(self.cli_admin().returncode != 0, 'First-administrator CLI allowed a second bootstrap account')
            self.admin.login('integration_admin', self.password)
            return self
        except BaseException:
            self.close()
            raise

    def close(self):
        for process in self.processes:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=5)
        if self.log:
            self.log.close()
        if self.created:
            # Never accept a path/config-derived database name for deletion.
            if not re.fullmatch(r'ehuli_test_[0-9a-f]{16}', self.name):
                raise RuntimeError('Refusing to drop an unrecognized test database.')
            self.sql('DROP DATABASE `' + self.name + '`', database=False)
        self.temp.cleanup()

    def __exit__(self, *_):
        self.close()


def workflows(s):
    admin, password = s.admin, s.password
    guest = Client(s.base)
    session = guest.session()
    check(not session['setupRequired'] and session['user'] is None, 'Invalid public session state')
    cookie = next(iter(guest.cookies))
    check(cookie.has_nonstandard_attr('HttpOnly') and cookie.get_nonstandard_attr('SameSite') == 'Lax', 'Session cookie lacks protection')
    guest.call('bootstrap', expect=401)
    guest.call('settings_save', {}, headers={'X-CSRF-Token': 'wrong'}, expect=419)
    guest.call('register', {}, headers={'Origin': 'https://untrusted.example'}, expect=403)
    guest.call('register', raw=b'[]', expect=400)
    guest.call('register', raw=b'{invalid', expect=400)
    guest.call('register', raw=b'{}', headers={'Content-Type': 'text/plain'}, expect=415)
    guest.call('register', raw=b'{' + b' ' * 65536 + b'}', expect=413)
    guest.call('login', expect=405)
    guest.call('unknown', expect=404)
    guest.call('session', method='PUT', expect=405)
    check(not admin.session()['setupRequired'], 'Administrator bootstrap did not persist')
    boot = admin.call('bootstrap')
    check(len(boot['municipalities']) == 18 and len(boot['permissions']) == 10, 'Missing required reference data')
    check('password' not in json.dumps(boot).lower().replace('minpassword', ''), 'Sensitive password data in bootstrap')
    for role in ('admin', 'owner', 'personnel'):
        guest.call('register', {'role': role}, expect=422)
    base_registration = {'name': 'Integration Owner', 'role': 'owner', 'email': 'owner@example.test',
                         'phone': '09123456789', 'password': password, 'license': 'LICENSE-001',
                         'plate': 'TEST-001', 'mv': 'MV-001', 'vehicleType': 'Sedan', 'makeModel': 'Test Vehicle'}
    guest.call('register', {**base_registration, 'password': 'weak'}, expect=422)
    guest.call('register', base_registration, expect=201)
    guest.login(base_registration['email'], password, 'owner', expect=401)
    boot = admin.call('bootstrap')
    owner = next(u for u in boot['users'] if u['email'] == base_registration['email'])
    check(owner['status'] == 'Pending' and owner['verification'] == 'Pending', 'Registration bypassed approval')
    check(len(boot['ownershipRequests']) == 1 and not boot['vehicles'], 'Registration linked unverified vehicle records')
    guest.call('register', base_registration, expect=409)
    # A valid email longer than the username column must still register cleanly.
    long_email = ('a' * 60) + '@' + ('b' * 30) + '.test'
    guest.call('register', {**base_registration, 'email': long_email, 'license': 'LICENSE-LONG'}, expect=201)
    check(len(next(u for u in admin.call('bootstrap')['users'] if u['email'] == long_email)['username']) <= 80, 'Long email overflows username')
    admin.call('vehicle_save', {'plate': 'TEST-001', 'type': 'Sedan', 'make': 'Test', 'model': 'Vehicle', 'ownerId': owner['id']}, expect=422)
    admin.call('owner_verify', {'id': owner['id']})
    admin.call('owner_verify', {'id': owner['id']}, expect=409)
    owner_client = Client(s.base)
    owner_client.login('LICENSE-001', password, 'owner')
    check(not owner_client.call('bootstrap')['vehicles'], 'Owner verification implicitly linked a vehicle')
    car = admin.call('vehicle_save', {'plate': 'TEST-001', 'mv': 'MV-001', 'conduction': 'CS-001', 'type': 'Sedan',
                                    'make': 'Test', 'model': 'Vehicle', 'regOwner': 'Integration Owner'})['vehicle']
    car2 = admin.call('vehicle_save', {'plate': 'OTHER-002', 'type': 'Motorcycle', 'make': 'Other', 'model': 'Vehicle'})['vehicle']
    admin.call('vehicle_save', {'plate': 'test 001', 'type': 'Sedan', 'make': 'Test', 'model': 'Vehicle'}, expect=409)
    admin.call('vehicle_save', {'plate': '???', 'type': 'Sedan', 'make': 'Test', 'model': 'Vehicle'}, expect=422)
    admin.call('vehicle_save', {'id': car['id'], 'plate': 'TEST-001', 'mv': 'MV-001', 'type': 'Sedan', 'make': 'Test', 'model': 'Updated', 'regExpiry': '2028-02-30'}, expect=422)
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': owner['id']})
    check([v['id'] for v in owner_client.call('bootstrap')['vehicles']] == [car['id']], 'Owner sees unlinked vehicles')
    owner_client.call('vehicle_search', q='OTHER', expect=403)
    owner_client.call('report', expect=403)
    owner_client.call('user_save', {}, expect=403)
    owner_client.call('vehicle_link', {'vehicleId': car2['id'], 'ownerId': owner['id']}, expect=403)
    owner_client.call('owner_verify', {'id': owner['id']}, expect=403)
    owner_client.call('violation_status', {}, expect=403)
    personnel = {}
    for agency in ('LTO', 'PNP'):
        registration = {'name': 'Integration ' + agency, 'role': 'personnel', 'email': agency.lower() + '@example.test',
                        'phone': '09123456789', 'password': password, 'badgeId': agency + '-OFFICER', 'agency': agency,
                        'municipality': 'Sibalom', 'position': 'Traffic Officer'}
        guest.call('register', registration, expect=201)
        person = next(u for u in admin.call('bootstrap')['users'] if u['email'] == registration['email'])
        check(person['group'] == agency.lower() and person['status'] == 'Pending', 'Personnel registration escalated privileges')
        admin.call('user_save', {**person, 'status': 'Active'})
        client = Client(s.base)
        client.login(registration['badgeId'], password, 'personnel', agency)
        personnel[agency] = (person, client)
    lto_user, lto = personnel['LTO']
    pnp_user, pnp = personnel['PNP']
    lto.call('settings_save', {}, expect=403)
    lto.call('user_save', {}, expect=403)
    lto.call('type_save', {}, expect=403)
    lto.call('permissions_save', {}, expect=403)
    lto.call('vehicle_save', {}, expect=403)
    check(len(lto.call('bootstrap')['users']) == 1, 'Personnel bootstrap exposes all accounts')
    category_input = {'code': 'INTEGRATION', 'name': 'Integration category', 'penalty': '', 'status': 'Active', 'note': 'Agency instructions', 'docs': ['Identity document']}
    category = admin.call('type_save', category_input)['type']
    admin.call('type_save', category_input, expect=409)
    admin.call('type_save', {**category_input, 'code': 'INACTIVE', 'status': 'Inactive'})
    check(lto.call('vehicle_search', q='test 001', by='plate')[0]['id'] == car['id'], 'Normalized plate search failed')
    check(lto.call('vehicle_search', q='MV001', by='mv')[0]['id'] == car['id'], 'MV search failed')
    lto.call('vehicle_search', q='x', expect=422)
    lto.call('vehicle_search', q='test', by='injection', expect=422)
    check(not lto.call('vehicle_search', q="' OR 1=1 --"), 'Search accepted injected SQL')
    record = {'vehicleId': car['id'], 'typeId': category['id'], 'municipality': 'Sibalom', 'location': 'Integration location',
              'at': time.strftime('%Y-%m-%dT%H:%M', time.localtime(time.time() - 3600)), 'remarks': '<script>unsafe</script>'}
    # Use database time so tests remain valid on hosts in any timezone.
    record['at'] = s.sql("SELECT DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 HOUR),'%Y-%m-%dT%H:%i')")
    lto.call('violation_create', {**record, 'municipality': 'Unknown'}, expect=422)
    lto.call('violation_create', {**record, 'at': '2099-01-01T12:00'}, expect=422)
    lto.call('violation_create', {**record, 'vehicleId': 999999}, expect=422)
    lto.call('violation_create', {**record, 'typeId': 999999}, expect=422)
    citation = lto.call('violation_create', record, expect=201)['violation']
    pnp_citation = pnp.call('violation_create', record, expect=201)['violation']
    other_citation = lto.call('violation_create', {**record, 'vehicleId': car2['id']}, expect=201)['violation']
    check(citation['agency'] == 'LTO' and citation['byId'] == lto_user['id'] and len(citation['history']) == 1, 'Citation identity/history incorrect')
    lto.call('violation_status', {'id': pnp_citation['id'], 'status': 'Settled', 'note': 'Wrong agency'}, expect=404)
    pnp.call('violation_status', {'id': pnp_citation['id'], 'status': 'Settled', 'note': 'Not permitted'}, expect=403)
    lto.call('violation_status', {'id': citation['id'], 'status': 'Settled', 'note': ''}, expect=422)
    lto.call('violation_status', {'id': citation['id'], 'status': 'Under Review', 'note': 'Review begun'})
    changed = lto.call('violation_status', {'id': citation['id'], 'status': 'Settled', 'note': 'Agency confirmed settlement'})['violation']
    check(len(changed['history']) == 3 and changed['status'] == 'Settled', 'Status history was not persisted')
    lto.call('violation_status', {'id': citation['id'], 'status': 'Pending', 'note': 'Invalid reopening'}, expect=422)
    lto.call('violation_status', {'id': citation['id'], 'status': 'Under Review', 'note': 'Review reopened'})
    own = owner_client.call('bootstrap')
    check({v['id'] for v in own['violations']} == {citation['id'], pnp_citation['id']}, 'Owner scope leaks other vehicle cases or omits linked records')
    check(not own['audit'] and not own['ownershipRequests'] and len(own['users']) == 1, 'Owner scope leaks account or audit data')
    scoped = lto.call('bootstrap')
    check(all(v['agency'] == 'LTO' for v in scoped['violations']), 'Agency bootstrap leaks other agency cases')
    check(all(v['agency'] == 'LTO' for v in lto.call('vehicle_search', q='TEST001')[0]['violations']), 'Agency search leaks other agency cases')
    report = lto.call('report', municipality='Sibalom', type='INTEGRATION')
    check(len(report['violations']) == 2 and all(v['agency'] == 'LTO' for v in report['violations']), 'Report filters or agency scope failed')
    check(not lto.call('report', municipality='Culasi')['violations'], 'Municipality report filter failed')
    lto.call('report', **{'from': '2026-02-30'}, expect=422)
    lto.call('report', **{'from': '2026-12-31', 'to': '2026-01-01'}, expect=422)
    check(not lto.call('report', **{'from': '2000-01-01', 'to': '2000-01-02'})['violations'], 'Date report filter failed')
    matrix = admin.call('bootstrap')['permissions']
    denied = [{**p, 'lto': False if p['key'] == 'create_violation' else p['lto']} for p in matrix]
    admin.call('permissions_save', {'permissions': denied})
    lto.call('violation_create', record, expect=403)
    admin.call('permissions_save', {'permissions': matrix})
    escalation = [{**p, 'owner': True if p['key'] == 'manage_users' else p['owner']} for p in matrix]
    admin.call('permissions_save', {'permissions': escalation}, expect=422)
    admin.call('permissions_save', {'permissions': matrix[:-1]}, expect=422)
    without_lookup = [{**p, 'lto': False if p['key'] == 'search_vehicle' else p['lto']} for p in matrix]
    admin.call('permissions_save', {'permissions': without_lookup}, expect=422)
    settings = admin.call('bootstrap')['settings']
    admin.call('settings_save', {**settings, 'minPassword': 12, 'maxAttempts': 3})
    check(guest.session()['settings']['minPassword'] == 12, 'Password policy not applied to public registration')
    admin.call('settings_save', {**settings, 'minPassword': 9}, expect=422)
    # Reimport must preserve customized policies and permission settings.
    admin.call('permissions_save', {'permissions': denied})
    s.sql(s.schema, database=False)
    check(admin.call('bootstrap')['settings']['minPassword'] == 12, 'SQL reimport reset configured settings')
    check(not next(p for p in admin.call('bootstrap')['permissions'] if p['key'] == 'create_violation')['lto'], 'SQL reimport reset configured permissions')
    admin.call('permissions_save', {'permissions': matrix})
    admin.call('settings_save', settings)
    self_user = admin.session()['user']
    admin.call('user_save', {**self_user, 'status': 'Inactive'}, expect=422)
    admin.call('user_save', {**self_user, 'group': 'owner', 'role': 'owner'}, expect=422)
    admin.call('user_save', {**lto_user, 'status': 'Active', 'group': 'pnp'}, expect=422)
    admin.call('user_save', {**owner, 'status': 'Active', 'email': self_user['username'] + '@example.test', 'username': self_user['email']}, expect=409)
    # Profile cannot replace identity or permissions via extra submitted fields.
    updated = owner_client.call('profile', {'email': 'updated-owner@example.test', 'phone': '09987654321', 'group': 'admin', 'role': 'admin'})['user']
    check(updated['role'] == 'owner' and updated['group'] == 'owner', 'Profile allowed privilege escalation')
    check(updated['email'] == 'updated-owner@example.test', 'Profile update did not persist')
    owner_client.call('profile', {'email': self_user['email'], 'phone': ''}, expect=409)
    second_owner = Client(s.base)
    second_owner.login('LICENSE-001', password, 'owner')
    next_password = password + 'New!'
    owner_client.call('password', {'currentPassword': 'wrong', 'newPassword': next_password, 'confirmPassword': next_password}, expect=422)
    owner_client.call('password', {'currentPassword': password, 'newPassword': next_password, 'confirmPassword': 'mismatch'}, expect=422)
    old_csrf = owner_client.csrf
    owner_client.call('password', {'currentPassword': password, 'newPassword': next_password, 'confirmPassword': next_password})
    check(owner_client.csrf != old_csrf, 'Password change did not rotate CSRF token')
    second_owner.call('bootstrap', expect=401)
    owner_client.call('bootstrap')
    second_owner.login('LICENSE-001', password, 'owner', expect=401)
    second_owner.login('LICENSE-001', next_password, 'owner')
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': None})
    check(not owner_client.call('bootstrap')['vehicles'] and not owner_client.call('bootstrap')['violations'], 'Ownership unlink retained access')
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': owner['id']})
    admin.call('user_save', {**lto_user, 'status': 'Suspended'})
    lto.call('bootstrap', expect=401)
    admin.call('user_save', {**lto_user, 'status': 'Active'})
    admin.call('user_save', {**pnp_user, 'status': 'Active', 'password': password + 'Reset!'})
    pnp.call('bootstrap', expect=401)
    before_logout = owner_client.csrf
    owner_client.call('logout', {})
    check(before_logout != owner_client.csrf, 'Logout did not rotate request token')
    owner_client.call('bootstrap', expect=401)
    check(s.sql('SELECT password_hash FROM users LIMIT 1').startswith('$2y$'), 'Password not hashed by PHP')
    check(int(s.sql('SELECT COUNT(*) FROM audit_logs')) > 20, 'Mutations were not audited')
    check(int(s.sql('SELECT COUNT(*) FROM violation_history')) >= 6, 'Citation histories missing')
    # Force one authenticated session past its inactivity deadline.
    idle = Client(s.base)
    idle.login('integration_admin', password)
    cookie_id = next(c.value for c in idle.cookies if c.name == 'EHULISESSID')
    session_path = Path(s.temp.name) / ('sess_' + cookie_id)
    serialized = session_path.read_text()
    serialized = re.sub(r'last_activity\|i:\d+;', 'last_activity|i:1;', serialized)
    session_path.write_text(serialized)
    idle.call('bootstrap', expect=401)
    # Shared database throttling across independent server/session processes.
    s.sql('DELETE FROM auth_attempts')
    other_base = s.start_server()
    def attempt(i):
        client = Client(s.base if i % 2 else other_base)
        client.session()
        try:
            client.call('login', {'identifier': 'integration_admin', 'password': 'wrong', 'role': 'admin'}, expect=401)
            return 401
        except AssertionError as error:
            if 'got 429:' in str(error):
                return 429
            raise
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        statuses = list(executor.map(attempt, range(8)))
    check(statuses.count(401) == settings['maxAttempts'] and statuses.count(429) == 8 - settings['maxAttempts'], 'Concurrent login limit was bypassed')
    s.sql('DELETE FROM auth_attempts')
    # Test lifecycle cleanup against expired counters and logs in this sandbox only.
    s.sql("INSERT INTO auth_attempts (purpose,ip_address,identifier_hash,created_at) VALUES ('login','127.0.0.1','old',DATE_SUB(NOW(), INTERVAL 3 DAY)); INSERT INTO audit_logs (action,target_table,description,ip_address,created_at) VALUES ('EXPIRED','test','old','127.0.0.1',DATE_SUB(NOW(), INTERVAL 4000 DAY))")
    if not s.fixture_admin:
        result = subprocess.run([PHP, str(ROOT / 'scripts/maintenance.php')], env=s.env, capture_output=True, text=True, timeout=20)
        check(result.returncode == 0, 'Maintenance command failed')
        check(s.sql("SELECT COUNT(*) FROM audit_logs WHERE action='EXPIRED'") == '0', 'Audit retention did not apply')
        check(s.sql("SELECT COUNT(*) FROM auth_attempts WHERE identifier_hash='old'") == '0', 'Expired throttle counters not removed')
    print(f'PASS: {CHECKS} API/database assertions (auth, approval, scopes, CRUD, reports, settings, audit, sessions, concurrency' + (', maintenance).' if not s.fixture_admin else '). Setup/maintenance CLI checks excluded.'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', action='store_true')
    parser.add_argument('--browser-diagnostic', action='store_true', help='Run only browser checks with a temporary SQL fixture; does not verify setup/maintenance CLIs.')
    parser.add_argument('--api-diagnostic', action='store_true', help='Run API checks with a temporary SQL fixture; does not verify setup/maintenance CLIs.')
    args = parser.parse_args()
    with Sandbox(fixture_admin=args.browser_diagnostic or args.api_diagnostic) as sandbox:
        if not args.browser_diagnostic:
            workflows(sandbox)
        if args.browser or args.browser_diagnostic:
            env = dict(os.environ, EHULI_TEST_URL=sandbox.base, EHULI_TEST_PASSWORD=sandbox.password)
            subprocess.run(['node', str(ROOT / 'tests/frontend_smoke.cjs')], env=env, cwd=ROOT, check=True, timeout=180)
    print('PASS: isolated test database, PHP processes, and temporary session files cleaned up.')


if __name__ == '__main__':
    main()
