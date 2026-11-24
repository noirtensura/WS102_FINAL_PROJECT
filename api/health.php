<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/headers.php';
require_once __DIR__ . '/lib.php';

ini_set('display_errors', '0');
ehuli_send_api_headers();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method, ['GET', 'HEAD'], true)) {
    http_response_code(405);
    header('Allow: GET, HEAD');
    echo json_encode([
        'error' => ['message' => 'Use GET or HEAD for health checks.'],
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

$expectedTables = [
    'role_groups',
    'permissions',
    'role_permissions',
    'municipalities',
    'holidays',
    'users',
    'ownership_requests',
    'vehicle_ownership_history',
    'vehicles',
    'violation_types',
    'violations',
    'violation_history',
    'contest_requests',
    'audit_logs',
    'system_settings',
    'auth_attempts',
    'email_outbox',
];

$status = 'ok';
$httpCode = 200;
$dbConnected = false;
$schemaReady = false;
$adminInitialized = false;

try {
    $pdo = database();
    $dbConnected = (int) $pdo->query('SELECT 1')->fetchColumn() === 1;
    $placeholders = implode(',', array_fill(0, count($expectedTables), '?'));
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM information_schema.tables
         WHERE table_schema = DATABASE()
           AND table_name IN ({$placeholders})"
    );
    $stmt->execute($expectedTables);
    $tableCount = (int) $stmt->fetchColumn();
    $schemaReady = $tableCount === count($expectedTables);

    if ($schemaReady) {
        $admin = row(
            "SELECT u.id FROM users u
             JOIN role_groups g ON g.group_key = u.group_key
             WHERE g.role = 'admin'
             LIMIT 1"
        );
        $adminInitialized = $admin !== null;
    }

    if (!$dbConnected || !$schemaReady) {
        $status = 'degraded';
        $httpCode = 503;
    }
} catch (Throwable $error) {
    error_log('[eHuli health] ' . $error->getMessage());
    $status = 'unavailable';
    $httpCode = 503;
}

http_response_code($httpCode);
if ($method === 'HEAD') {
    exit;
}

echo json_encode([
    'status' => $status,
    'service' => 'ehuli',
    'province' => 'Antique',
    'database' => $dbConnected ? 'connected' : 'unreachable',
    'schema_ready' => $schemaReady,
    'admin_initialized' => $adminInitialized,
    'timestamp' => date(DATE_ATOM),
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
