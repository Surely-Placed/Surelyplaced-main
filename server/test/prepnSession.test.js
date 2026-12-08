import test from 'node:test';
import assert from 'node:assert/strict';

const { createPrepnSession, sessionSettings, withSessionId, SESSION_TIMEOUT_MS } = await import('../src/prepn/session.js');
const { scholarshipHandoff } = await import('../src/prepn/handoff.js');
const { prepnSettings } = await import('../src/prepn/grant.js');

const USERNAME = 'sp-handoff-staff';
const PASSWORD = 'hunter2-not-real-password';
const SESSION_ID = 'Zx9_-' + 'q'.repeat(38);
const EMAIL = 'asha.rao@example.com';
const TESTS = 'https://prepn.ai/tests';

const settings = sessionSettings({ handoffUsername: USERNAME, handoffPassword: PASSWORD });

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function fakePrepn(reply) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return typeof reply === 'function' ? reply(url, init) : reply;
  };
  return { calls, fetchImpl };
}

const ok = () => json(200, { api_status: 'success', message: 'Session is ready.', data: { session_id: SESSION_ID, expires_in: 600 }, meta: {} });
const err = (status) => json(status, { api_status: 'error', message: 'nope', data: {}, meta: {} });

/** A fetch that only settles when aborted, like a Prepn that never answers. */
function hanging() {
  return (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason));
    });
}

// ---------- session client ----------

test('mints a session with the staff login, server to server, with a short timeout', async () => {
  const prepn = fakePrepn(ok());
  const result = await createPrepnSession('  Asha.Rao@Example.com ', { settings, fetchImpl: prepn.fetchImpl });
  assert.deepEqual(result, { state: 'ok', sessionId: SESSION_ID });
  assert.equal(prepn.calls.length, 1);
  const [call] = prepn.calls;
  assert.equal(call.url, 'https://api.prepn.ai/api/v1/users/sessions/');
  assert.equal(call.init.method, 'POST');
  assert.equal(call.init.headers['Content-Type'], 'application/json');
  assert.equal(call.init.headers.Authorization, undefined);
  assert.deepEqual(call.body, { username: USERNAME, password: PASSWORD, email: EMAIL });
  assert.ok(call.init.signal instanceof AbortSignal);
  assert.equal(SESSION_TIMEOUT_MS, 5000);
});

test('maps Prepn errors to states with log-safe codes', async () => {
  const run = (reply) => createPrepnSession(EMAIL, { settings, fetchImpl: fakePrepn(reply).fetchImpl });
  assert.deepEqual(await run(err(404)), { state: 'no_account' });
  assert.deepEqual(await run(err(401)), { state: 'failed', code: 'session_http_401' });
  assert.deepEqual(await run(err(403)), { state: 'failed', code: 'session_http_403' });
  assert.deepEqual(await run(err(500)), { state: 'failed', code: 'session_http_500' });
  assert.deepEqual(await run(json(200, { data: { session_id: 'bad id!' } })), { state: 'failed', code: 'session_bad_response' });
  assert.deepEqual(await run(new Response('<html>', { status: 200 })), { state: 'failed', code: 'session_bad_response' });
  const unreachable = await createPrepnSession(EMAIL, { settings, fetchImpl: async () => { throw new TypeError('fetch failed'); } });
  assert.deepEqual(unreachable, { state: 'failed', code: 'session_unreachable' });
});

test('gives up after the timeout', async () => {
  const started = Date.now();
  const result = await createPrepnSession(EMAIL, { settings, fetchImpl: hanging(), timeoutMs: 30 });
  assert.deepEqual(result, { state: 'failed', code: 'session_timeout' });
  assert.ok(Date.now() - started < 2000);
});

test('does not call Prepn without a staff login, a usable API base, or a valid email', async () => {
  const prepn = fakePrepn(ok());
  const run = (source, email = EMAIL) => createPrepnSession(email, { settings: sessionSettings(source), fetchImpl: prepn.fetchImpl });
  assert.deepEqual(await run({}), { state: 'disabled' });
  assert.deepEqual(await run({ handoffUsername: USERNAME, handoffPassword: '' }), { state: 'disabled' });
  assert.deepEqual(await run({ handoffUsername: '', handoffPassword: PASSWORD }), { state: 'disabled' });
  // A mistyped base must not send this environment's credentials to the default host.
  assert.deepEqual(await run({ apiBase: 'http://api.prepn.ai/api/v1', handoffUsername: USERNAME, handoffPassword: PASSWORD }), { state: 'disabled' });
  assert.equal((await run({ handoffUsername: USERNAME, handoffPassword: PASSWORD }, 'not-an-email')).state, 'failed');
  assert.equal(prepn.calls.length, 0);
  assert.equal(sessionSettings({ apiBase: 'https://staging-api.prepn.ai/api/v1/', handoffUsername: 'u', handoffPassword: 'p' }).apiBase, 'https://staging-api.prepn.ai/api/v1');
});

test('uses the Prepn admin login unless a full handoff login is set', () => {
  const admin = { adminUsername: 'prepn_admin', adminPassword: 'admin-pw' };
  assert.deepEqual(
    (({ username, password, enabled }) => ({ username, password, enabled }))(sessionSettings(admin)),
    { username: 'prepn_admin', password: 'admin-pw', enabled: true },
  );
  const dedicated = sessionSettings({ ...admin, handoffUsername: USERNAME, handoffPassword: PASSWORD });
  assert.equal(dedicated.username, USERNAME);
  assert.equal(dedicated.password, PASSWORD);
  // Half a handoff login never mixes with the admin one.
  const half = sessionSettings({ ...admin, handoffUsername: USERNAME });
  assert.equal(half.username, 'prepn_admin');
  assert.equal(half.password, 'admin-pw');
});

test('the session id is added to the page, keeping its path and query', () => {
  assert.equal(withSessionId(TESTS, SESSION_ID), `${TESTS}?session_id=${SESSION_ID}`);
  assert.equal(withSessionId('https://prepn.ai/tests?tab=open', SESSION_ID), `https://prepn.ai/tests?tab=open&session_id=${SESSION_ID}`);
  assert.equal(withSessionId(TESTS, 'a+b/c='), `${TESTS}?session_id=a%2Bb%2Fc%3D`);
});

test('the test page follows PREPN_SITE unless PREPN_TEST_PAGE is set', () => {
  assert.equal(prepnSettings({ site: 'https://prepn.ai' }).testPage, TESTS);
  assert.equal(prepnSettings({ site: 'https://staging.prepn.ai/' }).testPage, 'https://staging.prepn.ai/tests');
  assert.equal(prepnSettings({ site: 'https://staging.prepn.ai', testPage: 'https://prepn.ai/tests' }).testPage, TESTS);
  assert.equal(prepnSettings({}).testPage, TESTS);
});

// ---------- "Login to Prepn" handoff ----------

function handoffIo(reply, { hintSecret = '' } = {}) {
  const prepn = fakePrepn(reply);
  const logs = [];
  const io = {
    resolveLead: async () => ({ id: 'lead-1', email: EMAIL }),
    capturedForLead: async () => [{ status: 'captured', gateway_order_id: 'order_ABC' }],
    open: async () => ({ state: 'granted', redirectUrl: TESTS }),
    hintSecret,
    createSession: (email) => createPrepnSession(email, { settings, fetchImpl: prepn.fetchImpl, timeoutMs: 30 }),
    log: (message) => logs.push(message),
  };
  return { io, prepn, logs };
}

function assertNoSecrets(text) {
  for (const secret of [USERNAME, PASSWORD, SESSION_ID]) assert.ok(!text.includes(secret), `leaked ${secret}`);
}

test('success: redirect to the tests page carrying the one-time session id', async () => {
  const { io, prepn, logs } = handoffIo(ok());
  const result = await scholarshipHandoff({ token: 't' }, io);
  assert.deepEqual(result, { status: 200, body: { redirectUrl: `${TESTS}?session_id=${SESSION_ID}` } });
  assert.equal(prepn.calls.length, 1);
  assert.equal(prepn.calls[0].body.email, EMAIL);
  assert.deepEqual(logs, []);
  // Only the redirect carries the id; nothing in the response carries the staff login.
  const { redirectUrl, ...rest } = result.body;
  assertNoSecrets(JSON.stringify(rest));
  assert.ok(!JSON.stringify(result).includes(USERNAME) && !JSON.stringify(result).includes(PASSWORD));
});

test('fallbacks: no Prepn account, rejected login, server error and timeout all land on the page without a session id', async () => {
  for (const [name, reply] of [
    ['404', err(404)],
    ['401', err(401)],
    ['500', err(500)],
    ['timeout', hanging()],
  ]) {
    const { io, logs } = handoffIo(reply, { hintSecret: 's3cret' });
    const result = await scholarshipHandoff({ token: 't' }, io);
    assert.equal(result.status, 200, name);
    const url = new URL(result.body.redirectUrl);
    assert.equal(`${url.origin}${url.pathname}`, TESTS, name);
    assert.equal(url.searchParams.get('session_id'), null, name);
    // The older signed email prefill still applies, so the OTP sign-in is one step.
    assert.equal(url.searchParams.get('login_hint'), EMAIL, name);
    assert.equal(logs.length, 1, name);
    assertNoSecrets(logs.join('\n'));
    assert.ok(!logs.join('\n').includes(EMAIL), `${name} log has the email`);
    assertNoSecrets(JSON.stringify(result));
  }
});

test('the timeout fallback logs a short code', async () => {
  const { io, logs } = handoffIo(hanging());
  await scholarshipHandoff({ token: 't' }, io);
  assert.deepEqual(logs, ['[prepn] session handoff failed: session_timeout']);
});

test('a crashing session call still redirects', async () => {
  const { io } = handoffIo(ok());
  io.createSession = async () => { throw new Error(`boom ${PASSWORD}`); };
  const logs = [];
  io.log = (message) => logs.push(message);
  const result = await scholarshipHandoff({ token: 't' }, io);
  assert.deepEqual(result, { status: 200, body: { redirectUrl: TESTS } });
  assert.deepEqual(logs, ['[prepn] session handoff failed: session_crashed']);
});

test('no session is minted unless the test was granted', async () => {
  const { io, prepn } = handoffIo(ok());
  io.open = async () => ({ state: 'review' });
  assert.equal((await scholarshipHandoff({ token: 't' }, io)).status, 502);
  io.open = async () => ({ state: 'disabled' });
  assert.deepEqual((await scholarshipHandoff({ token: 't' }, io)).body, { redirectUrl: null, skipped: true });
  assert.equal(prepn.calls.length, 0);
});

test('handoff staff login stays out of console output', async () => {
  const seen = [];
  const original = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const level of Object.keys(original)) console[level] = (...args) => seen.push(args.join(' '));
  try {
    for (const reply of [ok(), err(401), err(404), hanging()]) {
      const { io } = handoffIo(reply);
      io.log = (message) => console.error(message);
      await scholarshipHandoff({ token: 't' }, io);
    }
  } finally {
    Object.assign(console, original);
  }
  assertNoSecrets(seen.join('\n'));
});
