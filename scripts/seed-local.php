<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/lib.php';
require_once dirname(__DIR__) . '/api/actions.php';

// Optional, explicit local dataset. Passwords arrive over stdin and are never
// embedded in the installer SQL, this script, or source-controlled files.
$lockName = null;
$exitCode = 0;
try {
    if (!in_array('--credentials-stdin', $argv, true)) {
        throw new RuntimeException('Use --credentials-stdin and supply a JSON object with admin, personnel and owner credentials. Each entry requires username, email and password. The database must be empty.');
    }
    $input = json_decode(stream_get_contents(STDIN, 16384), true, 16, JSON_THROW_ON_ERROR);
    $credentials = [];
    foreach (['admin', 'personnel', 'owner'] as $role) {
        $entry = $input[$role] ?? null;
        if (!is_array($entry)) { throw new RuntimeException('Provide credentials for all three account types.'); }
        $credentials[$role] = ['username' => usernameField($entry), 'email' => emailField($entry), 'password' => passwordField($entry)];
    }
    $cfg = require dirname(__DIR__) . '/config/database.php';
    $lockName = 'ehuli-first-admin-' . substr(hash('sha256', $cfg['name']), 0, 32);
    if ((int) row('SELECT GET_LOCK(?,10) AS acquired', [$lockName])['acquired'] !== 1) { throw new RuntimeException('Account setup is already in progress.'); }
    $summary = transaction(static function () use ($credentials): array {
        row('SELECT id FROM system_settings WHERE id=1 FOR UPDATE');
        foreach (['users', 'vehicles', 'violations', 'violation_types'] as $table) {
            if ((int) row('SELECT COUNT(*) AS total FROM ' . $table)['total'] !== 0) {
                throw new RuntimeException('Local data setup requires an empty application database. Existing records were preserved.');
            }
        }
        $identities = [
            'admin' => ['Mika Santos', 'admin', null, null, 'System Administrator'],
            'personnel' => ['Carlo Villanueva', 'lto', null, 'EH-STAFF-001', 'Traffic Officer'],
            'owner' => ['Rafael Reyes', 'owner', 'EH-OWNER-001', null, ''],
        ];
        $ids = [];
        foreach ($identities as $role => [$name, $group, $license, $badge, $position]) {
            $c = $credentials[$role];
            assertIdentifiers([$c['username'], $c['email'], $license, $badge]);
            query("INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,verification,license_number,badge_id,address,position,municipality,created_at) VALUES (?,?,?,?,?,?,'Active','Verified',?,?,?,?,?,DATE_SUB(NOW(), INTERVAL 90 DAY))", [$c['username'], $c['email'], password_hash($c['password'], PASSWORD_DEFAULT), $name, '', $group, $license, $badge, 'San Jose de Buenavista, Antique', $position, $role === 'admin' ? null : 'San Jose de Buenavista']);
            $ids[$role] = (int) database()->lastInsertId();
        }
        $types = [];
        foreach (['Parking obstruction', 'Disregarding a traffic sign', 'Required equipment inspection', 'Registration document review', 'Roadway obstruction'] as $i => $name) {
            query("INSERT INTO violation_types (code,name,penalty,status,note,documents) VALUES (?,?,?,'Active',?,?)", ['CAT-' . ($i + 1), $name, '', 'Confirm assessment and settlement requirements with the issuing agency shown on the citation.', '[]']);
            $types[] = (int) database()->lastInsertId();
        }
        $fleet = [
            ['Sedan','Toyota','Vios','Silver'], ['Motorcycle','Honda','Click','Red'], ['SUV','Mitsubishi','Montero','Black'],
            ['Pickup','Nissan','Navara','White'], ['Van','Toyota','Hiace','White'], ['Motorcycle','Yamaha','Mio','Blue'],
            ['Sedan','Honda','City','Gray'], ['SUV','Ford','Everest','Blue'], ['Pickup','Isuzu','D-Max','Silver'],
            ['Van','Nissan','Urvan','White'], ['Motorcycle','Suzuki','Burgman','Black'], ['Sedan','Mitsubishi','Mirage','Red'],
            ['SUV','Toyota','Rush','Bronze'], ['Pickup','Toyota','Hilux','Gray'], ['Motorcycle','Kawasaki','Rouser','Green'],
        ];
        $municipalities = ['San Jose de Buenavista', 'Sibalom', 'Hamtic', 'Belison', 'Patnongon', 'Bugasong', 'Culasi', 'Pandan'];
        $locations = ['Town center', 'Public market access road', 'Municipal road', 'Transport terminal approach', 'Barangay junction'];
        $statuses = ['Pending', 'Under Review', 'Settled', 'Forwarded'];
        foreach ($fleet as $index => [$type, $make, $model, $color]) {
            $number = $index + 1;
            $plate = 'EHX-' . (1000 + $number);
            $mv = 'EH-MV-' . date('Y') . '-' . str_pad((string) $number, 4, '0', STR_PAD_LEFT);
            $expiry = (new DateTimeImmutable())->modify($index % 5 === 0 ? '-2 months' : '+8 months')->format('Y-m-d');
            query('INSERT INTO vehicles (plate,plate_key,mv_file,mv_key,vehicle_type,make,model,color,registration_status,registration_expiry,owner_id,registered_owner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [$plate, normalizedIdentifier($plate), $mv, normalizedIdentifier($mv), $type, $make, $model, $color, $index % 5 === 0 ? 'Expired' : 'Active', $expiry, $ids['owner'], 'Rafael Reyes']);
            $vehicleId = (int) database()->lastInsertId();
            $occurred = (new DateTimeImmutable('today 09:30'))->modify('-' . (4 + $index * 3) . ' days');
            query("INSERT INTO violations (vehicle_id,type_id,recorded_by,agency,municipality,location,occurred_at,status,remarks,created_at) VALUES (?,?,?,'LTO',?,?,?,'Pending',?,?)", [$vehicleId, $types[$index % count($types)], $ids['personnel'], $municipalities[$index % count($municipalities)], $locations[$index % count($locations)], $occurred->format('Y-m-d H:i:s'), 'Fictional local practice record; not an official enforcement citation.', $occurred->format('Y-m-d H:i:s')]);
            $violationId = (int) database()->lastInsertId();
            query('UPDATE violations SET citation=? WHERE id=?', ['EH-' . $occurred->format('Y') . '-' . str_pad((string) $violationId, 7, '0', STR_PAD_LEFT), $violationId]);
            query("INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,'Pending',?,?,?)", [$violationId, $ids['personnel'], 'Record entered for local practice.', $occurred->format('Y-m-d H:i:s')]);
            $status = $statuses[$index % count($statuses)];
            if ($status !== 'Pending') {
                query('UPDATE violations SET status=? WHERE id=?', [$status, $violationId]);
                query('INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,?,?,?,?)', [$violationId, $status, $ids['personnel'], $status === 'Settled' ? 'Resolution recorded for local practice.' : 'Review progress recorded for local practice.', $occurred->modify('+1 day')->format('Y-m-d H:i:s')]);
            }
        }
        // Historical imported statuses do not send unsolicited resolution mail.
        audit($ids['admin'], 'LOAD_LOCAL_DATA', 'users', 'Created three requested local accounts, fifteen fictional vehicles and fifteen fictional citations.');
        return ['accounts' => 3, 'vehicles' => 15, 'citations' => 15, 'emailsQueued' => 0];
    });
    echo json_encode($summary, JSON_THROW_ON_ERROR) . "\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Local setup failed: ' . $error->getMessage() . "\n");
    $exitCode = 1;
} finally {
    if ($lockName !== null) { try { query('SELECT RELEASE_LOCK(?)', [$lockName]); } catch (Throwable $ignored) {} }
}
exit($exitCode);
