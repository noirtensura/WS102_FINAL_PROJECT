# Engineering Skills & Standards (`AGENTS.md`)

Every file created or modified in this workspace (**eHuli** — Antique Province Traffic Violation Monitoring & Vehicle History System) MUST follow the specialist engineering skills installed under `.agents/skills/` (and globally under `~/.gemini/config/skills/` when present):

| Skill | File Location | When Applied |
| --- | --- | --- |
| `fullstack-engineer` | `.agents/skills/fullstack-engineer/SKILL.md` | Multi-layer orchestration, vertical slices, cross-layer acceptance & completion reporting |
| `fullstack-web-engineer` | `.agents/skills/fullstack-web-engineer/SKILL.md` | Any web feature, PHP page, API action, form, DB integration, or end-to-end flow |
| `codebase-guardian` | `.agents/skills/codebase-guardian/SKILL.md` | Every edit to existing files: baseline inspection, impact map, minimal diff, zero regressions |
| `frontend-engineer` | `.agents/skills/frontend-engineer/SKILL.md` | `php/*.php` views, `assets/css/ehuli.css`, `assets/js/*.js`, semantic markup, accessibility, dark/light tokens, responsive layouts |
| `backend-engineer` | `.agents/skills/backend-engineer/SKILL.md` | `api/index.php`, `api/actions.php`, `api/lib.php`, `api/identity.php`, `api/mail.php`, `api/health.php`, server validation, RBAC/agency isolation, transactions |
| `database-architect` | `.agents/skills/database-architect/SKILL.md` | MariaDB/MySQL schema changes, additive idempotent migrations under `database/migrations/`, FK/check constraints, query indexing |
| `security-auditor` | `.agents/skills/security-auditor/SKILL.md` | Strict CSP & security headers (`config/headers.php`), `X-CSRF-Token` + Origin checks, `EH.esc()` XSS escaping, `finfo` upload checks, Apache `.htaccess` isolation, zero secret leaks |
| `qa-debugger` | `.agents/skills/qa-debugger/SKILL.md` | Root-cause diagnosis, `php -l` / `node --check` syntax checks, and automated isolated DB/API/browser verification gates |
| `devops-engineer` | `.agents/skills/devops-engineer/SKILL.md` | `.env.example` hygiene, `api/health.php` readiness checks, GitHub Actions CI (`.github/workflows/ci.yml`), reproducible XAMPP setup, and explicit approval before `git push` or live changes |
| `mobile-engineer` | `.agents/skills/mobile-engineer/SKILL.md` | Mobile viewports (320px/390px), safe-area insets, touch targets, `navigator.geolocation` permission-denied/timeout fallbacks in Settlement Guide, and future native clients |
| `unslop` | `.agents/skills/unslop/SKILL.md` | UI craft audit and redline polish across all views (`php/*.php`, `assets/css/ehuli.css`, `assets/js/*.js`): 4px spacing grid, restrained neutral ramp + single accent, line icons, concise sentence-case copy, tabular figures, quiet chrome, and purposeful motion (CC BY 4.0 by Damir Sokolovsky / `@heydamir`) |

## Mandatory Per-File Checklist
1. **Reconnaissance & Guardian Baseline**: Check `git status --short` and existing callers/tests before editing; preserve unrelated code, local untracked credential files (`config/*.local.php`, `storage/*`), and existing design tokens.
2. **Security & Backend Contracts**:
   - Declare `declare(strict_types=1);` in every tracked PHP file.
   - Send strict security headers and CSP (`script-src 'self'`) via `config/headers.php` on all HTML views (`php/*.php`) and JSON-only headers on `api/index.php` and `api/health.php`.
   - Escape all untrusted HTML output via `EH.esc()` in browser views and keep spreadsheet exports formula-safe via `EH.csv()`.
   - Use native parameterized PDO prepared statements (`query()`, `row()`, `transaction()` in `api/lib.php`).
   - Enforce same-origin `Origin` checks, `X-CSRF-Token` validation (`419 Page Expired` on mismatch), and server-side RBAC/agency/owner scoping (`requireRole()`, `requirePermission()`, `currentUser()`) on every API action.
   - Validate ID image uploads with `finfo` magic bytes + `getimagesize()`, never persist uploaded ID photos to web storage, and keep all internal directories (`.agents/`, `.github/`, `config/`, `database/`, `scripts/`, `storage/`, `tests/`) denied in Apache `.htaccess`.
3. **Database Changes**: Author additive, idempotent SQL migrations under `database/migrations/` (compatible with MariaDB 10.4+ and MySQL 8+) and keep `database/ehuli.sql` synchronized.
4. **Verification Gate**: Run `php -l` on every modified PHP file, `node --check` on every modified JS file, and execute the isolated verification suites (`node tests/api_client_smoke.cjs`, `python tests/backend_smoke.py`, `python tests/email_smoke.py`, `python tests/identity_smoke.py`, `php tests/verify_system.php`) before reporting completion.
5. **Safety Boundary**: Never run `git push`, destructive SQL, live email/ID provider calls, or production deployments without explicit user approval in the current turn.
6. **Completion Report Format**: Always report **Implemented**, **Changed files**, **Verified** (exact commands & pass/fail/not run), and **Risks / follow-up**.
