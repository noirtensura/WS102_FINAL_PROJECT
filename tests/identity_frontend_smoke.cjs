/* Registration UI checks with local assets and mocked APIs; no ID leaves the browser. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (_) { ({ chromium } = require(path.join(process.env.EHULI_TEST_NODE_MODULES || path.join(os.tmpdir(), 'ehuli-identity-ui-check/node_modules'), 'playwright'))); }
const root = path.resolve(__dirname, '..');
const phpBin = process.env.EHULI_TEST_PHP || (process.platform === 'win32' ? 'C:/xampp/php/php.exe' : 'php');
function renderPhpPage(filePath) {
  try { return execFileSync(phpBin, ['-d', 'display_errors=0', filePath], { encoding: 'utf8' }); }
  catch (_) { return fs.readFileSync(filePath, 'utf8').replace(/^<\?php[\s\S]*?\?>\s*/i, ''); }
}

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { executablePath: process.env.EHULI_TEST_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let enabled = true, required = true, uploadCount = 0;
    const registerBodies = [];
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'ehuli.test') return route.abort();
      if (url.pathname === '/api/index.php') {
        const action = url.searchParams.get('action');
        let data;
        if (action === 'session') data = { user: null, csrfToken: 'test-token', settings: { minPassword: 10 }, identityVerification: { enabled, required, maxFileBytes: 2097152, ltoRegistryEnabled: true } };
        if (action === 'identity_check') {
          uploadCount++;
          assert.match(route.request().headers()['content-type'], /^multipart\/form-data; boundary=/);
          assert.equal(route.request().headers()['x-csrf-token'], 'test-token');
          assert.match(route.request().postData(), /name="frontImage"/);
          data = { token: 'receipt-' + uploadCount, check: { status: 'Passed', message: 'Document checks passed.' } };
        }
        if (action === 'register') { registerBodies.push(route.request().postDataJSON()); data = { message: 'An administrator must approve your account.' }; }
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data }) });
      }
      const target = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!target.startsWith(root + path.sep)) return route.abort();
      if (target.endsWith('.php')) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: renderPhpPage(target) });
      return route.fulfill({ path: target });
    });
    const photo = { name: 'id.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/W2kAAAAASUVORK5CYII=', 'base64') };
    await page.goto('https://ehuli.test/php/owner-register.php');
    await page.waitForFunction(() => !document.querySelector('#register-submit').disabled);
    assert.equal(await page.locator('#id-upload-fields').isVisible(), true);
    for (const [id, value] of Object.entries({ 'full-name': 'Sample Owner', email: 'test@example.test', phone: '09123456789', license: 'A12-34-123456', 'register-password': 'SamplePass!42', 'register-confirm': 'SamplePass!42', plate: 'ABC123', mv: 'MV123', 'make-model': 'Sample Car' })) await page.locator('#' + id).fill(value);
    await page.locator('#vehicle-type').selectOption('Sedan');
    await page.locator('#id-front').setInputFiles(photo);
    await page.locator('#id-back').setInputFiles(photo);
    await page.locator('#id-consent').check();
    await page.locator('#register-submit').click();
    assert.equal(registerBodies.length, 0);
    assert.match(await page.locator('#registration-error').innerText(), /Check your ID document/);
    await page.locator('#check-id').click();
    await page.waitForFunction(() => document.querySelector('#id-check-result').textContent.includes('Passed'));
    await page.locator('#full-name').fill('Changed Owner');
    await page.locator('#register-submit').click();
    assert.equal(registerBodies.length, 0, 'Changing the name must invalidate the check receipt.');
    await page.locator('#check-id').click();
    await page.waitForFunction(() => document.querySelector('#id-check-result').textContent.includes('Passed'));
    await page.locator('#register-submit').click();
    await page.locator('.registration-success').waitFor();
    assert.equal(registerBodies[0].identityToken, 'receipt-2');

    await page.goto('https://ehuli.test/php/personnel-register.php');
    await page.waitForFunction(() => !document.querySelector('#register-submit').disabled);
    await page.locator('#document-type').selectOption('passport');
    assert.equal(await page.locator('#id-back-field').isVisible(), false);
    assert.equal(await page.locator('#id-back').isDisabled(), true);
    await page.locator('button[type=reset]').click();
    await page.waitForFunction(() => document.querySelector('#document-type').value === 'identity_card' && !document.querySelector('#id-back-field').hidden);
    assert.equal(await page.locator('#id-back-field').isVisible(), true);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Mobile overflow at ' + width);
    }
    enabled = false; required = false;
    await page.goto('https://ehuli.test/php/owner-register.php');
    await page.waitForFunction(() => !document.querySelector('#register-submit').disabled);
    assert.equal(await page.locator('#id-upload-fields').isVisible(), false);
    assert.match(await page.locator('#id-service-status').innerText(), /manual review/);
    required = true;
    await page.goto('https://ehuli.test/php/owner-register.php');
    await page.waitForFunction(() => document.querySelector('#id-service-status').textContent.includes('Contact the administrator'));
    assert.equal(await page.locator('#register-submit').isDisabled(), true);
    assert.deepEqual(errors, []);
    console.log('ID frontend browser checks passed: multipart, receipt invalidation, submit, passport/reset, disabled provider, mobile layout, no JavaScript errors.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
