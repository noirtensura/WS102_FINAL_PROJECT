<?php
declare(strict_types=1);

function mailConfiguration(): array
{
    $config = require dirname(__DIR__) . '/config/mail.php';
    $config['port'] = (int) $config['port'];
    $config['timeout'] = max(3, min(20, (int) $config['timeout']));
    $config['password'] = $config['host'] === 'smtp.gmail.com' ? str_replace(' ', '', (string) $config['password']) : (string) $config['password'];
    $config['caFile'] = (string) ($config['caFile'] ?? '');
    // Use the same roots already trusted by Windows, when exported locally.
    $windowsRoots = dirname(__DIR__) . '/storage/windows-ca.pem';
    if ($config['caFile'] === '' && PHP_OS_FAMILY === 'Windows' && is_file($windowsRoots)) { $config['caFile'] = $windowsRoots; }
    return $config;
}

function mailReadiness(?array $config = null): array
{
    $config ??= mailConfiguration();
    $ready = $config['host'] !== '' && $config['username'] !== '' && $config['password'] !== ''
        && filter_var($config['fromEmail'], FILTER_VALIDATE_EMAIL)
        && $config['port'] >= 1 && $config['port'] <= 65535
        && in_array($config['security'], ['tls', 'ssl'], true)
        && is_file(dirname(__DIR__) . '/vendor/autoload.php');
    // Unencrypted SMTP is permitted solely for an isolated loopback test server.
    if ($config['security'] === 'none' && in_array($config['host'], ['127.0.0.1', '::1'], true)) {
        $ready = filter_var($config['fromEmail'], FILTER_VALIDATE_EMAIL) && $config['port'] > 0 && $config['port'] <= 65535 && is_file(dirname(__DIR__) . '/vendor/autoload.php');
    }
    return ['ready' => (bool) $ready, 'message' => $ready ? 'Email sending is configured.' : 'Email sending needs SMTP configuration. Complete config/mail.local.php and install the Composer dependencies.'];
}

function queueResolutionEmail(int $violationId, int $historyId): ?int
{
    if (!database()->inTransaction()) { throw new LogicException('Email events must be queued with the status transaction.'); }
    $record = row("SELECT v.citation,v.agency,v.handled_by_agency,v.status,v.or_number,v.resolution_ref,c.plate,c.mv_file,u.id AS owner_id,u.email,u.full_name FROM violations v JOIN vehicles c ON c.id=v.vehicle_id JOIN users u ON u.id=c.owner_id JOIN role_groups g ON g.group_key=u.group_key WHERE v.id=? AND v.status IN ('Settled','Dismissed') AND u.status='Active' AND u.verification='Verified' AND g.role='owner'", [$violationId]);
    if (!$record || !filter_var($record['email'], FILTER_VALIDATE_EMAIL)) { return null; }
    try { $config = mailConfiguration(); } catch (Throwable $error) { $config = ['baseUrl' => '']; }
    $portal = $config['baseUrl'] !== '' ? rtrim((string) $config['baseUrl'], '/') . '/php/owner.php#/violations' : '';
    if (!filter_var($portal, FILTER_VALIDATE_URL) || !in_array(parse_url($portal, PHP_URL_SCHEME), ['http', 'https'], true)) { $portal = ''; }
    $isDismissed = $record['status'] === 'Dismissed';
    $subject = 'eHuli resolution confirmation: ' . $record['citation'];
    $agencyLabel = $record['handled_by_agency'] ?: $record['agency'];
    if ($isDismissed) {
        $body = "Hello {$record['full_name']},\n\nYour citation {$record['citation']} for vehicle " . ($record['plate'] ?: $record['mv_file']) . " has been marked Dismissed (Exonerated) by authorized {$agencyLabel} personnel" . ($record['resolution_ref'] ? " (Resolution #{$record['resolution_ref']})" : '') . ".\n\nNo administrative fine or RA 10930 demerit points apply to this dismissed case.\n";
    } else {
        $body = "Hello {$record['full_name']},\n\nYour citation {$record['citation']} for vehicle " . ($record['plate'] ?: $record['mv_file']) . " has been marked Settled by authorized {$agencyLabel} personnel" . ($record['or_number'] ? " (Official Receipt #{$record['or_number']})" : '') . ".\n\nThis confirms the case status recorded in eHuli. It is not a payment receipt. Keep any official receipts and supporting documents issued by the agency.\n";
    }
    if ($portal !== '') { $body .= "\nSign in to review your citation and status history:\n{$portal}\n"; }
    $body .= "\nIf you believe this update is incorrect, contact the issuing agency.\n\neHuli\n";
    $messageId = 'ehuli-' . bin2hex(random_bytes(16)) . '@' . (parse_url($portal, PHP_URL_HOST) ?: 'localhost');
    query('INSERT INTO email_outbox (violation_id,history_id,owner_id,recipient_email,subject,body,message_id) VALUES (?,?,?,?,?,?,?)', [$violationId, $historyId, $record['owner_id'], $record['email'], $subject, $body, $messageId]);
    return (int) database()->lastInsertId();
}

function emailRecipientIsCurrent(array $email): bool
{
    return (bool) row("SELECT u.id FROM violations v JOIN vehicles c ON c.id=v.vehicle_id JOIN users u ON u.id=c.owner_id JOIN role_groups g ON g.group_key=u.group_key WHERE v.id=? AND v.status IN ('Settled','Dismissed') AND u.id=? AND u.email=? AND u.status='Active' AND u.verification='Verified' AND g.role='owner'", [$email['violation_id'], $email['owner_id'], $email['recipient_email']]);
}

function deliverQueuedEmails(int $limit = 10, ?int $onlyId = null): array
{
    $config = mailConfiguration();
    $readiness = mailReadiness($config);
    if (!$readiness['ready']) { return ['sent' => 0, 'failed' => 0, 'cancelled' => 0, 'ready' => false, 'message' => $readiness['message']]; }
    require_once dirname(__DIR__) . '/vendor/autoload.php';
    // Config files have local variables; isolate the include from SMTP options.
    $cfg = (static fn(): array => require dirname(__DIR__) . '/config/database.php')();
    $lockName = 'ehuli-mail-' . substr(hash('sha256', $cfg['name']), 0, 40);
    if ((int) row('SELECT GET_LOCK(?,0) AS acquired', [$lockName])['acquired'] !== 1) {
        return ['sent' => 0, 'failed' => 0, 'cancelled' => 0, 'ready' => true, 'message' => 'Another email sender is already working.'];
    }
    $counts = ['sent' => 0, 'failed' => 0, 'cancelled' => 0, 'ready' => true];
    try {
        query("UPDATE email_outbox SET status=IF(attempts>=5,'Failed','Pending'),next_attempt_at=NOW(),last_error='Previous sending attempt was interrupted.' WHERE status='Sending' AND last_attempt_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)");
        for ($i = 0; $i < max(1, min(50, $limit)); $i++) {
            $email = transaction(static function () use ($onlyId): ?array {
                $email = row("SELECT * FROM email_outbox WHERE status='Pending' AND attempts<5 AND next_attempt_at<=NOW()" . ($onlyId ? ' AND id=?' : '') . ' ORDER BY id LIMIT 1 FOR UPDATE', $onlyId ? [$onlyId] : []);
                if (!$email) { return null; }
                if (!emailRecipientIsCurrent($email)) {
                    query("UPDATE email_outbox SET status='Cancelled',last_error='Recipient ownership, account, email or case status changed.' WHERE id=?", [$email['id']]);
                    $email['cancelled'] = true;
                    return $email;
                }
                query("UPDATE email_outbox SET status='Sending',attempts=attempts+1,last_attempt_at=NOW(),last_error='' WHERE id=?", [$email['id']]);
                $email['attempts'] = (int) $email['attempts'] + 1;
                return $email;
            });
            if (!$email) { break; }
            if (!empty($email['cancelled'])) { $counts['cancelled']++; continue; }
            try {
                $mailer = new PHPMailer\PHPMailer\PHPMailer(true);
                $mailer->isSMTP();
                $mailer->Host = (string) $config['host'];
                $mailer->Port = $config['port'];
                $mailer->Timeout = $config['timeout'];
                $mailer->getSMTPInstance()->Timelimit = $config['timeout'];
                $mailer->SMTPDebug = 0;
                $mailer->CharSet = 'UTF-8';
                $mailer->SMTPAuth = $config['security'] !== 'none';
                $mailer->Username = (string) $config['username'];
                $mailer->Password = (string) $config['password'];
                $mailer->SMTPSecure = $config['security'] === 'ssl' ? PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS : ($config['security'] === 'tls' ? PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS : '');
                $mailer->SMTPAutoTLS = $config['security'] !== 'none';
                $mailer->SMTPOptions = ['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false]];
                if ($config['caFile'] !== '') { $mailer->SMTPOptions['ssl']['cafile'] = $config['caFile']; }
                $mailer->setFrom((string) $config['fromEmail'], (string) $config['fromName']);
                $mailer->addAddress($email['recipient_email']);
                $mailer->Subject = $email['subject'];
                $mailer->Body = $email['body'];
                $mailer->MessageID = '<' . $email['message_id'] . '>';
                $mailer->send();
                transaction(static function () use ($email): void {
                    query("UPDATE email_outbox SET status='Sent',sent_at=NOW(),last_error='' WHERE id=?", [$email['id']]);
                    audit(null, 'EMAIL_SENT', 'email_outbox', 'Resolution confirmation accepted by SMTP for citation ID ' . $email['violation_id'] . '.');
                });
                $counts['sent']++;
            } catch (Throwable $error) {
                // SMTP errors can contain server-supplied text. Never expose raw
                // authentication exchanges, configuration, or secret values.
                $reason = stripos($error->getMessage(), 'authenticate') !== false ? 'SMTP authentication failed. Check the local email credentials.' : 'SMTP could not accept the email. Check the connection and sender configuration.';
                $delay = [1, 5, 15, 60, 240][min(4, $email['attempts'] - 1)];
                transaction(static function () use ($email, $reason, $delay): void {
                    query("UPDATE email_outbox SET status=?,last_error=?,next_attempt_at=DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE id=?", [$email['attempts'] >= 5 ? 'Failed' : 'Pending', $reason, $delay, $email['id']]);
                    audit(null, 'EMAIL_FAILED', 'email_outbox', 'Resolution confirmation could not be sent for citation ID ' . $email['violation_id'] . '.');
                });
                $counts['failed']++;
            }
            if ($onlyId) { break; }
        }
    } finally { query('SELECT RELEASE_LOCK(?)', [$lockName]); }
    return $counts;
}

function actionEmailOutbox(array $actor): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    $messages = query('SELECT e.id,e.violation_id AS violationId,v.citation,e.recipient_email AS recipient,e.subject,e.status,e.attempts,e.last_error AS lastError,e.created_at AS created,e.sent_at AS sent,e.next_attempt_at AS nextAttempt FROM email_outbox e JOIN violations v ON v.id=e.violation_id ORDER BY e.id DESC LIMIT 500')->fetchAll();
    return ['configuration' => mailReadiness(), 'messages' => $messages];
}

function actionEmailRetry(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    $id = integerField($input, 'id');
    transaction(static function () use ($actor, $id): void {
        $email = row('SELECT * FROM email_outbox WHERE id=? FOR UPDATE', [$id]);
        if (!$email) { throw new ApiError(404, 'The email was not found.'); }
        if (!in_array($email['status'], ['Pending', 'Failed'], true)) { throw new ApiError(409, 'Only pending or failed emails can be retried.'); }
        if (!emailRecipientIsCurrent($email)) { throw new ApiError(422, 'This email no longer matches the current owner and case status.'); }
        query("UPDATE email_outbox SET status='Pending',attempts=0,next_attempt_at=NOW(),last_error='' WHERE id=?", [$id]);
        audit((int) $actor['id'], 'EMAIL_RETRY', 'email_outbox', 'Requested retry for email ID ' . $id . '.');
    });
    return deliverQueuedEmails(1, $id);
}

function actionEmailProcess(array $actor): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    return deliverQueuedEmails(1);
}
