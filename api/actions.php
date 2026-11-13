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
    transaction(static function () use ($name, $email, $username, $phone, $password, $license, $badge, $group, $position, $municipality, $claim, $idCheck): void {
        assertIdentifiers([$username, $email, $license, $badge]);
        query('INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,license_number,badge_id,position,municipality) VALUES (?,?,?,?,?,?,\'Pending\',?,?,?,?)', [$username, $email, password_hash($password, PASSWORD_DEFAULT), $name, $phone, $group, $license, $badge, $position, $municipality]);
        $id = (int) database()->lastInsertId();
        if ($idCheck !== null) {
            query('UPDATE users SET id_check=? WHERE id=?', [json_encode($idCheck, JSON_THROW_ON_ERROR), $id]);
            audit($id, 'ID_CHECK', 'users', 'Online document check: ' . $idCheck['status'] . '; license record: ' . $idCheck['registryStatus'] . '. Administrator approval required.');
        }
        if ($claim) {
            query('INSERT INTO ownership_requests (owner_id,plate,mv_file,vehicle_type,make_model) VALUES (?,?,?,?,?)', [$id, $claim['plate'], $claim['mv'], $claim['type'], $claim['makeModel']]);
        }
        audit($id, 'REGISTER', 'users', 'Registration submitted for administrator review.');
    });
    unset($_SESSION['identity_check']);
    return ['message' => 'Registration submitted. An administrator must review and approve your account before you can sign in. Vehicle ownership is verified separately.'];
}

function actionBootstrap(array $user): array
{
    $data = ['user' => publicUser($user), 'users' => [], 'vehicles' => [], 'violations' => [], 'types' => [], 'audit' => [], 'ownershipRequests' => [], 'permissions' => permissions(), 'settings' => settings(), 'municipalities' => array_column(query('SELECT name FROM municipalities ORDER BY name')->fetchAll(), 'name')];
    if ($user['role'] === 'admin') {
        $data['users'] = array_map('publicUser', query('SELECT u.*,g.role,g.agency FROM users u JOIN role_groups g ON g.group_key=u.group_key ORDER BY u.id DESC')->fetchAll());
        $data['vehicles'] = vehicles();
        $data['violations'] = violations();
        $data['types'] = violationTypes();
        $data['ownershipRequests'] = array_map(static fn(array $r): array => ['id' => (int) $r['id'], 'ownerId' => (int) $r['owner_id'], 'plate' => $r['plate'], 'mv' => $r['mv_file'], 'vehicleType' => $r['vehicle_type'], 'makeModel' => $r['make_model'], 'status' => $r['status'], 'created' => $r['created_at']], query('SELECT * FROM ownership_requests ORDER BY id DESC')->fetchAll());
        $data['audit'] = array_map(static fn(array $a): array => ['id' => (int) $a['id'], 'userId' => $a['user_id'] === null ? null : (int) $a['user_id'], 'userName' => $a['full_name'] ?? 'System', 'at' => $a['created_at'], 'action' => $a['action'], 'table' => $a['target_table'], 'desc' => $a['description'], 'ip' => $a['ip_address']], query('SELECT a.*,u.full_name FROM audit_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 5000')->fetchAll());
    } elseif ($user['role'] === 'personnel') {
        $data['users'] = [publicUser($user)];
        $access = can($user, 'create_violation') || can($user, 'search_vehicle') || can($user, 'update_status') || can($user, 'view_reports');
        if ($access) {
            $data['violations'] = violations('v.agency=?', [$user['agency']]);
            $data['vehicles'] = vehicles('EXISTS (SELECT 1 FROM violations record WHERE record.vehicle_id=v.id AND record.agency=?)', [$user['agency']]);
            $data['types'] = violationTypes("status='Active' OR id IN (SELECT type_id FROM violations WHERE agency=?)", [$user['agency']]);
        }
    } elseif ($user['verification'] === 'Verified' && can($user, 'view_own')) {
        $data['users'] = [publicUser($user)];
        $data['vehicles'] = vehicles('v.owner_id=?', [$user['id']]);
        $data['violations'] = violations('EXISTS (SELECT 1 FROM vehicles owned WHERE owned.id=v.vehicle_id AND owned.owner_id=?)', [$user['id']]);
        $data['types'] = violationTypes('id IN (SELECT record.type_id FROM violations record JOIN vehicles owned ON owned.id=record.vehicle_id WHERE owned.owner_id=?)', [$user['id']]);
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
    $savedId = transaction(static function () use ($actor, $input, $id, $name, $username, $email, $phone, $role, $group, $status, $password): int {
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
        if ($existing) {
            $license = array_key_exists('license', $input) ? $license : ($existing['license_number'] ?? '');
            $badge = array_key_exists('badgeId', $input) ? $badge : ($existing['badge_id'] ?? '');
            if ($existing['agency'] !== row('SELECT agency FROM role_groups WHERE group_key=?', [$group])['agency'] && row('SELECT id FROM violations WHERE recorded_by=? LIMIT 1', [$id])) {
                throw new ApiError(422, 'The agency of an account with recorded violations cannot be changed.');
            }
        }
        assertIdentifiers([$username, $email, $license, $badge], $id ?? 0);
        if (!$id) {
            query('INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,license_number,badge_id,verification) VALUES (?,?,?,?,?,?,?,?,?,?)', [$username, $email, password_hash($password, PASSWORD_DEFAULT), $name, $phone, $group, $status, $license ?: null, $badge ?: null, $role === 'owner' ? 'Pending' : 'Verified']);
            $id = (int) database()->lastInsertId();
            audit((int) $actor['id'], 'CREATE_USER', 'users', 'Created account ' . $username . '.');
        } else {
            $invalidate = $group !== $existing['group_key'] || $status !== $existing['status'] || $password !== null;
            query('UPDATE users SET username=?,email=?,full_name=?,phone=?,group_key=?,status=?,license_number=?,badge_id=?,auth_version=auth_version+? WHERE id=?', [$username, $email, $name, $phone, $group, $status, $license ?: null, $badge ?: null, $invalidate ? 1 : 0, $id]);
            if (isset($existing['id_check']) && ($name !== $existing['full_name'] || $license !== ($existing['license_number'] ?? ''))) {
                query('UPDATE users SET id_check=NULL WHERE id=?', [$id]);
                audit((int) $actor['id'], 'ID_CHECK_CLEARED', 'users', 'Identity details changed; the earlier document check no longer applies.');
            }
            if ($password !== null) {
                query('UPDATE users SET password_hash=? WHERE id=?', [password_hash($password, PASSWORD_DEFAULT), $id]);
            }
            audit((int) $actor['id'], 'UPDATE_USER', 'users', 'Updated account ' . $username . '.');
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
        query("UPDATE ownership_requests SET status='Reviewed' WHERE owner_id=?", [$id]);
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
    $savedId = transaction(static function () use ($actor, $input, $id, $plate, $plateKey, $mv, $mvKey, $conduction, $conductionKey, $type, $make, $model, $color, $reg, $expiry, $regOwner, $ownerId): int {
        $existing = $id ? row('SELECT * FROM vehicles WHERE id=? FOR UPDATE', [$id]) : null;
        if ($id && !$existing) {
            throw new ApiError(404, 'The vehicle was not found.');
        }
        if ($existing && !array_key_exists('ownerId', $input)) {
            $ownerId = $existing['owner_id'] === null ? null : (int) $existing['owner_id'];
        }
        if ($ownerId !== null) {
            verifiedOwner($ownerId);
        }
        $values = [$plate ?: null, $plateKey, $mv ?: null, $mvKey, $conduction ?: null, $conductionKey, $type, $make, $model, $color, $reg, $expiry, $ownerId, $regOwner];
        if ($id) {
            query('UPDATE vehicles SET plate=?,plate_key=?,mv_file=?,mv_key=?,conduction=?,conduction_key=?,vehicle_type=?,make=?,model=?,color=?,registration_status=?,registration_expiry=?,owner_id=?,registered_owner=? WHERE id=?', [...$values, $id]);
        } else {
            query('INSERT INTO vehicles (plate,plate_key,mv_file,mv_key,conduction,conduction_key,vehicle_type,make,model,color,registration_status,registration_expiry,owner_id,registered_owner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', $values);
            $id = (int) database()->lastInsertId();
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
    transaction(static function () use ($actor, $id, $ownerId): void {
        $vehicle = row('SELECT * FROM vehicles WHERE id=? FOR UPDATE', [$id]);
        if (!$vehicle) {
            throw new ApiError(404, 'The vehicle was not found.');
        }
        $owner = $ownerId !== null ? verifiedOwner($ownerId) : null;
        $old = $vehicle['owner_id'] !== null ? userRow((int) $vehicle['owner_id']) : null;
        // Preserve the registered owner name when removing a portal access link.
        $registeredOwner = $vehicle['registered_owner'] ?: ($old['full_name'] ?? '');
        query('UPDATE vehicles SET owner_id=?,registered_owner=? WHERE id=?', [$ownerId, $registeredOwner, $id]);
        audit((int) $actor['id'], 'LINK_VEHICLE', 'vehicles', ($owner ? 'Linked vehicle to verified owner ' . $owner['username'] : 'Removed vehicle ownership account link') . ' (vehicle ID ' . $id . ').');
    });
    return ['message' => $ownerId === null ? 'Vehicle unlinked.' : 'Vehicle linked to verified owner.'];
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
    $penalty = textField($input, 'penalty', 160);
    $status = enumField($input, 'status', ['Active', 'Inactive'], 'Active');
    $note = textField($input, 'note', 5000);
    $docs = $input['docs'] ?? [];
    if (!is_array($docs) || !array_is_list($docs) || count($docs) > 30) {
        throw new ApiError(422, 'Provide a list of up to 30 required documents.');
    }
    $docs = array_values(array_filter(array_map(static fn($doc): string => textField(['document' => $doc], 'document', 255), $docs), static fn($value): bool => $value !== ''));
    $savedId = transaction(static function () use ($actor, $id, $code, $name, $penalty, $status, $note, $docs): int {
        if ($id && !row('SELECT id FROM violation_types WHERE id=? FOR UPDATE', [$id])) {
            throw new ApiError(404, 'The category was not found.');
        }
        $values = [$code, $name, $penalty, $status, $note, json_encode($docs, JSON_THROW_ON_ERROR)];
        if ($id) {
            query('UPDATE violation_types SET code=?,name=?,penalty=?,status=?,note=?,documents=? WHERE id=?', [...$values, $id]);
        } else {
            query('INSERT INTO violation_types (code,name,penalty,status,note,documents) VALUES (?,?,?,?,?,?)', $values);
            $id = (int) database()->lastInsertId();
        }
        audit((int) $actor['id'], 'UPDATE_CATEGORY', 'violation_types', 'Saved violation category ' . $code . '.');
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
    $timeout = integerField($input, 'sessionTimeout', 5, 120);
    $attempts = integerField($input, 'maxAttempts', 3, 10);
    $minimum = integerField($input, 'minPassword', 10, 72);
    $retention = integerField($input, 'retention', 30, 3650);
    transaction(static function () use ($actor, $timeout, $attempts, $minimum, $retention): void {
        query('UPDATE system_settings SET session_timeout=?,max_attempts=?,min_password=?,retention_days=? WHERE id=1', [$timeout, $attempts, $minimum, $retention]);
        audit((int) $actor['id'], 'UPDATE_SETTINGS', 'system_settings', 'Updated account security and audit retention settings.');
    });
    return ['settings' => settings(), 'message' => 'Settings saved. Retention is applied by the maintenance command.'];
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
    $id = transaction(static function () use ($actor, $vehicleId, $typeId, $municipality, $location, $at, $remarks): int {
        if (!row('SELECT id FROM vehicles WHERE id=? FOR UPDATE', [$vehicleId])) {
            throw new ApiError(422, 'Select a registered vehicle.', ['vehicleId' => 'The vehicle was not found.']);
        }
        if (!row("SELECT id FROM violation_types WHERE id=? AND status='Active' FOR UPDATE", [$typeId])) {
            throw new ApiError(422, 'Choose an active violation category.', ['typeId' => 'Choose an active category.']);
        }
        query('INSERT INTO violations (vehicle_id,type_id,recorded_by,agency,municipality,location,occurred_at,remarks) VALUES (?,?,?,?,?,?,?,?)', [$vehicleId, $typeId, $actor['id'], $actor['agency'], $municipality, $location, $at, $remarks]);
        $id = (int) database()->lastInsertId();
        $citation = 'EH-' . date('Y') . '-' . str_pad((string) $id, 7, '0', STR_PAD_LEFT);
        query('UPDATE violations SET citation=? WHERE id=?', [$citation, $id]);
        query("INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,'Pending',?,?)", [$id, $actor['id'], 'Violation recorded.']);
        audit((int) $actor['id'], 'CREATE_VIOLATION', 'violations', 'Recorded citation ' . $citation . '.');
        return $id;
    });
    return ['violation' => violations('v.id=?', [$id])[0], 'message' => 'Violation recorded.'];
}

function actionViolationStatus(array $actor, array $input): array
{
    requireRole($actor, ['personnel']);
    requirePermission($actor, 'update_status');
    $id = integerField($input, 'id');
    $status = enumField($input, 'status', ['Pending', 'Under Review', 'Settled', 'Forwarded']);
    $note = textField($input, 'note', 5000, true);
    $emailId = transaction(static function () use ($actor, $id, $status, $note): ?int {
        $violation = row('SELECT * FROM violations WHERE id=? AND agency=? FOR UPDATE', [$id, $actor['agency']]);
        if (!$violation) {
            throw new ApiError(404, 'The citation was not found in your agency records.');
        }
        if ($status === $violation['status']) {
            throw new ApiError(422, 'Choose a different case status.');
        }
        $transitions = ['Pending' => ['Under Review', 'Settled', 'Forwarded'], 'Under Review' => ['Pending', 'Settled', 'Forwarded'], 'Forwarded' => ['Under Review', 'Settled'], 'Settled' => ['Under Review']];
        if (!in_array($status, $transitions[$violation['status']], true)) {
            throw new ApiError(422, 'That status transition is not allowed. Reopen a settled case as Under Review before making further changes.');
        }
        query('UPDATE violations SET status=? WHERE id=?', [$status, $id]);
        query('INSERT INTO violation_history (violation_id,status,changed_by,note) VALUES (?,?,?,?)', [$id, $status, $actor['id'], $note]);
        $historyId = (int) database()->lastInsertId();
        $emailId = $status === 'Settled' ? queueResolutionEmail($id, $historyId) : null;
        audit((int) $actor['id'], 'UPDATE_STATUS', 'violations', 'Changed ' . $violation['citation'] . ' from ' . $violation['status'] . ' to ' . $status . '.');
        return $emailId;
    });
    if ($emailId) {
        // SMTP is outside the case transaction: failure never rolls back a case.
        try { deliverQueuedEmails(1, $emailId); }
        catch (Throwable $error) { error_log('[eHuli mail] Email delivery deferred for outbox ID ' . $emailId); }
    }
    $notification = $status === 'Settled' ? ($emailId ? row('SELECT status FROM email_outbox WHERE id=?', [$emailId])['status'] : 'Skipped') : null;
    return ['violation' => violations('v.id=?', [$id])[0], 'message' => 'Case status updated.', 'notification' => $notification];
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
    foreach ($matches as &$vehicle) {
        $vehicle['violations'] = violations('v.vehicle_id=? AND v.agency=?', [$vehicle['id'], $actor['agency']]);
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
    $where = ['v.agency=?'];
    $parameters = [$actor['agency']];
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
    return ['violations' => $records, 'vehicles' => $vehicleIds ? vehicles('v.id IN (' . implode(',', array_fill(0, count($vehicleIds), '?')) . ')', $vehicleIds) : [], 'types' => violationTypes("status='Active' OR id IN (SELECT type_id FROM violations WHERE agency=?)", [$actor['agency']])];
}
