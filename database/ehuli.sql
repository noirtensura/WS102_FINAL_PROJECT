-- eHuli database for MySQL 8 / MariaDB 10.4+ (XAMPP).
-- Import once into a fresh database. Reference data only: no accounts or records.
-- Existing tables and user records are never dropped by this script.
CREATE DATABASE IF NOT EXISTS ehuli CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ehuli;
SET NAMES utf8mb4;
SET time_zone = '+08:00';

CREATE TABLE IF NOT EXISTS role_groups (
  group_key VARCHAR(20) NOT NULL PRIMARY KEY,
  label VARCHAR(80) NOT NULL,
  role ENUM('admin','personnel','owner') NOT NULL,
  agency ENUM('System','LTO','PNP','') NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS permissions (
  permission_key VARCHAR(40) NOT NULL PRIMARY KEY,
  label VARCHAR(120) NOT NULL,
  description VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS role_permissions (
  group_key VARCHAR(20) NOT NULL,
  permission_key VARCHAR(40) NOT NULL,
  allowed TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (group_key, permission_key),
  CONSTRAINT fk_role_permission_group FOREIGN KEY (group_key) REFERENCES role_groups(group_key),
  CONSTRAINT fk_role_permission_permission FOREIGN KEY (permission_key) REFERENCES permissions(permission_key),
  CONSTRAINT chk_role_permission_boolean CHECK (allowed IN (0,1))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS municipalities (
  name VARCHAR(80) NOT NULL PRIMARY KEY
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS holidays (
  holiday_date DATE NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  scope ENUM('National','Provincial') NOT NULL DEFAULT 'National'
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(32) NOT NULL DEFAULT '',
  group_key VARCHAR(20) NOT NULL,
  status ENUM('Pending','Active','Inactive','Suspended') NOT NULL DEFAULT 'Pending',
  verification ENUM('Pending','Verified') NOT NULL DEFAULT 'Pending',
  id_check JSON NULL,
  license_number VARCHAR(40) NULL,
  badge_id VARCHAR(64) NULL,
  deputation_no VARCHAR(64) NULL,
  deputation_expiry DATE NULL,
  address VARCHAR(255) NOT NULL DEFAULT '',
  position VARCHAR(120) NOT NULL DEFAULT '',
  pnp_unit VARCHAR(120) NOT NULL DEFAULT '',
  municipality VARCHAR(80) NULL,
  auth_version INT UNSIGNED NOT NULL DEFAULT 1,
  last_login DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_license (license_number),
  UNIQUE KEY uq_users_badge (badge_id),
  UNIQUE KEY uq_users_deputation (deputation_no),
  KEY ix_users_group_status (group_key, status),
  CONSTRAINT fk_users_group FOREIGN KEY (group_key) REFERENCES role_groups(group_key),
  CONSTRAINT fk_users_municipality FOREIGN KEY (municipality) REFERENCES municipalities(name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  plate VARCHAR(32) NULL,
  plate_key VARCHAR(32) NULL,
  mv_file VARCHAR(64) NULL,
  mv_key VARCHAR(64) NULL,
  conduction VARCHAR(40) NULL,
  conduction_key VARCHAR(40) NULL,
  vehicle_type VARCHAR(50) NOT NULL,
  make VARCHAR(80) NOT NULL,
  model VARCHAR(100) NOT NULL,
  color VARCHAR(40) NOT NULL DEFAULT '',
  registration_status ENUM('Active','Expired','Conduction') NOT NULL DEFAULT 'Active',
  registration_expiry DATE NULL,
  owner_id BIGINT UNSIGNED NULL,
  registered_owner VARCHAR(150) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_vehicle_plate (plate_key),
  UNIQUE KEY uq_vehicle_mv (mv_key),
  UNIQUE KEY uq_vehicle_conduction (conduction_key),
  KEY ix_vehicle_owner (owner_id),
  CONSTRAINT fk_vehicles_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT chk_vehicle_identifier CHECK (plate_key IS NOT NULL OR mv_key IS NOT NULL OR conduction_key IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ownership_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  request_type ENUM('Initial Claim','Additional Vehicle','Sale / Transfer Report') NOT NULL DEFAULT 'Initial Claim',
  vehicle_id BIGINT UNSIGNED NULL,
  plate VARCHAR(32) NOT NULL,
  mv_file VARCHAR(64) NOT NULL,
  vehicle_type VARCHAR(50) NOT NULL,
  make_model VARCHAR(180) NOT NULL,
  deed_of_sale_date DATE NULL,
  deed_of_sale_ref VARCHAR(80) NOT NULL DEFAULT '',
  hpg_mvcc_no VARCHAR(64) NOT NULL DEFAULT '',
  buyer_name VARCHAR(150) NOT NULL DEFAULT '',
  buyer_contact VARCHAR(80) NOT NULL DEFAULT '',
  review_note VARCHAR(500) NOT NULL DEFAULT '',
  reviewed_by BIGINT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  status ENUM('Pending','Reviewed','Approved','Rejected') NOT NULL DEFAULT 'Pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_requests_owner (owner_id),
  KEY ix_requests_vehicle (vehicle_id),
  KEY ix_requests_status (status, created_at),
  CONSTRAINT fk_requests_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_requests_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT fk_requests_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id)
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

CREATE TABLE IF NOT EXISTS violation_types (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL,
  name VARCHAR(180) NOT NULL,
  penalty VARCHAR(160) NOT NULL DEFAULT '',
  severity ENUM('Light','Less Grave','Grave') NOT NULL DEFAULT 'Light',
  demerit_points TINYINT UNSIGNED NOT NULL DEFAULT 1,
  fine_first DECIMAL(10,2) NULL,
  fine_second DECIMAL(10,2) NULL,
  fine_third DECIMAL(10,2) NULL,
  fine_subsequent DECIMAL(10,2) NULL,
  accessory_penalty VARCHAR(255) NOT NULL DEFAULT '',
  legal_basis VARCHAR(120) NOT NULL DEFAULT '',
  status ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
  note TEXT NOT NULL,
  documents JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_violation_type_code (code),
  CONSTRAINT chk_vtype_demerit CHECK (demerit_points IN (0,1,3,5))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS violations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  citation VARCHAR(40) NULL,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  type_id BIGINT UNSIGNED NOT NULL,
  recorded_by BIGINT UNSIGNED NOT NULL,
  agency ENUM('LTO','PNP') NOT NULL,
  handled_by_agency ENUM('LTO','PNP') NOT NULL DEFAULT 'LTO',
  ticket_type ENUM('TOP','e-TOP','TCT','OVR') NOT NULL DEFAULT 'e-TOP',
  external_ticket_no VARCHAR(40) NULL,
  driver_name VARCHAR(150) NOT NULL DEFAULT '',
  driver_license_no VARCHAR(40) NULL,
  license_classification ENUM('Non-Professional','Professional','Student Permit','Unlicensed','Not Specified') NOT NULL DEFAULT 'Not Specified',
  snapshot_owner_id BIGINT UNSIGNED NULL,
  snapshot_registered_owner VARCHAR(150) NOT NULL DEFAULT '',
  offense_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
  assessed_fine DECIMAL(10,2) NULL,
  demerit_points TINYINT UNSIGNED NOT NULL DEFAULT 0,
  demerit_applied TINYINT(1) NOT NULL DEFAULT 0,
  enforcement_action ENUM('LTMS Alert Only','Vehicle Impounded','Plate Confiscated','License Confiscated - Statutory') NOT NULL DEFAULT 'LTMS Alert Only',
  impound_location VARCHAR(180) NOT NULL DEFAULT '',
  impound_receipt_no VARCHAR(64) NOT NULL DEFAULT '',
  municipality VARCHAR(80) NOT NULL,
  location VARCHAR(255) NOT NULL,
  occurred_at DATETIME NOT NULL,
  contest_due_date DATE NULL,
  settlement_due_date DATE NULL,
  hpg_clearance_status ENUM('Not Required','Pending','Cleared') NOT NULL DEFAULT 'Not Required',
  hpg_clearance_ref VARCHAR(64) NOT NULL DEFAULT '',
  status ENUM('Pending','Under Review','Contested','Settled','Dismissed','Forwarded') NOT NULL DEFAULT 'Pending',
  or_number VARCHAR(64) NULL,
  or_date DATE NULL,
  collecting_office VARCHAR(150) NOT NULL DEFAULT '',
  amount_paid DECIMAL(10,2) NULL,
  resolution_ref VARCHAR(80) NOT NULL DEFAULT '',
  remarks TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_violations_citation (citation),
  KEY ix_violations_vehicle_date (vehicle_id, occurred_at),
  KEY ix_violations_agency_status_date (agency, status, occurred_at),
  KEY ix_violations_handled_status (handled_by_agency, status, occurred_at),
  KEY ix_violations_due (status, settlement_due_date),
  KEY ix_violations_driver_license (driver_license_no),
  KEY ix_violations_recorded_by (recorded_by),
  CONSTRAINT fk_violations_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT fk_violations_type FOREIGN KEY (type_id) REFERENCES violation_types(id),
  CONSTRAINT fk_violations_user FOREIGN KEY (recorded_by) REFERENCES users(id),
  CONSTRAINT fk_violations_snapshot_owner FOREIGN KEY (snapshot_owner_id) REFERENCES users(id),
  CONSTRAINT fk_violations_municipality FOREIGN KEY (municipality) REFERENCES municipalities(name),
  CONSTRAINT chk_violations_demerit_applied CHECK (demerit_applied IN (0,1))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS violation_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  violation_id BIGINT UNSIGNED NOT NULL,
  status ENUM('Pending','Under Review','Contested','Settled','Dismissed','Forwarded') NOT NULL,
  changed_by BIGINT UNSIGNED NOT NULL,
  note TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_history_violation (violation_id, id),
  CONSTRAINT fk_history_violation FOREIGN KEY (violation_id) REFERENCES violations(id),
  CONSTRAINT fk_history_user FOREIGN KEY (changed_by) REFERENCES users(id)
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

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  action VARCHAR(45) NOT NULL,
  target_table VARCHAR(45) NOT NULL,
  description TEXT NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_audit_created (created_at),
  KEY ix_audit_user (user_id),
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  session_timeout SMALLINT UNSIGNED NOT NULL DEFAULT 15,
  max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,
  min_password TINYINT UNSIGNED NOT NULL DEFAULT 10,
  retention_days SMALLINT UNSIGNED NOT NULL DEFAULT 365,
  lto_settlement_days TINYINT UNSIGNED NOT NULL DEFAULT 15,
  lto_contest_days TINYINT UNSIGNED NOT NULL DEFAULT 5,
  municipal_settlement_days TINYINT UNSIGNED NOT NULL DEFAULT 7,
  demerit_suspension_threshold TINYINT UNSIGNED NOT NULL DEFAULT 10,
  demerit_revocation_threshold TINYINT UNSIGNED NOT NULL DEFAULT 40,
  CONSTRAINT chk_settings_singleton CHECK (id = 1),
  CONSTRAINT chk_settings_timeout CHECK (session_timeout BETWEEN 5 AND 120),
  CONSTRAINT chk_settings_attempts CHECK (max_attempts BETWEEN 3 AND 10),
  CONSTRAINT chk_settings_password CHECK (min_password BETWEEN 10 AND 72),
  CONSTRAINT chk_settings_retention CHECK (retention_days BETWEEN 30 AND 3650),
  CONSTRAINT chk_settings_lto_days CHECK (lto_settlement_days BETWEEN 5 AND 60),
  CONSTRAINT chk_settings_contest_days CHECK (lto_contest_days BETWEEN 3 AND 30),
  CONSTRAINT chk_settings_muni_days CHECK (municipal_settlement_days BETWEEN 3 AND 30),
  CONSTRAINT chk_settings_demerit_susp CHECK (demerit_suspension_threshold BETWEEN 5 AND 40),
  CONSTRAINT chk_settings_demerit_rev CHECK (demerit_revocation_threshold BETWEEN 10 AND 100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_attempts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  purpose ENUM('login','register') NOT NULL,
  ip_address VARCHAR(45) NOT NULL,
  identifier_hash CHAR(64) NOT NULL,
  successful TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_attempts_ip (purpose, ip_address, created_at),
  KEY ix_attempts_identifier (purpose, identifier_hash, created_at),
  CONSTRAINT chk_attempt_success CHECK (successful IN (0,1))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_outbox (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  violation_id BIGINT UNSIGNED NOT NULL,
  history_id BIGINT UNSIGNED NOT NULL,
  owner_id BIGINT UNSIGNED NOT NULL,
  recipient_email VARCHAR(190) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  message_id VARCHAR(255) NOT NULL,
  status ENUM('Pending','Sending','Sent','Failed','Cancelled') NOT NULL DEFAULT 'Pending',
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_attempt_at DATETIME NULL,
  last_error VARCHAR(255) NOT NULL DEFAULT '',
  sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_email_history (history_id),
  KEY ix_email_due (status, next_attempt_at),
  CONSTRAINT fk_email_violation FOREIGN KEY (violation_id) REFERENCES violations(id),
  CONSTRAINT fk_email_history FOREIGN KEY (history_id) REFERENCES violation_history(id),
  CONSTRAINT fk_email_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) ENGINE=InnoDB;

INSERT IGNORE INTO role_groups (group_key,label,role,agency) VALUES
 ('admin','Administrator','admin','System'),
 ('lto','LTO Personnel','personnel','LTO'),
 ('lto_sup','LTO Supervisor','personnel','LTO'),
 ('pnp','PNP Personnel','personnel','PNP'),
 ('owner','Vehicle Owner','owner','');

INSERT IGNORE INTO permissions (permission_key,label,description) VALUES
 ('manage_users','Manage user accounts','Create, update, activate and deactivate accounts'),
 ('assign_roles','Assign roles and permissions','Configure permitted actions for role groups'),
 ('view_audit','View audit logs','Review account and enforcement activity'),
 ('system_settings','System settings','Configure violation categories and application settings'),
 ('verify_owners','Verify owners and link vehicles','Review ownership claims and link verified owners'),
 ('create_violation','Record violations','Create citations within the assigned agency'),
 ('search_vehicle','Search vehicle histories','Look up registered vehicles and scoped histories'),
 ('update_status','Update case status','Update citations within the assigned agency'),
 ('view_reports','View reports','Review and export agency enforcement summaries'),
 ('view_own','View own vehicles and violations','Read records for verified linked vehicles');

INSERT IGNORE INTO role_permissions (group_key,permission_key,allowed)
 SELECT g.group_key,p.permission_key,
 CASE
  WHEN g.group_key='admin' AND p.permission_key IN ('manage_users','assign_roles','view_audit','system_settings','verify_owners') THEN 1
  WHEN g.group_key IN ('lto','lto_sup','pnp') AND p.permission_key IN ('create_violation','search_vehicle','view_reports') THEN 1
  WHEN g.group_key IN ('lto','lto_sup') AND p.permission_key='update_status' THEN 1
  WHEN g.group_key='owner' AND p.permission_key='view_own' THEN 1
  ELSE 0
 END FROM role_groups g CROSS JOIN permissions p;

INSERT IGNORE INTO municipalities (name) VALUES
 ('Anini-y'),('Barbaza'),('Belison'),('Bugasong'),('Caluya'),('Culasi'),('Hamtic'),
 ('Laua-an'),('Libertad'),('Pandan'),('Patnongon'),('San Jose de Buenavista'),
 ('San Remigio'),('Sebaste'),('Sibalom'),('Tibiao'),('Tobias Fornier'),('Valderrama');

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

INSERT IGNORE INTO system_settings (id) VALUES (1);

-- Create the initial administrator using scripts/create-admin.php after import.
-- Passwords are generated by PHP password_hash(), never by plaintext SQL inserts.
