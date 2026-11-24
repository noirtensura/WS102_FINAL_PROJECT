-- Additive, idempotent regulatory compliance upgrade for an existing eHuli database.
-- Covers LTO JAO 2014-01 tiers, RA 10930 demerit points, DOTr MC 2026-001 / LTO MC MVL-2026-4846
-- 15-working-day settlement & non-confiscation rules, RA 4136 / DILG PNP deputation & ticket separation,
-- LETAS contest/adjudication & Official Receipt tracking, and RA 12209 / PNP-HPG ownership transfer records.
-- Compatible with MariaDB 10.4+ and MySQL 8+. Existing data is never dropped.

SET NAMES utf8mb4;
SET time_zone = '+08:00';

-- 1. New reference & workflow tables
CREATE TABLE IF NOT EXISTS holidays (
  holiday_date DATE NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  scope ENUM('National','Provincial') NOT NULL DEFAULT 'National'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicle_ownership_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  owner_id BIGINT UNSIGNED NULL,
  registered_owner VARCHAR(150) NOT NULL DEFAULT '',
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  transfer_reason VARCHAR(200) NOT NULL DEFAULT '',
  deed_of_sale_ref VARCHAR(80) NOT NULL DEFAULT '',
  hpg_mvcc_no VARCHAR(64) NOT NULL DEFAULT '',
  recorded_by BIGINT UNSIGNED NULL,
  KEY ix_voh_vehicle (vehicle_id, id),
  KEY ix_voh_owner (owner_id),
  CONSTRAINT fk_voh_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT fk_voh_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_voh_actor FOREIGN KEY (recorded_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contest_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  violation_id BIGINT UNSIGNED NOT NULL,
  owner_id BIGINT UNSIGNED NOT NULL,
  grounds ENUM('Mistaken Identity','Incorrect Plate / Vehicle','Invalid Signage / Enforcer Error','Already Registered / Valid Document','Vehicle Sold Prior to Apprehension','Other') NOT NULL,
  statement TEXT NOT NULL,
  evidence_summary VARCHAR(500) NOT NULL DEFAULT '',
  status ENUM('Submitted','Under Hearing','Granted','Denied') NOT NULL DEFAULT 'Submitted',
  reviewed_by BIGINT UNSIGNED NULL,
  resolution_note TEXT NOT NULL,
  resolution_ref VARCHAR(80) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME NULL,
  KEY ix_contest_violation (violation_id, id),
  KEY ix_contest_owner (owner_id, id),
  KEY ix_contest_status (status, created_at),
  CONSTRAINT fk_contest_violation FOREIGN KEY (violation_id) REFERENCES violations(id),
  CONSTRAINT fk_contest_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_contest_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- 2. Personnel deputation & unit fields on users
SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='deputation_no') = 0,
  'ALTER TABLE users ADD COLUMN deputation_no VARCHAR(64) NULL AFTER badge_id',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='deputation_expiry') = 0,
  'ALTER TABLE users ADD COLUMN deputation_expiry DATE NULL AFTER deputation_no',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND COLUMN_NAME='pnp_unit') = 0,
  'ALTER TABLE users ADD COLUMN pnp_unit VARCHAR(120) NOT NULL DEFAULT '''' AFTER position',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users' AND INDEX_NAME='uq_users_deputation') = 0,
  'ALTER TABLE users ADD UNIQUE KEY uq_users_deputation (deputation_no)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

-- 3. Ownership claim & RA 12209 sale/transfer report fields on ownership_requests
SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='request_type') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN request_type ENUM(''Initial Claim'',''Additional Vehicle'',''Sale / Transfer Report'') NOT NULL DEFAULT ''Initial Claim'' AFTER owner_id',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='vehicle_id') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN vehicle_id BIGINT UNSIGNED NULL AFTER request_type',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='deed_of_sale_date') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN deed_of_sale_date DATE NULL AFTER make_model',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='deed_of_sale_ref') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN deed_of_sale_ref VARCHAR(80) NOT NULL DEFAULT '''' AFTER deed_of_sale_date',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='hpg_mvcc_no') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN hpg_mvcc_no VARCHAR(64) NOT NULL DEFAULT '''' AFTER deed_of_sale_ref',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='buyer_name') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN buyer_name VARCHAR(150) NOT NULL DEFAULT '''' AFTER hpg_mvcc_no',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='buyer_contact') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN buyer_contact VARCHAR(80) NOT NULL DEFAULT '''' AFTER buyer_name',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='review_note') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN review_note VARCHAR(500) NOT NULL DEFAULT '''' AFTER buyer_contact',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='reviewed_by') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN reviewed_by BIGINT UNSIGNED NULL AFTER review_note',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='reviewed_at') = 0,
  'ALTER TABLE ownership_requests ADD COLUMN reviewed_at DATETIME NULL AFTER reviewed_by',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND COLUMN_NAME='status' AND COLUMN_TYPE LIKE '%Approved%') = 0,
  'ALTER TABLE ownership_requests MODIFY COLUMN status ENUM(''Pending'',''Reviewed'',''Approved'',''Rejected'') NOT NULL DEFAULT ''Pending''',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND INDEX_NAME='ix_requests_vehicle') = 0,
  'ALTER TABLE ownership_requests ADD KEY ix_requests_vehicle (vehicle_id)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND INDEX_NAME='ix_requests_status') = 0,
  'ALTER TABLE ownership_requests ADD KEY ix_requests_status (status, created_at)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND CONSTRAINT_NAME='fk_requests_vehicle') = 0,
  'ALTER TABLE ownership_requests ADD CONSTRAINT fk_requests_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='ownership_requests' AND CONSTRAINT_NAME='fk_requests_reviewer') = 0,
  'ALTER TABLE ownership_requests ADD CONSTRAINT fk_requests_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

-- 4. JAO 2014-01 tiered penalties & RA 10930 demerit points on violation_types
SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='severity') = 0,
  'ALTER TABLE violation_types ADD COLUMN severity ENUM(''Light'',''Less Grave'',''Grave'') NOT NULL DEFAULT ''Light'' AFTER penalty',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='demerit_points') = 0,
  'ALTER TABLE violation_types ADD COLUMN demerit_points TINYINT UNSIGNED NOT NULL DEFAULT 1 AFTER severity',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='fine_first') = 0,
  'ALTER TABLE violation_types ADD COLUMN fine_first DECIMAL(10,2) NULL AFTER demerit_points',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='fine_second') = 0,
  'ALTER TABLE violation_types ADD COLUMN fine_second DECIMAL(10,2) NULL AFTER fine_first',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='fine_third') = 0,
  'ALTER TABLE violation_types ADD COLUMN fine_third DECIMAL(10,2) NULL AFTER fine_second',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='fine_subsequent') = 0,
  'ALTER TABLE violation_types ADD COLUMN fine_subsequent DECIMAL(10,2) NULL AFTER fine_third',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='accessory_penalty') = 0,
  'ALTER TABLE violation_types ADD COLUMN accessory_penalty VARCHAR(255) NOT NULL DEFAULT '''' AFTER fine_subsequent',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_types' AND COLUMN_NAME='legal_basis') = 0,
  'ALTER TABLE violation_types ADD COLUMN legal_basis VARCHAR(120) NOT NULL DEFAULT '''' AFTER accessory_penalty',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

-- 5. Regulatory fields on violations & violation_history
SET @had_handled := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='handled_by_agency');
SET @q := IF(@had_handled = 0, 'ALTER TABLE violations ADD COLUMN handled_by_agency ENUM(''LTO'',''PNP'') NOT NULL DEFAULT ''LTO'' AFTER agency', 'SELECT 1');
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;
SET @q := IF(@had_handled = 0, 'UPDATE violations SET handled_by_agency = agency', 'SELECT 1');
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @had_ticket := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='ticket_type');
SET @q := IF(@had_ticket = 0, 'ALTER TABLE violations ADD COLUMN ticket_type ENUM(''TOP'',''e-TOP'',''TCT'',''OVR'') NOT NULL DEFAULT ''e-TOP'' AFTER handled_by_agency', 'SELECT 1');
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;
SET @q := IF(@had_ticket = 0, 'UPDATE violations SET ticket_type = IF(agency=''LTO'',''e-TOP'',''TCT'')', 'SELECT 1');
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='external_ticket_no') = 0,
  'ALTER TABLE violations ADD COLUMN external_ticket_no VARCHAR(40) NULL AFTER ticket_type',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='driver_name') = 0,
  'ALTER TABLE violations ADD COLUMN driver_name VARCHAR(150) NOT NULL DEFAULT '''' AFTER external_ticket_no',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='driver_license_no') = 0,
  'ALTER TABLE violations ADD COLUMN driver_license_no VARCHAR(40) NULL AFTER driver_name',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='license_classification') = 0,
  'ALTER TABLE violations ADD COLUMN license_classification ENUM(''Non-Professional'',''Professional'',''Student Permit'',''Unlicensed'',''Not Specified'') NOT NULL DEFAULT ''Not Specified'' AFTER driver_license_no',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='snapshot_owner_id') = 0,
  'ALTER TABLE violations ADD COLUMN snapshot_owner_id BIGINT UNSIGNED NULL AFTER license_classification',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='snapshot_registered_owner') = 0,
  'ALTER TABLE violations ADD COLUMN snapshot_registered_owner VARCHAR(150) NOT NULL DEFAULT '''' AFTER snapshot_owner_id',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='offense_count') = 0,
  'ALTER TABLE violations ADD COLUMN offense_count TINYINT UNSIGNED NOT NULL DEFAULT 1 AFTER snapshot_registered_owner',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='assessed_fine') = 0,
  'ALTER TABLE violations ADD COLUMN assessed_fine DECIMAL(10,2) NULL AFTER offense_count',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='demerit_points') = 0,
  'ALTER TABLE violations ADD COLUMN demerit_points TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER assessed_fine',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='demerit_applied') = 0,
  'ALTER TABLE violations ADD COLUMN demerit_applied TINYINT(1) NOT NULL DEFAULT 0 AFTER demerit_points',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='enforcement_action') = 0,
  'ALTER TABLE violations ADD COLUMN enforcement_action ENUM(''LTMS Alert Only'',''Vehicle Impounded'',''Plate Confiscated'',''License Confiscated - Statutory'') NOT NULL DEFAULT ''LTMS Alert Only'' AFTER demerit_applied',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='impound_location') = 0,
  'ALTER TABLE violations ADD COLUMN impound_location VARCHAR(180) NOT NULL DEFAULT '''' AFTER enforcement_action',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='impound_receipt_no') = 0,
  'ALTER TABLE violations ADD COLUMN impound_receipt_no VARCHAR(64) NOT NULL DEFAULT '''' AFTER impound_location',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='contest_due_date') = 0,
  'ALTER TABLE violations ADD COLUMN contest_due_date DATE NULL AFTER occurred_at',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='settlement_due_date') = 0,
  'ALTER TABLE violations ADD COLUMN settlement_due_date DATE NULL AFTER contest_due_date',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='hpg_clearance_status') = 0,
  'ALTER TABLE violations ADD COLUMN hpg_clearance_status ENUM(''Not Required'',''Pending'',''Cleared'') NOT NULL DEFAULT ''Not Required'' AFTER settlement_due_date',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='hpg_clearance_ref') = 0,
  'ALTER TABLE violations ADD COLUMN hpg_clearance_ref VARCHAR(64) NOT NULL DEFAULT '''' AFTER hpg_clearance_status',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='status' AND COLUMN_TYPE LIKE '%Contested%') = 0,
  'ALTER TABLE violations MODIFY COLUMN status ENUM(''Pending'',''Under Review'',''Contested'',''Settled'',''Dismissed'',''Forwarded'') NOT NULL DEFAULT ''Pending''',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violation_history' AND COLUMN_NAME='status' AND COLUMN_TYPE LIKE '%Contested%') = 0,
  'ALTER TABLE violation_history MODIFY COLUMN status ENUM(''Pending'',''Under Review'',''Contested'',''Settled'',''Dismissed'',''Forwarded'') NOT NULL',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='or_number') = 0,
  'ALTER TABLE violations ADD COLUMN or_number VARCHAR(64) NULL AFTER status',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='or_date') = 0,
  'ALTER TABLE violations ADD COLUMN or_date DATE NULL AFTER or_number',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='collecting_office') = 0,
  'ALTER TABLE violations ADD COLUMN collecting_office VARCHAR(150) NOT NULL DEFAULT '''' AFTER or_date',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='amount_paid') = 0,
  'ALTER TABLE violations ADD COLUMN amount_paid DECIMAL(10,2) NULL AFTER collecting_office',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND COLUMN_NAME='resolution_ref') = 0,
  'ALTER TABLE violations ADD COLUMN resolution_ref VARCHAR(80) NOT NULL DEFAULT '''' AFTER amount_paid',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND INDEX_NAME='ix_violations_handled_status') = 0,
  'ALTER TABLE violations ADD KEY ix_violations_handled_status (handled_by_agency, status, occurred_at)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND INDEX_NAME='ix_violations_due') = 0,
  'ALTER TABLE violations ADD KEY ix_violations_due (status, settlement_due_date)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND INDEX_NAME='ix_violations_driver_license') = 0,
  'ALTER TABLE violations ADD KEY ix_violations_driver_license (driver_license_no)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='violations' AND CONSTRAINT_NAME='fk_violations_snapshot_owner') = 0,
  'ALTER TABLE violations ADD CONSTRAINT fk_violations_snapshot_owner FOREIGN KEY (snapshot_owner_id) REFERENCES users(id)',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

-- 6. Regulatory policy settings on system_settings
SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='system_settings' AND COLUMN_NAME='lto_settlement_days') = 0,
  'ALTER TABLE system_settings ADD COLUMN lto_settlement_days TINYINT UNSIGNED NOT NULL DEFAULT 15 AFTER retention_days',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='system_settings' AND COLUMN_NAME='lto_contest_days') = 0,
  'ALTER TABLE system_settings ADD COLUMN lto_contest_days TINYINT UNSIGNED NOT NULL DEFAULT 5 AFTER lto_settlement_days',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='system_settings' AND COLUMN_NAME='municipal_settlement_days') = 0,
  'ALTER TABLE system_settings ADD COLUMN municipal_settlement_days TINYINT UNSIGNED NOT NULL DEFAULT 7 AFTER lto_contest_days',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='system_settings' AND COLUMN_NAME='demerit_suspension_threshold') = 0,
  'ALTER TABLE system_settings ADD COLUMN demerit_suspension_threshold TINYINT UNSIGNED NOT NULL DEFAULT 10 AFTER municipal_settlement_days',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

SET @q := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='system_settings' AND COLUMN_NAME='demerit_revocation_threshold') = 0,
  'ALTER TABLE system_settings ADD COLUMN demerit_revocation_threshold TINYINT UNSIGNED NOT NULL DEFAULT 40 AFTER demerit_suspension_threshold',
  'SELECT 1'
);
PREPARE s FROM @q; EXECUTE s; DEALLOCATE PREPARE s;

-- 7. Seed Philippine National & Antique Provincial Holidays (2025-2027)
INSERT IGNORE INTO holidays (holiday_date,name,scope) VALUES
 ('2025-01-01','New Year''s Day','National'),
 ('2025-02-11','Evelio Javier Day (Antique)','Provincial'),
 ('2025-04-09','Araw ng Kagitingan','National'),
 ('2025-04-17','Maundy Thursday','National'),
 ('2025-04-18','Good Friday','National'),
 ('2025-05-01','Labor Day','National'),
 ('2025-06-12','Independence Day','National'),
 ('2025-08-21','Ninoy Aquino Day','National'),
 ('2025-08-25','National Heroes Day','National'),
 ('2025-11-01','All Saints'' Day','National'),
 ('2025-11-30','Bonifacio Day','National'),
 ('2025-12-08','Feast of the Immaculate Conception','National'),
 ('2025-12-25','Christmas Day','National'),
 ('2025-12-30','Rizal Day','National'),
 ('2026-01-01','New Year''s Day','National'),
 ('2026-02-11','Evelio Javier Day (Antique)','Provincial'),
 ('2026-04-02','Maundy Thursday','National'),
 ('2026-04-03','Good Friday','National'),
 ('2026-04-09','Araw ng Kagitingan','National'),
 ('2026-05-01','Labor Day','National'),
 ('2026-06-12','Independence Day','National'),
 ('2026-08-21','Ninoy Aquino Day','National'),
 ('2026-08-31','National Heroes Day','National'),
 ('2026-11-01','All Saints'' Day','National'),
 ('2026-11-30','Bonifacio Day','National'),
 ('2026-12-08','Feast of the Immaculate Conception','National'),
 ('2026-12-25','Christmas Day','National'),
 ('2026-12-30','Rizal Day','National'),
 ('2027-01-01','New Year''s Day','National'),
 ('2027-02-11','Evelio Javier Day (Antique)','Provincial'),
 ('2027-03-25','Maundy Thursday','National'),
 ('2027-03-26','Good Friday','National'),
 ('2027-04-09','Araw ng Kagitingan','National'),
 ('2027-05-01','Labor Day','National'),
 ('2027-06-12','Independence Day','National'),
 ('2027-08-21','Ninoy Aquino Day','National'),
 ('2027-08-30','National Heroes Day','National'),
 ('2027-11-01','All Saints'' Day','National'),
 ('2027-11-30','Bonifacio Day','National'),
 ('2027-12-08','Feast of the Immaculate Conception','National'),
 ('2027-12-25','Christmas Day','National'),
 ('2027-12-30','Rizal Day','National');
