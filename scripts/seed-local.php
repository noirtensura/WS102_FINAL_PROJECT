<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once dirname(__DIR__) . '/api/lib.php';
require_once dirname(__DIR__) . '/api/actions.php';

// Initial provincial dataset loader. Passwords arrive over stdin and are never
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
            'admin' => ['Mika Santos', 'admin', '09173482910', null, null, 'Provincial Capitol Compound, Brgy. San Angel, San Jose de Buenavista, Antique', 'System Administrator'],
            'personnel' => ['Carlo Villanueva', 'lto', '09184629513', null, 'LTO-ANT-2025-0034', 'LTO District Office, Brgy. Funda-Dalipe, San Jose de Buenavista, Antique', 'Transportation Regulation Officer I'],
            'owner' => ['Rafael Reyes', 'owner', '09275318492', 'M06-21-847392', null, '15 Trade Town Road, Brgy. Funda-Dalipe, San Jose de Buenavista, Antique', ''],
        ];
        $ids = [];
        foreach ($identities as $role => [$name, $group, $phone, $license, $badge, $address, $position]) {
            $c = $credentials[$role];
            assertIdentifiers([$c['username'], $c['email'], $license, $badge]);
            query("INSERT INTO users (username,email,password_hash,full_name,phone,group_key,status,verification,license_number,badge_id,address,position,municipality,created_at) VALUES (?,?,?,?,?,?,'Active','Verified',?,?,?,?,?,DATE_SUB(NOW(), INTERVAL 90 DAY))", [$c['username'], $c['email'], password_hash($c['password'], PASSWORD_DEFAULT), $name, $phone, $group, $license, $badge, $address, $position, $role === 'admin' ? null : 'San Jose de Buenavista']);
            $ids[$role] = (int) database()->lastInsertId();
        }
        $categoryDefinitions = [
            ['JAO-018', 'Illegal Parking / Obstruction', 'PHP 1,000.00 (DOTR-LTO JAO 2014-01)', 'Light', 1, '1000.00', '1000.00', '1000.00', null, 'Towing / Impoundment if unattended', 'JAO 2014-01 Sec. I-G', 'Present the Temporary Operator\'s Permit (TOP) or Official Citation Ticket at the issuing agency office within 15 working days (LTO) or the municipal ticket deadline.', ['Original Citation Ticket / Temporary Operator\'s Permit (TOP)', 'Valid Driver\'s License', 'Vehicle Official Receipt and Certificate of Registration (OR/CR)']],
            ['JAO-008', 'Disregarding Traffic Signs (DTS)', 'PHP 1,000.00 (DOTR-LTO JAO 2014-01)', 'Light', 1, '1000.00', '1000.00', '1000.00', null, '', 'JAO 2014-01 Sec. I-G', 'Settle the administrative fine at the LTO San Jose de Buenavista District Office or Municipal Treasurer\'s Office indicated on the citation.', ['Original Citation Ticket / Temporary Operator\'s Permit (TOP)', 'Valid Driver\'s License', 'Official Receipt of Fine Payment']],
            ['JAO-032', 'Defective Motor Vehicle Accessories / Lights', 'PHP 5,000.00 (DOTR-LTO JAO 2014-01 Sec. II-B)', 'Less Grave', 3, '5000.00', '5000.00', '5000.00', null, 'Plate confiscation / MV inspection required', 'JAO 2014-01 Sec. II-B', 'Correct the defective headlights, signal lights, brake lights, or side mirrors and submit the vehicle for visual inspection prior to clearance.', ['Original Citation Ticket / TOP', 'Vehicle OR/CR', 'Motor Vehicle Inspection Clearance']],
            ['JAO-002', 'Failure to Carry OR/CR While Driving', 'PHP 1,000.00 (DOTR-LTO JAO 2014-01 Sec. I-B)', 'Light', 1, '1000.00', '1000.00', '1000.00', null, '', 'JAO 2014-01 Sec. I-B', 'Present the original and current LTO Official Receipt (OR) and Certificate of Registration (CR) for verification at the adjudicating office.', ['Original Citation Ticket / TOP', 'Valid Driver\'s License', 'Current LTO Official Receipt (OR) and Certificate of Registration (CR)']],
            ['RA4136-54', 'Stalled Vehicle / Roadway Obstruction', 'PHP 1,000.00 (RA 4136 Sec. 54)', 'Light', 1, '1000.00', '1000.00', '1000.00', null, '', 'RA 4136 Sec. 54', 'Proceed to the issuing traffic enforcement unit with the citation ticket and proof of current vehicle registration to settle the violation.', ['Original Citation Ticket', 'Valid Driver\'s License', 'Vehicle OR/CR']],
        ];
        $types = [];
        foreach ($categoryDefinitions as [$code, $name, $penalty, $severity, $demerits, $f1, $f2, $f3, $f4, $accessory, $basis, $note, $docs]) {
            query("INSERT INTO violation_types (code,name,penalty,severity,demerit_points,fine_first,fine_second,fine_third,fine_subsequent,accessory_penalty,legal_basis,status,note,documents) VALUES (?,?,?,?,?,?,?,?,?,?,?,'Active',?,?)", [$code, $name, $penalty, $severity, $demerits, $f1, $f2, $f3, $f4, $accessory, $basis, $note, json_encode($docs, JSON_THROW_ON_ERROR)]);
            $types[] = ['id' => (int) database()->lastInsertId(), 'demerits' => $demerits, 'fine' => $f1];
        }
        $fleet = [
            ['FAV-2041', '0601-00000831001', 'Sedan', 'Toyota', 'Vios 1.3 XLE', 'Silver', 'San Jose de Buenavista', 'T. Fornier St. fronting San Jose Public Market, Brgy. 4', 'Vehicle left unattended for 25 minutes along yellow no-parking curb fronting the market entrance.'],
            ['FAW-5183', '0601-00000831002', 'Motorcycle', 'Honda', 'Click 125i', 'Red', 'Sibalom', 'F. Cadiao St. corner Venegas St., Brgy. District III', 'Motorcycle rider entered a designated one-way street against posted directional signage.'],
            ['FBC-8492', '0601-00000831003', 'SUV', 'Mitsubishi', 'Montero Sport GLS', 'Jet Black', 'Hamtic', 'Iloilo-Antique National Road, Brgy. Poblacion 2', 'Left headlamp and rear brake light non-functional during evening roadside visibility check.'],
            ['FBD-3917', '0601-00000831004', 'Pickup', 'Nissan', 'Navara 2.5 VE Calibre', 'Alpine White', 'Belison', 'National Highway approach, Brgy. Poblacion', 'Driver unable to present current LTO Official Receipt and Certificate of Registration during checkpoint inspection.'],
            ['FBE-6204', '0601-00000831005', 'Van', 'Toyota', 'Hiace Commuter Deluxe', 'White', 'Patnongon', 'Real St. near Municipal Hall, Brgy. Poblacion', 'Passenger van stopped diagonally on the carriageway, obstructing northbound lane traffic.'],
            ['FBF-7419', '0601-00000831006', 'Motorcycle', 'Yamaha', 'Mio i 125', 'Race Blue', 'Bugasong', 'Ilaya St. fronting Bugasong Public Market, Brgy. Ilaya', 'Motorcycle parked within 4 meters of a street intersection corner blocking turning vehicles.'],
            ['FBG-1850', '0601-00000831007', 'Sedan', 'Honda', 'City 1.5 S CVT', 'Meteoroid Gray', 'Culasi', 'National Highway corner Centro Norte Road, Brgy. Centro Poblacion', 'Failed to obey posted No Left Turn regulatory sign at the public market junction.'],
            ['FBH-9326', '0601-00000831008', 'SUV', 'Ford', 'Everest 2.0 Titanium', 'Aluminum Metallic', 'Pandan', 'Pandan-Libertad National Road, Brgy. Centro Norte', 'Broken driver-side mirror and unserviceable signal indicators observed at LTO mobile checkpoint.'],
            ['FBJ-4075', '0601-00000831009', 'Pickup', 'Isuzu', 'D-Max 3.0 LS-A', 'Splash White', 'San Jose de Buenavista', 'Dalipe-Atabay Junction, Brgy. Funda-Dalipe', 'Driver presented only an expired photocopy of the Certificate of Registration without the current Official Receipt.'],
            ['FBK-2698', '0601-00000831010', 'Van', 'Nissan', 'Urvan NV350 15-Seater', 'Brilliant Silver', 'Sibalom', 'District I National Road near Sibalom Bridge, Brgy. District I', 'Utility van double-parked along the highway approach during peak morning commuter hours.'],
            ['FBL-5731', '0601-00000831011', 'Motorcycle', 'Suzuki', 'Burgman Street 125 EX', 'Matte Black', 'Hamtic', 'Guintas-Poblacion Junction, Brgy. Guintas', 'Motorcycle parked across the sidewalk ramp outside the barangay health station.'],
            ['FBM-8164', '0601-00000831012', 'Sedan', 'Mitsubishi', 'Mirage G4 GLX', 'Wine Red', 'Belison', 'Coastal Road intersection, Brgy. Maradiona', 'Proceeded through a posted Stop sign at the highway junction without yielding to main-road traffic.'],
            ['FBN-3409', '0601-00000831013', 'SUV', 'Toyota', 'Rush 1.5 G GR-S', 'Bronze Mica', 'Patnongon', 'National Road, Brgy. Carit-an', 'Both tail lamps and license plate light inoperative during early morning enforcement patrol.'],
            ['FBP-6927', '0601-00000831014', 'Pickup', 'Toyota', 'Hilux 2.4 Conquest', 'Nebula Blue', 'Bugasong', 'National Highway checkpoint, Brgy. Cubay North', 'No physical or digital LTO registration documents carried on board at the time of inspection.'],
            ['FBQ-1582', '0601-00000831015', 'Motorcycle', 'Kawasaki', 'Rouser NS200 FI', 'Pearl White', 'Culasi', 'Public Market Terminal Road, Brgy. Centro Sur', 'Motorcycle left idling inside the tricycle and jeepney terminal exit lane.'],
        ];
        $statuses = ['Pending', 'Under Review', 'Settled', 'Forwarded'];
        $holidays = holidayDateMap();
        foreach ($fleet as $index => [$plate, $mv, $type, $make, $model, $color, $municipality, $location, $remarks]) {
            $expiry = (new DateTimeImmutable())->modify($index % 5 === 0 ? '-2 months' : '+8 months')->format('Y-m-d');
            query('INSERT INTO vehicles (plate,plate_key,mv_file,mv_key,vehicle_type,make,model,color,registration_status,registration_expiry,owner_id,registered_owner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [$plate, normalizedIdentifier($plate), $mv, normalizedIdentifier($mv), $type, $make, $model, $color, $index % 5 === 0 ? 'Expired' : 'Active', $expiry, $ids['owner'], 'Rafael Reyes']);
            $vehicleId = (int) database()->lastInsertId();
            recordOwnershipHistory($vehicleId, $ids['owner'], 'Rafael Reyes', $ids['admin'], 'Initial provincial vehicle record');
            $occurred = (new DateTimeImmutable('today 09:30'))->modify('-' . (4 + $index * 3) . ' days');
            $typeInfo = $types[$index % count($types)];
            $contestDue = addWorkingDays($occurred->format('Y-m-d H:i:s'), 5, $holidays);
            $settleDue = addWorkingDays($occurred->format('Y-m-d H:i:s'), 15, $holidays);
            query("INSERT INTO violations (vehicle_id,type_id,recorded_by,agency,handled_by_agency,ticket_type,driver_name,driver_license_no,license_classification,snapshot_owner_id,snapshot_registered_owner,offense_count,assessed_fine,demerit_points,demerit_applied,enforcement_action,municipality,location,occurred_at,contest_due_date,settlement_due_date,status,remarks,created_at) VALUES (?,?,?,'LTO','LTO','e-TOP','Rafael Reyes','M06-21-847392','Non-Professional',?,'Rafael Reyes',1,?,?,0,'LTMS Alert Only',?,?,?,?,?,'Pending',?,?)", [$vehicleId, $typeInfo['id'], $ids['personnel'], $ids['owner'], $typeInfo['fine'], $typeInfo['demerits'], $municipality, $location, $occurred->format('Y-m-d H:i:s'), $contestDue, $settleDue, $remarks, $occurred->format('Y-m-d H:i:s')]);
            $violationId = (int) database()->lastInsertId();
            query('UPDATE violations SET citation=? WHERE id=?', ['EH-' . $occurred->format('Y') . '-' . str_pad((string) $violationId, 7, '0', STR_PAD_LEFT), $violationId]);
            query("INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,'Pending',?,?,?)", [$violationId, $ids['personnel'], 'Citation recorded during roadside inspection and e-TOP issued to driver (LTMS Alert Only).', $occurred->format('Y-m-d H:i:s')]);
            $status = $statuses[$index % count($statuses)];
            if ($status !== 'Pending') {
                $note = match ($status) {
                    'Settled' => 'Administrative fine settled at LTO San Jose District Office Cashier and verified against Official Receipt.',
                    'Forwarded' => 'Endorsed to LTO District Adjudication Officer for supervisory review and disposition.',
                    default => 'Driver submitted citation ticket, valid license, and vehicle OR/CR for adjudication review.',
                };
                if ($status === 'Settled') {
                    query("UPDATE violations SET status='Settled',demerit_applied=1,or_number=?,or_date=?,collecting_office='LTO Antique District Office Cashier (San Jose de Buenavista)',amount_paid=? WHERE id=?", ['LTO-OR-ANT-' . str_pad((string) $violationId, 5, '0', STR_PAD_LEFT), $occurred->modify('+1 day')->format('Y-m-d'), $typeInfo['fine'], $violationId]);
                } else {
                    query('UPDATE violations SET status=? WHERE id=?', [$status, $violationId]);
                }
                query('INSERT INTO violation_history (violation_id,status,changed_by,note,created_at) VALUES (?,?,?,?,?)', [$violationId, $status, $ids['personnel'], $note, $occurred->modify('+1 day')->format('Y-m-d H:i:s')]);
            }
        }
        // Historical imported statuses do not send unsolicited resolution mail.
        audit($ids['admin'], 'LOAD_LOCAL_DATA', 'users', 'Initialized core administrator, LTO enforcement officer, and vehicle owner accounts with fifteen registered vehicles and fifteen traffic citations.');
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
