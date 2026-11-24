<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/headers.php';
require_once __DIR__ . '/lib.php';
require_once __DIR__ . '/actions.php';

ini_set('display_errors', '0');
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
ini_set('session.gc_maxlifetime', '7200');
ehuli_send_api_headers();

function respond(mixed $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode(['data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

function fail(int $status, string $message, array $fields = []): never
{
    // Apache needs an explicit reason phrase for this nonstandard status.
    if ($status === 419) {
        header('HTTP/1.1 419 Page Expired');
    } else {
        http_response_code($status);
    }
    $error = ['message' => $message];
    if ($fields) {
        $error['fields'] = $fields;
    }
    echo json_encode(['error' => $error], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

try {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, ['GET', 'POST'], true)) {
        header('Allow: GET, POST');
        throw new ApiError(405, 'This request method is not supported.');
    }
    $secure = isset($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off';
    $cookiePath = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php'))), '/') . '/';
    session_name('EHULISESSID');
    session_set_cookie_params(['lifetime' => 0, 'path' => $cookiePath, 'secure' => $secure, 'httponly' => true, 'samesite' => 'Lax']);
    session_start();
    if (!isset($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    $action = $_GET['action'] ?? 'session';
    if (!is_string($action)) {
        throw new ApiError(400, 'Choose a valid API action.');
    }
    $getActions = ['session', 'bootstrap', 'vehicle_search', 'report', 'email_outbox'];
    $postActions = ['login', 'logout', 'register', 'identity_check', 'profile', 'password', 'user_save', 'owner_verify', 'vehicle_save', 'vehicle_link', 'vehicle_request_submit', 'vehicle_request_review', 'type_save', 'permissions_save', 'settings_save', 'holiday_save', 'holiday_delete', 'violation_create', 'violation_status', 'contest_submit', 'contest_review', 'hpg_clearance', 'email_retry', 'email_process'];
    if (!in_array($action, array_merge($getActions, $postActions), true)) {
        throw new ApiError(404, 'The requested API action was not found.');
    }
    if (($method === 'GET' && !in_array($action, $getActions, true)) || ($method === 'POST' && !in_array($action, $postActions, true))) {
        header('Allow: ' . (in_array($action, $getActions, true) ? 'GET' : 'POST'));
        throw new ApiError(405, 'This action does not support the request method.');
    }
    $input = [];
    if ($method === 'POST') {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        if ($origin !== null) {
            $parts = parse_url($origin);
            $host = $parts['host'] ?? '';
            $authority = strtolower($host . (isset($parts['port']) ? ':' . $parts['port'] : ''));
            $expectedScheme = $secure ? 'https' : 'http';
            if (!$parts || ($parts['scheme'] ?? '') !== $expectedScheme || $authority !== strtolower($_SERVER['HTTP_HOST'] ?? '')) {
                throw new ApiError(403, 'Cross-origin requests are not allowed.');
            }
        }
        $csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($csrf) || !hash_equals($_SESSION['csrf_token'], $csrf)) {
            throw new ApiError(419, 'Your request token has expired. Refresh the page and try again.');
        }
        if ($action === 'identity_check') {
            if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > IDENTITY_MAX_REQUEST_BYTES) {
                throw new ApiError(413, 'Upload at most two ID images, up to 2 MB each.');
            }
            if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'multipart/form-data;')) {
                throw new ApiError(415, 'Send the ID images as a multipart form.');
            }
            $input = $_POST;
        } else {
            if (!str_starts_with(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
                throw new ApiError(415, 'Send this request as JSON.');
            }
            if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 65536) {
                throw new ApiError(413, 'The submitted request is too large.');
            }
            $raw = file_get_contents('php://input', false, null, 0, 65537);
            if ($raw === false || strlen($raw) > 65536) {
                throw new ApiError(413, 'The submitted request is too large.');
            }
            if (!str_starts_with(ltrim($raw), '{')) {
                throw new ApiError(400, 'Send a valid JSON object.');
            }
            try {
                $input = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
            } catch (JsonException $error) {
                throw new ApiError(400, 'The submitted JSON could not be read.');
            }
            if (!is_array($input)) {
                throw new ApiError(400, 'Send a valid JSON object.');
            }
        }
    }
    if ($action === 'session') {
        respond(actionSession());
    }
    if ($action === 'login') {
        respond(actionLogin($input));
    }
    if ($action === 'logout') {
        respond(actionLogout());
    }
    if ($action === 'register') {
        respond(actionRegister($input), 201);
    }
    if ($action === 'identity_check') {
        respond(actionIdentityCheck($input));
    }
    $user = currentUser();
    $result = match ($action) {
        'bootstrap' => actionBootstrap($user),
        'profile' => actionProfile($user, $input),
        'password' => actionPassword($user, $input),
        'user_save' => actionUserSave($user, $input),
        'owner_verify' => actionOwnerVerify($user, $input),
        'vehicle_save' => actionVehicleSave($user, $input),
        'vehicle_link' => actionVehicleLink($user, $input),
        'vehicle_request_submit' => actionVehicleRequestSubmit($user, $input),
        'vehicle_request_review' => actionVehicleRequestReview($user, $input),
        'type_save' => actionTypeSave($user, $input),
        'permissions_save' => actionPermissionsSave($user, $input),
        'settings_save' => actionSettingsSave($user, $input),
        'holiday_save' => actionHolidaySave($user, $input),
        'holiday_delete' => actionHolidayDelete($user, $input),
        'violation_create' => actionViolationCreate($user, $input),
        'violation_status' => actionViolationStatus($user, $input),
        'contest_submit' => actionContestSubmit($user, $input),
        'contest_review' => actionContestReview($user, $input),
        'hpg_clearance' => actionHpgClearance($user, $input),
        'vehicle_search' => actionVehicleSearch($user, $_GET),
        'report' => actionReport($user, $_GET),
        'email_outbox' => actionEmailOutbox($user),
        'email_retry' => actionEmailRetry($user, $input),
        'email_process' => actionEmailProcess($user),
        default => throw new ApiError(404, 'The requested API action was not found.'),
    };
    respond($result, in_array($action, ['violation_create', 'contest_submit', 'vehicle_request_submit'], true) ? 201 : 200);
} catch (ApiError $error) {
    fail($error->httpStatus, $error->getMessage(), $error->fields);
} catch (PDOException $error) {
    error_log('[eHuli database] ' . $error->getMessage());
    $driverCode = (int) ($error->errorInfo[1] ?? 0);
    if ($driverCode === 1062) {
        fail(409, 'An account, vehicle identifier, or reference code already exists. Check the details and try again.');
    }
    if (in_array($driverCode, [1049, 1146, 1045, 2002, 2006], true)) {
        fail(503, 'The database is unavailable or not configured. Import database/ehuli.sql and check the local database connection.');
    }
    if (in_array($driverCode, [1205, 1213], true)) {
        fail(409, 'Another request changed these records. Refresh and try again.');
    }
    fail(500, 'The request could not be completed. Please try again or contact the administrator.');
} catch (Throwable $error) {
    error_log('[eHuli API] ' . $error->getMessage());
    fail(500, 'The request could not be completed. Please try again or contact the administrator.');
}
