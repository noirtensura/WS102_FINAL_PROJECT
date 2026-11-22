/* Settlement Guide checks with local assets and mocked account data. No external requests. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require(path.join(process.env.EHULI_TEST_NODE_MODULES || path.join(os.tmpdir(), 'ehuli-ui-check/node_modules'), 'playwright'))); }
const root = path.resolve(__dirname, '..');
const phpBin = process.env.EHULI_TEST_PHP || (process.platform === 'win32' ? 'C:/xampp/php/php.exe' : 'php');
function renderPhpPage(filePath) {
  try { return execFileSync(phpBin, ['-d', 'display_errors=0', filePath], { encoding: 'utf8' }); }
  catch (_) { return fs.readFileSync(filePath, 'utf8').replace(/^<\?php[\s\S]*?\?>\s*/i, ''); }
}
let checks = 0;
function check(condition, message) { checks++; assert.ok(condition, message); }

const user = { id: 7, role: 'owner', group: 'owner', name: 'Guide Test Owner', username: 'guide_owner', email: 'owner@example.test', phone: '', license: 'TEST-LICENSE', municipality: 'Sibalom', verification: 'Verified', status: 'Active' };
const vehicles = [
  { id: 11, ownerId: 7, plate: 'TEST-001', make: 'Test', model: 'Sedan', type: 'Sedan', color: 'Blue' },
  { id: 12, ownerId: 7, plate: 'TEST-002', make: 'Test', model: 'Motorcycle', type: 'Motorcycle', color: 'Black' }
];
const violations = [
  { id: 101, vehicleId: 11, typeId: 1, citation: 'TEST-PNP-SIBALOM', agency: 'PNP', municipality: 'Sibalom', status: 'Pending', at: '2026-11-12 09:00:00', location: 'Test road', history: [] },
  { id: 102, vehicleId: 12, typeId: 1, citation: 'TEST-LTO-PANDAN', agency: 'LTO', municipality: 'Pandan', status: 'Pending', at: '2026-11-11 09:00:00', location: 'Test road', history: [] }
];

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { executablePath: process.env.EHULI_TEST_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    const errors = [], apiRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript(() => {
      window.__gpsMode = 'success';
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
        getCurrentPosition(success, failure) {
          setTimeout(() => window.__gpsMode === 'deny'
            ? failure({ code: 1, message: 'Permission denied' })
            : success({ coords: { latitude: 11.7208, longitude: 122.0944, accuracy: 30 } }), 10);
        }
      } });
    });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'ehuli.test') return route.abort();
      if (url.pathname === '/api/index.php') {
        const action = url.searchParams.get('action');
        apiRequests.push({ action, method: route.request().method() });
        const data = action === 'session'
          ? { user, csrfToken: 'guide-test-token', settings: { minPassword: 10 } }
          : action === 'bootstrap'
            ? { user, vehicles, violations, types: [{ id: 1, name: 'Test violation', docs: [], note: '', penalty: 'Confirm the assessment with the issuing office.' }], settings: { minPassword: 10, sessionTimeout: 15 }, permissions: [], users: [], ownershipRequests: [] }
            : null;
        return route.fulfill({ status: data ? 200 : 400, contentType: 'application/json', body: JSON.stringify(data ? { data } : { error: { message: 'Unexpected test API action.' } }) });
      }
      const target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!target.startsWith(root + path.sep)) return route.abort();
      if (target.endsWith('.php')) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: renderPhpPage(target) });
      return route.fulfill({ path: target });
    });

    await page.goto('https://ehuli.test/php/owner.php#/guide');
    await page.locator('#nearby-results .office-card').first().waitFor();
    check(await page.locator('.steps .step').count() >= 4, 'Settlement steps are missing.');
    check(await page.locator('#nearby-results .office-card').count() === 21, 'The guide should render all 21 Antique office references.');
    const guideText = await page.locator('#view-content').textContent();
    check(!/72\s*hours?/i.test(guideText), 'The guide must not invent a province-wide 72-hour deadline.');
    check(!/LTO Pandan Extension Office Cashier/i.test(guideText), 'The guide must not promise an unverified Pandan settlement cashier.');
    const sourceChecks = await page.evaluate(() => [...document.querySelectorAll('.office-card')].map(card => {
      const office = EH.settlement.offices.find(item => item.id === card.dataset.officeId);
      const source = [...card.querySelectorAll('a[href]')].find(link => link.href === office.sourceURL);
      return !!source && new URL(source.href).hostname.endsWith('.gov.ph') && source.rel.includes('noopener');
    }));
    check(sourceChecks.every(Boolean), 'Each office reference needs a link to its official source.');

    await page.locator('[data-office-agency="LTO"]').click();
    await page.locator('#nearby-gps-btn').click();
    await page.waitForFunction(() => document.querySelector('#nearby-municipality').value === '__gps__');
    check(await page.locator('#nearby-results .office-card').first().getAttribute('data-office-id') === 'lto-pandan', 'GPS near Pandan should rank its LTO extension office first.');
    check(!(await page.locator('#nearby-gps-btn').isDisabled()), 'GPS button did not re-enable after success.');
    const directions = new URL(await page.locator('[data-office-id="lto-pandan"] a[href*="google.com/maps"]').getAttribute('href'));
    check(directions.pathname.startsWith('/maps/dir'), 'Directions should open a route, rather than map search.');
    check(/Pandan/i.test(directions.searchParams.get('destination') || ''), 'Directions must target the selected office in Pandan.');

    await page.locator('#nearby-municipality').selectOption('Culasi');
    await page.locator('#nearby-radius').selectOption('15');
    check(await page.locator('#nearby-results .office-card').count() === 0, '15 km LTO filter must not retain an out-of-range office.');
    await page.locator('[data-office-agency="all"]').click();
    const radiusChecks = await page.evaluate(() => {
      const [latitude, longitude] = EH.settlement.municipalities.Culasi;
      const toRad = number => number * Math.PI / 180;
      return [...document.querySelectorAll('.office-card')].map(card => {
        const office = EH.settlement.offices.find(item => item.id === card.dataset.officeId);
        const deltaLat = toRad(office.lat - latitude), deltaLng = toRad(office.lng - longitude);
        const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(toRad(latitude)) * Math.cos(toRad(office.lat)) * Math.sin(deltaLng / 2) ** 2;
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) <= 15;
      });
    });
    check(radiusChecks.length > 0 && radiusChecks.every(Boolean), 'Every displayed office must satisfy the 15 km filter.');

    await page.locator('#nearby-reset-btn').click();
    await page.locator('#nearby-search').fill('no-such-antique-office-xyz');
    await page.waitForFunction(() => document.querySelectorAll('#nearby-results .office-card').length === 0);
    check(/No matching/i.test(await page.locator('#nearby-results').innerText()), 'An unmatched search should explain the empty results.');
    await page.locator('#nearby-reset-btn').click();
    await page.locator('[data-match-citation="101"]').click();
    check(await page.locator('#nearby-municipality').inputValue() === 'Sibalom', 'Matching the PNP citation must select its issuing municipality.');
    check(await page.locator('[data-office-agency="PNP"]').getAttribute('aria-pressed') === 'true', 'PNP citation matching must select PNP offices.');
    check(/Sibalom/i.test(await page.locator('#nearby-summary').innerText()), 'Citation guidance must name Sibalom.');
    check(await page.locator('[data-office-id="pnp-sibalom"]').count() === 1, 'The issuing municipality police station should be available for referral.');

    await page.locator('#nearby-municipality').selectOption('Sibalom');
    await page.evaluate(() => { window.__gpsMode = 'deny'; });
    await page.locator('#nearby-gps-btn').click();
    await page.waitForFunction(() => !document.querySelector('#nearby-gps-btn').disabled);
    check(await page.locator('#nearby-municipality').inputValue() === 'Sibalom', 'Denied GPS must preserve the selected municipality.');
    await page.locator('#nearby-municipality').selectOption('Pandan');
    check(/Pandan/i.test(await page.locator('#nearby-summary').innerText()), 'Municipality selection must remain usable after GPS denial.');
    await page.locator('#nearby-reset-btn').click();

    for (const theme of ['dark', 'light']) {
      await page.evaluate(theme => { localStorage.setItem('ehuli.theme', theme); document.documentElement.dataset.theme = theme; document.body.dataset.theme = theme; }, theme);
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `Settlement Guide overflows at ${width}px in ${theme} theme.`);
        check(await page.locator('#nearby-gps-btn').isVisible(), `Location control is unavailable at ${width}px.`);
      }
    }
    check(apiRequests.every(request => request.method === 'GET' && ['session', 'bootstrap'].includes(request.action)), 'Nearby search must not submit account changes or location data to the API.');
    check(errors.length === 0, 'Browser JavaScript errors: ' + errors.join('; '));
    console.log(`PASS: ${checks} Settlement Guide browser assertions; source links, GPS/fallback, proximity filters, directions, citation matching, and 320/390/1440px layouts in both themes.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
