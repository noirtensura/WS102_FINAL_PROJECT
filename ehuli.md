# eHuli — PHP and MariaDB application

eHuli manages traffic violation records for authorized LTO and PNP personnel in Antique, with administrator controls and private access for verified vehicle owners. The responsive frontend uses the PHP API and database for all account and enforcement records.

The full PHP/MariaDB and browser integration suite passes, including first-administrator creation and maintenance. See `tests/RESULTS.md` for the tested workflows and environment.

## XAMPP setup

Requirements: Apache, PHP 8.2+ with `pdo_mysql`, and MariaDB 10.4+ or MySQL 8. The integration suite has been run on XAMPP PHP 8.2 and MariaDB 10.4. Start **Apache** and **MySQL** in the XAMPP Control Panel.

1. Keep the project in `C:\xampp\htdocs\WS102_FINAL_PROJECT`.
2. In `http://localhost/phpmyadmin/`, use **Import** and select `database/ehuli.sql`. The complete script creates `ehuli`, all tables, constraints, indexes, and reference data. It contains no user accounts, passwords, vehicles, citations, or sample violation categories.
3. The default local connection is `127.0.0.1:3306`, database `ehuli`, user `root`, empty password. If your XAMPP credentials differ, copy `config/local.example.php` to `config/local.php` and edit its values. Explicit environment variables `EHULI_DB_HOST`, `EHULI_DB_PORT`, `EHULI_DB_NAME`, `EHULI_DB_USER`, and `EHULI_DB_PASSWORD` override the local file. If changing the database name, change `CREATE DATABASE` and `USE` in the SQL before import too.
4. Create your first real administrator using the command below. Choose your own username, name, email, and password. Passwords require at least 10 characters, uppercase and lowercase letters, a number, and a symbol; the maximum is 72 bytes.
5. Open `http://localhost/WS102_FINAL_PROJECT/` to start with onboarding. Select **Sign in**, then **System administrator login**. You can also open `http://localhost/WS102_FINAL_PROJECT/php/ehuli.php?role=admin` directly and sign in with your chosen credentials.

From PowerShell in the project directory, the recommended setup command masks the password and confirmation:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\create-admin.ps1
```

The wrapper sends the password through standard input, keeping it out of process arguments and command history. Setup refuses to create another bootstrap administrator once one exists. Further administrators can be created in **User Accounts** after sign-in. The setup scripts are blocked from web access.

Direct PHP is also supported, although its interactive password input may be visible:

```powershell
C:\xampp\php\php.exe scripts\create-admin.php
```

For automation, `create-admin.php --username=YOUR_USERNAME --name="Your Name" --email=YOUR_EMAIL --password-stdin` reads one password line from standard input. Do not pass passwords as command arguments.

To import using PowerShell instead of phpMyAdmin, with the default local connection:

```powershell
Get-Content -Raw .\database\ehuli.sql | & C:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --user=root --default-character-set=utf8mb4
```

The schema can be imported again without dropping records or resetting existing settings and permissions. It is an installation script, not a migration for unrelated or older table structures. Back up established databases before changing them.

Install the PHP mail dependency using [Composer](https://getcomposer.org/download/) before enabling SMTP:

```powershell
composer install --no-dev --prefer-dist
```

If using the Composer PHAR with XAMPP's optional ZIP extension disabled, use `C:\xampp\php\php.exe -d extension=zip composer.phar install --no-dev --prefer-dist`. Composer locks PHPMailer to the version in `composer.lock`; installed dependencies are excluded from Git. There are no Composer plugins or installation scripts.

## Resolution confirmation emails

When personnel mark a citation **Settled**, the same database transaction queues one confirmation for the vehicle's active, verified linked owner. After committing the case update, the app attempts SMTP delivery. SMTP errors retain the case update and leave the message queued with retry details. Reopening and settling a case again creates a new confirmation event; repeating the same Settled request does not create another event.

For an existing database, import `database/migrations/20261101_email_outbox.sql` once. The complete `database/ehuli.sql` includes the table for fresh installations. Reapplying the additive migration preserves existing records.

Copy `config/mail.local.example.php` to `config/mail.local.php`, then set the sender address, SMTP username, and password. Gmail uses `smtp.gmail.com`, port `587`, STARTTLS (`tls`), and a Gmail app password. Google requires 2-Step Verification for app passwords: [Google app password instructions](https://support.google.com/accounts/answer/185833). Keep the password in the ignored local file or `EHULI_SMTP_PASSWORD`; never commit it or place it in browser code.

Optional environment overrides are `EHULI_SMTP_HOST`, `PORT`, `SECURITY`, `USERNAME`, `PASSWORD`, `FROM_EMAIL`, `FROM_NAME`, `BASE_URL`, `TIMEOUT`, and `CA_FILE`. Set `BASE_URL` to the public application URL when deploying; the default points to local XAMPP. Remote SMTP requires verified TLS. Unencrypted SMTP is restricted to a loopback host for automated tests.

The administrator's **Email confirmations** screen shows Pending, Sending, Sent, Failed, and Cancelled messages. It supports processing the next queued message and retrying pending/failed messages. Sent means the SMTP service accepted the email; inbox placement and spam filtering belong to the receiving provider.

For automatic retries, schedule this command every minute with Windows Task Scheduler, or run it manually:

```powershell
C:\xampp\php\php.exe scripts\send-emails.php
```

The worker processes up to 50 due messages, uses a database lock to prevent simultaneous workers sending the same event, recovers interrupted sends, and stops automatic attempts after five failures. It cancels pending messages when the owner, email address, account eligibility, or settled status changes. An interrupted SMTP exchange may still lead to duplicate delivery if the provider accepted the email before the connection failed.

If Windows HTTPS inspection causes a CA trust error, configure a CA file containing the certificates already trusted by Windows. This installation exports those public trust certificates to ignored `storage/windows-ca.pem` and uses it for PHP TLS. Certificate verification stays enabled. Do not disable TLS verification to work around certificate errors.

## Initial provincial dataset

`scripts/seed-local.php --credentials-stdin` accepts JSON containing `admin`, `personnel`, and `owner` objects with `username`, `email`, and `password`. It creates three active accounts, 15 vehicles, 15 citations, five violation categories, and case histories. Existing records are preserved: the command refuses to run unless the account, vehicle, citation, and category tables are empty.

All vehicles link to the owner account; the personnel account uses LTO. Imported historical settlements do not queue outgoing messages. Credentials are supplied through standard input and hashed by PHP. Actual local passwords and SMTP configuration are excluded from source control and are not embedded in the schema.

To add a six-account provincial set to an existing database, run `C:\xampp\php\php.exe scripts\seed-demo-accounts.php`. This adds one administrator, one PNP officer, one LTO officer, and three active, verified drivers (Vehicle Owner accounts), with six linked vehicles, eighteen citations, six violation categories, and case histories. Each driver receives two vehicles and six citations, split evenly between LTO and PNP.

The command generates a different password for each account and saves all six logins, profiles, vehicle identifiers, and citations in `storage/demo-accounts-credentials.md`. Open that file locally; Git ignores it and Apache blocks access. Existing records are preserved, historical settlements do not queue mail, and identifier collisions or an existing credentials file stop the command without resetting accounts. Database changes roll back if the credentials cannot be saved.

## First-use workflow

1. **Personnel:** submit the personnel registration form, choosing LTO or PNP. Registration creates a pending account. An administrator checks identity and agency, then activates it in **User Accounts**. Administrators can also create accounts directly and assign LTO Personnel, LTO Supervisor, or PNP Personnel.
2. **Owners:** submit contact details, license number, and a vehicle claim. When online ID checking is configured, upload and check the license photos before submitting. In **Owners & Vehicles**, an administrator reviews the ID check summary, original documents, and ownership claim, then selects **Review & verify**. This activates and verifies the owner; it does not automatically link a claimed vehicle. See [ID verification setup](IDENTITY_VERIFICATION.md) for provider keys and the existing-database migration.
3. **Vehicles:** an administrator adds the actual registration record and links the correct active, verified owner. At least one plate, MV file, or conduction sticker is required. Identifier uniqueness ignores spaces and punctuation. Unlinking immediately removes owner access while retaining enforcement history.
4. **Categories:** in **System Settings**, add approved violation categories, assessment information, document requirements, and settlement instructions. Personnel need an active category before recording a citation. No fees or legal requirements are assumed.
5. **Citations:** personnel find and select an existing vehicle, enter the category, date, municipality, location, and remarks, then submit. The server assigns the citation number, officer, agency, Pending status, and initial history.
6. **Case updates:** permitted personnel update their agency's citations with a reason/reference. Statuses are Pending, Under Review, Settled, and Forwarded. Settled cases first reopen as Under Review. Changes append history.
7. **Reports and owner access:** personnel filter agency reports by date, category, and municipality, print, or export CSV. Verified owners view linked vehicles and their citations from both agencies, including history, configured instructions, and the **Settlement Guide**. Its directory contains two LTO offices, the Antique Highway Patrol inquiry point, and 18 municipal police inquiry references with official sources. Search by municipality, agency, or service; use GPS or a municipality center for approximate nearest-first sorting and distance filters. Directions opens Google Maps for the named office. The guide explains LTO and municipal settlement steps, documents, and deadlines; the venue on the ticket takes priority over proximity. Only published contacts are shown, and office processing/payment availability must be confirmed before travelling. Location is not saved or sent to the application API.

## Access and security

| Group | Default access |
| --- | --- |
| Administrator | Accounts, permissions, owner verification, vehicles, categories, settings, audit |
| LTO Personnel / Supervisor | Vehicle lookup, citations, own-agency case updates and reports |
| PNP Personnel | Vehicle lookup, citations and own-agency reports; an administrator can enable case updates |
| Vehicle Owner | Read-only enforcement records for verified linked vehicles |

Every API action enforces authentication, roles, and applicable permissions on the server. Personnel cannot read other agencies' citations. Owners cannot search unlinked vehicles or alter enforcement records. Permission changes apply to subsequent requests; role selectors and URL parameters never grant access.

Passwords use PHP `password_hash()` / `password_verify()` and are never returned by the API. Query values use native PDO prepared statements. Validation covers lengths, allowed roles/statuses, calendar dates, Antique municipalities, vehicle identifiers, active categories, and ownership eligibility. Identifier writes are serialized to prevent duplicate login identities across columns.

Sessions use regenerated IDs, HTTP-only SameSite=Lax cookies, and Secure cookies on HTTPS. Login, logout, and password changes rotate CSRF tokens. Writes, including multipart ID checks, require a session token and reject foreign Origin headers. Password resets, role/status changes, and password changes invalidate affected sessions; self-service password changes preserve the current session while invalidating others.

The default inactivity timeout is 15 minutes. Five failed sign-ins from an IP or for an identifier within 15 minutes trigger throttling; administrators can configure the limit. Database locks make attempt reservations atomic across simultaneous sessions. Registration is limited to 10 attempts per IP per hour. Successful sign-ins do not count as failures.

The browser stores appearance and an optional account type preference only. Account/enforcement records and passwords are not saved in browser storage. Role URLs redirect through the authenticated session. CSV exports escape spreadsheet formula prefixes.

Apache `.htaccess` files block configuration, SQL, CLI scripts, tests, and PHP helpers. Serve with Apache/XAMPP; PHP's built-in development server does not enforce `.htaccess`. Other hosting requires equivalent access rules, HTTPS, an application database user, protected session storage, and backups.

## Regulatory compliance (LTO, PNP / HPG & Vehicle Owners)

eHuli enforces key Philippine land transportation rules across all three workspaces:

1. **Ticket instruments & PNP deputation (RA 4136 Sec. 29/62 & DILG directives):** Personnel accounts can record an **LTO Deputation Order #**, expiry date, and assigned office/station. Non-deputized PNP personnel are restricted server-side to municipal `TCT`/`OVR` tickets (settled at the Municipal Treasurer's Office) and cannot record driver's license confiscations. LTO personnel and actively deputized PNP/HPG officers issue `TOP`/`e-TOP` instruments routed to LTO Antique LETAS.
2. **15-working-day settlement & non-confiscation policy (DOTr MC 2026-001 / LTO MC MVL-2026-4846):** Citations default to `LTMS Alert Only` (routine physical license confiscation suspended), with structured fields for statutory impoundment/confiscation exceptions. Settlement and contest deadlines automatically exclude weekends and configured Philippine national & Antique provincial holidays (`holidays` table), flagging overdue alarms.
3. **JAO 2014-01 tiered fines & RA 10930 demerit points:** Violation categories store severity (`Light` = 1 pt, `Less Grave` = 3 pts, `Grave` = 5 pts), statute reference, accessory penalties, and 1st/2nd/3rd/4th+ offense fine schedules. Offense tiers calculate automatically, and demerit points are officially applied only upon settlement or past-deadline finality (0 pts if dismissed).
4. **Written contests, LETAS adjudication & Official Receipts:** Verified owners can file written contests (`contest_submit`) before paying; permitted personnel adjudicate (`contest_review`) as `Under Hearing`, `Granted` (marking the citation `Dismissed` with 0 fine and 0 demerit points), or `Denied`. Settled cases record structured Official Receipt numbers, receipt dates, collecting offices, and amounts paid.
5. **PNP-HPG clearance & cross-agency endorsement:** Impounded or HPG-flagged PNP cases require Antique PHPT clearance (`hpg_clearance`) before LTO settlement, and PNP-issued `TOP`/`e-TOP` or LTO-endorsed forwarded cases are visible to LTO handling personnel.
6. **RA 12209 ownership claims, sale reports & alarm-checked transfers:** Verified owners can claim additional vehicles or submit closed-Deed-of-Sale transfer reports (`vehicle_request_submit`) for administrator review (`vehicle_request_review`). Administrators see unsettled-alarm blocks before transferring a vehicle to a new owner and retain full `vehicle_ownership_history` records under RA 10173 privacy boundaries.

For an existing database, import `database/migrations/20261124_regulatory_compliance.sql` once (idempotent on MariaDB 10.4+ and MySQL 8+).

## Database

`database/ehuli.sql` contains 17 InnoDB tables, foreign keys, unique constraints, validation checks, and query indexes:

- `role_groups`, `permissions`, `role_permissions`: groups and permitted operations.
- `municipalities`, `holidays`: the 18 Antique municipalities and Philippine/Antique non-working holidays.
- `users`: identities, password hashes, LTO deputation credentials, approval/verification, session versions.
- `ownership_requests`, `vehicle_ownership_history`: initial claims, additional vehicle claims, RA 12209 sale/transfer reports, and ownership transfer audit log.
- `vehicles`: registration identifiers and verified owner links.
- `violation_types`: approved categories, JAO 2014-01 tiered fines, RA 10930 severity/demerit points, instructions and document lists.
- `violations`, `violation_history`, `contest_requests`: citations, driver snapshots, working-day deadlines, HPG clearance, Official Receipts, written contests, and case status history.
- `audit_logs`: account, search, enforcement and administration activity, timestamps and IPs.
- `system_settings`: account security, regulatory working-day timelines, demerit thresholds, and retention policy.
- `auth_attempts`: persistent throttling counters.
- `email_outbox`: resolution messages, event uniqueness, recipient snapshots, attempts, retry schedules, and delivery status.

SQL reference data consists of five groups, ten permissions, the initial permission matrix, municipalities, holidays, and settings. The application deactivates accounts and retains enforcement records instead of offering hard deletion.

## API and source

Calls use `api/index.php?action=ACTION` and same-origin session cookies. Responses are `{ "data": ... }` or `{ "error": { "message": "...", "fields": { ... } } }`. GET `session` provides `csrfToken`; POST requests require JSON and the `X-CSRF-Token` header, except `identity_check`, which accepts multipart image uploads with the same CSRF header.

| Method | Actions |
| --- | --- |
| GET | `session`, `bootstrap`, `vehicle_search`, `report`, administrator-only `email_outbox` |
| POST | `login`, `logout`, `register`, `profile`, `password` |
| POST, multipart | `identity_check` (provider configuration required) |
| POST, owner | `contest_submit`, `vehicle_request_submit` |
| POST, administrator | `user_save`, `owner_verify`, `vehicle_save`, `vehicle_link`, `vehicle_request_review`, `type_save`, `permissions_save`, `settings_save`, `holiday_save`, `holiday_delete`, `email_process`, `email_retry` |
| POST, permitted personnel | `violation_create`, `violation_status`, `contest_review`, `hpg_clearance` |

`bootstrap` returns account-scoped records. Errors include 401 for authentication, 403 for permissions, 409 for conflicts, 419 for CSRF, 422 for validation, 429 for throttling, and 503 for unavailable database setup. Internal details are logged rather than exposed.

- `index.php`: opens `php/onboarding.php` by default and preserves existing account and session-status links to sign-in.
- `php/ehuli.php`, `admin.php`, `owner.php`, `owner-register.php`, `personnel.php`, `personnel-register.php`: landing, role workspace, and registration pages.
- `api/index.php`: HTTP, sessions, CSRF, dispatch and errors.
- `api/lib.php`: PDO, validation, sessions, permissions, serialization and throttling.
- `api/actions.php`: account, vehicle, citation, report and administration operations.
- `api/identity.php`, `config/identity.php`: private document checking, optional LTO number lookup, and session-bound registration receipts.
- `config/database.php`, `config/local.example.php`: database configuration.
- `assets/js/data.js`: API client and authenticated bootstrap.
- `assets/js/core.js`: shared UI, navigation, dialogs, profile and password forms.
- `assets/js/settlement-offices.js`: sourced Antique office references, directory publication dates, and approximate municipality centers used by the owner Settlement Guide.
- `assets/js/portal.js`, `register.js`, `admin.js`, `personnel.js`, `owner.js`: connected page workflows.
- `assets/css/ehuli.css`: responsive light/dark design system.
- `scripts/create-admin.php`, `create-admin.ps1`: first-administrator setup.
- `scripts/maintenance.php`: explicit log/counter cleanup.
- `api/mail.php`, `config/mail.php`: private SMTP configuration, resolution queue, delivery, and retries.
- `scripts/send-emails.php`: scheduled/manual email worker.
- `scripts/seed-local.php`: explicit optional creation of the requested local practice dataset.

## Maintenance

Mutations and their audit records are committed together. The administrator screen displays the most recent 5,000 audit entries and exports the filtered displayed set. Older records remain until retention is explicitly applied:

```powershell
C:\xampp\php\php.exe scripts\maintenance.php
```

This removes audit entries older than the configured retention (365 days initially) and authentication counters older than two days. Run manually or schedule with Windows Task Scheduler. It retains users, vehicles, citations, and citation histories. Audit logs are restricted by application permissions; they are not cryptographically tamper-proof against database administrators.

## Verification

With MariaDB running, from the project directory:

```powershell
python tests\backend_smoke.py
python tests\backend_smoke.py --browser
python tests\email_smoke.py
python tests\identity_smoke.py
```

The suite creates a random `ehuli_test_<random>` database, imports the actual SQL, starts temporary PHP processes, creates test-only accounts through the CLI/API, exercises workflows and denied requests, then drops that exact database and removes processes/session files. It never imports test records into `ehuli`. The connection user needs permission to create/drop temporary databases.

The browser option requires Node.js, Chrome, `playwright`, and `@axe-core/playwright`. Install the test dependencies in a separate directory and set `EHULI_TEST_NODE_MODULES` to its `node_modules` path, or install locally. `EHULI_TEST_CHROME`, `EHULI_TEST_PHP`, and `EHULI_TEST_MYSQL` override executable paths. Screenshots go to the temporary `ehuli-browser-results` directory or `EHULI_TEST_ARTIFACTS`.

Coverage includes administrator setup, hashing, pending registration, approval, vehicle linking, categories, citations/history, reports/CSV, permissions, owner/agency isolation, profile/password updates, session invalidation/timeout, CSRF/Origin checks, invalid input, concurrent throttling, SQL reimport, retention, real browser forms, accessibility, and mobile/desktop layouts. The email suite uses a loopback SMTP server to test actual SMTP acceptance, failures, retry limits/backoff, stale-worker recovery, recipient changes, permissions, transaction atomicity, and concurrent workers. All test processes explicitly override live SMTP settings and never send internet mail. It also verifies the optional three-account/30-record dataset in an isolated database.

## Limitations

Online ID photo checking through Didit and optional license-number lookup through Verihubs require your own provider keys; see [ID verification setup](IDENTITY_VERIFICATION.md). These checks assist administrator review and do not establish the uploader's identity, driving entitlement, agency assignment, or vehicle ownership. There is no direct government LTO API integration, selfie matching, email address verification, automated password recovery, or online payment integration. Email notifications currently cover settled-case confirmations. Administrators reset passwords after verifying identity. Permitted personnel update case statuses manually.

Scoped records are loaded into dashboards and tables; large deployments will need server pagination and query tuning. Audit/history protection uses application permissions and relational constraints rather than an external immutable log. Local XAMPP has been verified; public hosting configuration, organizational approval procedures, and approved category content remain deployment responsibilities.
