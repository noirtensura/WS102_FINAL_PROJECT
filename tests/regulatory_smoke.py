"""Isolated PHP/MariaDB integration tests for LTO, PNP/HPG & Vehicle Owner regulatory workflows.

Covers:
1. Idempotent upgrade migration (20261124_regulatory_compliance.sql run twice)
2. RA 4136 Sec. 29/62 & DILG PNP deputation guards (TOP/e-TOP vs TCT/OVR, license confiscation ban)
3. DOTr MC 2026-001 / LTO MC MVL-2026-4846 holiday-aware 15-working-day calculation & overdue alarms
4. JAO 2014-01 escalating 1st/2nd/3rd/4th+ offense fines & RA 10930 demerit points
5. PNP-HPG clearance gate, cross-agency TOP handling, and Official Receipt (OR) settlement
6. Owner written contest submission, IDOR defenses, and LETAS adjudication (Granted/Dismissed vs Denied)
7. RA 12209 additional vehicle claims, sale/transfer reports, alarm-checked ownership transfers & history

Run: python tests/regulatory_smoke.py
"""
from __future__ import annotations

import argparse
import os
import subprocess

import backend_smoke as backend
from backend_smoke import ROOT, Sandbox, Client, check


def regulatory_workflows(s: Sandbox):
    admin, password = s.admin, s.password

    # 1. Verify idempotent migration can be applied twice to the sandbox DB without touching records
    migration_sql = (ROOT / 'database/migrations/20261124_regulatory_compliance.sql').read_text(encoding='utf-8')
    s.sql(migration_sql)
    s.sql(migration_sql)
    check(int(s.sql('SELECT COUNT(*) FROM holidays')) >= 40, 'Philippine & Antique holidays not seeded cleanly')

    # 2. Holiday calendar CRUD + RBAC
    boot = admin.call('bootstrap')
    check(boot['settings']['ltoSettlementDays'] == 15, 'Default LTO settlement working days should be 15')
    check(boot['settings']['ltoContestDays'] == 5, 'Default LTO contest working days should be 5')
    check(boot['settings']['demeritSuspensionThreshold'] == 10, 'Default RA 10930 suspension threshold should be 10')
    admin.call('holiday_save', {'date': '2026-03-10', 'name': 'Test Antique Special Holiday', 'scope': 'Provincial'})
    check(any(h['date'] == '2026-03-10' for h in admin.call('bootstrap')['holidays']), 'Custom holiday did not persist')

    # 3. Create LTO officer, Municipal (non-deputized) PNP officer, Deputized PNP-HPG officer, Expired-deputation PNP officer, and 2 verified owners
    lto_u = admin.call('user_save', {
        'name': 'LTO Regulator', 'username': 'reg_lto', 'email': 'reg_lto@example.test', 'phone': '09170000001',
        'role': 'personnel', 'group': 'lto', 'status': 'Active', 'badgeId': 'LTO-REG-01',
        'pnpUnit': 'LTO Antique District Office (San Jose)', 'password': password
    })['user']
    pnp_muni_u = admin.call('user_save', {
        'name': 'Municipal Police Officer', 'username': 'reg_pnp_muni', 'email': 'reg_pnp_muni@example.test', 'phone': '09170000002',
        'role': 'personnel', 'group': 'pnp', 'status': 'Active', 'badgeId': 'PNP-MUNI-01',
        'pnpUnit': 'Sibalom MPS Traffic Unit', 'password': password
    })['user']
    pnp_hpg_u = admin.call('user_save', {
        'name': 'HPG Deputized Officer', 'username': 'reg_pnp_hpg', 'email': 'reg_pnp_hpg@example.test', 'phone': '09170000003',
        'role': 'personnel', 'group': 'pnp', 'status': 'Active', 'badgeId': 'PNP-HPG-01',
        'deputationNo': 'LTO-DEP-R6-2026-009', 'deputationExpiry': '2029-12-31',
        'pnpUnit': 'Antique PHPT (Highway Patrol)', 'password': password
    })['user']
    pnp_exp_u = admin.call('user_save', {
        'name': 'Expired Deputation Officer', 'username': 'reg_pnp_exp', 'email': 'reg_pnp_exp@example.test', 'phone': '09170000004',
        'role': 'personnel', 'group': 'pnp', 'status': 'Active', 'badgeId': 'PNP-EXP-01',
        'deputationNo': 'LTO-DEP-R6-2020-001', 'deputationExpiry': '2022-01-01',
        'pnpUnit': 'Hamtic MPS', 'password': password
    })['user']
    check(lto_u['deputized'] is True, 'LTO personnel must be inherently deputized')
    check(pnp_muni_u['deputized'] is False, 'Non-deputized municipal PNP must not report deputized')
    check(pnp_hpg_u['deputized'] is True and pnp_hpg_u['deputationNo'] == 'LTO-DEP-R6-2026-009', 'Active HPG deputation did not persist')
    check(pnp_exp_u['deputized'] is False, 'Expired LTO deputation must not be treated as active')
    # Duplicate deputation number must be rejected
    admin.call('user_save', {
        'name': 'Duplicate Dep', 'username': 'reg_pnp_dup', 'email': 'reg_pnp_dup@example.test', 'phone': '09170000005',
        'role': 'personnel', 'group': 'pnp', 'status': 'Active', 'badgeId': 'PNP-DUP-01',
        'deputationNo': 'LTO-DEP-R6-2026-009', 'password': password
    }, expect=409)

    owner1 = admin.call('user_save', {
        'name': 'Juan Dela Cruz', 'username': 'reg_owner1', 'email': 'reg_owner1@example.test', 'phone': '09171111111',
        'role': 'owner', 'group': 'owner', 'status': 'Pending', 'license': 'M06-24-100001', 'password': password
    })['user']
    owner2 = admin.call('user_save', {
        'name': 'Maria Clara Santos', 'username': 'reg_owner2', 'email': 'reg_owner2@example.test', 'phone': '09172222222',
        'role': 'owner', 'group': 'owner', 'status': 'Pending', 'license': 'M06-24-100002', 'password': password
    })['user']
    admin.call('owner_verify', {'id': owner1['id']})
    admin.call('owner_verify', {'id': owner2['id']})

    car1 = admin.call('vehicle_save', {
        'plate': 'REG-1001', 'mv': '0601-00000991001', 'type': 'Motorcycle', 'make': 'Honda', 'model': 'Click 125i',
        'color': 'Red', 'reg': 'Active', 'regExpiry': '2027-08-15', 'ownerId': owner1['id']
    })['vehicle']
    car2 = admin.call('vehicle_save', {
        'plate': 'REG-2002', 'mv': '0601-00000992002', 'type': 'Sedan', 'make': 'Toyota', 'model': 'Vios',
        'color': 'Silver', 'reg': 'Active', 'regExpiry': '2027-09-20', 'ownerId': owner2['id']
    })['vehicle']
    check(len(car1['ownershipHistory']) == 1, 'Initial vehicle ownership history entry missing')

    # 4. Configure JAO 2014-01 / RA 10054 tiered category + validate demerit weight constraint
    admin.call('type_save', {
        'code': 'BAD-DEM', 'name': 'Bad Demerit Weight', 'severity': 'Light', 'demeritPoints': 2,
        'status': 'Active', 'note': '', 'docs': []
    }, expect=422)
    cat_helmet = admin.call('type_save', {
        'code': 'RA10054-REG', 'name': 'No Standard Motorcycle Helmet', 'severity': 'Less Grave', 'demeritPoints': 3,
        'fineFirst': '1500.00', 'fineSecond': '3000.00', 'fineThird': '5000.00', 'fineSubsequent': '10000.00',
        'accessoryPenalty': 'DL confiscation on 4th offense', 'legalBasis': 'RA 10054',
        'status': 'Active', 'note': 'ICC/PS helmet required.', 'docs': ['TOP / TCT', 'Valid License', 'OR/CR']
    })['type']
    check(cat_helmet['fineFirst'] == 1500.0 and cat_helmet['fineSecond'] == 3000.0 and cat_helmet['demeritPoints'] == 3, 'Tiered category fields did not persist')
    check('1,500.00' in cat_helmet['penalty'] and 'RA 10054' in cat_helmet['penalty'], 'Auto-formatted penalty summary missing')

    lto = Client(s.base); lto.login('reg_lto', password, 'personnel', 'LTO')
    pnp_muni = Client(s.base); pnp_muni.login('reg_pnp_muni', password, 'personnel', 'PNP')
    pnp_hpg = Client(s.base); pnp_hpg.login('reg_pnp_hpg', password, 'personnel', 'PNP')
    pnp_exp = Client(s.base); pnp_exp.login('reg_pnp_exp', password, 'personnel', 'PNP')
    own1 = Client(s.base); own1.login('reg_owner1', password, 'owner')
    own2 = Client(s.base); own2.login('reg_owner2', password, 'owner')

    # Non-admins cannot mutate holidays
    lto.call('holiday_save', {'date': '2026-07-01', 'name': 'Unauthorized', 'scope': 'Provincial'}, expect=403)
    own1.call('holiday_delete', {'date': '2026-03-10'}, expect=403)

    # 5. Test RA 4136 / DILG deputation & license confiscation guards
    # Choose a fixed past Monday in 2026 before custom holiday 2026-03-10 to test working-day math cleanly!
    # 2026-03-02 (Mon) + 5 working days = 2026-03-09 (Mon); + 15 working days skipping 2026-03-10 holiday = 2026-03-24 (Tue)!
    base_cit = {
        'vehicleId': car1['id'], 'typeId': cat_helmet['id'], 'municipality': 'Sibalom',
        'location': 'Venegas St., Brgy. Poblacion', 'at': '2026-03-02T09:00', 'remarks': 'Checkpoint check'
    }
    pnp_muni.call('violation_create', {**base_cit, 'ticketType': 'e-TOP'}, expect=422)
    pnp_muni.call('violation_create', {**base_cit, 'ticketType': 'TOP'}, expect=422)
    pnp_muni.call('violation_create', {**base_cit, 'ticketType': 'TCT', 'enforcementAction': 'License Confiscated - Statutory'}, expect=422)
    pnp_exp.call('violation_create', {**base_cit, 'ticketType': 'TOP'}, expect=422)
    lto.call('violation_create', {**base_cit, 'ticketType': 'TCT'}, expect=422)

    # Municipal PNP issues valid TCT (1st offense -> PHP 1,500; 7 working days skipping 2026-03-10 = 2026-03-12)
    muni_tct = pnp_muni.call('violation_create', {
        **base_cit, 'ticketType': 'TCT', 'externalTicketNo': 'SIB-TCT-001',
        'driverName': 'Borrowed Rider', 'driverLicense': 'M06-20-555555', 'licenseClassification': 'Non-Professional'
    }, expect=201)['violation']
    check(muni_tct['ticketType'] == 'TCT' and muni_tct['handledByAgency'] == 'PNP', 'Municipal TCT handling scope incorrect')
    check(muni_tct['offenseCount'] == 1 and muni_tct['assessedFine'] == 1500.0, '1st offense fine calculation incorrect')
    check(muni_tct['contestDueDate'] == '2026-03-09', f"Expected contestDueDate 2026-03-09, got {muni_tct['contestDueDate']}")
    check(muni_tct['settlementDueDate'] == '2026-03-12', f"Expected municipal 7-working-day due date 2026-03-12 (skipping 2026-03-10 holiday), got {muni_tct['settlementDueDate']}")
    check(muni_tct['isOverdue'] is True and muni_tct['workingDaysLeft'] < 0, 'Past-deadline citation should be marked overdue')
    check(muni_tct['driverName'] == 'Borrowed Rider' and muni_tct['snapshotRegisteredOwner'] == 'Juan Dela Cruz', 'Driver vs registered owner separation missing')

    # Deputized PNP-HPG officer issues e-TOP with Vehicle Impounded -> routed to LTO + HPG clearance Pending!
    # 2nd offense on same vehicle/category -> PHP 3,000; 15 working days from 2026-03-02 skipping 2026-03-10 = 2026-03-24!
    hpg_top = pnp_hpg.call('violation_create', {
        **base_cit, 'ticketType': 'e-TOP', 'externalTicketNo': 'HPG-TOP-2026-004',
        'driverName': 'Juan Dela Cruz', 'driverLicense': 'M06-24-100001', 'licenseClassification': 'Non-Professional',
        'enforcementAction': 'Vehicle Impounded', 'impoundLocation': 'Antique PHPT Compound, San Jose',
        'impoundReceiptNo': 'IMP-PHPT-004'
    }, expect=201)['violation']
    check(hpg_top['agency'] == 'PNP' and hpg_top['handledByAgency'] == 'LTO', 'Deputized HPG e-TOP should route handling to LTO')
    check(hpg_top['offenseCount'] == 2 and hpg_top['assessedFine'] == 3000.0, '2nd offense escalating fine incorrect')
    check(hpg_top['settlementDueDate'] == '2026-03-24', f"Expected 15-working-day LTO due date 2026-03-24 (skipping 2026-03-10), got {hpg_top['settlementDueDate']}")
    check(hpg_top['hpgClearanceStatus'] == 'Pending', 'Impounded PNP citation should require HPG clearance')

    # LTO sees deputized HPG TOP in bootstrap, but NOT municipal PNP TCT!
    lto_boot_ids = {v['id'] for v in lto.call('bootstrap')['violations']}
    check(hpg_top['id'] in lto_boot_ids and muni_tct['id'] not in lto_boot_ids, 'Cross-agency LTO handling scope failed')

    # LTO cannot settle while HPG clearance is Pending -> HTTP 409; LTO also cannot forge HPG clearance -> HTTP 403
    lto.call('violation_status', {'id': hpg_top['id'], 'status': 'Settled', 'note': 'Premature settle'}, expect=409)
    lto.call('hpg_clearance', {'violationId': hpg_top['id'], 'clearanceStatus': 'Cleared', 'clearanceRef': 'FAKE', 'note': 'Unauthorized'}, expect=403)

    # PNP-HPG records PHPT clearance -> now LTO settles with Official Receipt details!
    cleared = pnp_hpg.call('hpg_clearance', {
        'violationId': hpg_top['id'], 'clearanceStatus': 'Cleared',
        'clearanceRef': 'PHPT-CLR-2026-004', 'note': 'Macro-etching & alarm verified clear by Antique PHPT'
    })['violation']
    check(cleared['hpgClearanceStatus'] == 'Cleared' and cleared['hpgClearanceRef'] == 'PHPT-CLR-2026-004', 'HPG clearance did not persist')

    settled = lto.call('violation_status', {
        'id': hpg_top['id'], 'status': 'Settled', 'note': 'Settled at LTO San Jose Cashier',
        'orNumber': 'LTO-OR-0601-9981', 'orDate': '2026-03-15',
        'collectingOffice': 'LTO Antique District Office Cashier (San Jose)', 'amountPaid': '3000.00'
    })['violation']
    check(settled['status'] == 'Settled' and settled['demeritApplied'] is True and settled['orNumber'] == 'LTO-OR-0601-9981' and settled['amountPaid'] == 3000.0, 'OR settlement & demerit application failed')

    # 6. Owner Written Contest & LETAS Adjudication (Granted -> Dismissed with 0 demerits; Denied -> Under Review)
    recent_at = s.sql("SELECT DATE_FORMAT(DATE_SUB(NOW(), INTERVAL 2 HOUR),'%Y-%m-%dT%H:%i')")
    lto_cit1 = lto.call('violation_create', {
        **base_cit, 'at': recent_at, 'ticketType': 'e-TOP', 'remarks': '3rd offense helmet test'
    }, expect=201)['violation']
    check(lto_cit1['offenseCount'] == 3 and lto_cit1['assessedFine'] == 5000.0, '3rd offense escalating fine incorrect')

    # IDOR check: owner2 CANNOT contest owner1's citation
    own2.call('contest_submit', {
        'violationId': lto_cit1['id'], 'grounds': 'Mistaken Identity',
        'statement': 'Unauthorized contest attempt on another owner vehicle.'
    }, expect=404)
    # Short statement rejected
    own1.call('contest_submit', {'violationId': lto_cit1['id'], 'grounds': 'Mistaken Identity', 'statement': 'Short'}, expect=422)
    contested = own1.call('contest_submit', {
        'violationId': lto_cit1['id'], 'grounds': 'Already Registered / Valid Document',
        'statement': 'Helmet bore valid DTI ICC sticker verified on dashcam footage.',
        'evidenceSummary': 'Dashcam clip 2026-11-24 09:05 & ICC receipt #8821'
    }, expect=201)['violation']
    check(contested['status'] == 'Contested' and len(contested['contests']) == 1, 'Contest submission did not transition citation to Contested')
    # Duplicate active contest rejected
    own1.call('contest_submit', {
        'violationId': lto_cit1['id'], 'grounds': 'Other',
        'statement': 'Duplicate contest submission should be blocked.'
    }, expect=409)
    contest_id = contested['contests'][0]['id']
    lto.call('contest_review', {'contestId': contest_id, 'decision': 'Under Hearing', 'resolutionNote': 'Scheduled at San Jose LETAS desk'})
    dismissed = lto.call('contest_review', {
        'contestId': contest_id, 'decision': 'Granted', 'resolutionRef': 'LETAS-DISM-2026-019',
        'resolutionNote': 'ICC sticker confirmed valid upon hearing; citation dismissed.'
    })['violation']
    check(dismissed['status'] == 'Dismissed' and dismissed['demeritApplied'] is False and dismissed['resolutionRef'] == 'LETAS-DISM-2026-019', 'Granted contest did not dismiss citation cleanly')

    # Verify owner demerit summary: 3 pts from settled HPG TOP + 3 pts from overdue municipal TCT = 6 pts; 0 pts from Dismissed citation!
    own1_boot = own1.call('bootstrap')
    check(own1_boot['demeritSummary']['appliedPoints'] == 6, f"Expected 6 applied demerit pts (excluding Dismissed), got {own1_boot['demeritSummary']}")
    check(not own1_boot['ownershipRequests'], 'Owner bootstrap must keep ownershipRequests empty for scope compatibility')

    # Second contest denied -> returns to Under Review
    lto_cit2 = lto.call('violation_create', {
        **base_cit, 'vehicleId': car2['id'], 'at': recent_at, 'ticketType': 'e-TOP'
    }, expect=201)['violation']
    c2 = own2.call('contest_submit', {
        'violationId': lto_cit2['id'], 'grounds': 'Invalid Signage / Enforcer Error',
        'statement': 'Claiming checkpoint signage was obscured by parked truck.'
    }, expect=201)['violation']
    denied = lto.call('contest_review', {
        'contestId': c2['contests'][0]['id'], 'decision': 'Denied', 'resolutionRef': 'LETAS-AFF-2026-021',
        'resolutionNote': 'Signage verified compliant; citation affirmed for payment.'
    })['violation']
    check(denied['status'] == 'Under Review', 'Denied contest did not return citation to Under Review')

    # 7. RA 12209 Additional Vehicle Claim, Sale/Transfer Report & Unsettled Alarm Gate
    add_req = own1.call('vehicle_request_submit', {
        'requestType': 'Additional Vehicle', 'plate': 'NEW-8888', 'mv': '0601-00000998888',
        'vehicleType': 'Pickup', 'makeModel': 'Isuzu D-Max', 'deedOfSaleRef': 'DOC-99-P12-BK3', 'hpgMvccNo': 'HPG-MVCC-2026-771'
    }, expect=201)['request']
    check(add_req['requestType'] == 'Additional Vehicle' and add_req['hpgMvccNo'] == 'HPG-MVCC-2026-771', 'Additional vehicle claim did not persist')
    check(len(own1.call('bootstrap')['myVehicleRequests']) == 1, 'Owner myVehicleRequests missing submitted claim')

    # IDOR check: owner2 CANNOT file sale report on owner1's vehicle
    own2.call('vehicle_request_submit', {
        'requestType': 'Sale / Transfer Report', 'vehicleId': car1['id'],
        'deedOfSaleDate': '2026-05-01', 'deedOfSaleRef': 'FAKE-DEED', 'buyerName': 'Attacker'
    }, expect=404)

    # Unsettled Alarm Gate: car1 still has open muni_tct -> transferring directly to owner2 is BLOCKED (HTTP 409) unless explicitly overridden!
    admin.call('vehicle_link', {'vehicleId': car1['id'], 'ownerId': owner2['id']}, expect=409)
    admin.call('vehicle_link', {'vehicleId': car1['id'], 'ownerId': owner2['id'], 'overrideOpenAlarms': True, 'overrideReason': ''}, expect=409)
    admin.call('vehicle_link', {
        'vehicleId': car1['id'], 'ownerId': owner2['id'], 'deedOfSaleRef': 'DOC-142-P29-BK4',
        'hpgMvccNo': 'HPG-MVCC-2026-882', 'transferReason': 'LTO Transfer of Ownership',
        'overrideOpenAlarms': True, 'overrideReason': 'LTO District Chief Administrative Clearance'
    })
    updated_car1 = next(v for v in admin.call('bootstrap')['vehicles'] if v['id'] == car1['id'])
    check(updated_car1['ownerId'] == owner2['id'] and len(updated_car1['ownershipHistory']) == 2, 'Ownership transfer history not recorded')
    check(updated_car1['ownershipHistory'][0]['hpgMvccNo'] == 'HPG-MVCC-2026-882', 'HPG MVCC not recorded on ownership transfer')

    # Owner2 files RA 12209 Sale/Transfer Report on car2 -> Admin approves with unlinkOnSale=True
    sale_req = own2.call('vehicle_request_submit', {
        'requestType': 'Sale / Transfer Report', 'vehicleId': car2['id'],
        'deedOfSaleDate': '2026-05-10', 'deedOfSaleRef': 'DOC-310-P61-BK7',
        'buyerName': 'Pedro Penduko', 'buyerContact': '09179998888', 'hpgMvccNo': 'HPG-MVCC-2026-990'
    }, expect=201)['request']
    reviewed = admin.call('vehicle_request_review', {
        'id': sale_req['id'], 'decision': 'Approved', 'reviewNote': 'Closed Deed of Sale and HPG MVCC verified.', 'unlinkOnSale': True
    })['request']
    check(reviewed['status'] == 'Approved', 'Sale report review did not approve')
    updated_car2 = next(v for v in admin.call('bootstrap')['vehicles'] if v['id'] == car2['id'])
    check(updated_car2['ownerId'] is None and updated_car2['regOwner'] == 'Pedro Penduko', 'Approved sale report did not unlink seller and record buyer')

    # Clean up custom holiday test
    admin.call('holiday_delete', {'date': '2026-03-10'})
    check(not any(h['date'] == '2026-03-10' for h in admin.call('bootstrap')['holidays']), 'Holiday delete did not persist')

    print(f'PASS: {backend.CHECKS} regulatory compliance assertions (idempotent migration, RA 4136/DILG deputation, 15-working-day holidays, JAO 2014-01 tiers, RA 10930 demerits, HPG clearance gate, OR settlement, LETAS contests, RA 12209 transfers & alarm gate).')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', action='store_true')
    args = parser.parse_args()
    with Sandbox() as sandbox:
        regulatory_workflows(sandbox)
        if args.browser:
            env = dict(os.environ, EHULI_TEST_URL=sandbox.base, EHULI_TEST_PASSWORD=sandbox.password)
            subprocess.run(['node', str(ROOT / 'tests/regulatory_frontend_smoke.cjs')], env=env, cwd=ROOT, check=True, timeout=180)
    print('PASS: isolated regulatory test database and temporary processes cleaned up.')


if __name__ == '__main__':
    main()
