<?php
declare(strict_types=1);
require_once __DIR__ . '/mail.php';
require_once __DIR__ . '/identity.php';

function assertIdentifiers(array $identifiers, int $except = 0): void
{
    // All identifier writers take this transaction lock. Per-column UNIQUE keys
    // alone cannot prevent one account's username matching another's email.
    if (!database()->inTransaction()) {
        throw new LogicException('Identifier checks require a transaction.');
    }
    row('SELECT id FROM system_settings WHERE id=1 FOR UPDATE');
    foreach (array_filter($identifiers, static fn($value): bool => is_string($value) && $value !== '') as $value) {
        if (row('SELECT id FROM users WHERE id<>? AND (username=? OR email=? OR license_number=? OR badge_id=?) LIMIT 1 FOR UPDATE', [$except, $value, $value, $value, $value])) {
            throw new ApiError(409, 'An account already uses one of the supplied account identifiers.');
        }
    }
}

function assertDeputation(?string $deputationNo, int $except = 0): void
{
    if ($deputationNo === null || $deputationNo === '') {
        return;
    }
    if (row('SELECT id FROM users WHERE id<>? AND deputation_no=? LIMIT 1 FOR UPDATE', [$except, $deputationNo])) {
        throw new ApiError(409, 'Another personnel account already uses that LTO Deputation number.', ['deputationNo' => 'This deputation number is already assigned.']);
    }
}

function recordOwnershipHistory(int $vehicleId, ?int $ownerId, string $registeredOwner, int $actorId, string $reason, string $deedRef = '', string $hpgMvcc = ''): void
{
    query('UPDATE vehicle_ownership_history SET ended_at=NOW() WHERE vehicle_id=? AND ended_at IS NULL', [$vehicleId]);
    if ($ownerId !== null || $registeredOwner !== '') {
        query('INSERT INTO vehicle_ownership_history (vehicle_id,owner_id,registered_owner,transfer_reason,deed_of_sale_ref,hpg_mvcc_no,recorded_by) VALUES (?,?,?,?,?,?,?)', [$vehicleId, $ownerId, $registeredOwner, $reason, $deedRef, $hpgMvcc, $actorId]);
    }
}

function actionSession(): array
{
    $user = currentUser(false);
    // A missing schema is reported to the frontend with a setup error, not a fake login.
    $admin = row("SELECT u.id FROM users u JOIN role_groups g ON g.group_key=u.group_key WHERE g.role='admin' LIMIT 1");
    return ['user' => $user ? publicUser($user) : null, 'csrfToken' => $_SESSION['csrf_token'], 'setupRequired' => !$admin, 'settings' => ['minPassword' => settings()['minPassword']], 'identityVerification' => identityPublicConfig()];
}

function actionLogin(array $input): array
{
    $identifier = textField($input, 'identifier', 190, true);
    $role = enumField($input, 'role', ['admin', 'personnel', 'owner']);
    $agency = $role === 'personnel' ? enumField($input, 'agency', ['LTO', 'PNP']) : null;
    $password = $input['password'] ?? '';
    if (!is_string($password) || strlen($password) > 1024) {
        throw new ApiError(422, 'Enter your password.');
    }
    $attemptId = reserveAuthAttempt('login', $identifier);
    $candidates = query('SELECT u.*, g.role, g.agency FROM users u JOIN role_groups g ON g.group_key=u.group_key WHERE (u.username=? OR u.email=? OR u.license_number=? OR u.badge_id=?) LIMIT 2', [$identifier, $identifier, $identifier, $identifier])->fetchAll();
    $user = count($candidates) === 1 ? $candidates[0] : null;
    // Constant-cost fallback prevents an unknown identifier from skipping password hashing.
    $hash = $user['password_hash'] ?? '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
    $valid = password_verify($password, $hash);
    if (!$user || !$valid || $user['role'] !== $role || ($agency !== null && $user['agency'] !== $agency) || $user['status'] !== 'Active') {
        audit(null, 'LOGIN_FAILED', 'users', 'An unsuccessful sign-in attempt was recorded.');
        throw new ApiError(401, 'Unable to sign in. Check your credentials, account type, agency, and approval status.');
    }
    transaction(static function () use (&$user, $password, $identifier, $role, $agency, $attemptId): void {
        $user = userRow((int) $user['id'], true);
        if (!$user || $user['status'] !== 'Active' || $user['role'] !== $role || ($agency !== null && $user['agency'] !== $agency) || !password_verify($password, $user['password_hash'])) {
            throw new ApiError(401, 'Your account is not available for sign-in.');
        }
        if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
            query('UPDATE users SET password_hash=? WHERE id=?', [password_hash($password, PASSWORD_DEFAULT), $user['id']]);
        }
        query('UPDATE users SET last_login=NOW() WHERE id=?', [$user['id']]);
        query('UPDATE auth_attempts SET successful=1 WHERE id=?', [$attemptId]);
        audit((int) $user['id'], 'LOGIN', 'users', 'Account signed in.');
    });
    resetSession();
    $_SESSION['user_id'] = (int) $user['id'];
    $_SESSION['auth_version'] = (int) $user['auth_version'];
    $_SESSION['last_activity'] = time();
    return ['user' => publicUser(userRow((int) $user['id'])), 'csrfToken' => $_SESSION['csrf_token']];
}

function actionLogout(): array
{
    $user = currentUser(false);
    if ($user) {
        audit((int) $user['id'], 'LOGOUT', 'users', 'Account signed out.');
    }
    resetSession();
    return ['message' => 'You have been signed out.', 'csrfToken' => $_SESSION['csrf_token']];
}

function actionRegister(array $input): array
{
    reserveAuthAttempt('register', 'registration');
    $role = enumField($input, 'role', ['personnel', 'owner']);
    $name = textField($input, 'name', 150, true);
    $email = emailField($input);
    // Email remains a login identifier even when it exceeds the username width
    // or contains characters that cannot be used in an editable username.
    $defaultUsername = preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_.@+\-]{2,79}$/D', $email)
        ? $email : 'account_' . bin2hex(random_bytes(12));
    $username = isset($input['username']) && $input['username'] !== '' ? usernameField($input) : $defaultUsername;
    $phone = phoneField($input);
    if ($phone === '') {
        throw new ApiError(422, 'Enter your contact number.', ['phone' => 'This field is required.']);
    }
    $password = passwordField($input);
    $license = $role === 'owner' ? strtoupper(textField($input, 'license', 40, true)) : null;
    $badge = $role === 'personnel' ? strtoupper(textField($input, 'badgeId', 64, true)) : null;
    $agency = $role === 'personnel' ? enumField($input, 'agency', ['LTO', 'PNP']) : '';
    $group = $role === 'owner' ? 'owner' : strtolower($agency);
    $position = $role === 'personnel' ? textField($input, 'position', 120, true) : '';
    $pnpUnit = $role === 'personnel' ? textField($input, 'pnpUnit', 120) : '';
    $deputationNo = $role === 'personnel' && $agency === 'PNP' ? strtoupper(textField($input, 'deputationNo', 64)) : '';
    $deputationExpiry = $role === 'personnel' && $agency === 'PNP' && $deputationNo !== '' ? dateField($input, 'deputationExpiry') : null;
    $municipality = $role === 'personnel' ? municipalityField($input) : null;
    $claim = null;
    if ($role === 'owner') {
        $claim = [
            'plate' => strtoupper(textField($input, 'plate', 32, true)), 'mv' => strtoupper(textField($input, 'mv', 64, true)),
            'type' => textField($input, 'vehicleType', 50, true), 'makeModel' => textField($input, 'makeModel', 180, true),
        ];
        if (!normalizedIdentifier($claim['plate']) || !normalizedIdentifier($claim['mv'])) {
            throw new ApiError(422, 'Enter valid vehicle identifiers.');
        }
    }
    $idCheck = identityRegistrationReceipt($input, $role, $name, $license);
    transaction(static function () use ($name, $email, $username, $phone, $password, $license, $badge, $deputationNo, $deputationExpiry, $group, $position, $pnpUnit, $municipality, $claim, $idCheck): void {
        assertIdentifiers([$username, $email, $license, $badge]);
        assertDeputation($deputationNo ?: null);
        query('INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,license_number,badge_id,deputation_no,deputation_expiry,position,pnp_unit,municipality) VALUES (?,?,?,?,?,?,\'Pending\',?,?,?,?,?,?,?)', [$username, $email, password_hash($password, PASSWORD_DEFAULT), $name, $phone, $group, $license, $badge, $deputationNo ?: null, $deputationExpiry, $position, $pnpUnit, $municipality]);
        $id = (int) database()->lastInsertId();
        if ($idCheck !== null) {
            query('UPDATE users SET id_check=? WHERE id=?', [json_encode($idCheck, JSON_THROW_ON_ERROR), $id]);
            audit($id, 'ID_CHECK', 'users', 'Online document check: ' . $idCheck['status'] . '; license record: ' . $idCheck['registryStatus'] . '. Administrator approval required.');
        }
        if ($claim) {
            query("INSERT INTO ownership_requests (owner_id,request_type,plate,mv_file,vehicle_type,make_model) VALUES (?,'Initial Claim',?,?,?,?)", [$id, $claim['plate'], $claim['mv'], $claim['type'], $claim['makeModel']]);
        }
        audit($id, 'REGISTER', 'users', 'Registration submitted for administrator review.');
    });
    unset($_SESSION['identity_check']);
    return ['message' => 'Registration submitted. An administrator must review and approve your account before you can sign in. Vehicle ownership is verified separately.'];
}

function actionBootstrap(array $user): array
{
    $cfg = settings();
    $data = [
        'user' => publicUser($user), 'users' => [], 'vehicles' => [], 'violations' => [], 'types' => [],
        'audit' => [], 'ownershipRequests' => [], 'myVehicleRequests' => [], 'holidays' => holidaysList(),
        'demeritSummary' => null, 'permissions' => permissions(), 'settings' => $cfg,
        'municipalities' => array_column(query('SELECT name FROM municipalities ORDER BY name')->fetchAll(), 'name'),
    ];
    if ($user['role'] === 'admin') {
        $data['users'] = array_map('publicUser', query('SELECT u.*,g.role,g.agency FROM users u JOIN role_groups g ON g.group_key=u.group_key ORDER BY u.id DESC')->fetchAll());
        $data['vehicles'] = vehicles();
        $data['violations'] = violations();
        $data['types'] = violationTypes();
        $data['ownershipRequests'] = ownershipRequestsList();
        $data['audit'] = array_map(static fn(array $a): array => ['id' => (int) $a['id'], 'userId' => $a['user_id'] === null ? null : (int) $a['user_id'], 'userName' => $a['full_name'] ?? 'System', 'at' => $a['created_at'], 'action' => $a['action'], 'table' => $a['target_table'], 'desc' => $a['description'], 'ip' => $a['ip_address']], query('SELECT a.*,u.full_name FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 5000')->fetchAll());
    } elseif ($user['role'] === 'personnel') {
        $data['users'] = [publicUser($user)];
        $access = can($user, 'create_violation') || can($user, 'search_vehicle') || can($user, 'update_status') || can($user, 'view_reports');
        if ($access) {
            $data['violations'] = violations('(v.agency=? OR v.handled_by_agency=?)', [$user['agency'], $user['agency']]);
            $data['vehicles'] = vehicles('EXISTS (SELECT 1 FROM violations record WHERE record.vehicle_id=v.id AND (record.agency=? OR record.handled_by_agency=?))', [$user['agency'], $user['agency']]);
            $data['types'] = violationTypes("status='Active' OR id IN (SELECT type_id FROM violations WHERE agency=? OR handled_by_agency=?)", [$user['agency'], $user['agency']]);
        }
    } elseif ($user['verification'] === 'Verified' && can($user, 'view_own')) {
        $data['users'] = [publicUser($user)];
        $data['vehicles'] = vehicles('v.owner_id=?', [$user['id']]);
        $data['violations'] = violations('EXISTS (SELECT 1 FROM vehicles owned WHERE owned.id=v.vehicle_id AND owned.owner_id=?)', [$user['id']]);
        $data['types'] = violationTypes('id IN (SELECT record.type_id FROM violations record JOIN vehicles owned ON owned.id=record.vehicle_id WHERE owned.owner_id=?)', [$user['id']]);
        $data['myVehicleRequests'] = ownershipRequestsList('r.owner_id=?', [$user['id']]);
        $data['demeritSummary'] = demeritSummaryForViolations($data['violations'], $cfg);
    }
    return $data;
}

function actionProfile(array $user, array $input): array
{
    $email = emailField($input);
    $phone = phoneField($input);
    transaction(static function () use ($user, $email, $phone): void {
        assertIdentifiers([$email], (int) $user['id']);
        query('UPDATE users SET email=?,phone=? WHERE id=?', [$email, $phone, $user['id']]);
        audit((int) $user['id'], 'UPDATE_PROFILE', 'users', 'Contact details updated.');
    });
    return ['user' => publicUser(userRow((int) $user['id'])), 'message' => 'Contact details updated.'];
}

function actionPassword(array $user, array $input): array
{
    $current = $input['currentPassword'] ?? '';
    $next = passwordField($input, 'newPassword');
    $confirm = $input['confirmPassword'] ?? '';
    if (!is_string($current) || !password_verify($current, $user['password_hash'])) {
        throw new ApiError(422, 'Your current password is incorrect.', ['currentPassword' => 'The current password is incorrect.']);
    }
    if ($next !== $confirm) {
        throw new ApiError(422, 'The new passwords do not match.', ['confirmPassword' => 'Passwords must match.']);
    }
    if (password_verify($next, $user['password_hash'])) {
        throw new ApiError(422, 'Choose a password different from your current password.', ['newPassword' => 'Choose a different password.']);
    }
    $version = transaction(static function () use ($user, $current, $next): int {
        $fresh = userRow((int) $user['id'], true);
        if (!password_verify($current, $fresh['password_hash'])) {
            throw new ApiError(409, 'Your password changed. Sign in again before continuing.');
        }
        query('UPDATE users SET password_hash=?,auth_version=auth_version+1 WHERE id=?', [password_hash($next, PASSWORD_DEFAULT), $user['id']]);
        audit((int) $user['id'], 'CHANGE_PASSWORD', 'users', 'Password changed; other sessions invalidated.');
        return (int) $fresh['auth_version'] + 1;
    });
    session_regenerate_id(true);
    $_SESSION['auth_version'] = $version;
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return ['message' => 'Password updated. Other sessions have been signed out.', 'csrfToken' => $_SESSION['csrf_token']];
}

function actionUserSave(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'manage_users');
    $id = isset($input['id']) && $input['id'] !== '' ? integerField($input, 'id') : null;
    $name = textField($input, 'name', 150, true);
    $username = usernameField($input);
    $email = emailField($input);
    $phone = phoneField($input);
    $role = enumField($input, 'role', ['admin', 'personnel', 'owner']);
    $group = textField($input, 'group', 20, true);
    $groupRow = row('SELECT * FROM role_groups WHERE group_key=?', [$group]);
    if (!$groupRow || $groupRow['role'] !== $role) {
        throw new ApiError(422, 'The permission group does not match the account type.', ['group' => 'Choose a matching role group.']);
    }
    $status = enumField($input, 'status', ['Active', 'Inactive', 'Suspended', 'Pending'], 'Active');
    $password = !$id || !empty($input['password']) ? passwordField($input) : null;
    $savedId = transaction(static function () use ($actor, $input, $id, $name, $username, $email, $phone, $role, $group, $groupRow, $status, $password): int {
        // Serialize administrator changes so concurrent requests cannot remove the last administrator.
        $admins = query("SELECT u.id FROM users u JOIN role_groups g ON g.group_key=u.group_key WHERE g.role='admin' AND u.status='Active' FOR UPDATE")->fetchAll();
        $existing = $id ? userRow($id, true) : null;
        if ($id && !$existing) {
            throw new ApiError(404, 'The account was not found.');
        }
        if ($id === (int) $actor['id'] && ($status !== 'Active' || $group !== 'admin')) {
            throw new ApiError(422, 'You cannot deactivate or change the role of your own administrator account.');
        }
        if ($existing && $existing['role'] === 'admin' && $existing['status'] === 'Active' && ($status !== 'Active' || $group !== 'admin') && count($admins) <= 1) {
            throw new ApiError(422, 'At least one active administrator is required.');
        }
        if ($existing && $existing['role'] !== $role) {
            throw new ApiError(422, 'An existing account type cannot be changed. Create a separate account for a different account type.');
        }
        $license = $role === 'owner' ? strtoupper(textField($input, 'license', 40)) : '';
        $badge = $role === 'personnel' ? strtoupper(textField($input, 'badgeId', 64)) : '';
        $deputationNo = $role === 'personnel' ? strtoupper(textField($input, 'deputationNo', 64)) : '';
        $deputationExpiry = $role === 'personnel' ? dateField($input, 'deputationExpiry') : null;
        $pnpUnit = $role === 'personnel' ? textField($input, 'pnpUnit', 120) : '';
        if ($existing) {
            $license = array_key_exists('license', $input) ? $license : ($existing['license_number'] ?? '');
            $badge = array_key_exists('badgeId', $input) ? $badge : ($existing['badge_id'] ?? '');
            $deputationNo = array_key_exists('deputationNo', $input) ? $deputationNo : ($existing['deputation_no'] ?? '');
            $deputationExpiry = array_key_exists('deputationExpiry', $input) ? $deputationExpiry : ($existing['deputation_expiry'] ?? null);
            $pnpUnit = array_key_exists('pnpUnit', $input) ? $pnpUnit : ($existing['pnp_unit'] ?? '');
            if ($existing['agency'] !== $groupRow['agency'] && row('SELECT id FROM violations WHERE recorded_by=? LIMIT 1', [$id])) {
                throw new ApiError(422, 'The agency of an account with recorded violations cannot be changed.');
            }
        }
        if ($role !== 'personnel') {
            $deputationNo = '';
            $deputationExpiry = null;
            $pnpUnit = '';
        } elseif ($deputationNo === '') {
            $deputationExpiry = null;
        }
        assertIdentifiers([$username, $email, $license, $badge], $id ?? 0);
        assertDeputation($deputationNo ?: null, $id ?? 0);
        if (!$id) {
            query('INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,license_number,badge_id,deputation_no,deputation_expiry,pnp_unit,verification) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [$username, $email, password_hash($password, PASSWORD_DEFAULT), $name, $phone, $group, $status, $license ?: null, $badge ?: null, $deputationNo ?: null, $deputationExpiry, $pnpUnit, $role === 'owner' ? 'Pending' : 'Verified']);
            $id = (int) database()->lastInsertId();
            audit((int) $actor['id'], 'CREATE_USER', 'users', 'Created account ' . $username . '.');
        } else {
            $invalidate = $group !== $existing['group_key'] || $status !== $existing['status'] || $password !== null;
            query('UPDATE users SET username=?,email=?,full_name=?,phone=?,group_key=?,status=?,license_number=?,badge_id=?,deputation_no=?,deputation_expiry=?,pnp_unit=?,auth_version=auth_version+? WHERE id=?', [$username, $email, $name, $phone, $group, $status, $license ?: null, $badge ?: null, $deputationNo ?: null, $deputationExpiry, $pnpUnit, $invalidate ? 1 : 0, $id]);
            if (isset($existing['id_check']) && ($name !== $existing['full_name'] || $license !== ($existing['license_number'] ?? ''))) {
                query('UPDATE users SET id_check=NULL WHERE id=?', [$id]);
                audit((int) $actor['id'], 'ID_CHECK_CLEARED', 'users', 'Identity details changed; the earlier document check no longer applies.');
            }
            if ($password !== null) {
                query('UPDATE users SET password_hash=? WHERE id=?', [password_hash($password, PASSWORD_DEFAULT), $id]);
            }
            audit((int) $actor['id'], 'UPDATE_USER', 'users', 'Updated account ' . $username . ($deputationNo !== '' ? ' (Deputation ' . $deputationNo . ')' : '') . '.');
        }
        return $id;
    });
    if ($savedId === (int) $actor['id']) {
        $_SESSION['auth_version'] = (int) userRow($savedId)['auth_version'];
    }
    return ['user' => publicUser(userRow($savedId)), 'message' => $id ? 'Account updated.' : 'Account created.'];
}

function actionOwnerVerify(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'verify_owners');
    $id = integerField($input, 'id');
    transaction(static function () use ($actor, $id): void {
        $owner = userRow($id, true);
        if (!$owner || $owner['role'] !== 'owner') {
            throw new ApiError(404, 'The owner account was not found.');
        }
        if (in_array($owner['status'], ['Suspended', 'Inactive'], true)) {
            throw new ApiError(422, 'Activate this account before verifying ownership.');
        }
        if ($owner['verification'] === 'Verified') {
            throw new ApiError(409, 'This owner is already verified.');
        }
        query("UPDATE users SET verification='Verified',status='Active',auth_version=auth_version+1 WHERE id=?", [$id]);
        query("UPDATE ownership_requests SET status='Reviewed',reviewed_by=?,reviewed_at=NOW() WHERE owner_id=? AND request_type='Initial Claim' AND status='Pending'", [$actor['id'], $id]);
        audit((int) $actor['id'], 'VERIFY_OWNER', 'users', 'Verified owner ' . $owner['username'] . '. Vehicle links remain a separate action.');
    });
    return ['message' => 'Owner verified and account activated. Link vehicles only after confirming ownership.'];
}

function actionVehicleSave(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'verify_owners');
    $id = isset($input['id']) && $input['id'] !== '' ? integerField($input, 'id') : null;
    $plate = strtoupper(textField($input, 'plate', 32));
    $mv = strtoupper(textField($input, 'mv', 64));
    $conduction = strtoupper(textField($input, 'conduction', 40));
    $plateKey = normalizedIdentifier($plate) ?: null;
    $mvKey = normalizedIdentifier($mv) ?: null;
    $conductionKey = normalizedIdentifier($conduction) ?: null;
    if (!$plateKey && !$mvKey && !$conductionKey) {
        throw new ApiError(422, 'Enter at least one valid plate, MV file number, or conduction sticker.');
    }
    foreach ([[$plate, $plateKey], [$mv, $mvKey], [$conduction, $conductionKey]] as [$value, $key]) {
        if ($value !== '' && !$key) {
            throw new ApiError(422, 'Vehicle identifiers must include letters or numbers.');
        }
    }
    $type = textField($input, 'type', 50, true);
    $make = textField($input, 'make', 80, true);
    $model = textField($input, 'model', 100, true);
    $color = textField($input, 'color', 40);
    $reg = enumField($input, 'reg', ['Active', 'Expired', 'Conduction'], 'Active');
    $expiry = dateField($input, 'regExpiry');
    $regOwner = textField($input, 'regOwner', 150);
    $ownerId = isset($input['ownerId']) && $input['ownerId'] !== '' ? integerField($input, 'ownerId') : null;
    $overrideOpenAlarms = !empty($input['overrideOpenAlarms']);
    $overrideReason = textField($input, 'overrideReason', 200);
    $deedRef = textField($input, 'deedOfSaleRef', 80);
    $hpgMvcc = strtoupper(textField($input, 'hpgMvccNo', 64));
    $savedId = transaction(static function () use ($actor, $input, $id, $plate, $plateKey, $mv, $mvKey, $conduction, $conductionKey, $type, $make, $model, $color, $reg, $expiry, $regOwner, $ownerId, $overrideOpenAlarms, $overrideReason, $deedRef, $hpgMvcc): int {
        $existing = $id ? row('SELECT * FROM vehicles WHERE id=? FOR UPDATE', [$id]) : null;
        if ($id && !$existing) {
            throw new ApiError(404, 'The vehicle was not found.');
        }
        if ($existing && !array_key_exists('ownerId', $input)) {
            $ownerId = $existing['owner_id'] === null ? null : (int) $existing['owner_id'];
        }
        $owner = $ownerId !== null ? verifiedOwner($ownerId) : null;
        $oldOwnerId = $existing && $existing['owner_id'] !== null ? (int) $existing['owner_id'] : null;
        if ($existing && $oldOwnerId !== null && $ownerId !== null && $oldOwnerId !== $ownerId) {
            $openAlarms = (int) row("SELECT COUNT(*) AS total FROM violations WHERE vehicle_id=? AND status NOT IN ('Settled','Dismissed')", [$id])['total'];
            if ($openAlarms > 0 && (!$overrideOpenAlarms || $overrideReason === '')) {
                throw new ApiError(409, "This vehicle has {$openAlarms} unsettled citation alarm(s). Settle all open citations before transferring ownership, or supply an authorized override reason.", ['overrideReason' => 'Enter an administrative override reason to transfer a vehicle with unsettled alarms.']);
            }
        }
        $effectiveRegOwner = $regOwner !== '' ? $regOwner : ($owner ? $owner['full_name'] : '');
        $values = [$plate ?: null, $plateKey, $mv ?: null, $mvKey, $conduction ?: null, $conductionKey, $type, $make, $model, $color, $reg, $expiry, $ownerId, $effectiveRegOwner];
        if ($id) {
            query('UPDATE vehicles SET plate=?,plate_key=?,mv_file=?,mv_key=?,conduction=?,conduction_key=?,vehicle_type=?,make=?,model=?,color=?,registration_status=?,registration_expiry=?,owner_id=?,registered_owner=? WHERE id=?', [...$values, $id]);
            if ($oldOwnerId !== $ownerId) {
                $reason = $ownerId === null ? 'Owner portal link removed' : ($oldOwnerId === null ? 'Verified owner linked' : ($overrideReason !== '' ? 'Transfer of ownership (Override: ' . $overrideReason . ')' : 'Transfer of ownership'));
                recordOwnershipHistory($id, $ownerId, $effectiveRegOwner, (int) $actor['id'], $reason, $deedRef, $hpgMvcc);
            }
        } else {
            query('INSERT INTO vehicles (plate,plate_key,mv_file,mv_key,conduction,conduction_key,vehicle_type,make,model,color,registration_status,registration_expiry,owner_id,registered_owner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', $values);
            $id = (int) database()->lastInsertId();
            if ($ownerId !== null || $effectiveRegOwner !== '') {
                recordOwnershipHistory($id, $ownerId, $effectiveRegOwner, (int) $actor['id'], 'Initial vehicle registration record', $deedRef, $hpgMvcc);
            }
        }
        audit((int) $actor['id'], $existing ? 'UPDATE_VEHICLE' : 'CREATE_VEHICLE', 'vehicles', ($existing ? 'Updated' : 'Created') . ' vehicle ' . ($plate ?: $mv ?: $conduction) . '.');
        return $id;
    });
    return ['vehicle' => vehicles('v.id=?', [$savedId])[0], 'message' => 'Vehicle saved.'];
}

function actionVehicleLink(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'verify_owners');
    $id = integerField($input, 'vehicleId');
    if (!array_key_exists('ownerId', $input)) {
        throw new ApiError(422, 'Choose an owner, or explicitly select no owner to unlink.');
    }
    $ownerId = $input['ownerId'] === null ? null : integerField($input, 'ownerId');
    $transferReason = textField($input, 'transferReason', 200);
    $deedRef = textField($input, 'deedOfSaleRef', 80);
    $hpgMvcc = strtoupper(textField($input, 'hpgMvccNo', 64));
    $overrideOpenAlarms = !empty($input['overrideOpenAlarms']);
    $overrideReason = textField($input, 'overrideReason', 200);
    transaction(static function () use ($actor, $id, $ownerId, $transferReason, $deedRef, $hpgMvcc, $overrideOpenAlarms, $overrideReason): void {
        $vehicle = row('SELECT * FROM vehicles WHERE id=? FOR UPDATE', [$id]);
        if (!$vehicle) {
            throw new ApiError(404, 'The vehicle was not found.');
        }
        $owner = $ownerId !== null ? verifiedOwner($ownerId) : null;
        $oldId = $vehicle['owner_id'] !== null ? (int) $vehicle['owner_id'] : null;
        $old = $oldId !== null ? userRow($oldId) : null;
        // Unsettled Alarm Gate on transfer between two verified owners (LTO / PNP-HPG transfer rules).
        if ($oldId !== null && $ownerId !== null && $oldId !== $ownerId) {
            $openAlarms = (int) row("SELECT COUNT(*) AS total FROM violations WHERE vehicle_id=? AND status NOT IN ('Settled','Dismissed')", [$id])['total'];
            if ($openAlarms > 0 && (!$overrideOpenAlarms || $overrideReason === '')) {
                throw new ApiError(409, "Transfer blocked: this vehicle has {$openAlarms} unsettled citation alarm(s). Settle all open citations first or provide an administrative override reason.", ['overrideReason' => 'Enter an override reason to proceed despite unsettled alarms.']);
            }
        }
        // Preserve the registered owner name when removing a portal access link; update it on transfer to a new verified owner.
        if ($ownerId === null) {
            $registeredOwner = $vehicle['registered_owner'] ?: ($old['full_name'] ?? '');
        } elseif ($oldId !== null && $oldId !== $ownerId) {
            $registeredOwner = $owner['full_name'];
        } else {
            $registeredOwner = $vehicle['registered_owner'] ?: $owner['full_name'];
        }
        query('UPDATE vehicles SET owner_id=?,registered_owner=? WHERE id=?', [$ownerId, $registeredOwner, $id]);
        if ($oldId !== $ownerId) {
            $reason = $transferReason !== ''
                ? $transferReason
                : ($ownerId === null ? 'Portal access unlinked by administrator' : ($oldId === null ? 'Verified owner linked' : 'Transfer of ownership'));
            if ($overrideOpenAlarms && $overrideReason !== '') {
                $reason .= ' (Alarm Override: ' . $overrideReason . ')';
            }
            recordOwnershipHistory($id, $ownerId, $registeredOwner, (int) $actor['id'], substr($reason, 0, 200), $deedRef, $hpgMvcc);
        }
        audit((int) $actor['id'], 'LINK_VEHICLE', 'vehicles', ($owner ? 'Linked vehicle to verified owner ' . $owner['username'] : 'Removed vehicle ownership account link') . ' (vehicle ID ' . $id . ')' . ($hpgMvcc !== '' ? ' [HPG MVCC: ' . $hpgMvcc . ']' : '') . '.');
    });
    return ['message' => $ownerId === null ? 'Vehicle unlinked.' : 'Vehicle linked to verified owner.'];
}

function actionVehicleRequestSubmit(array $actor, array $input): array
{
    requireRole($actor, ['owner']);
    requirePermission($actor, 'view_own');
    if ($actor['verification'] !== 'Verified') {
        throw new ApiError(403, 'Your owner account must be verified before submitting vehicle requests.');
    }
    $requestType = enumField($input, 'requestType', ['Additional Vehicle', 'Sale / Transfer Report']);
    $vehicleId = null;
    $plate = '';
    $mv = '';
    $vehicleType = '';
    $makeModel = '';
    $deedDate = dateField($input, 'deedOfSaleDate');
    if ($deedDate !== null && $deedDate > date('Y-m-d')) {
        throw new ApiError(422, 'The Deed of Sale date cannot be in the future.', ['deedOfSaleDate' => 'Choose a date on or before today.']);
    }
    $deedRef = textField($input, 'deedOfSaleRef', 80);
    $hpgMvcc = strtoupper(textField($input, 'hpgMvccNo', 64));
    $buyerName = textField($input, 'buyerName', 150);
    $buyerContact = textField($input, 'buyerContact', 80);

    if ($requestType === 'Additional Vehicle') {
        $plate = strtoupper(textField($input, 'plate', 32, true));
        $mv = strtoupper(textField($input, 'mv', 64, true));
        $vehicleType = textField($input, 'vehicleType', 50, true);
        $makeModel = textField($input, 'makeModel', 180, true);
        if (!normalizedIdentifier($plate) || !normalizedIdentifier($mv)) {
            throw new ApiError(422, 'Enter valid plate and MV file identifiers.');
        }
    } else {
        $vehicleId = integerField($input, 'vehicleId');
        $deedDate = dateField($input, 'deedOfSaleDate', true);
        if ($deedDate > date('Y-m-d')) {
            throw new ApiError(422, 'The Deed of Sale date cannot be in the future.', ['deedOfSaleDate' => 'Choose a date on or before today.']);
        }
        $deedRef = textField($input, 'deedOfSaleRef', 80, true);
        $buyerName = textField($input, 'buyerName', 150, true);
    }

    $reqId = transaction(static function () use ($actor, $requestType, &$vehicleId, &$plate, &$mv, &$vehicleType, &$makeModel, $deedDate, $deedRef, $hpgMvcc, $buyerName, $buyerContact): int {
        if ($requestType === 'Sale / Transfer Report') {
            $car = row('SELECT * FROM vehicles WHERE id=? AND owner_id=? FOR UPDATE', [$vehicleId, $actor['id']]);
            if (!$car) {
                throw new ApiError(404, 'That vehicle is not linked to your verified account.');
            }
            if (row("SELECT id FROM ownership_requests WHERE owner_id=? AND vehicle_id=? AND request_type='Sale / Transfer Report' AND status='Pending' LIMIT 1", [$actor['id'], $vehicleId])) {
                throw new ApiError(409, 'A pending sale / transfer report already exists for this vehicle.');
            }
            $plate = $car['plate'] ?: ($car['conduction'] ?: '');
            $mv = $car['mv_file'] ?: '';
            $vehicleType = $car['vehicle_type'];
            $makeModel = trim($car['make'] . ' ' . $car['model']);
        }
        query('INSERT INTO ownership_requests (owner_id,request_type,vehicle_id,plate,mv_file,vehicle_type,make_model,deed_of_sale_date,deed_of_sale_ref,hpg_mvcc_no,buyer_name,buyer_contact,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,\'Pending\')', [
            $actor['id'], $requestType, $vehicleId, $plate, $mv, $vehicleType, $makeModel, $deedDate, $deedRef, $hpgMvcc, $buyerName, $buyerContact,
        ]);
        $reqId = (int) database()->lastInsertId();
        audit((int) $actor['id'], 'SUBMIT_VEHICLE_REQUEST', 'ownership_requests', "Submitted {$requestType} for {$plate} ({$mv}).");
        return $reqId;
    });
    return ['request' => ownershipRequestsList('r.id=?', [$reqId])[0], 'message' => $requestType === 'Sale / Transfer Report' ? 'Sale / transfer report submitted for administrator review. Remember to complete LTO reporting within 5 working days (RA 12209).' : 'Additional vehicle ownership claim submitted for administrator verification.'];
}

function actionVehicleRequestReview(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'verify_owners');
    $requestId = integerField($input, 'id');
    $decision = enumField($input, 'decision', ['Approved', 'Rejected']);
    $reviewNote = textField($input, 'reviewNote', 500, true);
    $unlinkOnSale = !empty($input['unlinkOnSale']);

    transaction(static function () use ($actor, $requestId, $decision, $reviewNote, $unlinkOnSale): void {
        $req = row('SELECT * FROM ownership_requests WHERE id=? FOR UPDATE', [$requestId]);
        if (!$req) {
            throw new ApiError(404, 'The vehicle request was not found.');
        }
        if ($req['status'] !== 'Pending') {
            throw new ApiError(409, 'This vehicle request has already been processed.');
        }
        query('UPDATE ownership_requests SET status=?,review_note=?,reviewed_by=?,reviewed_at=NOW() WHERE id=?', [$decision, $reviewNote, $actor['id'], $requestId]);
        if ($decision === 'Approved' && $req['request_type'] === 'Sale / Transfer Report' && $unlinkOnSale && $req['vehicle_id'] !== null) {
            $car = row('SELECT * FROM vehicles WHERE id=? FOR UPDATE', [$req['vehicle_id']]);
            if ($car && (int) ($car['owner_id'] ?? 0) === (int) $req['owner_id']) {
                $newRegOwner = $req['buyer_name'] !== '' ? $req['buyer_name'] : $car['registered_owner'];
                query('UPDATE vehicles SET owner_id=NULL,registered_owner=? WHERE id=?', [$newRegOwner, $car['id']]);
                recordOwnershipHistory((int) $car['id'], null, $newRegOwner, (int) $actor['id'], 'Approved Sale / Transfer Report (RA 12209)', $req['deed_of_sale_ref'], $req['hpg_mvcc_no']);
            }
        }
        audit((int) $actor['id'], 'REVIEW_VEHICLE_REQUEST', 'ownership_requests', "{$decision} {$req['request_type']} request #{$requestId} for {$req['plate']}.");
    });
    return ['request' => ownershipRequestsList('r.id=?', [$requestId])[0], 'message' => "Vehicle request marked {$decision}."];
}

function actionTypeSave(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    $id = isset($input['id']) && $input['id'] !== '' ? integerField($input, 'id') : null;
    $code = strtoupper(textField($input, 'code', 20, true));
    if (!preg_match('/^[A-Z0-9][A-Z0-9_-]*$/D', $code)) {
        throw new ApiError(422, 'Use letters, numbers, hyphens, and underscores for a category code.');
    }
    $name = textField($input, 'name', 180, true);
    $severity = enumField($input, 'severity', ['Light', 'Less Grave', 'Grave'], 'Light');
    $defaultDemerits = match ($severity) { 'Grave' => 5, 'Less Grave' => 3, default => 1 };
    $demeritPoints = isset($input['demeritPoints']) && $input['demeritPoints'] !== '' ? integerField($input, 'demeritPoints', 0, 5) : $defaultDemerits;
    if (!in_array($demeritPoints, [0, 1, 3, 5], true)) {
        throw new ApiError(422, 'RA 10930 demerit points must be 0, 1 (Light), 3 (Less Grave), or 5 (Grave).', ['demeritPoints' => 'Choose 0, 1, 3, or 5 points.']);
    }
    $fineFirst = decimalField($input, 'fineFirst', 0.0, 9999999.99, false);
    $fineSecond = decimalField($input, 'fineSecond', 0.0, 9999999.99, false);
    $fineThird = decimalField($input, 'fineThird', 0.0, 9999999.99, false);
    $fineSubsequent = decimalField($input, 'fineSubsequent', 0.0, 9999999.99, false);
    $accessoryPenalty = textField($input, 'accessoryPenalty', 255);
    $legalBasis = textField($input, 'legalBasis', 120);
    $penalty = textField($input, 'penalty', 160);
    if ($penalty === '' && $fineFirst !== null) {
        $penalty = formatFineSummary($fineFirst, $fineSecond, $fineThird, $fineSubsequent, $legalBasis);
    }
    $status = enumField($input, 'status', ['Active', 'Inactive'], 'Active');
    $note = textField($input, 'note', 5000);
    $docs = $input['docs'] ?? [];
    if (!is_array($docs) || !array_is_list($docs) || count($docs) > 30) {
        throw new ApiError(422, 'Provide a list of up to 30 required documents.');
    }
    $docs = array_values(array_filter(array_map(static fn($doc): string => textField(['document' => $doc], 'document', 255), $docs), static fn($value): bool => $value !== ''));
    $savedId = transaction(static function () use ($actor, $id, $code, $name, $penalty, $severity, $demeritPoints, $fineFirst, $fineSecond, $fineThird, $fineSubsequent, $accessoryPenalty, $legalBasis, $status, $note, $docs): int {
        if ($id && !row('SELECT id FROM violation_types WHERE id=? FOR UPDATE', [$id])) {
            throw new ApiError(404, 'The category was not found.');
        }
        $values = [$code, $name, $penalty, $severity, $demeritPoints, $fineFirst, $fineSecond, $fineThird, $fineSubsequent, $accessoryPenalty, $legalBasis, $status, $note, json_encode($docs, JSON_THROW_ON_ERROR)];
        if ($id) {
            query('UPDATE violation_types SET code=?,name=?,penalty=?,severity=?,demerit_points=?,fine_first=?,fine_second=?,fine_third=?,fine_subsequent=?,accessory_penalty=?,legal_basis=?,status=?,note=?,documents=? WHERE id=?', [...$values, $id]);
        } else {
            query('INSERT INTO violation_types (code,name,penalty,severity,demerit_points,fine_first,fine_second,fine_third,fine_subsequent,accessory_penalty,legal_basis,status,note,documents) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', $values);
            $id = (int) database()->lastInsertId();
        }
        audit((int) $actor['id'], 'UPDATE_CATEGORY', 'violation_types', 'Saved violation category ' . $code . " ({$severity}, {$demeritPoints} demerit pts).");
        return $id;
    });
    return ['type' => violationTypes('id=?', [$savedId])[0], 'message' => 'Violation category saved.'];
}

function actionPermissionsSave(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'assign_roles');
    $submitted = $input['permissions'] ?? null;
    $current = permissions();
    if (!is_array($submitted) || !array_is_list($submitted) || count($submitted) !== count($current)) {
        throw new ApiError(422, 'Submit the complete permission matrix.');
    }
    $byKey = array_column($current, null, 'key');
    $seen = [];
    $allowedForPersonnel = ['create_violation', 'search_vehicle', 'update_status', 'view_reports'];
    foreach ($submitted as $entry) {
        if (!is_array($entry) || !isset($entry['key']) || !is_string($entry['key']) || !isset($byKey[$entry['key']]) || isset($seen[$entry['key']])) {
            throw new ApiError(422, 'The permission matrix contains an unknown or repeated permission.');
        }
        $key = $entry['key'];
        $seen[$key] = true;
        foreach (['admin', 'lto', 'lto_sup', 'pnp', 'owner'] as $group) {
            if (!array_key_exists($group, $entry) || !is_bool($entry[$group])) {
                throw new ApiError(422, 'Every permission must have a true or false value for each role group.');
            }
            if ($group === 'admin' && $entry[$group] !== $byKey[$key]['admin']) {
                throw new ApiError(422, 'Administrator permissions cannot be changed.');
            }
            if ($entry[$group] && (($group === 'owner' && $key !== 'view_own') || (in_array($group, ['lto', 'lto_sup', 'pnp'], true) && !in_array($key, $allowedForPersonnel, true)))) {
                throw new ApiError(422, 'That permission cannot be assigned to this account type.');
            }
        }
    }
    $submittedByKey = array_column($submitted, null, 'key');
    foreach (['lto', 'lto_sup', 'pnp'] as $group) {
        if ($submittedByKey['create_violation'][$group] && !$submittedByKey['search_vehicle'][$group]) {
            throw new ApiError(422, 'Recording violations also requires vehicle search permission.');
        }
    }
    transaction(static function () use ($actor, $submitted): void {
        foreach ($submitted as $entry) {
            foreach (['lto', 'lto_sup', 'pnp', 'owner'] as $group) {
                query('UPDATE role_permissions SET allowed=? WHERE group_key=? AND permission_key=?', [$entry[$group] ? 1 : 0, $group, $entry['key']]);
            }
        }
        audit((int) $actor['id'], 'ASSIGN_ROLE', 'role_permissions', 'Updated role permission settings.');
    });
    return ['permissions' => permissions(), 'message' => 'Role permissions saved.'];
}

function actionSettingsSave(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    $current = settings();
    $timeout = integerField($input, 'sessionTimeout', 5, 120);
    $attempts = integerField($input, 'maxAttempts', 3, 10);
    $minimum = integerField($input, 'minPassword', 10, 72);
    $retention = integerField($input, 'retention', 30, 3650);
    $ltoSettle = array_key_exists('ltoSettlementDays', $input) ? integerField($input, 'ltoSettlementDays', 5, 60) : $current['ltoSettlementDays'];
    $ltoContest = array_key_exists('ltoContestDays', $input) ? integerField($input, 'ltoContestDays', 3, 30) : $current['ltoContestDays'];
    $muniSettle = array_key_exists('municipalSettlementDays', $input) ? integerField($input, 'municipalSettlementDays', 3, 30) : $current['municipalSettlementDays'];
    $demeritSusp = array_key_exists('demeritSuspensionThreshold', $input) ? integerField($input, 'demeritSuspensionThreshold', 5, 40) : $current['demeritSuspensionThreshold'];
    $demeritRev = array_key_exists('demeritRevocationThreshold', $input) ? integerField($input, 'demeritRevocationThreshold', 10, 100) : $current['demeritRevocationThreshold'];
    if ($ltoContest > $ltoSettle) {
        throw new ApiError(422, 'The contest window cannot exceed the LTO settlement window.', ['ltoContestDays' => 'Must be less than or equal to LTO settlement days.']);
    }
    if ($demeritSusp >= $demeritRev) {
        throw new ApiError(422, 'The suspension threshold must be lower than the revocation threshold.', ['demeritSuspensionThreshold' => 'Must be lower than revocation threshold.']);
    }
    transaction(static function () use ($actor, $timeout, $attempts, $minimum, $retention, $ltoSettle, $ltoContest, $muniSettle, $demeritSusp, $demeritRev): void {
        query('UPDATE system_settings SET session_timeout=?,max_attempts=?,min_password=?,retention_days=?,lto_settlement_days=?,lto_contest_days=?,municipal_settlement_days=?,demerit_suspension_threshold=?,demerit_revocation_threshold=? WHERE id=1', [$timeout, $attempts, $minimum, $retention, $ltoSettle, $ltoContest, $muniSettle, $demeritSusp, $demeritRev]);
        audit((int) $actor['id'], 'UPDATE_SETTINGS', 'system_settings', 'Updated account security, regulatory deadlines, and demerit thresholds.');
    });
    return ['settings' => settings(), 'message' => 'Settings saved. Retention is applied by the maintenance command.'];
}

function actionHolidaySave(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    $date = dateField($input, 'date', true);
    $name = textField($input, 'name', 120, true);
    $scope = enumField($input, 'scope', ['National', 'Provincial'], 'National');
    transaction(static function () use ($actor, $date, $name, $scope): void {
        query('INSERT INTO holidays (holiday_date,name,scope) VALUES (?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),scope=VALUES(scope)', [$date, $name, $scope]);
        audit((int) $actor['id'], 'SAVE_HOLIDAY', 'holidays', "Configured {$scope} holiday {$date}: {$name}.");
    });
    return ['holidays' => holidaysList(), 'message' => 'Holiday saved.'];
}

function actionHolidayDelete(array $actor, array $input): array
{
    requireRole($actor, ['admin']);
    requirePermission($actor, 'system_settings');
    $date = dateField($input, 'date', true);
    transaction(static function () use ($actor, $date): void {
        if (!row('SELECT holiday_date FROM holidays WHERE holiday_date=? FOR UPDATE', [$date])) {
            throw new ApiError(404, 'The holiday entry was not found.');
        }
        query('DELETE FROM holidays WHERE holiday_date=?', [$date]);
        audit((int) $actor['id'], 'DELETE_HOLIDAY', 'holidays', "Removed holiday {$date}.");
    });
    return ['holidays' => holidaysList(), 'message' => 'Holiday removed.'];
}

function actionViolationCreate(array $actor, array $input): array
{
    requireRole($actor, ['personnel']);
    requirePermission($actor, 'create_violation');
    $vehicleId = integerField($input, 'vehicleId');
    $typeId = integerField($input, 'typeId');
    $municipality = municipalityField($input);
    $location = textField($input, 'location', 255, true);
    $at = occurrenceField($input);
    $remarks = textField($input, 'remarks', 5000);

    $isDeputized = isActivelyDeputized($actor);
    $defaultTicket = $actor['agency'] === 'LTO' ? 'e-TOP' : 'TCT';
    $ticketType = enumField($input, 'ticketType', ['TOP', 'e-TOP', 'TCT', 'OVR'], $defaultTicket);
    if ($actor['agency'] === 'PNP' && in_array($ticketType, ['TOP', 'e-TOP'], true) && !$isDeputized) {
        throw new ApiError(422, 'Only LTO personnel or actively LTO-deputized PNP/HPG officers may issue a TOP or e-TOP (RA 4136 Sec. 29/62).', ['ticketType' => 'Active LTO deputation is required to issue TOP or e-TOP.']);
    }
    if ($actor['agency'] === 'LTO' && in_array($ticketType, ['TCT', 'OVR'], true)) {
        throw new ApiError(422, 'LTO personnel issue TOP or e-TOP instruments rather than municipal ordinance tickets.', ['ticketType' => 'Choose TOP or e-TOP for LTO citations.']);
    }
    $handledByAgency = in_array($ticketType, ['TOP', 'e-TOP'], true) ? 'LTO' : 'PNP';
    $externalTicketNo = strtoupper(textField($input, 'externalTicketNo', 40));
    $driverName = textField($input, 'driverName', 150);
    $driverLicense = strtoupper(textField($input, 'driverLicense', 40));
    $licenseClass = enumField($input, 'licenseClassification', ['Non-Professional', 'Professional', 'Student Permit', 'Unlicensed', 'Not Specified'], 'Not Specified');
    $enforcementAction = enumField($input, 'enforcementAction', ['LTMS Alert Only', 'Vehicle Impounded', 'Plate Confiscated', 'License Confiscated - Statutory'], 'LTMS Alert Only');
    if ($enforcementAction === 'License Confiscated - Statutory' && !$isDeputized) {
        throw new ApiError(422, 'Non-deputized PNP/LGU enforcers cannot confiscate driver\'s licenses under RA 4136 Sec. 29 and DILG directives.', ['enforcementAction' => 'License confiscation is prohibited without active LTO deputation.']);
    }
    $impoundLocation = $enforcementAction === 'Vehicle Impounded' ? textField($input, 'impoundLocation', 180) : '';
    $impoundReceipt = $enforcementAction === 'Vehicle Impounded' ? strtoupper(textField($input, 'impoundReceiptNo', 64)) : '';
    $hpgRequired = !empty($input['hpgClearanceRequired']) || ($actor['agency'] === 'PNP' && $enforcementAction === 'Vehicle Impounded');
    $hpgClearanceStatus = $hpgRequired ? 'Pending' : 'Not Required';

    $cfg = settings();
    $holidays = holidayDateMap();
    $contestDue = addWorkingDays($at, $cfg['ltoContestDays'], $holidays);
    $settleDays = in_array($ticketType, ['TOP', 'e-TOP'], true) ? $cfg['ltoSettlementDays'] : $cfg['municipalSettlementDays'];
    $settlementDue = addWorkingDays($at, $settleDays, $holidays);

    $id = transaction(static function () use ($actor, $vehicleId, $typeId, $municipality, $location, $at, $remarks, $ticketType, $handledByAgency, $externalTicketNo, $driverName, $driverLicense, $licenseClass, $enforcementAction, $impoundLocation, $impoundReceipt, $contestDue, $settlementDue, $hpgClearanceStatus): int {
        $vehicle = row('SELECT v.*, u.full_name AS linked_owner_name FROM vehicles v LEFT JOIN users u ON u.id=v.owner_id WHERE v.id=? FOR UPDATE', [$vehicleId]);
        if (!$vehicle) {
            throw new ApiError(422, 'Select a registered vehicle.', ['vehicleId' => 'The vehicle was not found.']);
        }
        $typeRow = row("SELECT * FROM violation_types WHERE id=? AND status='Active' FOR UPDATE", [$typeId]);
        if (!$typeRow) {
            throw new ApiError(422, 'Choose an active violation category.', ['typeId' => 'Choose an active category.']);
        }
        if ($driverLicense !== '') {
            $priorCount = (int) row("SELECT COUNT(*) AS total FROM violations WHERE type_id=? AND status<>'Dismissed' AND (vehicle_id=? OR driver_license_no=?)", [$typeId, $vehicleId, $driverLicense])['total'];
        } else {
            $priorCount = (int) row("SELECT COUNT(*) AS total FROM violations WHERE type_id=? AND status<>'Dismissed' AND vehicle_id=?", [$typeId, $vehicleId])['total'];
        }
        $offenseCount = min(255, $priorCount + 1);
        $assessedFine = resolveTierFine($typeRow, $offenseCount);
        $demeritPoints = (int) ($typeRow['demerit_points'] ?? 1);
        $snapshotOwnerId = $vehicle['owner_id'] === null ? null : (int) $vehicle['owner_id'];
        $snapshotRegOwner = $vehicle['linked_owner_name'] ?: $vehicle['registered_owner'];

        query('INSERT INTO violations (vehicle_id,type_id,recorded_by,agency,handled_by_agency,ticket_type,external_ticket_no,driver_name,driver_license_no,license_classification,snapshot_owner_id,snapshot_registered_owner,offense_count,assessed_fine,demerit_points,demerit_applied,enforcement_action,impound_location,impound_receipt_no,municipality,location,occurred_at,contest_due_date,settlement_due_date,hpg_clearance_status,remarks) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?,?,?,?,?,?,?,?,?)', [
            $vehicleId, $typeId, $actor['id'], $actor['agency'], $handledByAgency, $ticketType, $externalTicketNo ?: null,
            $driverName, $driverLicense ?: null, $licenseClass, $snapshotOwnerId, $snapshotRegOwner, $offenseCount,
            $assessedFine, $demeritPoints, $enforcementAction, $impoundLocation, $impoundReceipt, $municipality,
            $location, $at, $contestDue, $settlementDue, $hpgClearanceStatus, $remarks,
        ]);
        $id = (int) database()->lastInsertId();
        $citation = 'EH-' . date('Y') . '-' . str_pad((string) $id, 7, '0', STR_PAD_LEFT);
        query('UPDATE violations SET citation=? WHERE id=?', [$citation, $id]);
        $initialNote = "Violation recorded ({$ticketType}" . ($externalTicketNo !== '' ? " #{$externalTicketNo}" : '') . "; {$enforcementAction}; settlement due {$settlementDue}).";
        if ($actor['agency'] === 'PNP' && $handledByAgency === 'LTO') {
            $initialNote .= ' Deputized PNP/HPG TOP routed to LTO LETAS for adjudication & settlement.';
        }
        query("INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,'Pending',?,?)", [$id, $actor['id'], $initialNote]);
        audit((int) $actor['id'], 'CREATE_VIOLATION', 'violations', "Recorded citation {$citation} ({$ticketType}, {$enforcementAction}).");
        return $id;
    });
    return ['violation' => violations('v.id=?', [$id])[0], 'message' => 'Violation recorded.'];
}

function actionViolationStatus(array $actor, array $input): array
{
    requireRole($actor, ['personnel']);
    requirePermission($actor, 'update_status');
    $id = integerField($input, 'id');
    $status = enumField($input, 'status', ['Pending', 'Under Review', 'Contested', 'Settled', 'Dismissed', 'Forwarded']);
    $note = textField($input, 'note', 5000, true);
    $orNumber = strtoupper(textField($input, 'orNumber', 64));
    $orDate = dateField($input, 'orDate');
    if ($orDate !== null && $orDate > date('Y-m-d')) {
        throw new ApiError(422, 'The Official Receipt date cannot be in the future.', ['orDate' => 'Choose a date on or before today.']);
    }
    $collectingOffice = textField($input, 'collectingOffice', 150);
    $amountPaid = decimalField($input, 'amountPaid', 0.0, 9999999.99, false);
    $resolutionRef = strtoupper(textField($input, 'resolutionRef', 80));
    $forwardToAgency = isset($input['forwardToAgency']) && $input['forwardToAgency'] !== '' ? enumField($input, 'forwardToAgency', ['LTO', 'PNP']) : null;

    $emailId = transaction(static function () use ($actor, $id, $status, $note, $orNumber, $orDate, $collectingOffice, $amountPaid, $resolutionRef, $forwardToAgency): ?int {
        $violation = row('SELECT * FROM violations WHERE id=? AND (agency=? OR handled_by_agency=?) FOR UPDATE', [$id, $actor['agency'], $actor['agency']]);
        if (!$violation) {
            throw new ApiError(404, 'The citation was not found in your agency records.');
        }
        if ($status === $violation['status']) {
            throw new ApiError(422, 'Choose a different case status.');
        }
        $transitions = [
            'Pending' => ['Under Review', 'Contested', 'Settled', 'Dismissed', 'Forwarded'],
            'Under Review' => ['Pending', 'Contested', 'Settled', 'Dismissed', 'Forwarded'],
            'Contested' => ['Under Review', 'Settled', 'Dismissed', 'Forwarded'],
            'Forwarded' => ['Under Review', 'Contested', 'Settled', 'Dismissed'],
            'Settled' => ['Under Review'],
            'Dismissed' => ['Under Review'],
        ];
        if (!in_array($status, $transitions[$violation['status']] ?? [], true)) {
            throw new ApiError(422, 'That status transition is not allowed. Reopen a settled or dismissed case as Under Review before making further changes.');
        }
        if ($status === 'Settled' && ($violation['hpg_clearance_status'] ?? 'Not Required') === 'Pending') {
            throw new ApiError(409, 'PNP-HPG clearance is still Pending for this vehicle/case. Record Antique PHPT clearance before marking Settled.');
        }

        $nextHandled = $violation['handled_by_agency'] ?? $violation['agency'];
        if ($status === 'Forwarded' && $forwardToAgency !== null) {
            $nextHandled = $forwardToAgency;
        }
        $demeritApplied = (int) ($violation['demerit_applied'] ?? 0);
        $nextOrNumber = $violation['or_number'];
        $nextOrDate = $violation['or_date'];
        $nextOffice = $violation['collecting_office'] ?? '';
        $nextAmount = $violation['amount_paid'];
        $nextResRef = $violation['resolution_ref'] ?? '';

        if ($status === 'Settled') {
            $demeritApplied = 1;
            if ($orNumber !== '') {
                $nextOrNumber = $orNumber;
            }
            if ($orDate !== null) {
                $nextOrDate = $orDate;
            }
            if ($collectingOffice !== '') {
                $nextOffice = $collectingOffice;
            }
            if ($amountPaid !== null) {
                $nextAmount = $amountPaid;
            }
        } elseif ($status === 'Dismissed') {
            $demeritApplied = 0;
            if ($resolutionRef !== '') {
                $nextResRef = $resolutionRef;
            }
            query("UPDATE contest_requests SET status='Granted',reviewed_by=?,resolution_note=?,resolution_ref=?,reviewed_at=NOW() WHERE violation_id=? AND status IN ('Submitted','Under Hearing')", [$actor['id'], $note, $nextResRef, $id]);
        } elseif ($status === 'Under Review' && in_array($violation['status'], ['Settled', 'Dismissed'], true)) {
            $demeritApplied = 0;
        }

        query('UPDATE violations SET status=?,handled_by_agency=?,demerit_applied=?,or_number=?,or_date=?,collecting_office=?,amount_paid=?,resolution_ref=? WHERE id=?', [
            $status, $nextHandled, $demeritApplied, $nextOrNumber, $nextOrDate, $nextOffice, $nextAmount, $nextResRef, $id,
        ]);

        $historyNote = $note;
        if ($status === 'Settled' && $orNumber !== '') {
            $historyNote .= " [OR #{$orNumber}" . ($collectingOffice !== '' ? " · {$collectingOffice}" : '') . ($amountPaid !== null ? ' · PHP ' . number_format((float) $amountPaid, 2) : '') . ']';
        } elseif ($status === 'Dismissed' && $resolutionRef !== '') {
            $historyNote .= " [Resolution #{$resolutionRef} — Exonerated, 0 demerit points]";
        } elseif ($status === 'Forwarded' && $forwardToAgency !== null && $forwardToAgency !== $violation['agency']) {
            $historyNote .= " [Endorsed to {$forwardToAgency} for adjudication & settlement]";
        }

        query('INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,?,?,?)', [$id, $status, $actor['id'], $historyNote]);
        $historyId = (int) database()->lastInsertId();
        $emailId = in_array($status, ['Settled', 'Dismissed'], true) ? queueResolutionEmail($id, $historyId) : null;
        audit((int) $actor['id'], 'UPDATE_STATUS', 'violations', 'Changed ' . $violation['citation'] . ' from ' . $violation['status'] . ' to ' . $status . '.');
        return $emailId;
    });
    if ($emailId) {
        // SMTP is outside the case transaction: failure never rolls back a case.
        try { deliverQueuedEmails(1, $emailId); }
        catch (Throwable $error) { error_log('[eHuli mail] Email delivery deferred for outbox ID ' . $emailId); }
    }
    $notification = in_array($status, ['Settled', 'Dismissed'], true) ? ($emailId ? row('SELECT status FROM email_outbox WHERE id=?', [$emailId])['status'] : 'Skipped') : null;
    return ['violation' => violations('v.id=?', [$id])[0], 'message' => 'Case status updated.', 'notification' => $notification];
}

function actionContestSubmit(array $actor, array $input): array
{
    requireRole($actor, ['owner']);
    requirePermission($actor, 'view_own');
    if ($actor['verification'] !== 'Verified') {
        throw new ApiError(403, 'Your account must be verified to file a contest.');
    }
    $violationId = integerField($input, 'violationId');
    $grounds = enumField($input, 'grounds', ['Mistaken Identity', 'Incorrect Plate / Vehicle', 'Invalid Signage / Enforcer Error', 'Already Registered / Valid Document', 'Vehicle Sold Prior to Apprehension', 'Other']);
    $statement = textField($input, 'statement', 2000, true);
    if (strlen($statement) < 10) {
        throw new ApiError(422, 'Provide a clear explanation of at least 10 characters supporting your contest.', ['statement' => 'Explain your grounds in at least 10 characters.']);
    }
    $evidenceSummary = textField($input, 'evidenceSummary', 500);

    transaction(static function () use ($actor, $violationId, $grounds, $statement, $evidenceSummary): void {
        $v = row('SELECT v.* FROM violations v JOIN vehicles c ON c.id=v.vehicle_id WHERE v.id=? AND c.owner_id=? FOR UPDATE', [$violationId, $actor['id']]);
        if (!$v) {
            throw new ApiError(404, 'The citation was not found among your verified linked vehicles.');
        }
        if (!in_array($v['status'], ['Pending', 'Under Review'], true)) {
            throw new ApiError(409, 'Only Pending or Under Review citations can be contested before payment.');
        }
        if (row("SELECT id FROM contest_requests WHERE violation_id=? AND status IN ('Submitted','Under Hearing') LIMIT 1", [$violationId])) {
            throw new ApiError(409, 'An active contest request is already open for this citation.');
        }
        query("INSERT INTO contest_requests (violation_id,owner_id,grounds,statement,evidence_summary,status,resolution_note) VALUES (?,?,?,?,?,'Submitted','')", [$violationId, $actor['id'], $grounds, $statement, $evidenceSummary]);
        query("UPDATE violations SET status='Contested' WHERE id=?", [$violationId]);
        $note = "Written contest filed by registered owner ({$grounds})." . ($evidenceSummary !== '' ? " Supporting reference: {$evidenceSummary}." : '');
        query("INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,'Contested',?,?)", [$violationId, $actor['id'], $note]);
        audit((int) $actor['id'], 'SUBMIT_CONTEST', 'contest_requests', "Submitted written contest for {$v['citation']} ({$grounds}).");
    });
    return ['violation' => violations('v.id=?', [$violationId])[0], 'message' => 'Contest submitted for adjudication. Do not pay the fine while adjudication is pending.'];
}

function actionContestReview(array $actor, array $input): array
{
    requireRole($actor, ['personnel']);
    requirePermission($actor, 'update_status');
    $contestId = integerField($input, 'contestId');
    $decision = enumField($input, 'decision', ['Under Hearing', 'Granted', 'Denied']);
    $resolutionNote = textField($input, 'resolutionNote', 2000, true);
    $resolutionRef = strtoupper(textField($input, 'resolutionRef', 80));

    [$violationId, $emailId] = transaction(static function () use ($actor, $contestId, $decision, $resolutionNote, $resolutionRef): array {
        $contest = row('SELECT * FROM contest_requests WHERE id=? FOR UPDATE', [$contestId]);
        if (!$contest) {
            throw new ApiError(404, 'The contest request was not found.');
        }
        $v = row('SELECT * FROM violations WHERE id=? AND (agency=? OR handled_by_agency=?) FOR UPDATE', [$contest['violation_id'], $actor['agency'], $actor['agency']]);
        if (!$v) {
            throw new ApiError(404, 'The contested citation is outside your agency handling scope.');
        }
        if (in_array($contest['status'], ['Granted', 'Denied'], true)) {
            throw new ApiError(409, 'This contest request has already been decided.');
        }
        query('UPDATE contest_requests SET status=?,reviewed_by=?,resolution_note=?,resolution_ref=?,reviewed_at=NOW() WHERE id=?', [$decision, $actor['id'], $resolutionNote, $resolutionRef, $contestId]);
        $emailId = null;
        if ($decision === 'Granted') {
            query("UPDATE violations SET status='Dismissed',demerit_applied=0,resolution_ref=? WHERE id=?", [$resolutionRef, $v['id']]);
            $hNote = "Contest GRANTED (Exonerated): {$resolutionNote}" . ($resolutionRef !== '' ? " [Resolution #{$resolutionRef}]" : '');
            query("INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,'Dismissed',?,?)", [$v['id'], $actor['id'], $hNote]);
            $historyId = (int) database()->lastInsertId();
            $emailId = queueResolutionEmail((int) $v['id'], $historyId);
        } elseif ($decision === 'Denied') {
            query("UPDATE violations SET status='Under Review',resolution_ref=? WHERE id=?", [$resolutionRef, $v['id']]);
            $hNote = "Contest DENIED (Affirmed — payable per schedule): {$resolutionNote}" . ($resolutionRef !== '' ? " [Resolution #{$resolutionRef}]" : '');
            query("INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,'Under Review',?,?)", [$v['id'], $actor['id'], $hNote]);
        } else {
            $hNote = "Contest scheduled / Under Hearing: {$resolutionNote}";
            query("INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,'Contested',?,?)", [$v['id'], $actor['id'], $hNote]);
        }
        audit((int) $actor['id'], 'REVIEW_CONTEST', 'contest_requests', "Marked contest #{$contestId} on {$v['citation']} as {$decision}.");
        return [(int) $v['id'], $emailId];
    });
    if ($emailId) {
        try { deliverQueuedEmails(1, $emailId); }
        catch (Throwable $error) { error_log('[eHuli mail] Email delivery deferred for outbox ID ' . $emailId); }
    }
    return ['violation' => violations('v.id=?', [$violationId])[0], 'message' => "Contest marked {$decision}."];
}

function actionHpgClearance(array $actor, array $input): array
{
    requireRole($actor, ['personnel', 'admin']);
    if ($actor['role'] === 'personnel' && $actor['agency'] !== 'PNP') {
        throw new ApiError(403, 'Only PNP / Highway Patrol personnel or administrators can update PNP-HPG clearance status.');
    }
    $violationId = integerField($input, 'violationId');
    $clearanceStatus = enumField($input, 'clearanceStatus', ['Pending', 'Cleared']);
    $clearanceRef = strtoupper(textField($input, 'clearanceRef', 64, $clearanceStatus === 'Cleared'));
    $note = textField($input, 'note', 1000, true);

    transaction(static function () use ($actor, $violationId, $clearanceStatus, $clearanceRef, $note): void {
        $v = row('SELECT * FROM violations WHERE id=? FOR UPDATE', [$violationId]);
        if (!$v || ($actor['role'] === 'personnel' && $v['agency'] !== 'PNP')) {
            throw new ApiError(404, 'The citation was not found in PNP records.');
        }
        query('UPDATE violations SET hpg_clearance_status=?,hpg_clearance_ref=? WHERE id=?', [$clearanceStatus, $clearanceRef, $violationId]);
        $hNote = "PNP-HPG Clearance {$clearanceStatus}" . ($clearanceRef !== '' ? " (Ref #{$clearanceRef})" : '') . ": {$note}";
        query('INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,?,?,?)', [$violationId, $v['status'], $actor['id'], $hNote]);
        audit((int) $actor['id'], 'HPG_CLEARANCE', 'violations', "Updated HPG clearance on {$v['citation']} to {$clearanceStatus}.");
    });
    return ['violation' => violations('v.id=?', [$violationId])[0], 'message' => "PNP-HPG clearance updated to {$clearanceStatus}."];
}

function actionVehicleSearch(array $actor, array $input): array
{
    requireRole($actor, ['personnel']);
    requirePermission($actor, 'search_vehicle');
    $q = normalizedIdentifier(textField($input, 'q', 64, true));
    $by = enumField($input, 'by', ['any', 'plate', 'mv', 'cs'], 'any');
    if (strlen($q) < 2) {
        throw new ApiError(422, 'Enter at least two letters or numbers to search.');
    }
    $column = ['plate' => 'plate_key', 'mv' => 'mv_key', 'cs' => 'conduction_key'];
    $conditions = $by === 'any' ? '(v.plate_key LIKE ? OR v.mv_key LIKE ? OR v.conduction_key LIKE ?)' : 'v.' . $column[$by] . ' LIKE ?';
    $parameters = array_fill(0, $by === 'any' ? 3 : 1, '%' . $q . '%');
    $matches = vehicles($conditions, $parameters);
    if (count($matches) > 100) {
        throw new ApiError(422, 'Too many vehicles match. Enter a more specific identifier.');
    }
    $cfg = settings();
    foreach ($matches as &$vehicle) {
        $vehicle['violations'] = violations('v.vehicle_id=? AND (v.agency=? OR v.handled_by_agency=?)', [$vehicle['id'], $actor['agency'], $actor['agency']]);
        $vehicle['demeritSummary'] = demeritSummaryForViolations($vehicle['violations'], $cfg);
    }
    unset($vehicle);
    audit((int) $actor['id'], 'SEARCH_VEHICLE', 'vehicles', 'Searched vehicle history using a ' . $by . ' identifier.');
    return $matches;
}

function actionReport(array $actor, array $input): array
{
    requireRole($actor, ['personnel']);
    requirePermission($actor, 'view_reports');
    $from = dateField($input, 'from');
    $to = dateField($input, 'to');
    if ($from && $to && $from > $to) {
        throw new ApiError(422, 'The end date must be on or after the start date.');
    }
    $where = ['(v.agency=? OR v.handled_by_agency=?)'];
    $parameters = [$actor['agency'], $actor['agency']];
    if ($from) {
        $where[] = 'v.occurred_at>=?'; $parameters[] = $from . ' 00:00:00';
    }
    if ($to) {
        $where[] = 'v.occurred_at<=?'; $parameters[] = $to . ' 23:59:59';
    }
    $type = textField($input, 'type', 20);
    if ($type !== '') {
        $where[] = 'v.type_id IN (SELECT id FROM violation_types WHERE code=?)'; $parameters[] = $type;
    }
    $municipality = municipalityField($input, false);
    if ($municipality) {
        $where[] = 'v.municipality=?'; $parameters[] = $municipality;
    }
    $records = violations(implode(' AND ', $where), $parameters);
    $vehicleIds = array_values(array_unique(array_column($records, 'vehicleId')));
    return ['violations' => $records, 'vehicles' => $vehicleIds ? vehicles('v.id IN (' . implode(',', array_fill(0, count($vehicleIds), '?')) . ')', $vehicleIds) : [], 'types' => violationTypes("status='Active' OR id IN (SELECT type_id FROM violations WHERE agency=? OR handled_by_agency=?)", [$actor['agency'], $actor['agency']])];
}
