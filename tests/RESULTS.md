# Verification — 1 November 2026

Environment: Windows, XAMPP PHP 8.2.12 with PDO MySQL, MariaDB 10.4.32, Chrome through Playwright.

## Full integration suite: PASS

```powershell
python tests/backend_smoke.py --browser
```

The full command passed with **423 API/database assertions** and **329 browser assertions**, without diagnostic flags. First-administrator creation and maintenance were included.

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
- All **19 authenticated routes** at **320, 390, and 1440 pixels**, in dark and light themes, without document overflow or JavaScript exceptions.
- Long account identifiers remain contained in mobile table cards. Mobile table content fits its card rather than being clipped by the desktop minimum width.
- Axe WCAG checks report no violations on the profile screen and shared shell for all three roles. This is automated coverage, not a complete accessibility certification.

## Additional checks: PASS

- All seven PHP files, all application JavaScript, and the browser test script pass syntax checks. The PowerShell setup wrapper passes parser validation.
- Apache returns **403** for all nine checked internal resources: SQL, database configuration and example, both API helpers, both PHP CLI scripts, the PowerShell wrapper, and backend test source.
- The application database contains **13 tables**, five groups, ten permissions, 18 municipalities, and initial settings, with zero accounts, vehicles, citations, or sample categories.
- Temporary test databases, PHP processes, and session files are cleaned up. The test fixtures never enter the application database.
- Dependency files remain installed locally but are untracked. Ignore rules cover `node_modules`, Python caches, runtime logs, environment files, and local database credentials. Package manifests and the complete SQL remain tracked.

Browser screenshots are in `%TEMP%\ehuli-browser-results`.

The previously quarantined setup scripts were restored by the user, reviewed, and remained present through the full successful suite. No antivirus protection settings were changed by this implementation.

## Remaining limitations

Document and identity checks are manual. There is no OCR, file upload, official registry connection, email delivery, automated password recovery, or online payments. Large deployments need server pagination and query tuning. Public hosting security and organizational approval procedures require deployment-specific configuration; local XAMPP verification does not cover those environments.
