# eHuli — PHP and MariaDB application

eHuli manages traffic violation records for authorized LTO and PNP personnel in Antique, with administrator controls and private access for verified vehicle owners. The responsive frontend uses the PHP API and database for all account and enforcement records.

The full PHP/MariaDB and browser integration suite passes, including first-administrator creation and maintenance. See `tests/RESULTS.md` for the tested workflows and environment.

## XAMPP setup

Requirements: Apache, PHP 8.2+ with `pdo_mysql`, and MariaDB 10.4+ or MySQL 8. The integration suite has been run on XAMPP PHP 8.2 and MariaDB 10.4. Start **Apache** and **MySQL** in the XAMPP Control Panel.

1. Keep the project in `C:\xampp\htdocs\WS102_FINAL_PROJECT`.
2. In `http://localhost/phpmyadmin/`, use **Import** and select `database/ehuli.sql`. The complete script creates `ehuli`, all tables, constraints, indexes, and reference data. It contains no user accounts, passwords, vehicles, citations, or sample violation categories.
3. The default local connection is `127.0.0.1:3306`, database `ehuli`, user `root`, empty password. If your XAMPP credentials differ, copy `config/local.example.php` to `config/local.php` and edit its values. Explicit environment variables `EHULI_DB_HOST`, `EHULI_DB_PORT`, `EHULI_DB_NAME`, `EHULI_DB_USER`, and `EHULI_DB_PASSWORD` override the local file. If changing the database name, change `CREATE DATABASE` and `USE` in the SQL before import too.
4. Create your first real administrator using the command below. Choose your own username, name, email, and password. Passwords require at least 10 characters, uppercase and lowercase letters, a number, and a symbol; the maximum is 72 bytes.
5. Open `http://localhost/WS102_FINAL_PROJECT/`, select **Administrator**, and sign in with your chosen credentials.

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

## First-use workflow

1. **Personnel:** submit the personnel registration form, choosing LTO or PNP. Registration creates a pending account. An administrator checks identity and agency, then activates it in **User Accounts**. Administrators can also create accounts directly and assign LTO Personnel, LTO Supervisor, or PNP Personnel.
2. **Owners:** submit contact details, license number, and a vehicle claim. In **Owners & Vehicles**, an administrator reviews the claim and documents presented separately, then selects **Review & verify**. This activates and verifies the owner; it does not automatically link a claimed vehicle.
3. **Vehicles:** an administrator adds the actual registration record and links the correct active, verified owner. At least one plate, MV file, or conduction sticker is required. Identifier uniqueness ignores spaces and punctuation. Unlinking immediately removes owner access while retaining enforcement history.
4. **Categories:** in **System Settings**, add approved violation categories, assessment information, document requirements, and settlement instructions. Personnel need an active category before recording a citation. No fees or legal requirements are assumed.
5. **Citations:** personnel find and select an existing vehicle, enter the category, date, municipality, location, and remarks, then submit. The server assigns the citation number, officer, agency, Pending status, and initial history.
6. **Case updates:** permitted personnel update their agency's citations with a reason/reference. Statuses are Pending, Under Review, Settled, and Forwarded. Settled cases first reopen as Under Review. Changes append history.
7. **Reports and owner access:** personnel filter agency reports by date, category, and municipality, print, or export CSV. Verified owners view linked vehicles and their citations from both agencies, including history and configured instructions.

## Access and security

| Group | Default access |
| --- | --- |
| Administrator | Accounts, permissions, owner verification, vehicles, categories, settings, audit |
| LTO Personnel / Supervisor | Vehicle lookup, citations, own-agency case updates and reports |
| PNP Personnel | Vehicle lookup, citations and own-agency reports; an administrator can enable case updates |
| Vehicle Owner | Read-only enforcement records for verified linked vehicles |

Every API action enforces authentication, roles, and applicable permissions on the server. Personnel cannot read other agencies' citations. Owners cannot search unlinked vehicles or alter enforcement records. Permission changes apply to subsequent requests; role selectors and URL parameters never grant access.

Passwords use PHP `password_hash()` / `password_verify()` and are never returned by the API. Query values use native PDO prepared statements. Validation covers lengths, allowed roles/statuses, calendar dates, Antique municipalities, vehicle identifiers, active categories, and ownership eligibility. Identifier writes are serialized to prevent duplicate login identities across columns.

Sessions use regenerated IDs, HTTP-only SameSite=Lax cookies, and Secure cookies on HTTPS. Login, logout, and password changes rotate CSRF tokens. JSON writes require a session token and reject foreign Origin headers. Password resets, role/status changes, and password changes invalidate affected sessions; self-service password changes preserve the current session while invalidating others.

The default inactivity timeout is 15 minutes. Five failed sign-ins from an IP or for an identifier within 15 minutes trigger throttling; administrators can configure the limit. Database locks make attempt reservations atomic across simultaneous sessions. Registration is limited to 10 attempts per IP per hour. Successful sign-ins do not count as failures.

The browser stores appearance and an optional account type preference only. Account/enforcement records and passwords are not saved in browser storage. Role URLs redirect through the authenticated session. CSV exports escape spreadsheet formula prefixes.

Apache `.htaccess` files block configuration, SQL, CLI scripts, tests, and PHP helpers. Serve with Apache/XAMPP; PHP's built-in development server does not enforce `.htaccess`. Other hosting requires equivalent access rules, HTTPS, an application database user, protected session storage, and backups.

## Database

`database/ehuli.sql` contains 13 InnoDB tables, foreign keys, unique constraints, validation checks, and query indexes:

- `role_groups`, `permissions`, `role_permissions`: groups and permitted operations.
- `municipalities`: the 18 supported Antique municipalities.
- `users`: identities, password hashes, approval/verification, session versions.
- `ownership_requests`: submitted claims for manual review.
- `vehicles`: registration identifiers and verified owner links.
- `violation_types`: approved categories, assessment text, instructions and document lists.
- `violations`, `violation_history`: citations and application history.
- `audit_logs`: account, search, enforcement and administration activity, timestamps and IPs.
- `system_settings`: account security and retention policy.
- `auth_attempts`: persistent throttling counters.

SQL reference data consists of five groups, ten permissions, the initial permission matrix, municipalities, and settings. The application deactivates accounts and retains enforcement records instead of offering hard deletion.

## API and source

Calls use `api/index.php?action=ACTION` and same-origin session cookies. Responses are `{ "data": ... }` or `{ "error": { "message": "...", "fields": { ... } } }`. GET `session` provides `csrfToken`; POST requests require JSON and the `X-CSRF-Token` header.

| Method | Actions |
| --- | --- |
| GET | `session`, `bootstrap`, `vehicle_search`, `report` |
| POST | `login`, `logout`, `register`, `profile`, `password` |
| POST, administrator | `user_save`, `owner_verify`, `vehicle_save`, `vehicle_link`, `type_save`, `permissions_save`, `settings_save` |
| POST, permitted personnel | `violation_create`, `violation_status` |

`bootstrap` returns account-scoped records. Errors include 401 for authentication, 403 for permissions, 409 for conflicts, 419 for CSRF, 422 for validation, 429 for throttling, and 503 for unavailable database setup. Internal details are logged rather than exposed.

- `api/index.php`: HTTP, sessions, CSRF, dispatch and errors.
- `api/lib.php`: PDO, validation, sessions, permissions, serialization and throttling.
- `api/actions.php`: account, vehicle, citation, report and administration operations.
- `config/database.php`, `config/local.example.php`: database configuration.
- `assets/js/data.js`: API client and authenticated bootstrap.
- `assets/js/core.js`: shared UI, navigation, dialogs, profile and password forms.
- `assets/js/portal.js`, `register.js`, `admin.js`, `personnel.js`, `owner.js`: connected page workflows.
- `assets/css/ehuli.css`: responsive light/dark design system.
- `scripts/create-admin.php`, `create-admin.ps1`: first-administrator setup.
- `scripts/maintenance.php`: explicit log/counter cleanup.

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
```

The suite creates a random `ehuli_test_<random>` database, imports the actual SQL, starts temporary PHP processes, creates test-only accounts through the CLI/API, exercises workflows and denied requests, then drops that exact database and removes processes/session files. It never imports test records into `ehuli`. The connection user needs permission to create/drop temporary databases.

The browser option requires Node.js, Chrome, `playwright`, and `@axe-core/playwright`. Install the test dependencies in a separate directory and set `EHULI_TEST_NODE_MODULES` to its `node_modules` path, or install locally. `EHULI_TEST_CHROME`, `EHULI_TEST_PHP`, and `EHULI_TEST_MYSQL` override executable paths. Screenshots go to the temporary `ehuli-browser-results` directory or `EHULI_TEST_ARTIFACTS`.

Coverage includes administrator setup, hashing, pending registration, approval, vehicle linking, categories, citations/history, reports/CSV, permissions, owner/agency isolation, profile/password updates, session invalidation/timeout, CSRF/Origin checks, invalid input, concurrent throttling, SQL reimport, retention, real browser forms, accessibility, and mobile/desktop layouts.

## Limitations

Identity and ownership documents are checked manually outside the application. There is no document upload, OCR, official registry connection, email verification, automated password recovery, notification delivery, or online payment integration. Administrators reset passwords after verifying identity. Permitted personnel update case statuses manually.

Scoped records are loaded into dashboards and tables; large deployments will need server pagination and query tuning. Audit/history protection uses application permissions and relational constraints rather than an external immutable log. Local XAMPP has been verified; public hosting configuration, organizational approval procedures, and approved category content remain deployment responsibilities.
