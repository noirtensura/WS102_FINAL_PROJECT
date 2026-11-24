<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/lib.php';
require_once dirname(__DIR__) . '/api/actions.php';

// Add a six-account provincial dataset to an existing installation.
// Passwords are generated locally and written only to ignored, web-blocked storage.
if (in_array('--help', $argv, true)) {
    echo "Usage: php scripts/seed-demo-accounts.php\n";
    echo "Adds 1 administrator, 1 PNP officer, 1 LTO officer, 3 verified drivers,\n";
    echo "6 vehicles, 18 citations and 6 violation categories. Existing records are preserved.\n";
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
        throw new RuntimeException('Another account setup is in progress.');
    }
    if (file_exists($output)) {
        throw new RuntimeException('The credentials file already exists. Existing accounts and passwords were preserved.');
    }
    $accounts = [
        ['username' => 'elisa.navarro', 'email' => 'elisa.navarro@antique.gov.ph', 'name' => 'Elisa Mae Navarro', 'group' => 'admin', 'portal' => 'Administrator', 'phone' => '09178426319', 'license' => null, 'badge' => null, 'position' => 'System Administrator', 'municipality' => 'San Jose de Buenavista', 'address' => '24 Mabini Street, Brgy. San Pedro, San Jose de Buenavista, Antique'],
        ['username' => 'adrian.mendoza', 'email' => 'adrian.mendoza@pnp.gov.ph', 'name' => 'Adrian Paolo Mendoza', 'group' => 'pnp', 'portal' => 'Personnel / PNP', 'phone' => '09185394726', 'license' => null, 'badge' => 'PNP-ANT-2026-0147', 'position' => 'Police Staff Sergeant / Traffic Investigator', 'municipality' => 'Sibalom', 'address' => '18 Rizal Street, Brgy. Poblacion, Sibalom, Antique'],
        ['username' => 'patricia.delacruz', 'email' => 'patricia.delacruz@lto.gov.ph', 'name' => 'Patricia Anne Dela Cruz', 'group' => 'lto', 'portal' => 'Personnel / LTO', 'phone' => '09276148935', 'license' => null, 'badge' => 'LTO-ANT-2026-0082', 'position' => 'Transportation Regulation Officer', 'municipality' => 'San Jose de Buenavista', 'address' => '36 San Juan Street, Brgy. Atabay, San Jose de Buenavista, Antique'],
        ['username' => 'miguel.ramos', 'email' => 'miguel.ramos@gmail.com', 'name' => 'Miguel Antonio Ramos', 'group' => 'owner', 'portal' => 'Vehicle Owner (Driver)', 'phone' => '09159283741', 'license' => 'M06-23-914201', 'badge' => null, 'position' => '', 'municipality' => 'San Jose de Buenavista', 'address' => '12 Narra Street, Brgy. San Pedro, San Jose de Buenavista, Antique'],
        ['username' => 'angelica.flores', 'email' => 'angelica.flores@gmail.com', 'name' => 'Angelica Marie Flores', 'group' => 'owner', 'portal' => 'Vehicle Owner (Driver)', 'phone' => '09984716253', 'license' => 'M06-24-914202', 'badge' => null, 'position' => '', 'municipality' => 'Sibalom', 'address' => '8 Acacia Street, Brgy. Poblacion, Sibalom, Antique'],
        ['username' => 'joshua.garcia', 'email' => 'joshua.garcia@yahoo.com', 'name' => 'Joshua Daniel Garcia', 'group' => 'owner', 'portal' => 'Vehicle Owner (Driver)', 'phone' => '09283651947', 'license' => 'M06-22-914203', 'badge' => null, 'position' => '', 'municipality' => 'Hamtic', 'address' => '45 Sampaguita Street, Brgy. Poblacion, Hamtic, Antique'],
    ];
    $passwordLength = max(24, settings()['minPassword']);
    foreach ($accounts as &$account) {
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
    $categories = [
        ['code' => 'RA-8750', 'name' => 'Failure to Wear Standard Seat Belt', 'penalty' => 'PHP 1,000.00 (1st) / PHP 2,000.00 (2nd) / PHP 5,000.00 (3rd) (RA 8750)', 'severity' => 'Light', 'demerits' => 1, 'f1' => '1000.00', 'f2' => '2000.00', 'f3' => '5000.00', 'f4' => '5000.00', 'accessory' => '1-week DL suspension on 3rd offense', 'basis' => 'RA 8750', 'note' => 'Pay the prescribed fine under Republic Act No. 8750 (Seat Belts Use Act) at the LTO Antique District Office Cashier (Precioso St., DPWH Compound, Brgy. 6, San Jose de Buenavista, Antique) and keep the official receipt.', 'docs' => ['Temporary Operator\'s Permit (TOP) / Citation Ticket', 'Valid Driver\'s License', 'Vehicle OR/CR']],
        ['code' => 'RA-10054', 'name' => 'No Standard Protective Motorcycle Helmet', 'penalty' => 'PHP 1,500.00 (1st) / PHP 3,000.00 (2nd) / PHP 5,000.00 (3rd) / PHP 10,000.00 (4th+) (RA 10054)', 'severity' => 'Less Grave', 'demerits' => 3, 'f1' => '1500.00', 'f2' => '3000.00', 'f3' => '5000.00', 'f4' => '10000.00', 'accessory' => 'DL confiscation on 4th offense', 'basis' => 'RA 10054', 'note' => 'Settle the penalty under Republic Act No. 10054 (Motorcycle Helmet Act) at the LTO Antique District Office (San Jose de Buenavista) or the issuing Municipal Police Station & Municipal Treasurer\'s Office. Motorcycle riders and back-riders must wear ICC/PS-certified helmets.', 'docs' => ['Citation Ticket / Temporary Operator\'s Permit (TOP)', 'Valid Driver\'s License (Restriction Code 1 / DL Code A)', 'Motorcycle OR/CR']],
        ['code' => 'JAO-008B', 'name' => 'Disobeying Traffic Control Signals / No-Entry Sign', 'penalty' => 'PHP 1,000.00 (DOTR-LTO JAO 2014-01 Sec. I-G)', 'severity' => 'Light', 'demerits' => 1, 'f1' => '1000.00', 'f2' => '1000.00', 'f3' => '1000.00', 'f4' => '1000.00', 'accessory' => '', 'basis' => 'JAO 2014-01 Sec. I-G', 'note' => 'Appear at the LTO Antique District Office (Precioso St., DPWH Compound, Brgy. 6, San Jose de Buenavista) or the issuing PNP Municipal Traffic Enforcement Unit & Municipal Treasurer\'s Office with the citation ticket for adjudication and payment.', 'docs' => ['Citation Ticket / TOP', 'Valid Driver\'s License', 'Vehicle OR/CR']],
        ['code' => 'JAO-018B', 'name' => 'Loading or Unloading in Prohibited Zone', 'penalty' => 'PHP 1,000.00 (DOTR-LTO JAO 2014-01)', 'severity' => 'Light', 'demerits' => 1, 'f1' => '1000.00', 'f2' => '1000.00', 'f3' => '1000.00', 'f4' => '1000.00', 'accessory' => '', 'basis' => 'JAO 2014-01', 'note' => 'Settle the citation at the LTO Antique District Office (San Jose de Buenavista) or the issuing Municipal Police Station & Municipal Treasurer\'s Office within the contestation period stated on the ticket.', 'docs' => ['Citation Ticket / TOP', 'Valid Driver\'s License', 'Vehicle OR/CR']],
        ['code' => 'JAO-026', 'name' => 'Driving an Unregistered / Expired Motor Vehicle', 'penalty' => 'PHP 10,000.00 (DOTR-LTO JAO 2014-01 Sec. II-A)', 'severity' => 'Less Grave', 'demerits' => 3, 'f1' => '10000.00', 'f2' => '10000.00', 'f3' => '10000.00', 'f4' => '10000.00', 'accessory' => 'Vehicle impoundment if expired > 1 month', 'basis' => 'JAO 2014-01 Sec. II-A', 'note' => 'Renew the expired motor vehicle registration at the LTO Antique District Office (Precioso St., DPWH Compound, Brgy. 6, San Jose de Buenavista, Antique) and present the updated Official Receipt (OR) alongside the citation ticket for settlement.', 'docs' => ['Temporary Operator\'s Permit (TOP) / Citation Ticket', 'Renewed LTO Official Receipt (OR) and Certificate of Registration (CR)', 'Valid Driver\'s License', 'CTPL Insurance & Emission/MVIC Certificate']],
        ['code' => 'RA4136-42', 'name' => 'Obstruction of Pedestrian Crosswalk', 'penalty' => 'PHP 1,000.00 (RA 4136 / Municipal Traffic Code)', 'severity' => 'Light', 'demerits' => 1, 'f1' => '1000.00', 'f2' => '1000.00', 'f3' => '1000.00', 'f4' => '1000.00', 'accessory' => '', 'basis' => 'RA 4136', 'note' => 'Present the traffic citation ticket at the issuing Municipal Police Station Traffic Unit & Municipal Treasurer\'s Office or at the LTO Antique District Office (San Jose de Buenavista) to complete payment and record clearance.', 'docs' => ['Citation Ticket', 'Valid Driver\'s License', 'Vehicle OR/CR']],
    ];
    $places = [
        ['San Jose de Buenavista', 'T. Fornier St. near Tradetown Public Market, Brgy. Funda-Dalipe'],
        ['Sibalom', 'Venegas St. corner District II Municipal Road, Brgy. Poblacion'],
        ['Hamtic', 'Iloilo-Antique National Road fronting Hamtic Town Plaza, Brgy. Poblacion 1'],
        ['San Jose de Buenavista', 'Atabay-Dalipe National Highway approach near San Jose Transport Terminal, Brgy. Atabay'],
        ['Sibalom', 'Public Market Loading Zone, F. Cadiao St., Brgy. District III'],
        ['Hamtic', 'Poblacion School Zone Crosswalk, Nautical Highway, Brgy. Poblacion 2'],
    ];
    $remarksList = [
        'Driver and front-seat passenger observed travelling northbound along T. Fornier St. without fastened seat belts during LTO roadside inspection.',
        'Vehicle executed a prohibited left turn across solid double yellow lines despite posted No Left Turn signage at Venegas St.',
        'Sedan stopped in a designated no-loading zone fronting Hamtic Town Plaza for passenger drop-off during peak traffic.',
        'Rider operating Red Honda Click 125i along the Atabay terminal approach without a protective motorcycle helmet; TOP issued on site.',
        'LTO plate verification confirmed motor vehicle registration expired September 2026 while operating on a public road.',
        'Motorcycle stopped directly on top of the marked pedestrian crosswalk at Poblacion 2 during school dismissal hours.',
        'Driver operating White Toyota Innova 2.8 E without wearing the three-point seat belt assembly at Tradetown checkpoint.',
        'MPV parked along the restricted loading bay on Venegas St., obstructing public utility vehicles entering the terminal lane.',
        'Vehicle halted across the painted pedestrian lane near Hamtic Town Plaza, forcing pedestrians onto the carriageway.',
        'Back-rider on Matte Blue Yamaha Mio Gear had no protective helmet while traversing the Atabay highway junction.',
        'Rider disregarded the temporary stop-and-yield traffic control sign at the F. Cadiao St. market loading zone.',
        'Rider failed to present an updated Official Receipt for current-year registration renewal during routine checkpoint verification.',
        'Driver of Gray Mitsubishi Mirage G4 GLX apprehended at Tradetown roadside check for unfastened driver seat belt.',
        'Registration expiry check showed plate FHR-9274 lapsed on 2026-09-13 without a current LTO renewal receipt.',
        'Entered a restricted one-way approach near Hamtic Town Plaza during designated market traffic rerouting hours.',
        'Rider of Black Suzuki Burgman Street wore a non-standard half-shell cap instead of an ICC-certified motorcycle helmet.',
        'Scooter left unattended inside the yellow box loading zone along F. Cadiao St., impeding market delivery access.',
        'Stopped beyond the stop line and blocked the marked pedestrian crossing on Nautical Highway, Brgy. Poblacion 2.',
    ];
    $now = new DateTimeImmutable();
    $citations = [];
    $handle = @fopen($output, 'x');
    if ($handle === false) { $handle = null; throw new RuntimeException('Could not create the local credentials file.'); }

    $summary = transaction(static function () use (&$accounts, &$fleet, &$citations, $categories, $places, $remarksList, $now, $handle): array {
        row('SELECT id FROM system_settings WHERE id=1 FOR UPDATE');
        foreach ($accounts as $account) {
            assertIdentifiers([$account['username'], $account['email'], $account['license'], $account['badge']]);
        }
        foreach ($fleet as $vehicle) {
            $plate = normalizedIdentifier($vehicle['plate']);
            $mv = normalizedIdentifier($vehicle['mv']);
            if (row('SELECT id FROM vehicles WHERE plate_key IN (?,?) OR mv_key IN (?,?) OR conduction_key IN (?,?) LIMIT 1', [$plate, $mv, $plate, $mv, $plate, $mv])) {
                throw new RuntimeException('A vehicle identifier already exists. Existing records were preserved.');
            }
        }
        foreach ($categories as $category) {
            if (row('SELECT id FROM violation_types WHERE code=?', [$category['code']])) {
                throw new RuntimeException('A violation category code already exists. Existing records were preserved.');
            }
        }
        foreach ($accounts as &$account) {
            query("INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,verification,license_number,badge_id,address,position,municipality,created_at) VALUES (?,?,?,?,?,?,'Active','Verified',?,?,?,?,?,?)", [$account['username'], $account['email'], $account['hash'], $account['name'], $account['phone'], $account['group'], $account['license'], $account['badge'], $account['address'], $account['position'], $account['municipality'], $now->modify('-180 days')->format('Y-m-d H:i:s')]);
            $account['id'] = (int) database()->lastInsertId();
        }
        unset($account);
        $typeIds = [];
        foreach ($categories as $category) {
            query("INSERT INTO violation_types (code,name,penalty,severity,demerit_points,fine_first,fine_second,fine_third,fine_subsequent,accessory_penalty,legal_basis,status,note,documents) VALUES (?,?,?,?,?,?,?,?,?,?,?,'Active',?,?)", [$category['code'], $category['name'], $category['penalty'], $category['severity'], $category['demerits'], $category['f1'], $category['f2'], $category['f3'], $category['f4'], $category['accessory'], $category['basis'], $category['note'], json_encode($category['docs'], JSON_THROW_ON_ERROR)]);
            $typeIds[] = (int) database()->lastInsertId();
        }
        $statuses = ['Pending', 'Under Review', 'Settled', 'Forwarded', 'Under Review', 'Settled'];
        $holidays = holidayDateMap();
        foreach ($fleet as $index => &$vehicle) {
            $expired = in_array($index, [1, 4], true);
            $vehicle['expiry'] = $now->modify($expired ? '-2 months' : '+10 months')->format('Y-m-d');
            $owner = $accounts[$vehicle['owner']];
            query('INSERT INTO vehicles (plate,plate_key,mv_file,mv_key,vehicle_type,make,model,color,registration_status,registration_expiry,owner_id,registered_owner,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [$vehicle['plate'], normalizedIdentifier($vehicle['plate']), $vehicle['mv'], normalizedIdentifier($vehicle['mv']), $vehicle['type'], $vehicle['make'], $vehicle['model'], $vehicle['color'], $expired ? 'Expired' : 'Active', $vehicle['expiry'], $owner['id'], $owner['name'], $now->modify('-150 days')->format('Y-m-d H:i:s')]);
            $vehicle['id'] = (int) database()->lastInsertId();
            recordOwnershipHistory($vehicle['id'], $owner['id'], $owner['name'], $accounts[0]['id'], 'Verified provincial vehicle registration');
            foreach ($vehicle['categories'] as $offset => $categoryIndex) {
                $number = $index * 3 + $offset;
                $agency = $number % 2 === 0 ? 'LTO' : 'PNP';
                $ticketType = $agency === 'LTO' ? 'e-TOP' : 'TCT';
                $officerId = $accounts[$agency === 'LTO' ? 2 : 1]['id'];
                [$municipality, $location] = $places[$number % count($places)];
                $at = $now->setTime(9 + ($number % 7), 15)->modify('-' . (2 + $number * 3) . ' days');
                $status = $statuses[$number % count($statuses)];
                $remarks = $remarksList[$number];
                $cat = $categories[$categoryIndex];
                $contestDue = addWorkingDays($at->format('Y-m-d H:i:s'), 5, $holidays);
                $settleDue = addWorkingDays($at->format('Y-m-d H:i:s'), $agency === 'LTO' ? 15 : 7, $holidays);
                query("INSERT INTO violations (vehicle_id,type_id,recorded_by,agency,handled_by_agency,ticket_type,driver_name,driver_license_no,license_classification,snapshot_owner_id,snapshot_registered_owner,offense_count,assessed_fine,demerit_points,demerit_applied,enforcement_action,municipality,location,occurred_at,contest_due_date,settlement_due_date,status,remarks,created_at) VALUES (?,?,?,?,?,?,?,?,?,'Non-Professional',?,?,1,?,?,0,'LTMS Alert Only',?,?,?,?,?,'Pending',?,?)", [$vehicle['id'], $typeIds[$categoryIndex], $officerId, $agency, $agency, $ticketType, $owner['name'], $owner['license'], $owner['id'], $owner['name'], $cat['f1'], $cat['demerits'], $municipality, $location, $at->format('Y-m-d H:i:s'), $contestDue, $settleDue, $remarks, $at->format('Y-m-d H:i:s')]);
                $violationId = (int) database()->lastInsertId();
                $citation = 'EH-' . $at->format('Y') . '-' . str_pad((string) $violationId, 7, '0', STR_PAD_LEFT);
                query('UPDATE violations SET citation=? WHERE id=?', [$citation, $violationId]);
                $initialNote = $agency === 'LTO'
                    ? 'Electronic Temporary Operator\'s Permit (e-TOP) issued during LTO roadside enforcement inspection (LTMS Alert Only).'
                    : 'Official Traffic Citation Ticket (TCT) issued by PNP Municipal Traffic Enforcement Unit.';
                query("INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,'Pending',?,?,?)", [$violationId, $officerId, $initialNote, $at->format('Y-m-d H:i:s')]);
                $steps = match ($status) {
                    'Settled' => [
                        'Under Review' => 'Driver presented original citation ticket, valid driver\'s license, and vehicle OR/CR for verification.',
                        'Settled' => 'Administrative penalty paid and verified against Official Receipt; citation cleared.',
                    ],
                    'Under Review' => [
                        'Under Review' => 'Supporting registration and license documents submitted at the adjudication desk for verification.',
                    ],
                    'Forwarded' => [
                        'Forwarded' => 'Case endorsed to the Provincial Traffic Adjudication Officer / Traffic Investigation Section for disposition.',
                    ],
                    default => [],
                };
                $hours = 1;
                foreach ($steps as $step => $note) {
                    query('INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,?,?,?,?)', [$violationId, $step, $officerId, $note, $at->modify('+' . $hours++ . ' hours')->format('Y-m-d H:i:s')]);
                }
                if ($status === 'Settled') {
                    $office = $agency === 'LTO' ? 'LTO Antique District Office Cashier (San Jose de Buenavista)' : "Municipal Treasurer's Office ({$municipality}, Antique)";
                    query("UPDATE violations SET status='Settled',demerit_applied=1,or_number=?,or_date=?,collecting_office=?,amount_paid=? WHERE id=?", [$agency . '-OR-' . str_pad((string) $violationId, 5, '0', STR_PAD_LEFT), $at->format('Y-m-d'), $office, $cat['f1'], $violationId]);
                } else {
                    query('UPDATE violations SET status=? WHERE id=?', [$status, $violationId]);
                }
                $citations[] = ['citation' => $citation, 'driver' => $owner['username'], 'plate' => $vehicle['plate'], 'category' => $categories[$categoryIndex]['name'], 'agency' => $agency, 'date' => $at->format('Y-m-d H:i'), 'status' => $status];
            }
        }
        unset($vehicle);
        audit($accounts[0]['id'], 'LOAD_REGIONAL_DATA', 'users', 'Enrolled six provincial accounts, six registered vehicles, eighteen traffic citations, and six violation categories.');

        $base = 'http://localhost/' . rawurlencode(basename(dirname(__DIR__))) . '/php/ehuli.php';
        $lines = ['# eHuli Account Credentials & Provincial Records', '', 'Created: ' . $now->format('Y-m-d H:i:s') . ' Asia/Manila', '', 'Sign in: ' . $base, '', 'Select **Administrator** for the system administrator, **LTO / PNP Personnel** with the matching agency for enforcement officers, and **Vehicle Owner** for registered drivers. Passwords are case sensitive. Sign in using username, email, officer badge ID, or driver\'s license number.', '', '## Account logins', '', '| Role / Portal | Full name | Username | Email | Password | License / Badge ID |', '| --- | --- | --- | --- | --- | --- |'];
        foreach ($accounts as $account) {
            $lines[] = '| ' . implode(' | ', [$account['portal'], $account['name'], $account['username'], $account['email'], $account['password'], $account['license'] ?? $account['badge'] ?? '-']) . ' |';
        }
        $lines = [...$lines, '', '## Account profiles', '', '| Username | Contact number | Address | Position / Designation |', '| --- | --- | --- | --- |'];
        foreach ($accounts as $account) {
            $lines[] = '| ' . implode(' | ', [$account['username'], $account['phone'], $account['address'], $account['position'] ?: 'Registered Vehicle Owner']) . ' |';
        }
        $lines = [...$lines, '', '## Registered vehicles', '', 'Each vehicle owner has two linked vehicles and six recorded citations (three from LTO and three from PNP).', '', '| Owner username | Plate | MV file number | Vehicle | Color | Registration expiry |', '| --- | --- | --- | --- | --- | --- |'];
        foreach ($fleet as $vehicle) {
            $lines[] = '| ' . implode(' | ', [$accounts[$vehicle['owner']]['username'], $vehicle['plate'], $vehicle['mv'], $vehicle['make'] . ' ' . $vehicle['model'], $vehicle['color'], $vehicle['expiry']]) . ' |';
        }
        $lines = [...$lines, '', '## Recorded traffic citations', '', '| Citation | Owner username | Plate | Violation | Agency | Occurred (Asia/Manila) | Status |', '| --- | --- | --- | --- | --- | --- | --- |'];
        foreach ($citations as $citation) { $lines[] = '| ' . implode(' | ', $citation) . ' |'; }
        $lines = [...$lines, '', 'This file contains local plaintext login credentials and is excluded from Git and blocked from web access by `storage/.htaccess`.', ''];
        $contents = implode(PHP_EOL, $lines);
        if (fwrite($handle, $contents) !== strlen($contents) || !fflush($handle)) {
            throw new RuntimeException('Could not save credentials; the database transaction will be rolled back.');
        }
        return ['accounts' => count($accounts), 'vehicles' => count($fleet), 'citations' => count($citations), 'categories' => count($categories), 'emailsQueued' => 0, 'credentialsFile' => 'storage/demo-accounts-credentials.md'];
    });
    $committed = true;
    echo json_encode($summary, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES) . PHP_EOL;
} catch (Throwable $error) {
    fwrite(STDERR, 'Account setup failed: ' . $error->getMessage() . PHP_EOL);
    $exitCode = 1;
} finally {
    if (is_resource($handle)) {
        fclose($handle);
        if (!$committed) { unlink($output); }
    }
    if ($lockName !== null) { try { query('SELECT RELEASE_LOCK(?)', [$lockName]); } catch (Throwable $ignored) {} }
}
exit($exitCode);
