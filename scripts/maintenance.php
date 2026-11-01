<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once dirname(__DIR__) . '/api/lib.php';
// Explicit CLI maintenance only; the web application never silently deletes logs.
try {
    $retention = settings()['retention'];
    $counts = transaction(static function () use ($retention): array {
        $attempts = query('DELETE FROM auth_attempts WHERE created_at < DATE_SUB(NOW(), INTERVAL 2 DAY)')->rowCount();
        $audit = query('DELETE FROM audit_logs WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)', [$retention])->rowCount();
        audit(null, 'MAINTENANCE', 'audit_logs', 'Applied configured audit retention and removed expired authentication attempt counters.');
        return [$attempts, $audit];
    });
    echo "Maintenance completed: {$counts[0]} expired authentication attempts and {$counts[1]} expired audit entries removed.\n";
} catch (Throwable $error) {
    fwrite(STDERR, "Maintenance failed. Check the database connection and server logs.\n");
    error_log($error->getMessage());
    exit(1);
}
