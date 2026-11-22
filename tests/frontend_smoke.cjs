/* Real browser + PHP + MariaDB checks, launched by backend_smoke.py --browser. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
function dependency(name) {
  try { return require(name); } catch (error) {
    const extra = process.env.EHULI_TEST_NODE_MODULES || path.join(os.tmpdir(), 'ehuli-ui-check', 'node_modules');
    return require(path.join(extra, name));
  }
}
const { chromium } = dependency('playwright');
const base = process.env.EHULI_TEST_URL, password = process.env.EHULI_TEST_PASSWORD;
if (!base || !password || new URL(base).hostname !== '127.0.0.1') throw new Error('Launch through backend_smoke.py --browser to use an isolated database.');
const artifacts = process.env.EHULI_TEST_ARTIFACTS || path.join(os.tmpdir(), 'ehuli-browser-results');
fs.mkdirSync(artifacts, { recursive: true });
let checks = 0;
const errors = [];
function check(value, message) { checks++; assert.ok(value, message); }

(async () => {
  const executablePath = process.env.EHULI_TEST_CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const contexts = [];
  async function page() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', timezoneId: 'Asia/Manila', acceptDownloads: true });
    contexts.push(context);
    await context.route('https://fonts.googleapis.com/**', route => route.abort());
    await context.route('https://fonts.gstatic.com/**', route => route.abort());
    // PHP's Windows development server can reset concurrent static requests.
    // Serve the actual asset files directly; HTML, sessions and APIs still run
    // through the real PHP/MariaDB test server without mocked account data.
    const assetRoot = path.resolve(__dirname, '../assets');
    await context.route(base + 'assets/**', route => {
      const relative = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/assets\//, '');
      const target = path.resolve(assetRoot, relative);
      if (!target.startsWith(assetRoot + path.sep)) return route.abort();
      return route.fulfill({ path: target });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfailed', request => { if (request.url().startsWith(base)) console.error('Local request failed:', request.url(), request.failure()?.errorText); });
    page.setDefaultTimeout(12000);
    page.setDefaultNavigationTimeout(20000);
    return page;
  }
  async function login(page, identifier, role, agency, expiredToken = false) {
    await page.goto(base + 'php/ehuli.php?role=' + role + (agency ? '&agency=' + agency : ''));
    await page.locator('#username-input').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.querySelector('#username-input').disabled);
    await page.locator('#username-input').fill(identifier);
    await page.locator('#password-input').fill(password);
    if (expiredToken) await page.evaluate(() => { EH.csrfToken = 'expired'; });
    const loginStatuses = [];
    const loginResponse = response => {
      if (new URL(response.url()).searchParams.get('action') === 'login' && response.request().method() === 'POST') loginStatuses.push(response.status());
    };
    page.on('response', loginResponse);
    await page.locator('#submit-btn').click();
    await page.waitForURL('**/php/' + role + '.php**', { waitUntil: 'domcontentloaded' });
    page.off('response', loginResponse);
    check(JSON.stringify(loginStatuses) === JSON.stringify(expiredToken ? [419, 200] : [200]), 'Login did not recover from a stale token exactly once');
    await page.locator('#logout').waitFor();
    await page.waitForFunction(() => [...document.styleSheets].some(sheet => { try { return sheet.href?.endsWith('/assets/css/ehuli.css') && sheet.cssRules.length > 0; } catch (_) { return false; } }));
    check(await page.evaluate(() => EH.user.role) === role, 'Login routed to the wrong role');
  }
  async function route(page, key, ready) {
    await page.evaluate(key => { location.hash = '#/' + key; }, key);
    await page.locator(ready).first().waitFor();
  }
  async function saveModal(page, label = 'Save') {
    const response = page.waitForResponse(r => r.url().includes('/api/index.php?action=') && r.request().method() === 'POST');
    await page.locator('.modal-f').getByRole('button', { name: label, exact: true }).click();
    const result = await response;
    check(result.ok(), 'Modal save failed: ' + await result.text());
    await page.locator('.ov').waitFor({ state: 'detached' });
  }
  async function filled(page, values, prefix = '#am-') {
    for (const [key, value] of Object.entries(values)) await page.locator(prefix + key).fill(value);
  }
  async function register(page, role) {
    await page.goto(base + 'php/' + role + '-register.php');
    await page.waitForFunction(() => !document.querySelector('#register-submit').disabled);
    await filled(page, { 'full-name': role === 'owner' ? 'Browser Owner' : 'Browser Officer', email: 'browser-' + role + '@example.test', phone: '09123456789', 'register-password': password, 'register-confirm': password }, '#');
    if (role === 'owner') {
      await filled(page, { license: 'BROWSER-LICENSE', plate: 'BROWSER-001', mv: 'BROWSER-MV', 'make-model': 'Browser Vehicle' }, '#');
      await page.locator('#vehicle-type').selectOption('Sedan');
    } else {
      await filled(page, { badge: 'BROWSER-OFFICER', position: 'Traffic Officer' }, '#');
      await page.locator('#municipality').selectOption('Sibalom');
    }
    await page.locator('#register-submit').click();
    await page.locator('.registration-success').waitFor();
    check((await page.locator('.registration-success').innerText()).includes('approve'), 'Registration approval feedback missing');
  }
  async function layouts(page, role, views) {
    for (const theme of ['dark', 'light']) {
      await page.evaluate(theme => { localStorage.setItem('ehuli.theme', theme); document.documentElement.dataset.theme = theme; document.body.dataset.theme = theme; }, theme);
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 1000 });
        for (const [key, ready] of views) {
          await route(page, key, ready);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
          if (overflow) {
            console.error(await page.evaluate(() => ({ head: document.head.innerHTML, styles: [...document.styleSheets].map(sheet => { try { return { href: sheet.href, rules: sheet.cssRules.length, disabled: sheet.disabled }; } catch (_) { return { href: sheet.href }; } }) })));
            console.error(await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1).slice(0, 12).map(el => ({ tag: el.tagName, class: el.className, width: el.getBoundingClientRect().width, right: el.getBoundingClientRect().right }))));
            await page.screenshot({ path: path.join(artifacts, `${role}-${key}-${width}-overflow.png`), fullPage: true });
          }
          check(!overflow, `${role}/${key} overflows at ${width}px (${theme})`);
          if (width <= 640) check(await page.evaluate(() => [...document.querySelectorAll('.tbl')].every(table => table.getBoundingClientRect().width <= table.closest('.tbl-card').clientWidth + 1)), `${role}/${key} mobile table content is clipped`);
          check(!(await page.locator('body').innerText()).includes('Unable to open workspace'), `${role}/${key} failed to render`);
        }
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: path.join(artifacts, role + '-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(artifacts, role + '-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  try {
    const guest = await page();
    await guest.goto(base);
    await guest.waitForURL('**/php/ehuli.php', { waitUntil: 'domcontentloaded' });
    check(true, 'Root URL redirects to php/ehuli.php');
    await guest.locator('#username-input').waitFor({ state: 'visible' });
    await guest.waitForFunction(() => !document.querySelector('#username-input').disabled);
    check(await guest.locator('[data-account="owner"]').getAttribute('aria-pressed') === 'true', 'Default login tab should be Vehicle Owner');
    await guest.screenshot({ path: path.join(artifacts, 'login-desktop.png'), fullPage: true });
    await guest.locator('[data-account="pnp"]').click();
    check((await guest.locator('#btn-text').innerText()).includes('PNP'), 'PNP pill did not activate PNP personnel login');
    await guest.locator('#admin-toggle-btn').click();
    check(await guest.locator('#admin-mode-bar').isVisible(), 'System Administrator Login toggle did not activate admin mode');
    await guest.locator('#exit-admin-btn').click();
    check(await guest.locator('#role-pill-group').isVisible(), 'Admin exit did not restore segmented role pills');
    for (const theme of ['light', 'dark']) {
      await guest.evaluate(theme => { localStorage.setItem('ehuli.theme', theme); document.documentElement.dataset.theme = theme; document.body.dataset.theme = theme; }, theme);
      for (const width of [1440, 390, 320]) {
        await guest.setViewportSize({ width, height: 900 });
        check(!(await guest.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `Login page overflows at ${width}px (${theme})`);
      }
    }
    await guest.setViewportSize({ width: 390, height: 844 });
    await guest.evaluate(() => { localStorage.setItem('ehuli.theme', 'light'); document.documentElement.dataset.theme = 'light'; document.body.dataset.theme = 'light'; });
    await guest.screenshot({ path: path.join(artifacts, 'login-mobile.png'), fullPage: true });
    await guest.setViewportSize({ width: 1440, height: 1000 });
    const AxeLogin = dependency('@axe-core/playwright').default;
    for (const theme of ['light', 'dark']) {
      await guest.evaluate(theme => { localStorage.setItem('ehuli.theme', theme); document.documentElement.dataset.theme = theme; document.body.dataset.theme = theme; }, theme);
      const loginAxe = await new AxeLogin({ page: guest }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      check(!loginAxe.violations.length, `login (${theme}) accessibility violations: ` + loginAxe.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', ')).join('; '));
    }
    await guest.goto(base + 'php/admin.php');
    await guest.waitForURL('**/php/ehuli.php?denied=admin', { waitUntil: 'domcontentloaded' });
    check(true, 'Guest workspace protection');
    const owner = await page(), officer = await page(), admin = await page();
    await register(owner, 'owner');
    await register(officer, 'personnel');
    await login(admin, 'integration_admin', 'admin', undefined, true);
    // Verify dedicated full-screen notifications view.
    await admin.locator('#bell').click();
    await admin.waitForURL('**#/notifications');
    await admin.locator('#notif-list .notif-card').first().waitFor({ state: 'visible' });
    check((await admin.locator('#notif-list .notif-card').count()) >= 1, 'Admin full-screen notifications view did not list pending items');
    await admin.screenshot({ path: path.join(artifacts, 'notifications-admin-desktop.png'), fullPage: true });
    await admin.locator('#notif-mark-all').click();
    check(await admin.locator('#bell-dot').isHidden(), 'Mark all read did not clear unread bell indicator');
    await admin.locator('#notif-back').click();
    await admin.waitForURL('**#/dashboard');
    check(await admin.locator('.hero').isVisible(), 'Notifications back button did not return to dashboard');
    // Keep the long-identifier regression covered in standalone browser runs too.
    await admin.evaluate(async ({ password, email }) => {
      await EH.api('user_save', { method: 'POST', body: { name: 'Browser Long Identifier', username: 'browser_long_identifier', email, phone: '', role: 'owner', group: 'owner', status: 'Pending', password } });
      await EH.reload();
    }, { password, email: 'c'.repeat(60) + '@' + 'd'.repeat(30) + '.test' });
    const users = await admin.evaluate(() => EH.data.users);
    const ownerId = users.find(u => u.email === 'browser-owner@example.test').id;
    const officerId = users.find(u => u.email === 'browser-personnel@example.test').id;
    await route(admin, 'owners', '#add-vehicle');
    await admin.locator(`[data-owner-verify="${ownerId}"]`).click();
    await saveModal(admin, 'Verify and activate');
    await route(admin, 'users', '#add-user');
    await admin.locator('input[placeholder="Search name, username or email"]').fill('browser-personnel');
    await admin.locator(`[data-user-toggle="${officerId}"]`).click();
    await saveModal(admin, 'Activate account');
    await route(admin, 'owners', '#add-vehicle');
    check((await admin.locator(`[data-claim-create="${ownerId}"]`).count()) === 1, 'Create vehicle from owner claim shortcut missing');
    await admin.locator('#add-vehicle').click();
    await filled(admin, { plate: 'BROWSER-001', mv: 'BROWSER-MV', type: 'Sedan', make: 'Browser', model: 'Vehicle', color: 'Blue', regOwner: 'Browser Owner' });
    await admin.locator('#am-ownerId').selectOption(String(ownerId));
    await saveModal(admin, 'Add vehicle');
    await route(admin, 'settings', '#add-category');
    await admin.locator('#add-category').click();
    await filled(admin, { code: 'BROWSER', name: 'Browser category', note: 'Approved instructions for browser verification.', docs: 'Official citation\nIdentity document' });
    await saveModal(admin, 'Add category');
    const categoryId = await admin.evaluate(() => EH.data.types.find(t => t.code === 'BROWSER').id);
    await admin.locator('#setting-sessionTimeout').fill('20');
    await admin.locator('#account-settings button[type=submit]').click();
    await admin.waitForFunction(() => EH.data.settings.sessionTimeout === 20);
    check(true, 'Settings form persists');
    // Stale CSRF token refreshes and transparently retries the request once.
    await route(admin, 'profile', '#contact-form');
    await admin.evaluate(() => { EH.csrfToken = 'expired'; });
    await admin.locator('#profile-phone').fill('09987654321');
    await admin.locator('#contact-form button').click();
    await admin.waitForFunction(() => EH.csrfToken !== 'expired' && EH.user.phone === '09987654321');
    check(!(await admin.locator('#contact-error').innerText()).trim(), 'Automatic token recovery displayed an error');
    check(true, 'Expired token recovery persists profile after one submission');
    await login(officer, 'BROWSER-OFFICER', 'personnel', 'LTO');
    await route(officer, 'record', '#record-form');
    await officer.locator('#vehicle-id').fill('BROWSER001');
    await officer.locator('#vehicle-id').press('Enter');
    await officer.locator('[data-select-vehicle]').click();
    await officer.locator('#violation-type').selectOption(String(categoryId));
    await officer.locator('#municipality').selectOption('Sibalom');
    await officer.locator('#location').fill('Browser test location');
    check((await officer.locator('#record-preview').innerText()).includes('BROWSER-001'), 'Live citation preview did not update');
    await officer.locator('#remarks').fill('<img src=x onerror="window.__xss=1">');
    await officer.locator('#submit-record').click();
    await officer.waitForURL('**#/mine');
    await officer.locator('[data-case]').first().waitFor();
    const citation = await officer.evaluate(() => EH.data.violations.find(v => v.remarks.includes('window.__xss')));
    check(!!citation && citation.agency === 'LTO', 'Citation form did not persist an agency record');
    await officer.locator(`[data-case="${citation.id}"]`).click();
    check((await officer.locator('.case-stepper .cs-step').count()) === 3, 'Citation progress stepper missing');
    await officer.getByRole('button', { name: 'Update status', exact: true }).click();
    await officer.locator('#case-status').selectOption('Settled');
    await officer.locator('#case-note').fill('Browser settlement reference');
    await officer.getByRole('button', { name: 'Save status', exact: true }).click();
    await officer.locator('.ov').waitFor({ state: 'detached' });
    check(await officer.evaluate(id => EH.data.violations.find(v => v.id === id).status === 'Settled', citation.id), 'Status form did not persist');
    await route(officer, 'reports', '#report-content .stat');
    await officer.locator('#report-type').selectOption('BROWSER');
    await officer.locator('#report-filters button[type=submit]').click();
    await officer.waitForFunction(() => !document.querySelector('#export-report').disabled);
    const downloadPromise = officer.waitForEvent('download');
    await officer.locator('#export-report').click();
    const download = await downloadPromise;
    const csv = fs.readFileSync(await download.path(), 'utf8');
    check(csv.includes(citation.citation) && csv.includes('Browser category'), 'CSV omitted database report records');
    await login(owner, 'BROWSER-LICENSE', 'owner');
    await route(owner, 'violations', '#owner-violations');
    await owner.locator('#owner-violation-search').fill('Sibalom');
    await owner.waitForFunction(() => document.querySelectorAll('#owner-violations article').length === 1);
    await owner.locator('#owner-violation-search').fill('');
    await owner.getByRole('button', { name: 'View citation' }).click();
    check((await owner.locator('.modal .case-stepper .cs-step').count()) === 3, 'Owner violation progress stepper missing');
    check((await owner.locator('.modal').innerText()).includes('Settled'), 'Owner did not receive updated case status');
    check((await owner.locator('.modal').innerText()).includes('Approved instructions'), 'Owner did not receive configured instructions');
    check(await owner.evaluate(() => !window.__xss), 'Stored user text executed as HTML');
    await owner.locator('.modal-f button').click();
    await route(owner, 'guide', '#nearby-settlement-card');
    check((await owner.locator('#nearby-results .office-card').count()) === 21, 'Settlement guide did not render all 21 Antique offices');
    await owner.locator('#nearby-municipality').selectOption('Pandan');
    await owner.locator('[data-office-agency="LTO"]').click();
    check((await owner.locator('#nearby-results .office-card').first().innerText()).includes('LTO Pandan Extension Office'), 'Nearby LTO search for Pandan did not rank Pandan Extension Office first');
    await owner.locator('#nearby-reset-btn').click();
    await owner.locator('#nearby-search').fill('Sibalom');
    await owner.waitForFunction(() => document.querySelectorAll('#nearby-results .office-card').length === 1);
    check((await owner.locator('#nearby-results .office-card').first().innerText()).includes('Sibalom MPS'), 'Nearby text search did not filter to Sibalom office');
    await owner.locator('#nearby-reset-btn').click();
    check(await owner.evaluate(() => EH.data.vehicles.length === 1 && EH.data.violations.length === 1), 'Owner received another account records');
    await owner.goto(base + 'php/admin.php');
    await owner.waitForURL('**/php/owner.php**', { waitUntil: 'domcontentloaded' });
    check(true, 'Wrong-role workspace redirected');
    await layouts(admin, 'admin', [['dashboard','.hero'], ['users','#add-user'], ['roles','#save-permissions'], ['owners','#add-vehicle'], ['audit','#export-audit'], ['emails','#email-table'], ['settings','#account-settings'], ['notifications','.notif-screen'], ['profile','#contact-form']]);
    await layouts(officer, 'personnel', [['dashboard','.hero'], ['record','#record-form'], ['search','#search-form'], ['cases','#case-table'], ['mine','#my-table'], ['reports','#report-filters'], ['notifications','.notif-screen'], ['profile','#contact-form']]);
    await layouts(owner, 'owner', [['overview','.hero'], ['vehicles','[data-history]'], ['violations','#owner-violations'], ['guide','.steps'], ['notifications','.notif-screen'], ['profile','#contact-form']]);
    // Axe runs against each signed-in shell and the actual rendered forms.
    const AxeBuilder = dependency('@axe-core/playwright').default;
    for (const [current, role] of [[admin, 'admin'], [officer, 'personnel'], [owner, 'owner']]) {
      const result = await new AxeBuilder({ page: current }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      check(!result.violations.length, role + ' accessibility violations: ' + result.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', ')).join('; '));
    }
    await route(owner, 'guide', '#nearby-settlement-card');
    const guideAxe = await new AxeBuilder({ page: owner }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    check(!guideAxe.violations.length, 'owner/guide accessibility violations: ' + guideAxe.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', ')).join('; '));
    await owner.setViewportSize({ width: 390, height: 844 });
    await owner.locator('#bell').click();
    await owner.waitForURL('**#/notifications');
    await owner.locator('.notif-screen').waitFor({ state: 'visible' });
    check(!(await owner.locator('.topbar').isVisible()), 'Mobile full-screen notifications should hide main topbar');
    check(!(await owner.locator('#m-bottom-nav').isVisible()), 'Mobile full-screen notifications should hide bottom nav');
    for (const theme of ['light', 'dark']) {
      await owner.evaluate(theme => { localStorage.setItem('ehuli.theme', theme); document.documentElement.dataset.theme = theme; document.body.dataset.theme = theme; }, theme);
      const notifAxe = await new AxeBuilder({ page: owner }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      check(!notifAxe.violations.length, `owner/notifications (${theme}) accessibility violations: ` + notifAxe.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target.join(' ')).join(', ')).join('; '));
      await owner.screenshot({ path: path.join(artifacts, `notifications-owner-mobile-${theme}.png`), fullPage: true });
    }
    await owner.locator('#notif-back').click();
    await owner.waitForURL('**#/guide');
    check(await owner.locator('.topbar').isVisible(), 'Returning from notifications should restore mobile topbar');
    check(!(await owner.locator('#menu').isVisible()), 'Owner mobile topbar should not show hamburger menu');
    await owner.locator('.m-tab[data-k="profile"]').click();
    await owner.locator('#profile-logout').waitFor({ state: 'visible' });
    check(await owner.locator('#profile-theme-btn').isVisible(), 'Owner mobile profile should show Appearance toggle');
    const beforeTheme = await owner.evaluate(() => document.documentElement.dataset.theme);
    await owner.locator('#profile-theme-btn').click();
    const afterTheme = await owner.evaluate(() => document.documentElement.dataset.theme);
    check(beforeTheme !== afterTheme, 'Owner profile Appearance toggle did not switch theme');
    await owner.locator('#profile-theme-btn').click();
    await owner.screenshot({ path: path.join(artifacts, 'owner-profile-mobile.png'), fullPage: true });
    await owner.locator('#profile-logout').click();
    await owner.locator('.modal.confirm-modal').waitFor({ state: 'visible' });
    const modalBox = await owner.locator('.modal.confirm-modal').boundingBox();
    check(Math.abs((modalBox.y + modalBox.height / 2) - 422) < 40, 'Mobile confirmation dialog is not vertically centered');
    await owner.screenshot({ path: path.join(artifacts, 'confirm-mobile.png') });
    await owner.locator('.modal-f').getByRole('button', { name: 'Sign out', exact: true }).click();
    await owner.setViewportSize({ width: 1440, height: 1000 });
    await owner.waitForURL('**/php/ehuli.php?out=1', { waitUntil: 'domcontentloaded' });
    await owner.goto(base + 'php/owner.php');
    await owner.waitForURL('**/php/ehuli.php?denied=owner', { waitUntil: 'domcontentloaded' });
    check(true, 'Signed-out session cannot reopen a workspace');
    check(errors.length === 0, 'Browser JavaScript errors: ' + errors.join('; '));
    console.log(`PASS: ${checks} browser assertions; real registration, approval, ownership, citations, status, reports, CSV, profile, CSRF recovery, redirects, sign-out, accessibility, and 320/390/1440px layouts in both themes.`);
    console.log('Screenshots: ' + artifacts);
  } finally {
    for (const context of contexts) await context.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
