# WS102_FINAL_PROJECT

eHuli is a PHP/MySQL traffic violation and vehicle history application for administrators, LTO/PNP personnel, and verified vehicle owners.

- [XAMPP setup, account creation, SMTP configuration, and verification](ehuli.md)
- [Complete database schema](database/ehuli.sql)
- [Email upgrade for existing databases](database/migrations/20261101_email_outbox.sql)
- [Verified test results](tests/RESULTS.md)
- [Uploaded ID checks, provider API keys, and setup](IDENTITY_VERIFICATION.md)

Resolution confirmations are queued when a citation is marked Settled, sent through SMTP, and tracked in the administrator email screen. The optional local data loader creates three accounts and 30 fictional practice records using credentials supplied over standard input. For an existing database, `scripts/seed-demo-accounts.php` adds six sample accounts, six vehicles and eighteen citations, and saves generated login details locally in `storage/demo-accounts-credentials.md`.

Local account passwords, SMTP credentials, installed dependencies, and runtime storage are excluded from this repository.
