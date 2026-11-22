/* Dependency-free checks of the real browser API client. Run: node tests/api_client_smoke.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../assets/js/data.js'), 'utf8');
const expired = { error: { message: 'Your request token has expired. Refresh the page and try again.' } };
const account = { id: 1, role: 'admin' };

function client(replies, scriptURL = 'http://localhost/WS102_FINAL_PROJECT/assets/js/data.js') {
  const requests = [], redirects = [];
  const context = {
    window: {}, document: { currentScript: { src: scriptURL } },
    URL, AbortController, FormData, setTimeout, clearTimeout,
    localStorage: { removeItem() {} }, sessionStorage: { removeItem() {} },
    location: { replace(url) { redirects.push(String(url)); } },
    fetch: async (url, options) => {
      requests.push({ url: String(url), ...options });
      const next = replies.shift();
      assert.ok(next, 'Unexpected additional API request');
      const [status, result] = next;
      return { status, ok: status >= 200 && status < 300, json: async () => result };
    }
  };
  vm.runInNewContext(source, context, { filename: 'assets/js/data.js' });
  return { EH: context.window.EH, requests, redirects };
}

function actions(requests) {
  return requests.map(request => [new URL(request.url).searchParams.get('action'), request.method]);
}

test('API requests normalize repeated slashes to match session cookie paths', async () => {
  for (const [scriptURL, expectedBase] of [
    ['http://localhost//WS102_FINAL_PROJECT/assets/js/data.js', 'http://localhost/WS102_FINAL_PROJECT/'],
    ['http://localhost/projects//ehuli/assets/js/data.js', 'http://localhost/projects/ehuli/'],
    ['http://localhost/WS102_FINAL_PROJECT/assets//js//data.js', 'http://localhost/WS102_FINAL_PROJECT/'],
    ['http://localhost/WS102_FINAL_PROJECT/assets/js/data.js', 'http://localhost/WS102_FINAL_PROJECT/'],
    ['http://localhost/assets/js/data.js', 'http://localhost/']
  ]) {
    const { EH, requests } = client([[200, { data: { user: null, csrfToken: 'fresh' } }]], scriptURL);
    await EH.loadSession();
    assert.equal(EH.baseURL, expectedBase);
    assert.equal(requests[0].url, expectedBase + 'api/index.php?action=session');
    assert.equal(requests[0].credentials, 'same-origin');
    assert.equal(EH.workspaceURL({ role: 'owner' }), expectedBase + 'php/owner.php');
    assert.equal(EH.landingURL('role=owner'), expectedBase + 'php/ehuli.php?role=owner');
  }
});

test('stale login token refreshes once and preserves the submitted credentials', async () => {
  const { EH, requests, redirects } = client([
    [419, expired], [200, { data: { user: null, csrfToken: 'fresh' } }],
    [200, { data: { user: account, csrfToken: 'signed-in' } }]
  ]);
  EH.csrfToken = 'stale';
  const body = { identifier: 'test-account', password: 'test-only', role: 'admin' };
  const result = await EH.api('login', { method: 'POST', body });
  assert.equal(result.user.id, account.id);
  assert.equal(EH.csrfToken, 'signed-in');
  assert.deepEqual(actions(requests), [['login', 'POST'], ['session', 'GET'], ['login', 'POST']]);
  assert.equal(requests[0].headers['X-CSRF-Token'], 'stale');
  assert.equal(requests[2].headers['X-CSRF-Token'], 'fresh');
  assert.deepEqual(JSON.parse(requests[2].body), body);
  assert.equal(requests[2].body, requests[0].body);
  assert.deepEqual(redirects, []);
});

test('a permanently rejected token stops after two submissions and one refresh', async () => {
  const { EH, requests } = client([
    [419, expired], [200, { data: { user: null, csrfToken: 'fresh' } }], [419, expired]
  ]);
  EH.csrfToken = 'stale';
  await assert.rejects(EH.api('login', { method: 'POST', body: {} }), error => error.status === 419);
  assert.deepEqual(actions(requests), [['login', 'POST'], ['session', 'GET'], ['login', 'POST']]);
});

test('authenticated form retries when the refreshed account is unchanged', async () => {
  const { EH, requests, redirects } = client([
    [419, expired], [200, { data: { user: { ...account }, csrfToken: 'fresh' } }],
    [200, { data: { phone: '09987654321' } }]
  ]);
  EH.user = account; EH.csrfToken = 'stale';
  await EH.api('profile', { method: 'POST', body: { phone: '09987654321' } });
  assert.deepEqual(actions(requests), [['profile', 'POST'], ['session', 'GET'], ['profile', 'POST']]);
  assert.deepEqual(redirects, []);
});

test('expired authenticated session redirects without replaying the submitted form', async () => {
  const { EH, requests, redirects } = client([
    [419, expired], [200, { data: { user: null, csrfToken: 'fresh' } }]
  ]);
  EH.user = account; EH.csrfToken = 'stale';
  await assert.rejects(EH.api('profile', { method: 'POST', body: { phone: '09987654321' } }), error => error.status === 419);
  assert.deepEqual(actions(requests), [['profile', 'POST'], ['session', 'GET']]);
  assert.deepEqual(redirects, ['http://localhost/WS102_FINAL_PROJECT/php/ehuli.php?expired=1']);
});

test('account changed in another tab never receives the previous account form', async () => {
  const { EH, requests, redirects } = client([
    [419, expired], [200, { data: { user: { id: 2, role: 'owner' }, csrfToken: 'fresh' } }]
  ]);
  EH.user = account; EH.csrfToken = 'stale';
  await assert.rejects(EH.api('profile', { method: 'POST', body: { phone: '09987654321' } }), error => error.status === 419 && /account changed/i.test(error.message));
  assert.deepEqual(actions(requests), [['profile', 'POST'], ['session', 'GET']]);
  assert.deepEqual(redirects, ['http://localhost/WS102_FINAL_PROJECT/php/owner.php']);
});

test('missing-token preflight stops the form when another account is now signed in', async () => {
  const { EH, requests, redirects } = client([
    [200, { data: { user: { id: 2, role: 'owner' }, csrfToken: 'fresh' } }]
  ]);
  EH.user = account;
  await assert.rejects(EH.api('profile', { method: 'POST', body: { phone: '09987654321' } }), error => error.status === 419 && /account changed/i.test(error.message));
  assert.deepEqual(actions(requests), [['session', 'GET']]);
  assert.deepEqual(redirects, ['http://localhost/WS102_FINAL_PROJECT/php/owner.php']);
});

test('missing-token preflight stops the form when its authenticated session has expired', async () => {
  const { EH, requests, redirects } = client([
    [200, { data: { user: null, csrfToken: 'fresh' } }]
  ]);
  EH.user = account;
  await assert.rejects(EH.api('profile', { method: 'POST', body: { phone: '09987654321' } }), error => error.status === 419);
  assert.deepEqual(actions(requests), [['session', 'GET']]);
  assert.deepEqual(redirects, ['http://localhost/WS102_FINAL_PROJECT/php/ehuli.php?expired=1']);
});

test('multipart token recovery preserves uploads, query, and browser-generated content type', async () => {
  const { EH, requests } = client([
    [419, expired], [200, { data: { user: null, csrfToken: 'fresh' } }],
    [200, { data: { receipt: 'test-receipt' } }]
  ]);
  EH.csrfToken = 'stale';
  const body = new FormData();
  body.append('role', 'owner');
  body.append('idFront', new Blob(['test-image'], { type: 'image/png' }), 'front.png');
  await EH.api('identity_check', { method: 'POST', body, query: { kind: 'owner' } });
  for (const request of [requests[0], requests[2]]) {
    assert.equal(request.body, body);
    assert.equal(request.headers['Content-Type'], undefined);
    assert.equal(new URL(request.url).searchParams.get('kind'), 'owner');
  }
  assert.equal(requests[2].headers['X-CSRF-Token'], 'fresh');
});

test('failed session refresh does not replay a form', async () => {
  const { EH, requests } = client([[419, expired], [503, { error: { message: 'Database unavailable.' } }]]);
  EH.csrfToken = 'stale';
  await assert.rejects(EH.api('login', { method: 'POST', body: {} }), error => error.status === 419);
  assert.deepEqual(actions(requests), [['login', 'POST'], ['session', 'GET']]);
});

test('incorrect credentials are returned without a retry', async () => {
  const { EH, requests } = client([[401, { error: { message: 'Unable to sign in.' } }]]);
  EH.csrfToken = 'fresh';
  await assert.rejects(EH.api('login', { method: 'POST', body: {} }), error => error.status === 401);
  assert.deepEqual(actions(requests), [['login', 'POST']]);
});
