# Uploaded ID verification

Owner and personnel registration can check ID photos through [Didit's ID Verification API](https://docs.didit.me/standalone-apis/id-verification). Owners upload a Philippine LTO driver's license. Personnel can upload a driver's license, identity card, or passport supported by Didit. Optionally, [Verihubs' LTO API](https://docs.verihubs.com/docs/lto-api-request-response) checks whether the extracted license number exists in its data source.

## Enable on XAMPP

1. Obtain a Didit API key from the [Didit console](https://business.didit.me/). Provider accounts, service access, quotas and charges are managed by the provider; this project does not include a key.
2. On an existing database, run `database/migrations/20261113_identity_check.sql` once in phpMyAdmin with your application database selected. New installations already include the column in `database/ehuli.sql`.
3. Copy `config/identity.local.example.php` to `config/identity.local.php` and fill in `diditApiKey`. The local file is ignored by Git and denied by Apache. Never put credentials in HTML or JavaScript.
4. Optionally obtain a Verihubs application ID and API key with Philippine LTO verification access, then fill in `verihubsAppId` and `verihubsApiKey`. Both are needed for the license-number lookup.
5. Enable PHP `curl`, `fileinfo`, and `openssl`. The current XAMPP installation has them. For TLS certificate errors, configure PHP's `curl.cainfo` or the local `caFile` path to a trusted CA bundle; certificate verification remains enabled.
6. Open either registration page. Complete the name and license number, upload clear JPEG/PNG front and back photos (up to 2 MiB each), agree to the provider check, and select **Check ID**. A passport needs its photo page only. Submit the registration after the result appears.

Environment variables override the local file: `EHULI_IDENTITY_DIDIT_API_KEY`, `EHULI_IDENTITY_VERIHUBS_APP_ID`, `EHULI_IDENTITY_VERIHUBS_API_KEY`, and `EHULI_IDENTITY_CA_FILE`. Apache may need restarting after changing its environment. Without a Didit key, registration continues with the existing manual administrator review. With a key, the server requires a recent ID check before accepting registration. Configured service failures do not produce a successful check.

## What the results mean

- **Passed** means the document provider approved the uploaded image, the document type and name match, and available expiry/number checks passed. An owner license must match the supplied number and be issued in the Philippines. Missing, mismatched, expired, declined, or ambiguous document results become **Needs review**.
- **Found / Not found** is the optional Verihubs license-number result. Its documentation says an expired license can still be found. A found number does not prove current driving entitlement, the absence of restrictions, or that the applicant holds that ID. The lookup runs only after the document checks pass.
- Both results accompany a **Pending** registration. Administrators see the summary under **User Accounts** and **Owners & Vehicles** and must confirm original identity, agency assignment and ownership before granting access. A document photo cannot prove that its uploader is the holder; this integration does not perform selfie matching or person liveness.

## Data and request handling

Users consent before photos are sent to Didit and, when enabled, license numbers are sent to Verihubs. PHP temporary uploads expire at request completion. The app does not retain ID images, full OCR data, provider image links, or provider response bodies. Didit requests set `save_api_request=false`. Only the check status, a masked number, expiry, match flags, registry result, timestamp and explanatory message are saved with the pending account. API credentials and ID contents are excluded from logs.

POST `api/index.php?action=identity_check` accepts multipart form fields `role`, `name`, `license` (owners), `documentType` (`driving_license`, `identity_card`, `passport`), `consent=1`, `frontImage`, and `backImage` (except passport). Same-origin and session CSRF checks apply. The result contains `token` and `check`. Send that token as `identityToken` in the normal JSON `register` request. It expires after 15 minutes, belongs to the originating session and exact submitted identity, and is consumed only after a successful registration. Upload checks and registration share the existing limit of 10 attempts per IP per hour.

The provider URLs are fixed HTTPS endpoints with TLS verification and bounded timeouts. There are no automatic retries of billable provider requests. The HTTP loopback endpoint overrides in the test suite work only under PHP's CLI development server with `EHULI_IDENTITY_TEST_MODE=1`; never enable this mode in a deployed application.

## Verification

Run `python tests/identity_smoke.py` with MariaDB running. It uses a random temporary database and loopback provider fixtures, never a real key or internet ID service. `node tests/identity_frontend_smoke.cjs` checks the registration forms with mocked APIs in headless Chrome and requires Playwright (locally installed or supplied through `EHULI_TEST_NODE_MODULES`). `python tests/backend_smoke.py --browser` covers the existing application workflows. A live provider check still requires your own enabled account and credentials.
