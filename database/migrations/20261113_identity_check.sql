-- Run once on an existing eHuli database before enabling online identity checks.
-- No document images or raw OCR payloads are stored.
ALTER TABLE users ADD COLUMN id_check JSON NULL AFTER verification;
