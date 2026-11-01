<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/lib.php';
require_once dirname(__DIR__) . '/api/mail.php';
try {
    $result = deliverQueuedEmails(50);
    echo json_encode($result, JSON_THROW_ON_ERROR) . "\n";
    exit($result['ready'] ? 0 : 2);
} catch (Throwable $error) {
    fwrite(STDERR, "Email processing failed. Check the local database and SMTP configuration.\n");
    exit(1);
}
