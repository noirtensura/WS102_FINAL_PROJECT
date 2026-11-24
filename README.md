# WS102_FINAL_PROJECT

eHuli is a PHP/MySQL traffic violation and vehicle history application for administrators, LTO/PNP personnel, and verified vehicle owners.

- [XAMPP setup, account creation, SMTP configuration, and verification](ehuli.md)
- [Complete database schema](database/ehuli.sql)
- [Email upgrade for existing databases](database/migrations/20261101_email_outbox.sql)
- [Identity check upgrade for existing databases](database/migrations/20261113_identity_check.sql)
- [LTO, PNP & Owner regulatory compliance upgrade](database/migrations/20261124_regulatory_compliance.sql)
- [Verified test results](tests/RESULTS.md)
- [Uploaded ID checks, provider API keys, and setup](IDENTITY_VERIFICATION.md)
- [Engineering standards and specialist skills](AGENTS.md)
- [Environment variable reference](.env.example)

Resolution confirmations are queued when a citation is marked Settled, sent through SMTP, and tracked in the administrator email screen. The initial data loader (`scripts/seed-local.php`) creates three accounts, fifteen vehicles, and fifteen citations using credentials supplied over standard input. For an existing database, `scripts/seed-demo-accounts.php` adds six provincial accounts, six vehicles, eighteen citations, and six violation categories, and saves generated login details locally in `storage/demo-accounts-credentials.md`.

Local account passwords, SMTP credentials, installed dependencies, and runtime storage are excluded from this repository.
