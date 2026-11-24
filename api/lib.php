<?php
declare(strict_types=1);

date_default_timezone_set('Asia/Manila');

final class ApiError extends RuntimeException
{
    public function __construct(public int $httpStatus, string $message, public array $fields = [])
    {
        parent::__construct($message);
    }
}

function database(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $cfg = require dirname(__DIR__) . '/config/database.php';
    if (!preg_match('/^[a-zA-Z0-9_]+$/', (string) $cfg['name']) || !ctype_digit((string) $cfg['port'])) {
        throw new RuntimeException('Invalid database configuration.');
    }
    $pdo = new PDO('mysql:host=' . $cfg['host'] . ';port=' . $cfg['port'] . ';dbname=' . $cfg['name'] . ';charset=utf8mb4', (string) $cfg['user'], (string) $cfg['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $pdo->exec("SET time_zone = '+08:00'");
    return $pdo;
}

function query(string $sql, array $parameters = []): PDOStatement
{
    $statement = database()->prepare($sql);
    $statement->execute($parameters);
    return $statement;
}

function row(string $sql, array $parameters = []): ?array
{
    $result = query($sql, $parameters)->fetch();
    return $result === false ? null : $result;
}

function transaction(callable $operation): mixed
{
    $pdo = database();
    $pdo->beginTransaction();
    try {
        $result = $operation();
        $pdo->commit();
        return $result;
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }
}

function textField(array $input, string $key, int $max, bool $required = false): string
{
    $value = $input[$key] ?? '';
    if (!is_string($value)) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Enter a text value.']);
    }
    $value = trim($value);
    $length = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
    if (($required && $value === '') || $length > $max || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value)) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => $required && $value === '' ? 'This field is required.' : "Use at most {$max} characters without control characters."]);
    }
    return $value;
}

function integerField(array $input, string $key, int $min = 1, int $max = PHP_INT_MAX): int
{
    $value = $input[$key] ?? null;
    if (is_bool($value) || is_float($value) || (is_string($value) && !preg_match('/^\d+$/D', $value)) || (!is_string($value) && !is_int($value))) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Enter a valid whole number.']);
    }
    $result = filter_var($value, FILTER_VALIDATE_INT);
    if ($result === false || $result < $min || $result > $max) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => "Enter a whole number between {$min} and {$max}."]);
    }
    return $result;
}

function decimalField(array $input, string $key, float $min = 0.0, float $max = 9999999.99, bool $required = false): ?string
{
    $raw = $input[$key] ?? null;
    if ($raw === null || $raw === '') {
        if ($required) {
            throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Enter a numeric amount.']);
        }
        return null;
    }
    if (is_bool($raw) || (!is_int($raw) && !is_float($raw) && !is_string($raw))) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Enter a valid numeric amount.']);
    }
    $text = is_string($raw) ? trim($raw) : (string) $raw;
    if ($text === '') {
        if ($required) {
            throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Enter a numeric amount.']);
        }
        return null;
    }
    if (!preg_match('/^\d+(?:\.\d{1,2})?$/D', $text)) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Use a valid amount with up to two decimal places.']);
    }
    $val = (float) $text;
    if ($val < $min || $val > $max) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => "Enter an amount between {$min} and {$max}."]);
    }
    return number_format($val, 2, '.', '');
}

function enumField(array $input, string $key, array $values, ?string $default = null): string
{
    $value = $input[$key] ?? $default;
    if (!is_string($value) || !in_array($value, $values, true)) {
        throw new ApiError(422, 'Check the highlighted fields.', [$key => 'Choose a valid option.']);
    }
    return $value;
}

function emailField(array $input, string $key = 'email'): string
{
    $email = strtolower(textField($input, $key, 190, true));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new ApiError(422, 'Enter a valid email address.', [$key => 'Enter a valid email address.']);
    }
    return $email;
}

function usernameField(array $input): string
{
    $name = textField($input, 'username', 80, true);
    if (!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_.@+\-]{2,79}$/D', $name)) {
        throw new ApiError(422, 'Use a username with 3 to 80 letters, numbers, dots, hyphens, underscores, @ or +.', ['username' => 'Enter a valid username.']);
    }
    return $name;
}

function phoneField(array $input): string
{
    $phone = textField($input, 'phone', 32);
    if ($phone !== '' && (!preg_match('/^[+()\d .\-]+$/D', $phone) || strlen(preg_replace('/\D/', '', $phone)) < 7)) {
        throw new ApiError(422, 'Enter a valid contact number.', ['phone' => 'Enter a valid contact number.']);
    }
    return $phone;
}

function settings(): array
{
    $settings = row('SELECT * FROM system_settings WHERE id = 1');
    if (!$settings) {
        throw new RuntimeException('Application settings are missing.');
    }
    return [
        'sessionTimeout' => (int) $settings['session_timeout'],
        'maxAttempts' => (int) $settings['max_attempts'],
        'minPassword' => (int) $settings['min_password'],
        'retention' => (int) $settings['retention_days'],
        'ltoSettlementDays' => (int) ($settings['lto_settlement_days'] ?? 15),
        'ltoContestDays' => (int) ($settings['lto_contest_days'] ?? 5),
        'municipalSettlementDays' => (int) ($settings['municipal_settlement_days'] ?? 7),
        'demeritSuspensionThreshold' => (int) ($settings['demerit_suspension_threshold'] ?? 10),
        'demeritRevocationThreshold' => (int) ($settings['demerit_revocation_threshold'] ?? 40),
    ];
}

function passwordField(array $input, string $key = 'password'): string
{
    $password = $input[$key] ?? null;
    $minimum = settings()['minPassword'];
    if (!is_string($password) || strlen($password) < $minimum || strlen($password) > 72 || preg_match('/[\x00-\x1F\x7F]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/[A-Z]/', $password) || !preg_match('/\d/', $password) || !preg_match('/[^a-zA-Z0-9]/', $password)) {
        throw new ApiError(422, "Use {$minimum} to 72 characters with uppercase and lowercase letters, a number, and a symbol.", [$key => 'Choose a stronger password.']);
    }
    return $password;
}

function municipalityField(array $input, bool $required = true): ?string
{
    $value = textField($input, 'municipality', 80, $required);
    if ($value === '') {
        return null;
    }
    if (!row('SELECT name FROM municipalities WHERE name = ?', [$value])) {
        throw new ApiError(422, 'Choose a municipality in Antique.', ['municipality' => 'Choose a valid municipality.']);
    }
    return $value;
}

function dateField(array $input, string $key, bool $required = false): ?string
{
    $value = textField($input, $key, 10, $required);
    if ($value === '') {
        return null;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date || $date->format('Y-m-d') !== $value || $date->format('Y') < '1900' || $date->format('Y') > '2200') {
        throw new ApiError(422, 'Enter a valid date.', [$key => 'Use a valid date in YYYY-MM-DD format.']);
    }
    return $value;
}

function occurrenceField(array $input): string
{
    $value = str_replace('T', ' ', textField($input, 'at', 19, true));
    $format = strlen($value) === 16 ? 'Y-m-d H:i' : 'Y-m-d H:i:s';
    $date = DateTimeImmutable::createFromFormat('!' . $format, $value);
    if (!$date || $date->format($format) !== $value || $date->format('Y') < '1900' || $date > new DateTimeImmutable('+2 minutes')) {
        throw new ApiError(422, 'Enter a valid violation date and time that is not in the future.', ['at' => 'Check the date and time.']);
    }
    return $date->format('Y-m-d H:i:s');
}

function normalizedIdentifier(string $value): string
{
    return strtoupper(preg_replace('/[^a-zA-Z0-9]/', '', $value));
}

function requestIp(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '127.0.0.1';
}

function audit(?int $id, string $action, string $table, string $description): void
{
    query('INSERT INTO audit_logs (user_id, action, target_table, description, ip_address) VALUES (?,?,?,?,?)', [$id, $action, $table, $description, requestIp()]);
}

function isActivelyDeputized(array $user): bool
{
    if (($user['role'] ?? '') !== 'personnel') {
        return false;
    }
    if (($user['agency'] ?? '') === 'LTO') {
        return true;
    }
    $depNo = trim((string) ($user['deputation_no'] ?? ''));
    if ($depNo === '') {
        return false;
    }
    $expiry = $user['deputation_expiry'] ?? null;
    if ($expiry === null || $expiry === '') {
        return true;
    }
    return (string) $expiry >= date('Y-m-d');
}

function holidaysList(): array
{
    return array_map(
        static fn(array $h): array => ['date' => $h['holiday_date'], 'name' => $h['name'], 'scope' => $h['scope']],
        query('SELECT holiday_date, name, scope FROM holidays ORDER BY holiday_date ASC')->fetchAll()
    );
}

function holidayDateMap(): array
{
    $map = [];
    foreach (query('SELECT holiday_date FROM holidays')->fetchAll() as $row) {
        $map[$row['holiday_date']] = true;
    }
    return $map;
}

function addWorkingDays(string $fromDateTime, int $workingDays, ?array $holidays = null): string
{
    $holidays ??= holidayDateMap();
    $date = new DateTimeImmutable(substr($fromDateTime, 0, 10));
    $added = 0;
    while ($added < max(0, $workingDays)) {
        $date = $date->modify('+1 day');
        $dow = (int) $date->format('N');
        if ($dow >= 6) {
            continue;
        }
        if (isset($holidays[$date->format('Y-m-d')])) {
            continue;
        }
        $added++;
    }
    return $date->format('Y-m-d');
}

function workingDaysRemaining(?string $dueDate, ?array $holidays = null): ?int
{
    if (!$dueDate) {
        return null;
    }
    $holidays ??= holidayDateMap();
    $today = new DateTimeImmutable(date('Y-m-d'));
    $target = DateTimeImmutable::createFromFormat('!Y-m-d', substr($dueDate, 0, 10));
    if (!$target) {
        return null;
    }
    if ($target == $today) {
        return 0;
    }
    $sign = $target > $today ? 1 : -1;
    $cursor = $sign > 0 ? $today : $target;
    $end = $sign > 0 ? $target : $today;
    $count = 0;
    while ($cursor < $end) {
        $cursor = $cursor->modify('+1 day');
        $dow = (int) $cursor->format('N');
        if ($dow >= 6 || isset($holidays[$cursor->format('Y-m-d')])) {
            continue;
        }
        $count++;
    }
    return $sign * $count;
}

function resolveTierFine(array $typeRow, int $offenseCount): ?string
{
    $f1 = isset($typeRow['fine_first']) && $typeRow['fine_first'] !== null ? (string) $typeRow['fine_first'] : null;
    $f2 = isset($typeRow['fine_second']) && $typeRow['fine_second'] !== null ? (string) $typeRow['fine_second'] : null;
    $f3 = isset($typeRow['fine_third']) && $typeRow['fine_third'] !== null ? (string) $typeRow['fine_third'] : null;
    $f4 = isset($typeRow['fine_subsequent']) && $typeRow['fine_subsequent'] !== null ? (string) $typeRow['fine_subsequent'] : null;
    if ($offenseCount <= 1) {
        return $f1;
    }
    if ($offenseCount === 2) {
        return $f2 ?? $f1;
    }
    if ($offenseCount === 3) {
        return $f3 ?? $f2 ?? $f1;
    }
    return $f4 ?? $f3 ?? $f2 ?? $f1;
}

function formatFineSummary(?string $f1, ?string $f2, ?string $f3, ?string $f4, string $legalBasis = ''): string
{
    $parts = [];
    if ($f1 !== null) {
        $parts[] = 'PHP ' . number_format((float) $f1, 2) . ' (1st)';
    }
    if ($f2 !== null) {
        $parts[] = 'PHP ' . number_format((float) $f2, 2) . ' (2nd)';
    }
    if ($f3 !== null) {
        $parts[] = 'PHP ' . number_format((float) $f3, 2) . ' (3rd)';
    }
    if ($f4 !== null) {
        $parts[] = 'PHP ' . number_format((float) $f4, 2) . ' (4th+)';
    }
    if (!$parts) {
        return '';
    }
    $text = implode(' / ', $parts);
    if ($legalBasis !== '') {
        $text .= ' (' . $legalBasis . ')';
    }
    return substr($text, 0, 160);
}

function userRow(int $id, bool $lock = false): ?array
{
    return row('SELECT u.*, g.role, g.agency FROM users u JOIN role_groups g ON g.group_key=u.group_key WHERE u.id=?' . ($lock ? ' FOR UPDATE' : ''), [$id]);
}

function publicUser(array $user): array
{
    return [
        'id' => (int) $user['id'], 'username' => $user['username'], 'name' => $user['full_name'],
        'email' => $user['email'], 'phone' => $user['phone'], 'role' => $user['role'], 'group' => $user['group_key'],
        'agency' => $user['agency'], 'status' => $user['status'], 'verification' => $user['verification'],
        'license' => $user['license_number'] ?? '', 'badgeId' => $user['badge_id'] ?? '',
        'deputationNo' => $user['deputation_no'] ?? '', 'deputationExpiry' => $user['deputation_expiry'] ?? '',
        'deputized' => isActivelyDeputized($user), 'pnpUnit' => $user['pnp_unit'] ?? '',
        'address' => $user['address'], 'position' => $user['position'], 'municipality' => $user['municipality'] ?? '',
        'created' => substr($user['created_at'], 0, 10), 'lastLogin' => $user['last_login'] ?? '',
        'idCheck' => isset($user['id_check']) ? json_decode($user['id_check'], true, 16, JSON_THROW_ON_ERROR) : null,
    ];
}

function resetSession(): void
{
    $_SESSION = [];
    session_regenerate_id(true);
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}

function currentUser(bool $required = true): ?array
{
    if (!isset($_SESSION['user_id'])) {
        if ($required) {
            throw new ApiError(401, 'Sign in to continue.');
        }
        return null;
    }
    $user = userRow((int) $_SESSION['user_id']);
    $timeout = settings()['sessionTimeout'] * 60;
    if (!$user || $user['status'] !== 'Active' || (int) $user['auth_version'] !== ($_SESSION['auth_version'] ?? 0) || time() - ($_SESSION['last_activity'] ?? 0) > $timeout) {
        resetSession();
        if ($required) {
            throw new ApiError(401, 'Your session has ended. Please sign in again.');
        }
        return null;
    }
    $_SESSION['last_activity'] = time();
    return $user;
}

function requireRole(array $user, array $roles): void
{
    if (!in_array($user['role'], $roles, true)) {
        throw new ApiError(403, 'You do not have access to this action.');
    }
}

function can(array $user, string $key): bool
{
    $permission = row('SELECT allowed FROM role_permissions WHERE group_key=? AND permission_key=?', [$user['group_key'], $key]);
    return $permission && (bool) $permission['allowed'];
}

function requirePermission(array $user, string $key): void
{
    if (!can($user, $key)) {
        throw new ApiError(403, 'Your account does not have permission to perform this action.');
    }
}

function vehicles(string $where = '1=1', array $parameters = []): array
{
    $rows = query('SELECT v.*, u.full_name AS linked_owner_name FROM vehicles v LEFT JOIN users u ON u.id=v.owner_id WHERE ' . $where . ' ORDER BY v.id DESC', $parameters)->fetchAll();
    if (!$rows) {
        return [];
    }
    $ids = array_column($rows, 'id');
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $alarmStats = [];
    $today = date('Y-m-d');
    foreach (query("SELECT vehicle_id, COUNT(*) AS open_count, SUM(CASE WHEN settlement_due_date IS NOT NULL AND settlement_due_date < ? THEN 1 ELSE 0 END) AS overdue_count FROM violations WHERE vehicle_id IN ({$placeholders}) AND status NOT IN ('Settled','Dismissed') GROUP BY vehicle_id", [$today, ...$ids])->fetchAll() as $stat) {
        $alarmStats[$stat['vehicle_id']] = ['open' => (int) $stat['open_count'], 'overdue' => (int) $stat['overdue_count']];
    }
    $historyByVehicle = [];
    foreach (query("SELECT h.*, a.full_name AS actor_name FROM vehicle_ownership_history h LEFT JOIN users a ON a.id=h.recorded_by WHERE h.vehicle_id IN ({$placeholders}) ORDER BY h.id DESC", $ids)->fetchAll() as $h) {
        $historyByVehicle[$h['vehicle_id']][] = [
            'id' => (int) $h['id'],
            'ownerId' => $h['owner_id'] === null ? null : (int) $h['owner_id'],
            'registeredOwner' => $h['registered_owner'],
            'startedAt' => $h['started_at'],
            'endedAt' => $h['ended_at'] ?? '',
            'transferReason' => $h['transfer_reason'],
            'deedOfSaleRef' => $h['deed_of_sale_ref'],
            'hpgMvccNo' => $h['hpg_mvcc_no'],
            'recordedBy' => $h['actor_name'] ?? 'System',
        ];
    }
    return array_map(static fn(array $v): array => [
        'id' => (int) $v['id'], 'plate' => $v['plate'] ?? '', 'mv' => $v['mv_file'] ?? '', 'conduction' => $v['conduction'] ?? '',
        'type' => $v['vehicle_type'], 'make' => $v['make'], 'model' => $v['model'], 'color' => $v['color'],
        'reg' => $v['registration_status'], 'regExpiry' => $v['registration_expiry'] ?? '', 'ownerId' => $v['owner_id'] === null ? null : (int) $v['owner_id'],
        'regOwner' => $v['registered_owner'], 'ownerName' => $v['linked_owner_name'] ?: $v['registered_owner'],
        'openAlarms' => $alarmStats[$v['id']]['open'] ?? 0,
        'overdueAlarms' => $alarmStats[$v['id']]['overdue'] ?? 0,
        'ownershipHistory' => $historyByVehicle[$v['id']] ?? [],
    ], $rows);
}

function violationTypes(string $where = '1=1', array $parameters = []): array
{
    return array_map(static fn(array $type): array => [
        'id' => (int) $type['id'], 'code' => $type['code'], 'name' => $type['name'], 'penalty' => $type['penalty'],
        'severity' => $type['severity'] ?? 'Light',
        'demeritPoints' => (int) ($type['demerit_points'] ?? 1),
        'fineFirst' => $type['fine_first'] !== null ? (float) $type['fine_first'] : null,
        'fineSecond' => $type['fine_second'] !== null ? (float) $type['fine_second'] : null,
        'fineThird' => $type['fine_third'] !== null ? (float) $type['fine_third'] : null,
        'fineSubsequent' => $type['fine_subsequent'] !== null ? (float) $type['fine_subsequent'] : null,
        'accessoryPenalty' => $type['accessory_penalty'] ?? '',
        'legalBasis' => $type['legal_basis'] ?? '',
        'status' => $type['status'], 'note' => $type['note'], 'docs' => json_decode($type['documents'], true, 32, JSON_THROW_ON_ERROR),
    ], query('SELECT * FROM violation_types WHERE ' . $where . ' ORDER BY name', $parameters)->fetchAll());
}

function violations(string $where = '1=1', array $parameters = []): array
{
    $rows = query('SELECT v.*, u.full_name AS officer_name, u.deputation_no AS officer_deputation FROM violations v JOIN users u ON u.id=v.recorded_by WHERE ' . $where . ' ORDER BY v.occurred_at DESC, v.id DESC', $parameters)->fetchAll();
    if (!$rows) {
        return [];
    }
    $ids = array_column($rows, 'id');
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $history = query("SELECT h.*, u.full_name AS actor_name FROM violation_history h JOIN users u ON u.id=h.changed_by WHERE h.violation_id IN ({$placeholders}) ORDER BY h.id", $ids)->fetchAll();
    $byViolation = [];
    foreach ($history as $change) {
        $byViolation[$change['violation_id']][] = ['status' => $change['status'], 'at' => $change['created_at'], 'by' => $change['actor_name'], 'note' => $change['note']];
    }
    $contestsByViolation = [];
    foreach (query("SELECT c.*, o.full_name AS owner_name, r.full_name AS reviewer_name FROM contest_requests c JOIN users o ON o.id=c.owner_id LEFT JOIN users r ON r.id=c.reviewed_by WHERE c.violation_id IN ({$placeholders}) ORDER BY c.id DESC", $ids)->fetchAll() as $c) {
        $contestsByViolation[$c['violation_id']][] = [
            'id' => (int) $c['id'],
            'violationId' => (int) $c['violation_id'],
            'ownerId' => (int) $c['owner_id'],
            'ownerName' => $c['owner_name'],
            'grounds' => $c['grounds'],
            'statement' => $c['statement'],
            'evidenceSummary' => $c['evidence_summary'],
            'status' => $c['status'],
            'reviewedBy' => $c['reviewer_name'] ?? '',
            'resolutionNote' => $c['resolution_note'],
            'resolutionRef' => $c['resolution_ref'],
            'createdAt' => $c['created_at'],
            'reviewedAt' => $c['reviewed_at'] ?? '',
        ];
    }
    $holidays = holidayDateMap();
    return array_map(static function (array $v) use ($byViolation, $contestsByViolation, $holidays): array {
        $resolved = in_array($v['status'], ['Settled', 'Dismissed'], true);
        $workingDaysLeft = $resolved ? null : workingDaysRemaining($v['settlement_due_date'] ?? null, $holidays);
        $isOverdue = !$resolved && $workingDaysLeft !== null && $workingDaysLeft < 0;
        return [
            'id' => (int) $v['id'], 'citation' => $v['citation'], 'vehicleId' => (int) $v['vehicle_id'], 'typeId' => (int) $v['type_id'],
            'byId' => (int) $v['recorded_by'], 'officerName' => $v['officer_name'], 'officerDeputation' => $v['officer_deputation'] ?? '',
            'agency' => $v['agency'], 'handledByAgency' => $v['handled_by_agency'] ?? $v['agency'],
            'ticketType' => $v['ticket_type'] ?? ($v['agency'] === 'LTO' ? 'e-TOP' : 'TCT'),
            'externalTicketNo' => $v['external_ticket_no'] ?? '',
            'driverName' => $v['driver_name'] ?? '', 'driverLicense' => $v['driver_license_no'] ?? '',
            'licenseClassification' => $v['license_classification'] ?? 'Not Specified',
            'snapshotOwnerId' => $v['snapshot_owner_id'] === null ? null : (int) $v['snapshot_owner_id'],
            'snapshotRegisteredOwner' => $v['snapshot_registered_owner'] ?? '',
            'offenseCount' => (int) ($v['offense_count'] ?? 1),
            'assessedFine' => $v['assessed_fine'] !== null ? (float) $v['assessed_fine'] : null,
            'demeritPoints' => (int) ($v['demerit_points'] ?? 0),
            'demeritApplied' => (bool) ($v['demerit_applied'] ?? false),
            'enforcementAction' => $v['enforcement_action'] ?? 'LTMS Alert Only',
            'impoundLocation' => $v['impound_location'] ?? '',
            'impoundReceiptNo' => $v['impound_receipt_no'] ?? '',
            'municipality' => $v['municipality'], 'location' => $v['location'], 'at' => $v['occurred_at'],
            'contestDueDate' => $v['contest_due_date'] ?? '',
            'settlementDueDate' => $v['settlement_due_date'] ?? '',
            'workingDaysLeft' => $workingDaysLeft,
            'isOverdue' => $isOverdue,
            'hpgClearanceStatus' => $v['hpg_clearance_status'] ?? 'Not Required',
            'hpgClearanceRef' => $v['hpg_clearance_ref'] ?? '',
            'status' => $v['status'],
            'orNumber' => $v['or_number'] ?? '', 'orDate' => $v['or_date'] ?? '',
            'collectingOffice' => $v['collecting_office'] ?? '',
            'amountPaid' => $v['amount_paid'] !== null ? (float) $v['amount_paid'] : null,
            'resolutionRef' => $v['resolution_ref'] ?? '',
            'remarks' => $v['remarks'],
            'history' => $byViolation[$v['id']] ?? [],
            'contests' => $contestsByViolation[$v['id']] ?? [],
        ];
    }, $rows);
}

function ownershipRequestsList(string $where = '1=1', array $parameters = []): array
{
    $rows = query('SELECT r.*, o.full_name AS owner_name, rev.full_name AS reviewer_name FROM ownership_requests r JOIN users o ON o.id=r.owner_id LEFT JOIN users rev ON rev.id=r.reviewed_by WHERE ' . $where . ' ORDER BY r.id DESC', $parameters)->fetchAll();
    return array_map(static fn(array $r): array => [
        'id' => (int) $r['id'],
        'ownerId' => (int) $r['owner_id'],
        'ownerName' => $r['owner_name'],
        'requestType' => $r['request_type'] ?? 'Initial Claim',
        'vehicleId' => $r['vehicle_id'] === null ? null : (int) $r['vehicle_id'],
        'plate' => $r['plate'],
        'mv' => $r['mv_file'],
        'vehicleType' => $r['vehicle_type'],
        'makeModel' => $r['make_model'],
        'deedOfSaleDate' => $r['deed_of_sale_date'] ?? '',
        'deedOfSaleRef' => $r['deed_of_sale_ref'] ?? '',
        'hpgMvccNo' => $r['hpg_mvcc_no'] ?? '',
        'buyerName' => $r['buyer_name'] ?? '',
        'buyerContact' => $r['buyer_contact'] ?? '',
        'reviewNote' => $r['review_note'] ?? '',
        'reviewedBy' => $r['reviewer_name'] ?? '',
        'reviewedAt' => $r['reviewed_at'] ?? '',
        'status' => $r['status'],
        'created' => $r['created_at'],
    ], $rows);
}

function demeritSummaryForViolations(array $violations, array $cfg): array
{
    $applied = 0;
    $pending = 0;
    $overdueCount = 0;
    foreach ($violations as $v) {
        if ($v['status'] === 'Dismissed') {
            continue;
        }
        $pts = (int) ($v['demeritPoints'] ?? 0);
        if (!empty($v['demeritApplied']) || !empty($v['isOverdue'])) {
            $applied += $pts;
        } elseif ($v['status'] !== 'Settled') {
            $pending += $pts;
        }
        if (!empty($v['isOverdue'])) {
            $overdueCount++;
        }
    }
    $susp = (int) ($cfg['demeritSuspensionThreshold'] ?? 10);
    $rev = (int) ($cfg['demeritRevocationThreshold'] ?? 40);
    $standing = 'Clean';
    if ($applied >= $rev) {
        $standing = 'Revocation Risk';
    } elseif ($applied >= $susp) {
        $standing = 'Suspension Risk';
    } elseif ($applied >= 3) {
        $standing = 'Reorientation Required';
    } elseif ($applied >= 1) {
        $standing = 'Points Recorded';
    }
    return [
        'appliedPoints' => $applied,
        'pendingPoints' => $pending,
        'overdueCount' => $overdueCount,
        'standing' => $standing,
        'suspensionThreshold' => $susp,
        'revocationThreshold' => $rev,
    ];
}

function permissions(): array
{
    $result = [];
    foreach (query('SELECT p.*, r.group_key, r.allowed FROM permissions p JOIN role_permissions r ON r.permission_key=p.permission_key ORDER BY p.permission_key')->fetchAll() as $entry) {
        $key = $entry['permission_key'];
        if (!isset($result[$key])) {
            $result[$key] = ['key' => $key, 'label' => $entry['label'], 'desc' => $entry['description'], 'admin' => false, 'lto' => false, 'lto_sup' => false, 'pnp' => false, 'owner' => false];
        }
        $result[$key][$entry['group_key']] = (bool) $entry['allowed'];
    }
    return array_values($result);
}

function verifiedOwner(int $ownerId): array
{
    $owner = userRow($ownerId, true);
    if (!$owner || $owner['role'] !== 'owner' || $owner['verification'] !== 'Verified' || $owner['status'] !== 'Active') {
        throw new ApiError(422, 'Choose an active, verified vehicle owner.', ['ownerId' => 'Choose an active, verified owner.']);
    }
    return $owner;
}

function loginRateLimit(string $identifier): void
{
    $limit = settings()['maxAttempts'];
    $count = row("SELECT COUNT(*) AS total FROM auth_attempts WHERE purpose='login' AND successful=0 AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE) AND (ip_address=? OR identifier_hash=?)", [requestIp(), hash('sha256', strtolower($identifier))]);
    if ((int) $count['total'] >= $limit) {
        header('Retry-After: 900');
        throw new ApiError(429, 'Too many sign-in attempts. Try again in 15 minutes.');
    }
}

function authAttempt(string $purpose, string $identifier, bool $successful = false): int
{
    query('INSERT INTO auth_attempts (purpose, ip_address, identifier_hash, successful) VALUES (?,?,?,?)', [$purpose, requestIp(), hash('sha256', strtolower($identifier)), $successful ? 1 : 0]);
    return (int) database()->lastInsertId();
}

function reserveAuthAttempt(string $purpose, string $identifier): int
{
    $cfg = require dirname(__DIR__) . '/config/database.php';
    $names = ['ehuli_auth_' . substr(hash('sha256', $cfg['name'] . ':' . $purpose . ':ip:' . requestIp()), 0, 40)];
    if ($purpose === 'login') {
        $names[] = 'ehuli_auth_' . substr(hash('sha256', $cfg['name'] . ':identifier:' . strtolower($identifier)), 0, 40);
    }
    sort($names);
    $locked = [];
    try {
        foreach ($names as $name) {
            $lock = row('SELECT GET_LOCK(?,5) AS acquired', [$name]);
            if (!$lock || (int) $lock['acquired'] !== 1) {
                throw new ApiError(429, 'Authentication is busy. Please try again shortly.');
            }
            $locked[] = $name;
        }
        if ($purpose === 'login') {
            loginRateLimit($identifier);
        } else {
            $count = row("SELECT COUNT(*) AS total FROM auth_attempts WHERE purpose='register' AND ip_address=? AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)", [requestIp()]);
            if ((int) $count['total'] >= 10) {
                header('Retry-After: 3600');
                throw new ApiError(429, 'Too many registration attempts. Please try again later.');
            }
        }
        return authAttempt($purpose, $identifier);
    } finally {
        foreach (array_reverse($locked) as $name) {
            query('SELECT RELEASE_LOCK(?)', [$name]);
        }
    }
}
