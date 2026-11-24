# Verification — 24 November 2026

Environment: Windows, XAMPP PHP 8.2.12 with PDO MySQL, MariaDB 10.4.32, Node.js v24.14.0, Python 3.13.2, Chrome through Playwright + `@axe-core/playwright`.

## LTO, PNP / HPG & Vehicle Owner Regulatory Compliance Integration - 24 November 2026: PASS

- Applied full end-to-end Philippine traffic regulatory integrations across database, API, and all three portals:
  - **RA 4136 Sec. 29/62 & DILG Deputation / Ticket Separation:** `TOP`/`e-TOP` vs. municipal `TCT`/`OVR` enforcement, personnel `deputation_no`/`deputation_expiry`/`pnp_unit` tracking, server-side blocks on non-deputized PNP issuing `TOP`/`e-TOP` or recording license confiscations, and cross-agency PNP-to-LTO LETAS endorsement.
  - **DOTr MC 2026-001 & LTO MC MVL-2026-4846:** Default `LTMS Alert Only` (non-confiscation policy), `holidays` calendar seeded with 42 Philippine National & Antique Provincial holidays (2025–2027), holiday-aware working-day deadline calculation (15 working days for LTO, 5 working days contest window, configurable municipal days), and overdue 30-day suspension alerts.
  - **JAO 2014-01 Tiered Fines & RA 10930 Demerit Points:** Structured 1st/2nd/3rd/4th+ offense fines, severity (`Light`=1, `Less Grave`=3, `Grave`=5), automatic offense tier calculation, and owner/vehicle demerit summaries applying points only upon settlement/finality (0 pts when dismissed).
  - **LETAS Written Contests, Adjudication & Official Receipts:** Owner written protest filing (`contest_submit`), personnel adjudication (`contest_review` -> `Under Hearing`, `Granted`/`Dismissed`, `Denied`), structured Official Receipt tracking (`or_number`, `or_date`, `collecting_office`, `amount_paid`), and PNP-HPG clearance gate (`hpg_clearance`) prior to LTO settlement.
  - **RA 12209 Ownership Claims, Sale / Transfer Reports & Alarm Gate:** Self-service additional vehicle claims and closed-Deed-of-Sale / PNP-HPG MVCC transfer reports (`vehicle_request_submit`, `vehicle_request_review`), `vehicle_ownership_history` audit trail, and unsettled-alarm transfer blocks with documented override support.
- `python tests/regulatory_smoke.py --browser`: **197 API/database assertions and 26 browser E2E assertions passed** against an isolated database, including 320/390/1440px viewport checks and WCAG 2.1 AA Axe checks across Admin, Deputized PNP-HPG, LTO, and Vehicle Owner workspaces.
- `python tests/backend_smoke.py --browser`: **423 API/database assertions and 430 browser assertions passed** (including all 20 routes across 320/390/1440px dark & light themes and WCAG 2.1 AA Axe checks).
- `python tests/email_smoke.py`: **232 email/seed assertions passed** (loopback SMTP only; zero external mail sent).
- `python tests/identity_smoke.py` & `node tests/identity_frontend_smoke.cjs`: **213 API assertions + browser checks passed**.
- `node tests/api_client_smoke.cjs` (**11/11 passed**) & `node tests/settlement_frontend_smoke.cjs` (**32 browser assertions passed**).
- `php tests/verify_system.php`: **50 passed, 0 failed** (all 17 core tables, strict types, zero inline scripts, strict CSP headers, and `api/health.php`).
- Verified `database/migrations/20261124_regulatory_compliance.sql` runs cleanly and idempotently (2x) against both a fresh 14-table legacy schema snapshot and the local XAMPP `ehuli` database (all pre-existing row counts preserved identically; 42 holidays seeded; pre-migration backup saved in scratch).

## Antique settlement guide - 14 November 2026: PASS

- Researched official LTO Region VI office listings, LTO settlement/adjudication charters and 2026 guidance, the official PNP PRO 6 station list, and the PNP Highway Patrol directory. The guide links sources and publication dates for its 21 office references; unsupported police/treasurer co-location, street addresses, phone numbers, hours, and province-wide 72-hour deadlines were removed.
- Added ticket-based LTO and municipal settlement instructions, document guidance, deadline context, and payment/release follow-up. Nearby references are inquiry points; they do not guarantee authority to collect a particular fine. Distance estimates use municipality centers and explicitly distinguish road/ferry travel from straight-line proximity.
- `node tests/settlement_frontend_smoke.cjs`: **32 browser assertions passed**, covering GPS and denied-location fallback, municipality and agency filters, strict 15 km filtering, real directions URLs, citation matching, per-office source links, empty results, and 320/390/1440-pixel layouts in both themes. Search submits no location data or mutations to the API.
- `python tests/backend_smoke.py --browser`: **423 API/database assertions and 353 browser assertions passed** against an isolated database. Includes real owner-guide navigation, Pandan ranking, Sibalom search, and guide accessibility checks. No case, payment, or account data was changed in the local application database by these suites.

## Login token recovery - 14 November 2026: PASS

- Reproduced login failure at `http://localhost//WS102_FINAL_PROJECT/`: Apache issued a cookie scoped to `/WS102_FINAL_PROJECT/`, which the browser did not send with double-slash API requests. The client now normalizes its API and workspace URLs to the cookie path.
- Verified the actual XAMPP API returns `419 Page Expired` for a rejected token. An explicit reason phrase prevents Apache from substituting HTTP 500, allowing the existing automatic recovery to run.
- All six saved accounts signed in through real Chrome/XAMPP from the double-slash URL. Cleared-cookie and stale-token logins recovered after exactly one retry and loaded the correct workspace. Passwords were neither changed nor included in test output.
- `node tests/api_client_smoke.cjs`: **11 checks passed**, covering URL normalization, bounded retry, preserved JSON/uploads, and preventing form submission after account switching or session expiry, including missing-token preflight.
- `python tests/backend_smoke.py --browser`: **423 API/database assertions and 353 browser assertions passed** against an isolated database, including stale-token login and profile recovery. Temporary test databases and processes were cleaned up. PHP/JavaScript syntax and Git whitespace checks passed.

## Additional provincial accounts - 13 November 2026: PASS

- Ran `scripts/seed-demo-accounts.php` against the existing local application database: added one administrator, one PNP officer, one LTO officer, three verified drivers, six linked vehicles, eighteen citations, six violation categories, and thirty-nine case history entries.
- Compared row fingerprints across every table before and after the import: all existing rows were preserved and every added row count matched the expected dataset. No email was queued. The database now has nine accounts, twenty-one vehicles, thirty-three citations, eleven categories, and the existing single email outbox entry.
- All six generated logins authenticated through the real Apache/PHP API and loaded their records. Each driver sees exactly two linked vehicles and six citations (three per agency), including Pending, Under Review, Settled, and Forwarded cases with matching histories. Personnel see only their agency's records; the new administrator sees all accounts and eighteen new citations.
- A repeated loader run refused to overwrite the credentials or insert duplicates; database fingerprints and the credential file hash stayed unchanged. PHP syntax and Git whitespace checks passed.
- All six passwords and account profiles are saved locally in ignored `storage/demo-accounts-credentials.md`; Apache returns 403 for its URL. Passwords are absent from this report and source files.

## ID verification update — 13 November 2026: PASS

- `python tests/identity_smoke.py`: **213 identity integration assertions passed** against loopback Didit/Verihubs fixtures. Covers multipart images, consent, CSRF/Origin, type/size limits, document/name/license/expiry checks, strict provider response mapping, provider failures, safe stored summaries, session-bound single-use receipts and expiry, pending approvals, stale check removal after identity edits, throttling, and endpoint restrictions.
- `python tests/backend_smoke.py`: **423 existing API/database assertions passed** after the integration.
- `node tests/identity_frontend_smoke.cjs`: focused headless Chrome tests passed for uploads, multipart/CSRF, receipt invalidation, registration submission, passport/reset behavior, manual/unavailable service states, 320/390-pixel layouts, and absence of JavaScript errors. These UI tests mock API responses and serve local assets; backend checks above separately exercise real PHP/MariaDB.
- Changed PHP and JavaScript files pass syntax checks. Live identity providers were not contacted; live verification requires the application's own provider accounts and keys.
- The additive `users.id_check` migration was applied to the local application database. The ignored, Apache-protected `config/identity.local.php` contains blank credentials ready to configure. ID checking remains disabled until a Didit key is supplied. XAMPP MariaDB was started for verification and remains running.

The full browser and email results below are the earlier 1 November verification record.

## Full integration suite: PASS

```powershell
python tests/backend_smoke.py --browser
```

The full command passed with **423 API/database assertions** and **345 browser assertions**, without diagnostic flags. First-administrator creation and maintenance were included.

API/database coverage:

- Fresh complete SQL import, reference data, empty account/vehicle/citation tables, and reimport preserving configured settings and permissions.
- First-administrator CLI creation using a chosen password through standard input; refusal of a second bootstrap administrator; PHP password hashes and actual sign-in.
- Pending owner/personnel registrations, administrator activation, owner verification, vehicle creation, normalized identifier uniqueness, ownership linking/unlinking, and category maintenance.
- Citation creation, server-assigned agency/officer/citation, valid case transitions, required update reasons, and persistent history.
- Role and permission enforcement, immediate permission changes, owner record isolation, agency record isolation, and lookup permission required for citation recording.
- Reports filtered by date, municipality, and category; malformed input and invalid calendar dates rejected.
- Profile/password changes, session rotation, invalidation of other sessions, administrator password resets, suspension, logout, and inactivity timeout.
- CSRF and Origin checks, JSON/size/method validation, concurrent login throttling across two PHP processes, and retention cleanup through the maintenance CLI.

Browser coverage:

- Real forms submitted through PHP/MariaDB: registration, activation/verification, vehicle linking, categories, settings, profile, citation submission, case settlement, report filtering/CSV, owner case details, and sign-out.
- Recovery after an expired CSRF token, guest and wrong-role redirects, and escaped user text.
- All **20 authenticated routes**, including Email confirmations, at **320, 390, and 1440 pixels**, in dark and light themes, without document overflow or JavaScript exceptions. For stable Windows runs, the browser harness serves the actual repository asset files directly; HTML, sessions and API calls still use the real PHP/MariaDB server.
- Long account identifiers remain contained in mobile table cards. Mobile table content fits its card rather than being clipped by the desktop minimum width.
- Axe WCAG checks report no violations on the profile screen and shared shell for all three roles. This is automated coverage, not a complete accessibility certification.

The report chart label correction was separately verified on the actual XAMPP personnel reports screen at 320, 390, 640, 768, 1024, and 1440 pixels in both themes. Full category/municipality labels and counts stay visible, bars sit below their labels, and no document overflow occurs. Axe checks on the report screen and browser JavaScript checks also pass. These focused checks did not change case records or send emails.

The citation dialog redesign was verified on actual XAMPP at 1440×900, 1280×720, 1024×600, 800×900, 390×844, and 320×568 in both themes. The vehicle summary starts fully visible, header/footer stay in view, and the body provides the scrolling region. Status editing opens on demand, allows only valid transitions, requires a reason before Save is enabled, and can be cancelled without changing a case. Escape/focus return, keyboard scrolling, Tab containment, reopening at the top, and modal accessibility pass. The isolated full browser suite also submitted and verified an actual status change through the redesigned form. Live-case UI checks submitted no changes or emails.

## Email and requested local data: PASS

```powershell
python tests/email_smoke.py
```

**231 email/data assertions passed** against an isolated loopback SMTP server. Coverage includes actual SMTP acceptance, no repeat delivery after success, retry backoff and limits, manual retry, interrupted-worker recovery, concurrent workers, role restrictions, cancellation after ownership/email/account/case changes, atomic queue insertion, additive migration, and the three-account/30-record data loader. Automated suites explicitly override local SMTP settings and send no internet mail.

With the user's explicit approval, one fictional sample citation was marked Settled in the local application. Gmail accepted its real resolution confirmation in one SMTP attempt, and the outbox records Sent. This confirms provider acceptance; it does not assert inbox placement.

The three requested local accounts each authenticated successfully through the real XAMPP portal. The administrator, LTO personnel, and owner screens display 15 vehicles and 15 citations without JavaScript errors or mobile overflow. The real admin view shows the Sent confirmation. Account passwords and SMTP credentials are not stored in this report or source control.

## Additional checks: PASS

- All application PHP files, all application JavaScript, and the browser test script pass syntax checks. The PowerShell setup wrapper passes parser validation.
- Apache returns **403** for all 22 checked internal resources, including the local SMTP configuration, mail helper, Composer metadata, vendor source, local CA bundle, migration, worker, data loader, and tests.
- The complete schema contains **14 tables**, five groups, ten permissions, 18 municipalities, and initial settings. Fresh SQL imports contain no accounts or enforcement records. The user's local database separately contains the requested three accounts, 15 fictional vehicles, 15 fictional citations, five reference categories, and one Sent confirmation.
- Temporary test databases, PHP processes, and session files are cleaned up. The test fixtures never enter the application database.
- Dependency files remain installed locally but are untracked. Ignore rules cover Node/Composer dependencies, Python caches, logs, environment files, local database/SMTP credentials, and local storage. Package manifests, lock files, and the complete SQL remain tracked. Composer audit reported no security advisories in the locked PHP dependencies.

Browser screenshots are in `%TEMP%\ehuli-browser-results`.

The previously quarantined setup scripts were restored by the user, reviewed, and remained present through the full successful suite. No antivirus protection settings were changed by this implementation.

## Remaining limitations

Uploaded ID document checks and optional LTO license-number lookup require the application's own Didit/Verihubs credentials; live providers have not been tested. Administrator identity and ownership review remains required. There is no direct government registry integration, selfie matching, email address verification, automated password recovery, or online payments. Email delivery currently covers settled-case confirmations; background retries require scheduling the supplied worker. Large deployments need server pagination and query tuning. Public hosting security and organizational approval procedures require deployment-specific configuration; local XAMPP verification does not cover those environments.
