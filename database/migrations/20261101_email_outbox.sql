-- Additive upgrade for an existing eHuli installation. No records are removed.
USE ehuli;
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
