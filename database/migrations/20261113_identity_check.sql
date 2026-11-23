-- Additive, idempotent upgrade for an existing eHuli database before enabling online identity checks.
-- Compatible with MariaDB 10.4+ and MySQL 8+. No document images or raw OCR payloads are stored.
SET @ehuli_has_id_check := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'id_check'
);
SET @ehuli_add_id_check_sql := IF(
  @ehuli_has_id_check = 0,
  'ALTER TABLE users ADD COLUMN id_check JSON NULL AFTER verification',
  'SELECT 1'
);
PREPARE ehuli_stmt FROM @ehuli_add_id_check_sql;
EXECUTE ehuli_stmt;
DEALLOCATE PREPARE ehuli_stmt;
