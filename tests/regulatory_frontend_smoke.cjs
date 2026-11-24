/* Real browser E2E checks for LTO, PNP/HPG & Vehicle Owner regulatory UI workflows.
 * Launched automatically against an isolated database via:
 *   python tests/regulatory_smoke.py --browser
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');

function dependency(name) {
  try { return require(name); } catch (_) {
    const extra = process.env.EHULI_TEST_NODE_MODULES || path.join(os.tmpdir(), 'ehuli-ui-check', 'node_modules');
    return require(path.join(extra, name));
  }
}

const { chromium } = dependency('playwright');
const AxeBuilder = dependency('@axe-core/playwright').default;
const base = process.env.EHULI_TEST_URL;
const password = process.env.EHULI_TEST_PASSWORD;
if (!base || !password || new URL(base).hostname !== '127.0.0.1') {
  throw new Error('Launch through python tests/regulatory_smoke.py --browser to use an isolated database.');
}

let checks = 0;
const errors = [];
function check(cond, msg) { checks++; assert.ok(cond, msg); }

(async () => {
  const executablePath = process.env.EHULI_TEST_CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const contexts = [];

  async function newPage() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', timezoneId: 'Asia/Manila' });
    contexts.push(context);
    await context.route('https://fonts.googleapis.com/**', r => r.abort());
    await context.route('https://fonts.gstatic.com/**', r => r.abort());
    const assetRoot = path.resolve(__dirname, '../assets');
    await context.route(base + 'assets/**', route => {
      const rel = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/assets\//, '');
      const target = path.resolve(assetRoot, rel);
      if (!target.startsWith(assetRoot + path.sep)) return route.abort();
      return route.fulfill({ path: target });
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(12000);
    page.setDefaultNavigationTimeout(20000);
    return page;
  }

  async function login(page, identifier, role, agency) {
    await page.goto(base + 'php/ehuli.php?role=' + role + (agency ? '&agency=' + agency : ''));
    await page.locator('#username-input').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.querySelector('#username-input').disabled);
    await page.locator('#username-input').fill(identifier);
    await page.locator('#password-input').fill(password);
    await page.locator('#submit-btn').click();
    await page.waitForURL('**/php/' + role + '.php**', { waitUntil: 'domcontentloaded' });
    await page.locator('#logout').waitFor();
  }

  async function route(page, key, ready) {
    await page.evaluate(k => { location.hash = '#/' + k; }, key);
    await page.locator(ready).first().waitFor();
  }

  async function saveModal(page, label) {
    const resp = page.waitForResponse(r => r.url().includes('/api/index.php?action=') && r.request().method() === 'POST');
    await page.locator('.modal-f').getByRole('button', { name: label, exact: true }).click();
    const res = await resp;
    check(res.ok(), `Modal action "${label}" failed: ` + await res.text());
    await page.locator('.ov').waitFor({ state: 'detached' });
  }

  try {
    const admin = await newPage();
    const hpg = await newPage();
    const lto = await newPage();
    const owner = await newPage();

    // 1. Admin creates tiered category, custom holiday, and verifies Claims & Transfers tab
    await login(admin, 'integration_admin', 'admin');
    await route(admin, 'settings', '#add-holiday');
    await admin.locator('#add-category').click();
    await admin.locator('#am-code').fill('RA10913-UI');
    await admin.locator('#am-name').fill('Anti-Distracted Driving UI Test');
    await admin.locator('#am-severity').selectOption('Grave');
    check(await admin.locator('#am-demeritPoints').inputValue() === '5', 'Selecting Grave severity did not default demerit points to 5');
    await admin.locator('#am-legalBasis').fill('RA 10913');
    await admin.locator('#am-fineFirst').fill('5000');
    await admin.locator('#am-fineSecond').fill('10000');
    await admin.locator('#am-fineThird').fill('15000');
    await admin.locator('#am-accessoryPenalty').fill('3-month DL suspension on 3rd offense');
    await saveModal(admin, 'Add category');

    await admin.locator('#add-holiday').click();
    await admin.locator('#am-date').fill('2026-06-19');
    await admin.locator('#am-name').fill('Browser Regulatory Holiday');
    await admin.locator('#am-scope').selectOption('Provincial');
    await saveModal(admin, 'Save holiday');
    await admin.locator('#holiday-table input[type="search"]').fill('Browser Regulatory Holiday');
    await admin.waitForFunction(() => document.querySelector('#holiday-table')?.innerText.includes('Browser Regulatory Holiday'));
    check((await admin.locator('#holiday-table').innerText()).includes('Browser Regulatory Holiday'), 'Holiday table did not render newly added holiday');

    // Check Owners & Vehicles -> Claims & Transfers tab renders cleanly with zero Axe issues
    await route(admin, 'owners', '[data-list="requests"]');
    await admin.locator('[data-list="requests"]').click();
    await admin.locator('#owner-table').waitFor();
    for (const width of [320, 390, 1440]) {
      await admin.setViewportSize({ width, height: 1000 });
      check(!(await admin.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `Admin Claims & Transfers tab overflows at ${width}px`);
    }
    await admin.setViewportSize({ width: 1440, height: 1000 });
    const adminAxe = await new AxeBuilder({ page: admin }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    check(!adminAxe.violations.length, 'Admin regulatory view Axe violations: ' + adminAxe.violations.map(v => v.id).join(', '));

    // 2. Deputized PNP-HPG officer sees TOP/e-TOP authority, issues impounded e-TOP routed to LTO, then clears HPG hold
    await login(hpg, 'reg_pnp_hpg', 'personnel', 'PNP');
    await hpg.locator('.hero').waitFor({ state: 'visible' });
    check(/LTO-Deputized PNP/i.test(await hpg.locator('.hero').textContent()), 'Deputized PNP hero badge missing');
    await route(hpg, 'record', '#ticket-type');
    await hpg.locator('#vehicle-id').fill('REG-1001');
    await hpg.locator('#vehicle-id').press('Enter');
    await hpg.locator('[data-select-vehicle]').first().click();
    await hpg.locator('#use-reg-owner').click();
    check((await hpg.locator('#driver-name').inputValue()).length > 0, 'Copy registered owner shortcut failed');
    await hpg.locator('#ticket-type').selectOption('e-TOP');
    const catId = await hpg.evaluate(() => EH.data.types.find(t => t.code === 'RA10913-UI').id);
    await hpg.locator('#violation-type').selectOption(String(catId));
    await hpg.locator('#municipality').selectOption('San Jose de Buenavista');
    await hpg.locator('#location').fill('National Highway Checkpoint');
    await hpg.locator('#enforcement-action').selectOption('Vehicle Impounded');
    await hpg.locator('#impound-location').fill('Antique PHPT Compound');
    await hpg.locator('#impound-receipt').fill('IMP-UI-2026-01');
    check((await hpg.locator('#record-preview').innerText()).includes('PHP 5,000.00'), 'Live tiered fine preview did not render');
    await hpg.locator('#submit-record').click();
    await hpg.waitForURL('**#/mine');
    await hpg.locator('[data-case]').first().waitFor();
    const hpgCit = await hpg.evaluate(() => EH.data.violations.find(v => v.impoundReceiptNo === 'IMP-UI-2026-01'));
    check(!!hpgCit && hpgCit.handledByAgency === 'LTO' && hpgCit.hpgClearanceStatus === 'Pending', 'Impounded HPG e-TOP metadata missing');

    // Open modal and record Antique PHPT clearance
    await hpg.locator(`[data-case="${hpgCit.id}"]`).click();
    await hpg.locator('#hpg-status').selectOption('Cleared');
    await hpg.locator('#hpg-ref').fill('PHPT-UI-CLR-01');
    await hpg.locator('#hpg-note').fill('Verified clear in browser E2E');
    const hpgResp = hpg.waitForResponse(r => r.url().includes('action=hpg_clearance'));
    await hpg.locator('#hpg-submit').click();
    check((await hpgResp).ok(), 'HPG clearance form submission failed');
    await hpg.locator('.ov').waitFor({ state: 'detached' });

    // 3. Owner sees RA 10930 demerit badge, files a written contest, claims additional vehicle, and checks mobile layout + Axe
    await login(owner, 'reg_owner2', 'owner');
    await owner.locator('.hero').waitFor({ state: 'visible' });
    check(/RA 10930/i.test(await owner.locator('.hero').textContent()), 'Owner hero RA 10930 demerit badge missing');
    await route(owner, 'vehicles', '#claim-vehicle-btn');
    await owner.locator('#claim-vehicle-btn').click();
    await owner.locator('#cv-type').selectOption('SUV');
    await owner.locator('#cv-plate').fill('UI-CLAIM-9');
    await owner.locator('#cv-mv').fill('0601-00000889900');
    await owner.locator('#cv-make-model').fill('Toyota Fortuner');
    await owner.locator('#cv-mvcc').fill('HPG-UI-MVCC-9');
    await saveModal(owner, 'Submit vehicle claim');
    check((await owner.locator('#view-content').innerText()).includes('UI-CLAIM-9'), 'Submitted additional vehicle claim not displayed in My Vehicles');

    await route(owner, 'violations', '#owner-violations');
    await owner.locator(`[data-contest-citation="${hpgCit.id}"]`).click();
    await owner.locator('#oc-grounds').selectOption('Invalid Signage / Enforcer Error');
    await owner.locator('#oc-statement').fill('Submitted via browser E2E test to verify LETAS contest intake.');
    await owner.locator('#oc-evidence').fill('Dashcam clip #101');
    await saveModal(owner, 'Submit written contest');
    check(await owner.evaluate(id => EH.data.violations.find(v => v.id === id).status === 'Contested', hpgCit.id), 'Owner written contest did not update citation to Contested');

    for (const width of [320, 390, 1440]) {
      await owner.setViewportSize({ width, height: 1000 });
      check(!(await owner.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `Owner violations view overflows at ${width}px`);
    }
    await owner.setViewportSize({ width: 1440, height: 1000 });
    const ownerAxe = await new AxeBuilder({ page: owner }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    check(!ownerAxe.violations.length, 'Owner regulatory view Axe violations: ' + ownerAxe.violations.map(v => v.id).join(', '));

    // 4. LTO officer sees deputized HPG e-TOP + contest, grants/dismisses it via UI
    await login(lto, 'reg_lto', 'personnel', 'LTO');
    await route(lto, 'cases', '#case-table');
    await lto.locator('[data-case-status="Contested"]').click();
    await lto.locator(`[data-case="${hpgCit.id}"]`).click();
    await lto.locator('#contest-decision').selectOption('Granted');
    await lto.locator('#contest-res-ref').fill('LETAS-UI-DISM-01');
    await lto.locator('#contest-res-note').fill('Dismissed in browser E2E adjudication test.');
    const revResp = lto.waitForResponse(r => r.url().includes('action=contest_review'));
    await lto.locator('#contest-review-submit').click();
    check((await revResp).ok(), 'Contest review form submission failed');
    await lto.locator('.ov').waitFor({ state: 'detached' });
    check(await lto.evaluate(id => EH.data.violations.find(v => v.id === id).status === 'Dismissed', hpgCit.id), 'Granted contest did not mark citation Dismissed in LTO workspace');

    const ltoAxe = await new AxeBuilder({ page: lto }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    check(!ltoAxe.violations.length, 'LTO regulatory view Axe violations: ' + ltoAxe.violations.map(v => v.id).join(', '));

    check(errors.length === 0, 'Uncaught browser page errors: ' + errors.join('; '));
    console.log(`PASS: ${checks} regulatory browser E2E assertions (tiered category, holiday calendar, deputized HPG e-TOP, PHPT clearance, owner vehicle claim & written contest, LTO adjudication dismissal, 320/390/1440px layouts & WCAG 2.1 AA Axe checks).`);
  } finally {
    for (const ctx of contexts) await ctx.close();
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
