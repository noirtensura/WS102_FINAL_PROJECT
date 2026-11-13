<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/lib.php';
require_once dirname(__DIR__) . '/api/actions.php';

// Add a separate fictional demonstration dataset to an existing installation.
// Passwords are generated locally and written only to ignored, web-blocked storage.
if (in_array('--help', $argv, true)) {
    echo "Usage: php scripts/seed-demo-accounts.php\n";
    echo "Adds 1 administrator, 1 PNP officer, 1 LTO officer, 3 verified drivers,\n";
    echo "6 vehicles, 18 citations and 6 sample categories. Existing records are preserved.\n";
    echo "Credentials: storage/demo-accounts-credentials.md (local only).\n";
    echo "Refuses existing identifiers or an existing credentials file; never resets passwords.\n";
    exit(0);
}
if (count($argv) !== 1) {
    fwrite(STDERR, "Unknown option. Use --help for usage.\n");
    exit(1);
}

$output = dirname(__DIR__) . '/storage/demo-accounts-credentials.md';
$handle = null;
$committed = false;
$lockName = null;
$exitCode = 0;
try {
    $cfg = require dirname(__DIR__) . '/config/database.php';
    $lockName = 'ehuli-demo-' . substr(hash('sha256', $cfg['name']), 0, 32);
    if ((int) row('SELECT GET_LOCK(?,10) AS acquired', [$lockName])['acquired'] !== 1) {
        throw new RuntimeException('Another demo-account setup is in progress.');
    }
    if (file_exists($output)) {
        throw new RuntimeException('The demo credentials file already exists. Existing accounts and passwords were preserved.');
    }
    $accounts = [
        ['username' => 'admin.demo', 'name' => 'Elisa Mae Navarro', 'group' => 'admin', 'portal' => 'Administrator', 'phone' => '09170001001', 'license' => null, 'badge' => null, 'position' => 'System Administrator', 'municipality' => 'San Jose de Buenavista', 'address' => '24 Sample Mabini Street, Brgy. San Pedro, San Jose de Buenavista, Antique'],
        ['username' => 'pnp.demo', 'name' => 'Adrian Paolo Mendoza', 'group' => 'pnp', 'portal' => 'Personnel / PNP', 'phone' => '09170001002', 'license' => null, 'badge' => 'PNP-ANT-2026-0147', 'position' => 'Police Staff Sergeant / Traffic Investigator', 'municipality' => 'Sibalom', 'address' => '18 Sample Rizal Street, Brgy. Poblacion, Sibalom, Antique'],
        ['username' => 'lto.demo', 'name' => 'Patricia Anne Dela Cruz', 'group' => 'lto', 'portal' => 'Personnel / LTO', 'phone' => '09170001003', 'license' => null, 'badge' => 'LTO-ANT-2026-0082', 'position' => 'Transportation Regulation Officer', 'municipality' => 'San Jose de Buenavista', 'address' => '36 Sample San Juan Street, Brgy. Atabay, San Jose de Buenavista, Antique'],
        ['username' => 'driver.miguel', 'name' => 'Miguel Antonio Ramos', 'group' => 'owner', 'portal' => 'Vehicle Owner (Driver)', 'phone' => '09170001004', 'license' => 'M06-23-914201', 'badge' => null, 'position' => '', 'municipality' => 'San Jose de Buenavista', 'address' => '12 Sample Narra Street, Brgy. San Pedro, San Jose de Buenavista, Antique'],
        ['username' => 'driver.angelica', 'name' => 'Angelica Marie Flores', 'group' => 'owner', 'portal' => 'Vehicle Owner (Driver)', 'phone' => '09170001005', 'license' => 'M06-24-914202', 'badge' => null, 'position' => '', 'municipality' => 'Sibalom', 'address' => '8 Sample Acacia Street, Brgy. Poblacion, Sibalom, Antique'],
        ['username' => 'driver.joshua', 'name' => 'Joshua Daniel Garcia', 'group' => 'owner', 'portal' => 'Vehicle Owner (Driver)', 'phone' => '09170001006', 'license' => 'M06-22-914203', 'badge' => null, 'position' => '', 'municipality' => 'Hamtic', 'address' => '45 Sample Sampaguita Street, Brgy. Poblacion, Hamtic, Antique'],
    ];
    $passwordLength = max(24, settings()['minPassword']);
    foreach ($accounts as &$account) {
        $account['email'] = $account['username'] . '@example.test';
        $account['password'] = substr('Eh9!' . bin2hex(random_bytes(36)), 0, $passwordLength);
        usernameField($account);
        emailField($account);
        passwordField($account);
        phoneField($account);
        municipalityField($account);
        $account['hash'] = password_hash($account['password'], PASSWORD_DEFAULT);
    }
    unset($account);
    $fleet = [
        ['owner' => 3, 'plate' => 'FDX-4821', 'mv' => '0601-00000942101', 'type' => 'Sedan', 'make' => 'Toyota', 'model' => 'Vios 1.3 E', 'color' => 'Silver', 'categories' => [0, 2, 3]],
        ['owner' => 3, 'plate' => 'KLM-7392', 'mv' => '0601-00000942102', 'type' => 'Motorcycle', 'make' => 'Honda', 'model' => 'Click 125i', 'color' => 'Red', 'categories' => [1, 4, 5]],
        ['owner' => 4, 'plate' => 'FGD-6158', 'mv' => '0601-00000942103', 'type' => 'MPV', 'make' => 'Toyota', 'model' => 'Innova 2.8 E', 'color' => 'White', 'categories' => [0, 3, 5]],
        ['owner' => 4, 'plate' => 'NQT-2846', 'mv' => '0601-00000942104', 'type' => 'Motorcycle', 'make' => 'Yamaha', 'model' => 'Mio Gear', 'color' => 'Matte Blue', 'categories' => [1, 2, 4]],
        ['owner' => 5, 'plate' => 'FHR-9274', 'mv' => '0601-00000942105', 'type' => 'Sedan', 'make' => 'Mitsubishi', 'model' => 'Mirage G4 GLX', 'color' => 'Gray', 'categories' => [0, 4, 2]],
        ['owner' => 5, 'plate' => 'KPS-3605', 'mv' => '0601-00000942106', 'type' => 'Motorcycle', 'make' => 'Suzuki', 'model' => 'Burgman Street', 'color' => 'Black', 'categories' => [1, 3, 5]],
    ];
    $categoryNames = ['Failure to wear a seat belt', 'Motorcycle helmet not worn', 'Disregarding a traffic sign', 'Parking obstruction', 'Expired registration documents', 'Obstructing a pedestrian crossing'];
    $places = [
        ['San Jose de Buenavista', 'Sample checkpoint near the public market, Brgy. San Pedro'],
        ['Sibalom', 'Sample traffic inspection on the Poblacion municipal road'],
        ['Hamtic', 'Sample roadside inspection near the town plaza'],
        ['San Jose de Buenavista', 'Sample crossing near the transport terminal, Brgy. Atabay'],
        ['Sibalom', 'Sample loading area near the public market'],
        ['Hamtic', 'Sample pedestrian crossing on the Poblacion access road'],
    ];
    $now = new DateTimeImmutable();
    $citations = [];
    $handle = @fopen($output, 'x');
    if ($handle === false) { $handle = null; throw new RuntimeException('Could not create the local credentials file.'); }

    $summary = transaction(static function () use (&$accounts, &$fleet, &$citations, $categoryNames, $places, $now, $handle): array {
        row('SELECT id FROM system_settings WHERE id=1 FOR UPDATE');
        // Check every identifier before inserting any demonstration data.
        foreach ($accounts as $account) {
            assertIdentifiers([$account['username'], $account['email'], $account['license'], $account['badge']]);
        }
        foreach ($fleet as $vehicle) {
            $plate = normalizedIdentifier($vehicle['plate']);
            $mv = normalizedIdentifier($vehicle['mv']);
            if (row('SELECT id FROM vehicles WHERE plate_key IN (?,?) OR mv_key IN (?,?) OR conduction_key IN (?,?) LIMIT 1', [$plate, $mv, $plate, $mv, $plate, $mv])) {
                throw new RuntimeException('A sample vehicle identifier already exists. Existing records were preserved.');
            }
        }
        foreach ($categoryNames as $index => $name) {
            if (row('SELECT id FROM violation_types WHERE code=?', ['DEMO-' . ($index + 1)])) {
                throw new RuntimeException('A sample category already exists. Existing records were preserved.');
            }
        }
        foreach ($accounts as &$account) {
            query("INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,verification,license_number,badge_id,address,position,municipality,created_at) VALUES (?,?,?,?,?,?,'Active','Verified',?,?,?,?,?,?)", [$account['username'], $account['email'], $account['hash'], $account['name'], $account['phone'], $account['group'], $account['license'], $account['badge'], $account['address'], $account['position'], $account['municipality'], $now->modify('-180 days')->format('Y-m-d H:i:s')]);
            $account['id'] = (int) database()->lastInsertId();
        }
        unset($account);
        $typeIds = [];
        foreach ($categoryNames as $index => $name) {
            query("INSERT INTO violation_types (code,name,penalty,status,note,documents) VALUES (?,?,?,'Active',?,?)", ['DEMO-' . ($index + 1), $name, 'Sample only; assessment by issuing agency', 'Fictional demonstration category. Confirm actual settlement instructions with the issuing agency.', json_encode(['Sample citation copy', 'Sample vehicle registration'], JSON_THROW_ON_ERROR)]);
            $typeIds[] = (int) database()->lastInsertId();
        }
        $statuses = ['Pending', 'Under Review', 'Settled', 'Forwarded', 'Under Review', 'Settled'];
        foreach ($fleet as $index => &$vehicle) {
            $expired = in_array($index, [1, 4], true);
            $vehicle['expiry'] = $now->modify($expired ? '-2 months' : '+10 months')->format('Y-m-d');
            $owner = $accounts[$vehicle['owner']];
            query('INSERT INTO vehicles (plate,plate_key,mv_file,mv_key,vehicle_type,make,model,color,registration_status,registration_expiry,owner_id,registered_owner,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [$vehicle['plate'], normalizedIdentifier($vehicle['plate']), $vehicle['mv'], normalizedIdentifier($vehicle['mv']), $vehicle['type'], $vehicle['make'], $vehicle['model'], $vehicle['color'], $expired ? 'Expired' : 'Active', $vehicle['expiry'], $owner['id'], $owner['name'], $now->modify('-150 days')->format('Y-m-d H:i:s')]);
            $vehicle['id'] = (int) database()->lastInsertId();
            foreach ($vehicle['categories'] as $offset => $categoryIndex) {
                $number = $index * 3 + $offset;
                $agency = $number % 2 === 0 ? 'LTO' : 'PNP';
                $officerId = $accounts[$agency === 'LTO' ? 2 : 1]['id'];
                [$municipality, $location] = $places[$number % count($places)];
                $at = $now->setTime(9 + ($number % 7), 15)->modify('-' . (2 + $number * 3) . ' days');
                $status = $statuses[$number % count($statuses)];
                $remarks = 'FICTIONAL DEMO: ' . $categoryNames[$categoryIndex] . ' involving the ' . $vehicle['color'] . ' ' . $vehicle['make'] . ' ' . $vehicle['model'] . '. Practice record only.';
                query("INSERT INTO violations (vehicle_id,type_id,recorded_by,agency,municipality,location,occurred_at,status,remarks,created_at) VALUES (?,?,?,?,?,?,?,'Pending',?,?)", [$vehicle['id'], $typeIds[$categoryIndex], $officerId, $agency, $municipality, $location, $at->format('Y-m-d H:i:s'), $remarks, $at->format('Y-m-d H:i:s')]);
                $violationId = (int) database()->lastInsertId();
                $citation = 'DEMO-' . $at->format('Y') . '-' . str_pad((string) $violationId, 7, '0', STR_PAD_LEFT);
                query('UPDATE violations SET citation=? WHERE id=?', [$citation, $violationId]);
                query("INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,'Pending',?,?,?)", [$violationId, $officerId, 'Fictional sample citation entered for demonstration.', $at->format('Y-m-d H:i:s')]);
                $steps = match ($status) {
                    'Settled' => ['Under Review' => 'Sample documents reviewed.', 'Settled' => 'Sample resolution recorded; no payment or real enforcement action.'],
                    'Under Review' => ['Under Review' => 'Sample documents awaiting agency review.'],
                    'Forwarded' => ['Forwarded' => 'Sample case forwarded to the issuing agency supervisor.'],
                    default => [],
                };
                $hours = 1;
                foreach ($steps as $step => $note) {
                    query('INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,?,?,?,?)', [$violationId, $step, $officerId, $note, $at->modify('+' . $hours++ . ' hours')->format('Y-m-d H:i:s')]);
                }
                query('UPDATE violations SET status=? WHERE id=?', [$status, $violationId]);
                $citations[] = ['citation' => $citation, 'driver' => $owner['username'], 'plate' => $vehicle['plate'], 'category' => $categoryNames[$categoryIndex], 'agency' => $agency, 'date' => $at->format('Y-m-d H:i'), 'status' => $status];
            }
        }
        unset($vehicle);
        // Imported sample histories do not trigger real resolution notifications.
        audit($accounts[0]['id'], 'LOAD_DEMO_DATA', 'users', 'Added six fictional demo accounts, six vehicles, eighteen citations and six sample categories.');

        $base = 'http://localhost/' . rawurlencode(basename(dirname(__DIR__))) . '/';
        $lines = ['# eHuli sample account credentials', '', 'Created: ' . $now->format('Y-m-d H:i:s') . ' Asia/Manila', '', 'All identities, contact details, identifiers, vehicles and citations below are fictional demonstration data. All six accounts are Active and Verified for local practice; this does not represent a provider ID check.', '', 'Sign in: ' . $base, '', 'Use Administrator for the admin, LTO / PNP Personnel with the matching agency for officers, and Vehicle Owner for all three drivers. Passwords are case sensitive. Username or email works; officers may also use badge ID and drivers may use license number.', '', '## All six logins', '', '| Account | Full name | Username | Email | Password | License / badge |', '| --- | --- | --- | --- | --- | --- |'];
        foreach ($accounts as $account) {
            $lines[] = '| ' . implode(' | ', [$account['portal'], $account['name'], $account['username'], $account['email'], $account['password'], $account['license'] ?? $account['badge'] ?? '-']) . ' |';
        }
        $lines = [...$lines, '', '## Sample profiles', '', '| Username | Phone (fictional) | Address | Position |', '| --- | --- | --- | --- |'];
        foreach ($accounts as $account) {
            $lines[] = '| ' . implode(' | ', [$account['username'], $account['phone'], $account['address'], $account['position'] ?: 'Vehicle owner / driver']) . ' |';
        }
        $lines = [...$lines, '', '## Linked vehicles', '', 'Each driver has two linked vehicles and six citations (three from LTO and three from PNP).', '', '| Driver username | Plate | MV file | Vehicle | Color | Registration expiry |', '| --- | --- | --- | --- | --- | --- |'];
        foreach ($fleet as $vehicle) {
            $lines[] = '| ' . implode(' | ', [$accounts[$vehicle['owner']]['username'], $vehicle['plate'], $vehicle['mv'], $vehicle['make'] . ' ' . $vehicle['model'], $vehicle['color'], $vehicle['expiry']]) . ' |';
        }
        $lines = [...$lines, '', '## Sample violations', '', '| Citation | Driver username | Plate | Violation | Agency | Occurred (Asia/Manila) | Status |', '| --- | --- | --- | --- | --- | --- | --- |'];
        foreach ($citations as $citation) { $lines[] = '| ' . implode(' | ', $citation) . ' |'; }
        $lines = [...$lines, '', 'Existing accounts and records were preserved. Six sample categories, six vehicles and eighteen citations were added. Historical sample resolutions did not queue emails. Sample penalties and document lists are demonstration text.', '', 'This file contains local plaintext login details. It is excluded from Git and protected by storage/.htaccess. Open it locally; Apache blocks its browser URL.', ''];
        $contents = implode(PHP_EOL, $lines);
        if (fwrite($handle, $contents) !== strlen($contents) || !fflush($handle)) {
            throw new RuntimeException('Could not save credentials; the database transaction will be rolled back.');
        }
        return ['accounts' => count($accounts), 'vehicles' => count($fleet), 'citations' => count($citations), 'categories' => count($categoryNames), 'emailsQueued' => 0, 'credentialsFile' => 'storage/demo-accounts-credentials.md'];
    });
    $committed = true;
    echo json_encode($summary, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES) . PHP_EOL;
} catch (Throwable $error) {
    fwrite(STDERR, 'Demo setup failed: ' . $error->getMessage() . PHP_EOL);
    $exitCode = 1;
} finally {
    if (is_resource($handle)) {
        fclose($handle);
        if (!$committed) { unlink($output); }
    }
    if ($lockName !== null) { try { query('SELECT RELEASE_LOCK(?)', [$lockName]); } catch (Throwable $ignored) {} }
}
exit($exitCode);
