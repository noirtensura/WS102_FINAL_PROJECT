<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once dirname(__DIR__) . '/api/lib.php';

$root = dirname(__DIR__);
$baseUrl = rtrim((string) (getenv('EHULI_TEST_URL') ?: 'http://127.0.0.1/WS102_FINAL_PROJECT/'), '/') . '/';
$passed = 0;
$failed = 0;

function check_assert(bool $condition, string $label, string $detail = ''): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}" . ($detail !== '' ? " — {$detail}" : '') . "\n";
    }
}

/**
 * Perform a lightweight HTTP request using PHP streams (no external dependencies).
 *
 * @return array{status:int, headers:array<string,string>, body:string}
 */
function http_request(string $url, string $method = 'GET'): array
{
    $context = stream_context_create([
        'http' => [
            'method' => $method,
            'timeout' => 10,
            'ignore_errors' => true,
            'follow_location' => 0,
            'header' => "Accept: application/json, text/html\r\n",
        ],
    ]);

    $body = @file_get_contents($url, false, $context);
    $rawHeaders = $http_response_header ?? [];
    $status = 0;
    $headers = [];

    foreach ($rawHeaders as $index => $line) {
        if ($index === 0 && preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m)) {
            $status = (int) $m[1];
            continue;
        }
        $pos = strpos($line, ':');
        if ($pos !== false) {
            $name = strtolower(trim(substr($line, 0, $pos)));
            $value = trim(substr($line, $pos + 1));
            $headers[$name] = isset($headers[$name]) ? $headers[$name] . ', ' . $value : $value;
        }
    }

    return [
        'status' => $status,
        'headers' => $headers,
        'body' => is_string($body) ? $body : '',
    ];
}

echo "=== eHuli System Verification Suite ===\n";
echo "Target URL: {$baseUrl}\n\n";

// 1. Specialist skills & engineering governance files
$requiredSkills = [
    'fullstack-engineer',
    'fullstack-web-engineer',
    'codebase-guardian',
    'frontend-engineer',
    'backend-engineer',
    'database-architect',
    'security-auditor',
    'qa-debugger',
    'devops-engineer',
    'mobile-engineer',
];

foreach ($requiredSkills as $skill) {
    $path = $root . '/.agents/skills/' . $skill . '/SKILL.md';
    check_assert(is_file($path) && filesize($path) > 200, "Skill installed: {$skill}");
}

foreach ([
    'AGENTS.md',
    '.agents/.htaccess',
    '.github/.htaccess',
    '.github/workflows/ci.yml',
    '.env.example',
    'config/headers.php',
    'api/health.php',
] as $relative) {
    $path = $root . '/' . $relative;
    check_assert(is_file($path) && filesize($path) > 0, "Governance/integration file present: {$relative}");
}

// 2. Strict types across all tracked PHP files & no inline scripts/event handlers in views
$strictFailures = [];
$iterator = new RecursiveIteratorIterator(
    new RecursiveCallbackFilterIterator(
        new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
        static function (SplFileInfo $current): bool {
            $name = $current->getFilename();
            if ($current->isDir() && in_array($name, ['.git', 'vendor', 'node_modules', 'storage'], true)) {
                return false;
            }
            return true;
        }
    )
);

foreach ($iterator as $file) {
    if (!$file->isFile() || $file->getExtension() !== 'php') {
        continue;
    }
    $path = str_replace('\\', '/', $file->getPathname());
    if (preg_match('#/config/[^/]*\.local\.php$#', $path) || str_ends_with($path, '/config/local.php')) {
        continue;
    }
    $head = (string) file_get_contents($file->getPathname(), false, null, 0, 256);
    if (!preg_match('/declare\s*\(\s*strict_types\s*=\s*1\s*\)\s*;/', $head)) {
        $strictFailures[] = substr($path, strlen(str_replace('\\', '/', $root)) + 1);
    }
}
check_assert($strictFailures === [], 'All tracked PHP files declare strict_types=1', implode(', ', $strictFailures));

$inlineFailures = [];
foreach (glob($root . '/php/*.php') ?: [] as $viewFile) {
    $html = (string) file_get_contents($viewFile);
    if (preg_match('/<script(?![^>]*\bsrc=)/i', $html) || preg_match('/\son[a-z]+\s*=/i', $html)) {
        $inlineFailures[] = basename($viewFile);
    }
}
check_assert($inlineFailures === [], 'HTML views contain zero inline scripts or inline event handlers', implode(', ', $inlineFailures));

// 3. Database connectivity & schema integrity
try {
    $pdo = database();
    check_assert((int) $pdo->query('SELECT 1')->fetchColumn() === 1, 'Database connection responds to SELECT 1');

    $expectedTables = [
        'role_groups', 'permissions', 'role_permissions', 'municipalities', 'holidays', 'users',
        'ownership_requests', 'vehicle_ownership_history', 'vehicles', 'violation_types', 'violations',
        'violation_history', 'contest_requests', 'audit_logs', 'system_settings', 'auth_attempts', 'email_outbox',
    ];
    $placeholders = implode(',', array_fill(0, count($expectedTables), '?'));
    $stmt = $pdo->prepare(
        "SELECT COUNT(*) FROM information_schema.tables
         WHERE table_schema = DATABASE()
           AND table_name IN ({$placeholders})"
    );
    $stmt->execute($expectedTables);
    $tableCount = (int) $stmt->fetchColumn();
    check_assert($tableCount === count($expectedTables), 'All 17 eHuli core tables exist', "found {$tableCount}");

    $muniCount = (int) $pdo->query('SELECT COUNT(*) FROM municipalities')->fetchColumn();
    check_assert($muniCount === 18, 'All 18 Antique municipalities seeded', "found {$muniCount}");

    $holidayCount = (int) $pdo->query('SELECT COUNT(*) FROM holidays')->fetchColumn();
    check_assert($holidayCount >= 14, 'Philippine & Antique holidays seeded for 15-working-day calculation', "found {$holidayCount}");

    $groupCount = (int) $pdo->query('SELECT COUNT(*) FROM role_groups')->fetchColumn();
    check_assert($groupCount === 5, 'All 5 role groups seeded', "found {$groupCount}");

    $permCount = (int) $pdo->query('SELECT COUNT(*) FROM permissions')->fetchColumn();
    check_assert($permCount === 10, 'All 10 permissions seeded', "found {$permCount}");

    $settingsCount = (int) $pdo->query('SELECT COUNT(*) FROM system_settings WHERE id = 1')->fetchColumn();
    check_assert($settingsCount === 1, 'Singleton system_settings row exists');
} catch (Throwable $error) {
    check_assert(false, 'Database schema verification', $error->getMessage());
}

// 4. Health endpoint & API security headers
$health = http_request($baseUrl . 'api/health.php', 'GET');
$healthJson = json_decode($health['body'], true);
check_assert($health['status'] === 200, 'GET api/health.php returns HTTP 200', 'status ' . $health['status']);
check_assert(
    is_array($healthJson)
        && ($healthJson['status'] ?? null) === 'ok'
        && ($healthJson['service'] ?? null) === 'ehuli'
        && ($healthJson['database'] ?? null) === 'connected'
        && ($healthJson['schema_ready'] ?? null) === true,
    'api/health.php reports connected database and ready schema',
    $health['body']
);
check_assert(
    ($health['headers']['x-content-type-options'] ?? '') === 'nosniff'
        && strtoupper($health['headers']['x-frame-options'] ?? '') === 'DENY'
        && str_contains($health['headers']['content-security-policy'] ?? '', "default-src 'none'"),
    'api/health.php sends strict API security headers'
);

$healthPost = http_request($baseUrl . 'api/health.php', 'POST');
check_assert($healthPost['status'] === 405, 'POST api/health.php rejected with HTTP 405', 'status ' . $healthPost['status']);

$session = http_request($baseUrl . 'api/index.php?action=session', 'GET');
$sessionJson = json_decode($session['body'], true);
check_assert(
    $session['status'] === 200 && is_string($sessionJson['data']['csrfToken'] ?? null) && strlen($sessionJson['data']['csrfToken']) >= 32,
    'GET api/index.php?action=session returns HTTP 200 with CSRF token'
);
check_assert(
    strtoupper($session['headers']['x-frame-options'] ?? '') === 'DENY'
        && str_contains($session['headers']['content-security-policy'] ?? '', "default-src 'none'"),
    'api/index.php sends strict API CSP and X-Frame-Options: DENY'
);

// 5. Public entry routing, HTML page security headers & strict CSP
$basePath = parse_url($baseUrl, PHP_URL_PATH) ?: '/';
foreach ([
    '' => 'php/onboarding.php',
    '?role=pnp&utm_source=guide' => 'php/onboarding.php?role=pnp&utm_source=guide',
    '?role=personnel&agency=PNP' => 'php/ehuli.php?role=personnel&agency=PNP',
    '?expired=1' => 'php/ehuli.php?expired=1',
] as $query => $target) {
    $res = http_request($baseUrl . $query);
    check_assert(
        $res['status'] === 302 && ($res['headers']['location'] ?? '') === $basePath . $target,
        'GET /' . $query . ' redirects to ' . $target
    );
}

$pages = [
    'php/ehuli.php',
    'php/onboarding.php',
    'php/admin.php',
    'php/owner.php',
    'php/personnel.php',
    'php/owner-register.php',
    'php/personnel-register.php',
];

foreach ($pages as $page) {
    $res = http_request($baseUrl . $page, 'GET');
    $csp = $res['headers']['content-security-policy'] ?? '';
    $perm = $res['headers']['permissions-policy'] ?? '';
    $xcto = $res['headers']['x-content-type-options'] ?? '';
    $xfo = strtoupper($res['headers']['x-frame-options'] ?? '');
    $ref = $res['headers']['referrer-policy'] ?? '';

    check_assert($res['status'] === 200, "GET {$page} returns HTTP 200", 'status ' . $res['status']);
    check_assert(
        str_contains($csp, "script-src 'self'")
            && !str_contains($csp, "'unsafe-eval'")
            && str_contains($csp, "object-src 'none'")
            && str_contains($csp, "frame-ancestors 'self'"),
        "{$page} sends strict CSP without inline/eval scripts",
        $csp
    );
    check_assert(
        str_contains($xcto, 'nosniff')
            && str_contains($xfo, 'SAMEORIGIN')
            && str_contains($ref, 'same-origin')
            && str_contains($perm, 'geolocation=(self)'),
        "{$page} sends nosniff, SAMEORIGIN, same-origin Referrer-Policy, and Permissions-Policy"
    );
}

// 6. Apache .htaccess web-access restrictions (verified automatically when served by Apache)
$serverHeader = strtolower($health['headers']['server'] ?? '');
$isApache = str_contains($serverHeader, 'apache') || getenv('EHULI_CHECK_APACHE') === '1';
if ($isApache) {
    $blockedPaths = [
        'AGENTS.md',
        '.agents/skills/fullstack-engineer/SKILL.md',
        '.github/workflows/ci.yml',
        '.env.example',
        'config/headers.php',
        'config/database.php',
        'database/ehuli.sql',
        'api/lib.php',
        'scripts/create-admin.php',
        'tests/verify_system.php',
    ];
    foreach ($blockedPaths as $blocked) {
        $res = http_request($baseUrl . $blocked, 'GET');
        check_assert($res['status'] === 403, "Apache denies web access (403): {$blocked}", 'status ' . $res['status']);
    }
} else {
    echo "[SKIP] Apache .htaccess 403 checks skipped on non-Apache server (" . ($serverHeader ?: 'PHP CLI server') . ")\n";
}

echo "\nSummary: {$passed} passed, {$failed} failed.\n";
exit($failed === 0 ? 0 : 1);
