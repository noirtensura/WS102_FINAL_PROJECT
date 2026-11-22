"""Resolution-email integration against a loopback SMTP server. No internet mail.

Run after installing Composer dependencies: python tests/email_smoke.py
"""
from __future__ import annotations
import concurrent.futures
from email import policy
from email.parser import BytesParser
import json
import socketserver
import subprocess
import threading

import backend_smoke as backend
from backend_smoke import ROOT, PHP, Sandbox, Client, check


class SMTPHandler(socketserver.StreamRequestHandler):
    def handle(self):
        self.wfile.write(b'220 ehuli.test ESMTP\r\n')
        while line := self.rfile.readline():
            command = line.decode(errors='replace').strip().upper()
            if command.startswith(('EHLO', 'HELO')):
                self.wfile.write(b'250-ehuli.test\r\n250 SIZE 65536\r\n')
            elif command.startswith('MAIL FROM'):
                self.wfile.write(b'451 Temporary failure\r\n' if self.server.reject_mail else b'250 OK\r\n')
            elif command.startswith('RCPT TO'):
                self.wfile.write(b'250 OK\r\n')
            elif command == 'DATA':
                self.wfile.write(b'354 End with a dot\r\n')
                lines = []
                while (content := self.rfile.readline()) not in (b'.\r\n', b''):
                    lines.append(content[1:] if content.startswith(b'..') else content)
                self.server.messages.append(BytesParser(policy=policy.default).parsebytes(b''.join(lines)))
                self.wfile.write(b'250 Message accepted\r\n')
            elif command == 'QUIT':
                self.wfile.write(b'221 Bye\r\n')
                return
            else:
                self.wfile.write(b'250 OK\r\n')


class SMTPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(self):
        super().__init__(('127.0.0.1', 0), SMTPHandler)
        self.messages = []
        self.reject_mail = False


def email_workflows(sandbox, smtp):
    s, admin, password = sandbox, sandbox.admin, sandbox.password
    owner = admin.call('user_save', {'name': 'Email Owner', 'username': 'email_owner', 'email': 'owner@example.test', 'phone': '', 'role': 'owner', 'group': 'owner', 'status': 'Pending', 'password': password})['user']
    admin.call('owner_verify', {'id': owner['id']})
    owner = next(u for u in admin.call('bootstrap')['users'] if u['id'] == owner['id'])
    officer = admin.call('user_save', {'name': 'Email Officer', 'username': 'email_officer', 'email': 'officer@example.test', 'phone': '', 'role': 'personnel', 'group': 'lto', 'status': 'Active', 'password': password})['user']
    personnel = Client(s.base)
    personnel.login('email_officer', password, 'personnel', 'LTO')
    owner_client = Client(s.base)
    owner_client.login('email_owner', password, 'owner')
    car = admin.call('vehicle_save', {'plate': 'MAIL-001', 'type': 'Sedan', 'make': 'Email', 'model': 'Vehicle', 'ownerId': owner['id']})['vehicle']
    category = admin.call('type_save', {'code': 'MAIL', 'name': 'Email category', 'penalty': '', 'note': '', 'docs': [], 'status': 'Active'})['type']
    record = personnel.call('violation_create', {'vehicleId': car['id'], 'typeId': category['id'], 'municipality': 'Sibalom', 'location': 'Test location', 'at': s.sql("SET time_zone='+08:00'; SELECT DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 1 HOUR),'%Y-%m-%dT%H:%i')"), 'remarks': ''}, expect=201)['violation']
    worker_env = dict(s.env, EHULI_SMTP_HOST='127.0.0.1', EHULI_SMTP_PORT=str(smtp.server_address[1]), EHULI_SMTP_SECURITY='none', EHULI_SMTP_USERNAME='', EHULI_SMTP_PASSWORD='', EHULI_SMTP_FROM_EMAIL='notifications@example.test', EHULI_SMTP_BASE_URL=s.base, EHULI_SMTP_TIMEOUT='3')

    def worker():
        result = subprocess.run([PHP, str(ROOT / 'scripts/send-emails.php')], env=worker_env, text=True, capture_output=True, timeout=15)
        check(result.returncode == 0, 'SMTP worker failed: ' + result.stderr)
        try:
            return json.loads(result.stdout)
        except ValueError:
            raise AssertionError('Loopback SMTP worker emitted non-JSON: ' + repr(result.stdout) + ' stderr: ' + result.stderr) from None

    def status(value):
        return personnel.call('violation_status', {'id': record['id'], 'status': value, 'note': 'Email verification reference'})

    def latest():
        return admin.call('email_outbox')['messages'][0]

    check(not admin.call('email_outbox')['configuration']['ready'], 'Tests inherited live SMTP configuration')
    for client in (personnel, owner_client):
        client.call('email_outbox', expect=403)
        client.call('email_process', {}, expect=403)
        client.call('email_retry', {'id': 1}, expect=403)
    result = status('Settled')
    check(result['notification'] == 'Pending', 'Settled event was not queued without SMTP configuration')
    check(s.sql('SELECT COUNT(*) FROM email_outbox') == '1', 'Resolution was not queued exactly once')
    personnel.call('violation_status', {'id': record['id'], 'status': 'Settled', 'note': 'Duplicate'}, expect=422)
    check(s.sql('SELECT COUNT(*) FROM email_outbox') == '1', 'Duplicate update queued duplicate mail')
    first = latest()
    check(first['recipient'] == 'owner@example.test' and not first['attempts'], 'Incorrect resolution recipient or premature send')
    outcome = worker()
    check(outcome['sent'] == 1 and len(smtp.messages) == 1, 'Loopback SMTP did not accept the message')
    message = smtp.messages[0]
    check(str(message['To']) == 'owner@example.test', 'SMTP recipient differs from verified linked owner')
    check(record['citation'] in str(message['Subject']), 'Resolution email omits citation')
    check('marked Settled' in message.get_content() and 'MAIL-001' in message.get_content(), 'Resolution body omits actual case/vehicle')
    check('/php/owner.php#/violations' in message.get_content(), 'Resolution body omits owner portal link')
    check(latest()['status'] == 'Sent' and latest()['sent'], 'SMTP acceptance was not recorded')
    check(worker()['sent'] == 0 and len(smtp.messages) == 1, 'Completed message was resent')

    status('Under Review'); status('Settled')
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': None})
    check(worker()['cancelled'] == 1 and latest()['status'] == 'Cancelled', 'Unlinked owner retained pending email access')
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': owner['id']})
    status('Under Review'); status('Settled')
    owner_client.call('profile', {'email': 'changed@example.test', 'phone': ''})
    check(worker()['cancelled'] == 1, 'Pending email was sent to an outdated address')
    owner_client.call('profile', {'email': 'owner@example.test', 'phone': ''})
    status('Under Review'); status('Settled')
    admin.call('user_save', {**owner, 'status': 'Inactive'})
    check(worker()['cancelled'] == 1, 'Inactive owner received pending email')
    admin.call('user_save', {**owner, 'status': 'Active'})
    status('Under Review'); status('Settled'); status('Under Review')
    check(worker()['cancelled'] == 1, 'Reopened case sent an outdated resolution')
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': None})
    count = s.sql('SELECT COUNT(*) FROM email_outbox')
    check(status('Settled')['notification'] == 'Skipped', 'Unlinked vehicle queued an email')
    check(s.sql('SELECT COUNT(*) FROM email_outbox') == count, 'Skipped recipient inserted an email')
    admin.call('vehicle_link', {'vehicleId': car['id'], 'ownerId': owner['id']})

    status('Under Review'); status('Settled')
    smtp.reject_mail = True
    check(worker()['failed'] == 1, 'SMTP rejection was not recorded')
    failed = latest()
    check(failed['status'] == 'Pending' and failed['attempts'] == 1 and failed['lastError'], 'Transient failure has no retry state')
    check(next(v for v in personnel.call('bootstrap')['violations'] if v['id'] == record['id'])['status'] == 'Settled', 'Mail failure rolled back the case update')
    check(worker()['sent'] == 0 and latest()['attempts'] == 1, 'Backoff was ignored')
    admin.call('email_retry', {'id': failed['id']})
    smtp.reject_mail = False
    check(worker()['sent'] == 1 and latest()['status'] == 'Sent', 'Manual retry did not send the queued message')
    admin.call('email_retry', {'id': failed['id']}, expect=409)

    status('Under Review'); status('Settled')
    s.sql('UPDATE email_outbox SET attempts=4 WHERE id=' + str(latest()['id']))
    smtp.reject_mail = True
    worker()
    check(latest()['status'] == 'Failed' and latest()['attempts'] == 5, 'Retry limit did not stop automatic attempts')
    admin.call('email_retry', {'id': latest()['id']})
    smtp.reject_mail = False
    check(worker()['sent'] == 1 and latest()['attempts'] == 1, 'Failed-message retry did not reset attempts')

    status('Under Review'); status('Settled')
    stale_id = latest()['id']
    s.sql("UPDATE email_outbox SET status='Sending',attempts=1,last_attempt_at=DATE_SUB(NOW(),INTERVAL 11 MINUTE) WHERE id=" + str(stale_id))
    check(worker()['sent'] == 1 and latest()['attempts'] == 2, 'Interrupted SMTP worker left a permanently stuck message')
    status('Under Review'); status('Settled')
    before = len(smtp.messages)
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        outcomes = list(executor.map(lambda _: worker(), range(2)))
    check(sum(x['sent'] for x in outcomes) == 1 and len(smtp.messages) == before + 1, 'Concurrent workers sent the same event twice')

    status('Under Review')
    history_before = s.sql('SELECT COUNT(*) FROM violation_history')
    s.sql("CREATE TRIGGER fail_email_insert BEFORE INSERT ON email_outbox FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Injected queue failure'")
    personnel.call('violation_status', {'id': record['id'], 'status': 'Settled', 'note': 'Atomicity check'}, expect=500)
    check(s.sql('SELECT COUNT(*) FROM violation_history') == history_before, 'Queue insertion failure partially committed history')
    check(s.sql('SELECT status FROM violations WHERE id=' + str(record['id'])) == 'Under Review', 'Queue insertion failure partially committed a case')
    s.sql('DROP TRIGGER fail_email_insert')
    # The additive upgrade can be reapplied without touching existing data.
    migration = (ROOT / 'database/migrations/20261101_email_outbox.sql').read_text().replace('USE ehuli;', 'USE ' + s.name + ';')
    before = s.sql('SELECT COUNT(*) FROM email_outbox')
    s.sql(migration, database=False)
    check(s.sql('SELECT COUNT(*) FROM email_outbox') == before, 'Email migration removed existing events')


def seed_workflows():
    with Sandbox() as s:
        # Clear only the initial CLI fixture in this random test database.
        s.sql('DELETE FROM audit_logs; DELETE FROM users')
        credentials = {role: {'username': role, 'email': role + '@example.test', 'password': s.password} for role in ['admin', 'personnel', 'owner']}
        args = [PHP, str(ROOT / 'scripts/seed-local.php'), '--credentials-stdin']
        result = subprocess.run(args, input=json.dumps(credentials), env=s.env, text=True, capture_output=True, timeout=20)
        check(result.returncode == 0, 'Requested local data setup failed: ' + result.stderr)
        check(json.loads(result.stdout) == {'accounts': 3, 'vehicles': 15, 'citations': 15, 'emailsQueued': 0}, 'Local data setup has incorrect counts')
        check(s.sql('SELECT COUNT(*) FROM email_outbox') == '0', 'Historical records sent unsolicited resolution mail')
        for role in ['admin', 'personnel', 'owner']:
            client = Client(s.base)
            client.login(role, s.password, role, 'LTO' if role == 'personnel' else None)
            data = client.call('bootstrap')
            if role == 'owner': check(len(data['vehicles']) == 15 and len(data['violations']) == 15, 'Seeded owner cannot view the requested records')
        again = subprocess.run(args, input=json.dumps(credentials), env=s.env, text=True, capture_output=True, timeout=20)
        check(again.returncode != 0 and s.sql('SELECT COUNT(*) FROM users') == '3', 'Repeat setup overwrote existing accounts')


def main():
    smtp = SMTPServer()
    thread = threading.Thread(target=smtp.serve_forever, daemon=True)
    thread.start()
    try:
        with Sandbox() as s:
            email_workflows(s, smtp)
        seed_workflows()
    finally:
        smtp.shutdown()
        smtp.server_close()
        thread.join(timeout=5)
    print(f'PASS: {backend.CHECKS} email/seed assertions; SMTP acceptance, retries, backoff, permissions, recipient isolation, atomic queueing, concurrency, migration, three logins and 30 local records. No external emails sent.')


if __name__ == '__main__':
    main()
