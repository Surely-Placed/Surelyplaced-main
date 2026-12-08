import test from 'node:test';
import assert from 'node:assert/strict';

const { parseForms, fieldValue, changelistIds } = await import('../src/prepn/form.js');
const { createAdminSession, PrepnAdminError } = await import('../src/prepn/admin.js');
const { runPrepnGrant, prepnSettings, safeTestPage, adminUsernameFor, grantStateOf, CLAIM_STALE_MS } = await import(
  '../src/prepn/grant.js'
);
const { scholarshipHandoff, pickCapturedPayment } = await import('../src/prepn/handoff.js');

const BASE = 'https://api.prepn.ai/admin';
const ADMIN_PASSWORD = 'not-the-real-password';

// ---------- fake Django admin ----------

function fakeDjango({ users = [], grantStatus = 302, grantThrows = false } = {}) {
  const state = { users: users.map((u) => ({ ...u })), grants: [], requests: [], nextId: 100 };
  const csrf = 'C'.repeat(32);
  const session = 'S'.repeat(32);

  const csrfInput = `<input type="hidden" name="csrfmiddlewaretoken" value="${csrf}-masked">`;
  const logoutForm = `<form id="logout-form" method="post" action="/admin/logout/">${csrfInput}<button type="submit">Log out</button></form>`;

  function changePage(user) {
    return `<html>${logoutForm}
      <form method="post" id="user_form" novalidate>${csrfInput}
        <input type="text" name="username" value="${user.username}">
        <input type="text" name="name" value="${user.name || ''}">
        <input type="email" name="email" value="${user.email || ''}">
        <input type="checkbox" name="is_active" checked>
        <input type="checkbox" name="is_staff" ${user.is_staff ? 'checked' : ''}>
        <input type="checkbox" name="is_superuser" ${user.is_superuser ? 'checked' : ''}>
        <input type="checkbox" name="is_test_account" ${user.is_test_account ? 'checked' : ''}>
        <select name="signup_type"><option value="basic" selected>Basic</option><option value="google">Google</option></select>
        <input type="text" name="date_joined_0" value="2026-12-08"><input type="text" name="date_joined_1" value="10:00:00">
        <input type="submit" name="_save" value="Save">
      </form></html>`;
  }

  function response(status, html = '', { location, cookies = [] } = {}) {
    const headers = new Headers();
    if (location) headers.set('location', location);
    for (const cookie of cookies) headers.append('set-cookie', cookie);
    return new Response(status === 204 ? null : html, { status, headers });
  }

  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const method = init.method || 'GET';
    const body = new URLSearchParams(init.body || '');
    state.requests.push({ url, method, body, headers: init.headers || {} });
    const authed = String(init.headers?.Cookie || '').includes(`sessionid=${session}`);
    const path = u.pathname;
    if (method === 'POST') {
      assert.equal(body.get('csrfmiddlewaretoken'), `${csrf}-masked`, `csrf on ${path}`);
      assert.ok(init.headers.Referer?.startsWith('https://api.prepn.ai/admin/'), `referer on ${path}`);
    }

    if (path === '/admin/login/') {
      if (method === 'GET') {
        return response(200, `<form method="post" action="/admin/login/?next=/admin/">${csrfInput}<input name="username"><input type="password" name="password"><input type="hidden" name="next" value="/admin/"></form>`, {
          cookies: [`csrftoken=${csrf}; Path=/; SameSite=Lax`],
        });
      }
      if (body.get('username') === 'prepn_admin' && body.get('password') === ADMIN_PASSWORD) {
        return response(302, '', { location: '/admin/', cookies: [`sessionid=${session}; HttpOnly; Path=/`] });
      }
      return response(200, '<p class="errornote">Please enter the correct username and password</p>');
    }
    if (!authed) return response(302, '', { location: `/admin/login/?next=${path}` });

    if (path === '/admin/users/user/' && method === 'GET') {
      const q = (u.searchParams.get('q') || '').toLowerCase();
      const rows = state.users
        .filter((x) => q && ((x.email || '').toLowerCase().includes(q) || x.username.toLowerCase().includes(q)))
        .map((x) => `<a href="/admin/users/user/${x.id}/change/?_changelist_filters=q">${x.username}</a>`);
      return response(200, `<table>${rows.join('')}</table>`);
    }
    if (path === '/admin/users/user/add/') {
      if (method === 'GET') {
        return response(200, `${logoutForm}<form method="post" id="user_form">${csrfInput}<input name="username">
          <input type="radio" name="usable_password" value="true" checked><input type="radio" name="usable_password" value="false">
          <input type="password" name="password1"><input type="password" name="password2"></form>`);
      }
      assert.equal(body.get('usable_password'), 'false');
      assert.equal(body.get('password1'), '');
      const user = { id: String(state.nextId++), username: body.get('username'), email: '', name: '' };
      state.users.push(user);
      return response(302, '', { location: `/admin/users/user/${user.id}/change/` });
    }
    const change = /^\/admin\/users\/user\/(\d+)\/change\/$/.exec(path);
    if (change) {
      const user = state.users.find((x) => x.id === change[1]);
      if (!user) return response(404, 'nope');
      if (method === 'GET') return response(200, changePage(user));
      user.email = body.get('email');
      user.name = body.get('name');
      user.is_staff = body.has('is_staff');
      user.is_superuser = body.has('is_superuser');
      user.is_test_account = body.has('is_test_account');
      user.signup_type = body.get('signup_type');
      return response(302, '', { location: '/admin/users/user/' });
    }
    const grant = /^\/admin\/users\/user\/(\d+)\/grant-test\/$/.exec(path);
    if (grant && method === 'POST') {
      state.grants.push(grant[1]);
      if (grantThrows) throw new TypeError('socket hang up');
      return response(grantStatus, grantStatus === 200 ? '<ul class="messagelist"><li class="error">nope</li></ul>' : '', {
        location: grantStatus === 302 ? `/admin/users/user/${grant[1]}/change/` : undefined,
      });
    }
    return response(404, 'unknown');
  };

  return { state, fetchImpl };
}

function session(fake) {
  return createAdminSession({ base: BASE, username: 'prepn_admin', password: ADMIN_PASSWORD, fetchImpl: fake.fetchImpl });
}

// ---------- form parsing ----------

test('parseForms reads checked boxes, selects and hidden fields, and skips buttons', () => {
  const [form] = parseForms(`<form method="POST" action="/x/">
    <input type="hidden" name="a" value="1 &amp; 2"><input type="checkbox" name="on1" checked><input type="checkbox" name="off1">
    <select name="s"><option value="x">X</option><option value="y" selected>Y</option></select>
    <select name="m" multiple><option value="1" selected>1</option><option value="2" selected>2</option></select>
    <textarea name="t">hello</textarea><input type="submit" name="_save" value="Save"></form>`);
  assert.equal(form.method, 'post');
  assert.deepEqual(form.fields, [['a', '1 & 2'], ['on1', 'on'], ['s', 'y'], ['m', '1'], ['m', '2'], ['t', 'hello']]);
  assert.equal(fieldValue(form.fields, 'off1'), undefined);
});

test('changelistIds reads unique user ids', () => {
  const html = '<a href="/admin/users/user/12/change/?q=1">a</a><a href="/admin/users/user/12/change/">a</a><a href="/admin/users/user/7/change/">b</a>';
  assert.deepEqual(changelistIds(html, '/users/user'), ['12', '7']);
});

// ---------- admin session ----------

test('admin session creates a passwordless user with the payer email and grants once', async () => {
  const fake = fakeDjango();
  const admin = session(fake);
  await admin.login();
  assert.equal(await admin.findUserIdByEmail('payer@example.com'), '');
  const id = await admin.createUser(adminUsernameFor('payer@example.com'));
  const page = await admin.ensureProfile(id, { email: 'Payer@Example.com', name: 'Asha Rao', fresh: true });
  await admin.grantTest(id, page);

  const user = fake.state.users.find((x) => x.id === id);
  assert.equal(user.email, 'payer@example.com');
  assert.equal(user.name, 'Asha Rao');
  assert.equal(user.is_staff, false);
  assert.equal(user.is_superuser, false);
  assert.equal(user.is_test_account, false);
  assert.equal(user.signup_type, 'basic', 'untouched fields are resubmitted');
  assert.deepEqual(fake.state.grants, [id]);

  const withPassword = fake.state.requests.filter((r) => r.body.get('password') !== null || String(r.body).includes(ADMIN_PASSWORD));
  assert.deepEqual(withPassword.map((r) => new URL(r.url).pathname), ['/admin/login/'], 'admin password goes only to the login form');
  assert.ok(fake.state.requests.every((r) => r.url.startsWith('https://api.prepn.ai/admin/')));
});

test('admin session reuses an existing user by exact email and leaves its flags alone', async () => {
  const fake = fakeDjango({ users: [{ id: '5', username: 'staffer', email: 'payer@example.com', name: 'Old', is_staff: true }] });
  const admin = session(fake);
  await admin.login();
  const id = await admin.findUserIdByEmail('PAYER@example.com');
  assert.equal(id, '5');
  await admin.ensureProfile(id, { email: 'payer@example.com', name: 'New Name', fresh: false });
  assert.equal(fake.state.users[0].is_staff, true);
  assert.equal(fake.state.users[0].name, 'Old');
  assert.equal(fake.state.requests.filter((r) => r.method === 'POST' && r.url.includes('/change/')).length, 0);
});

test('a search hit with a different email is not reused', async () => {
  const fake = fakeDjango({ users: [{ id: '5', username: 'x', email: 'payer@example.com.au' }] });
  const admin = session(fake);
  await admin.login();
  assert.equal(await admin.findUserIdByEmail('payer@example.com'), '');
});

test('wrong admin password fails login', async () => {
  const fake = fakeDjango();
  const admin = createAdminSession({ base: BASE, username: 'prepn_admin', password: 'wrong', fetchImpl: fake.fetchImpl });
  await assert.rejects(admin.login(), (e) => e instanceof PrepnAdminError && e.code === 'admin_login_failed');
});

test('a grant-test network error is ambiguous; a 403 is not', async () => {
  for (const [options, ambiguous] of [[{ grantThrows: true }, true], [{ grantStatus: 403 }, false], [{ grantStatus: 500 }, true]]) {
    const fake = fakeDjango({ users: [{ id: '9', username: 'u', email: 'p@example.com' }], ...options });
    const admin = session(fake);
    await admin.login();
    await assert.rejects(admin.grantTest('9'), (e) => e instanceof PrepnAdminError && e.ambiguous === ambiguous);
  }
});

test('admin base must be https', () => {
  assert.throws(() => createAdminSession({ base: 'http://api.prepn.ai/admin', username: 'a', password: 'b' }), PrepnAdminError);
});

// ---------- run-once guard ----------

function memoryStore(row, lead = { email: 'payer@example.com', name: 'Asha Rao' }) {
  const calls = [];
  const store = {
    row,
    calls,
    async claim(orderId, { email: preferred = '' } = {}) {
      calls.push('claim');
      if (orderId !== row.gateway_order_id) return { state: 'not_found' };
      const state = grantStateOf(row, Date.now());
      if (state !== 'claimable') return { state, email: row.prepn_email || '' };
      const payment = { ...row };
      const email = preferred || lead.email;
      Object.assign(row, { prepn_grant_status: 'pending', prepn_grant_claimed_at: new Date(), prepn_email: email });
      return { state: 'claimed', payment, ...lead, email };
    },
    async saveUser(_id, userId, created) {
      Object.assign(row, { prepn_user_id: userId, prepn_user_created: created });
    },
    async markGranting() {
      row.prepn_grant_status = 'granting';
    },
    async markGranted() {
      Object.assign(row, { prepn_grant_status: 'granted', prepn_granted_at: new Date() });
    },
    async markReview(_id, code) {
      Object.assign(row, { prepn_grant_status: 'review', prepn_grant_error: code });
    },
    async release(_id, code) {
      if (row.prepn_grant_status === 'pending') Object.assign(row, { prepn_grant_status: null, prepn_grant_claimed_at: null, prepn_grant_error: code });
    },
  };
  return store;
}

const ENABLED = prepnSettings({ adminBase: BASE, adminUsername: 'prepn_admin', adminPassword: ADMIN_PASSWORD });

function capturedRow() {
  return { id: 'row-1', gateway_order_id: 'order_ABC', status: 'captured', lead_id: 'lead-1' };
}

test('a payment grants once; a redelivery does not submit grant-test again', async () => {
  const fake = fakeDjango();
  const store = memoryStore(capturedRow());
  const deps = { store, settings: ENABLED, openAdmin: () => session(fake) };

  const granted = { state: 'granted', email: 'payer@example.com' };
  assert.deepEqual(await runPrepnGrant('order_ABC', deps), granted);
  assert.deepEqual(await runPrepnGrant('order_ABC', deps), granted);
  assert.deepEqual(await runPrepnGrant('order_ABC', deps, { email: 'someone.else@example.com' }), granted);

  assert.equal(fake.state.grants.length, 1);
  assert.equal(fake.state.users.length, 1);
  assert.equal(fake.state.users[0].email, 'payer@example.com');
  assert.equal(store.row.prepn_user_created, true);
  assert.ok(store.row.prepn_granted_at);
});

test('a failure before grant-test releases the claim so the next try succeeds', async () => {
  const fake = fakeDjango();
  const store = memoryStore(capturedRow());
  let broken = true;
  const deps = {
    store,
    settings: ENABLED,
    openAdmin: () => {
      if (broken) return { login: async () => { throw new PrepnAdminError('admin_login_failed'); } };
      return session(fake);
    },
  };
  assert.deepEqual(await runPrepnGrant('order_ABC', deps), { state: 'failed', code: 'admin_login_failed' });
  assert.equal(store.row.prepn_grant_status, null);
  broken = false;
  assert.deepEqual(await runPrepnGrant('order_ABC', deps), { state: 'granted', email: 'payer@example.com' });
  assert.equal(fake.state.grants.length, 1);
});

test('an unknown grant-test outcome goes to review and is never resubmitted', async () => {
  const fake = fakeDjango({ grantThrows: true });
  const store = memoryStore(capturedRow());
  const deps = { store, settings: ENABLED, openAdmin: () => session(fake) };
  assert.equal((await runPrepnGrant('order_ABC', deps)).state, 'review');
  assert.equal((await runPrepnGrant('order_ABC', deps)).state, 'review');
  assert.equal(fake.state.grants.length, 1);
});

test('a retry after the user was created but before email was saved reuses that user', async () => {
  const fake = fakeDjango();
  const store = memoryStore(capturedRow());
  const username = adminUsernameFor('payer@example.com');
  fake.state.users.push({ id: '77', username, email: '', name: '' });
  const deps = { store, settings: ENABLED, openAdmin: () => session(fake) };
  assert.equal((await runPrepnGrant('order_ABC', deps)).state, 'granted');
  assert.equal(fake.state.users.length, 1);
  assert.equal(fake.state.users[0].email, 'payer@example.com');
  assert.deepEqual(fake.state.grants, ['77']);
});

test('the account email from the success page wins over the lead email', async () => {
  const fake = fakeDjango();
  const store = memoryStore(capturedRow());
  const deps = { store, settings: ENABLED, openAdmin: () => session(fake) };
  const result = await runPrepnGrant('order_ABC', deps, { email: ' New.Account@Example.com ' });
  assert.deepEqual(result, { state: 'granted', email: 'new.account@example.com' });
  assert.equal(fake.state.users.length, 1);
  assert.equal(fake.state.users[0].email, 'new.account@example.com');
  assert.equal(store.row.prepn_email, 'new.account@example.com');
});

test('a retry for a different email does not reuse the Prepn user saved for the first email', async () => {
  const fake = fakeDjango();
  const store = memoryStore(capturedRow());
  let broken = true;
  const deps = {
    store,
    settings: ENABLED,
    openAdmin: () => {
      const real = session(fake);
      if (!broken) return real;
      return { ...real, ensureProfile: async () => { throw new PrepnAdminError('profile_failed'); } };
    },
  };
  assert.equal((await runPrepnGrant('order_ABC', deps)).state, 'failed');
  const firstUser = store.row.prepn_user_id;
  assert.ok(firstUser);
  broken = false;
  assert.deepEqual(await runPrepnGrant('order_ABC', deps, { email: 'new@example.com' }), { state: 'granted', email: 'new@example.com' });
  assert.notEqual(store.row.prepn_user_id, firstUser);
  assert.deepEqual(fake.state.grants, [store.row.prepn_user_id]);
});

test('a live claim reports in_progress; a stale pending claim is taken over', () => {
  const now = Date.now();
  assert.equal(grantStateOf({ status: 'captured', prepn_grant_status: 'pending', prepn_grant_claimed_at: new Date(now - 1000) }, now), 'in_progress');
  assert.equal(grantStateOf({ status: 'captured', prepn_grant_status: 'pending', prepn_grant_claimed_at: new Date(now - CLAIM_STALE_MS - 1) }, now), 'claimable');
  assert.equal(grantStateOf({ status: 'captured', prepn_grant_status: 'granting' }, now), 'review');
  assert.equal(grantStateOf({ status: 'created' }, now), 'not_captured');
});

test('no admin password: nothing is claimed and nothing is sent', async () => {
  const store = memoryStore(capturedRow());
  const settings = prepnSettings({ adminBase: BASE, adminUsername: 'prepn_admin', adminPassword: '' });
  assert.equal(settings.enabled, false);
  assert.deepEqual(await runPrepnGrant('order_ABC', { store, settings, openAdmin: () => assert.fail('no admin') }), { state: 'disabled' });
  assert.deepEqual(store.calls, []);
});

test('test page is only an https prepn.ai page', () => {
  assert.equal(safeTestPage('https://prepn.ai/tests'), 'https://prepn.ai/tests');
  assert.equal(safeTestPage('https://evil.example/tests'), 'https://prepn.ai/tests');
  assert.equal(safeTestPage('https://api.prepn.ai/admin/'), 'https://prepn.ai/tests');
  assert.equal(safeTestPage('https://prepn.ai/tests?token=x'), 'https://prepn.ai/tests');
  assert.equal(safeTestPage(''), 'https://prepn.ai/tests');
});

test('derived usernames are stable and Django-safe', () => {
  const name = adminUsernameFor('Asha.Rao+sp@Example.com');
  assert.equal(name, adminUsernameFor('asha.rao+sp@example.com'));
  assert.match(name, /^[\w.@+-]{1,150}$/);
});

// ---------- handoff route ----------

test('handoff maps grant states to responses', async () => {
  const io = (state, payments = [{ status: 'captured', gateway_order_id: 'order_ABC' }]) => ({
    resolveLead: async () => ({ id: 'lead-1' }),
    capturedForLead: async () => payments,
    open: async () => (state === 'granted' ? { state, redirectUrl: 'https://prepn.ai/tests' } : { state }),
  });
  assert.deepEqual(await scholarshipHandoff({ token: 't' }, io('granted')), { status: 200, body: { redirectUrl: 'https://prepn.ai/tests' } });
  assert.deepEqual(await scholarshipHandoff({ token: 't' }, io('disabled')), { status: 200, body: { redirectUrl: null, skipped: true } });
  assert.equal((await scholarshipHandoff({ token: 't' }, io('failed'))).status, 502);
  assert.equal((await scholarshipHandoff({ token: 't' }, io('review'))).body.error, 'prepn_review');
  assert.equal((await scholarshipHandoff({ token: 't' }, io('in_progress'))).status, 503);
  assert.deepEqual(await scholarshipHandoff({ token: 't' }, io('granted', [])), { status: 409, body: { error: 'payment_pending' } });
  await assert.rejects(scholarshipHandoff({}, io('granted')), (e) => e.statusCode === 401);
});

test('handoff prefills the granted email on Prepn, signed', async () => {
  const { signLoginHint } = await import('../src/prepn/loginHint.js');
  const io = (hintSecret) => ({
    resolveLead: async () => ({ id: 'lead-1', email: ' Asha.Rao@Example.com ' }),
    capturedForLead: async () => [{ status: 'captured', gateway_order_id: 'order_ABC' }],
    open: async () => ({ state: 'granted', redirectUrl: 'https://prepn.ai/tests' }),
    hintSecret,
  });
  const plain = await scholarshipHandoff({ token: 't' }, io(''));
  assert.equal(plain.body.redirectUrl, 'https://prepn.ai/tests');
  const url = new URL((await scholarshipHandoff({ token: 't' }, io('s3cret'))).body.redirectUrl);
  assert.equal(url.searchParams.get('ref'), 'surelyplaced');
  assert.equal(url.searchParams.get('login_hint'), 'asha.rao@example.com');
  const ts = url.searchParams.get('sp_ts');
  assert.equal(url.searchParams.get('sp_sig'), signLoginHint('asha.rao@example.com', ts, 's3cret'));
});

test('handoff grants to and signs in the proven account email, not the lead email', async () => {
  const opened = [];
  const sessions = [];
  const io = {
    resolveLead: async () => ({ id: 'lead-1', email: 'form@example.com' }),
    capturedForLead: async () => [{ status: 'captured', gateway_order_id: 'order_ABC' }],
    open: async (orderId, email) => {
      opened.push(email);
      return { state: 'granted', redirectUrl: 'https://prepn.ai/tests', email: email || 'form@example.com' };
    },
    verifyProof: (proof) => (proof === 'good' ? 'account@example.com' : ''),
    createSession: async (email) => {
      sessions.push(email);
      return { state: 'ok', sessionId: 'S'.repeat(40) };
    },
  };
  const ok = await scholarshipHandoff({ token: 't', accountProof: 'good' }, io);
  assert.equal(ok.status, 200);
  assert.deepEqual(opened, ['account@example.com']);
  assert.deepEqual(sessions, ['account@example.com']);

  // No proof (older page): the lead email, as before.
  await scholarshipHandoff({ token: 't' }, io);
  assert.deepEqual(opened.at(-1), '');
  assert.deepEqual(sessions.at(-1), 'form@example.com');

  // A forged or expired proof is refused, never swapped for the lead email.
  const before = opened.length;
  assert.deepEqual(await scholarshipHandoff({ token: 't', accountProof: 'forged' }, io), { status: 401, body: { error: 'login_required' } });
  assert.equal(opened.length, before);
});

test('an already granted payment signs in the email it was granted to', async () => {
  const sessions = [];
  const io = {
    resolveLead: async () => ({ id: 'lead-1', email: 'form@example.com' }),
    capturedForLead: async () => [{ status: 'captured', gateway_order_id: 'order_ABC' }],
    open: async () => ({ state: 'granted', redirectUrl: 'https://prepn.ai/tests', email: 'first@example.com' }),
    verifyProof: () => 'second@example.com',
    createSession: async (email) => {
      sessions.push(email);
      return { state: 'ok', sessionId: 'S'.repeat(40) };
    },
  };
  await scholarshipHandoff({ token: 't', accountProof: 'p' }, io);
  assert.deepEqual(sessions, ['first@example.com']);
});

test('account proofs: round trip, tamper, expiry, wrong secret', async () => {
  const { signAccountProof, verifyAccountProof, ACCOUNT_PROOF_TTL_MS } = await import('../src/customerAccounts/accountProof.js');
  const secret = 'proof-secret';
  const now = 1_800_000_000_000;
  const proof = signAccountProof(' Asha@Example.com ', { secret, now });
  assert.equal(verifyAccountProof(proof, { secret, now }), 'asha@example.com');
  assert.equal(verifyAccountProof(proof, { secret, now: now + ACCOUNT_PROOF_TTL_MS + 1 }), '');
  assert.equal(verifyAccountProof(proof, { secret: 'other', now }), '');
  const [payload, sig] = proof.split('.');
  const forged = Buffer.from(JSON.stringify({ email: 'victim@example.com', exp: now + 60000 })).toString('base64url');
  assert.equal(verifyAccountProof(`${forged}.${sig}`, { secret, now }), '');
  assert.equal(verifyAccountProof(`${payload}.`, { secret, now }), '');
  assert.equal(verifyAccountProof('garbage', { secret, now }), '');
  assert.equal(signAccountProof('asha@example.com', { secret: '', now }), '');
  assert.equal(verifyAccountProof(proof, { secret: '', now }), '');
});

test('an order id from another lead is not used', () => {
  const payments = [{ status: 'captured', gateway_order_id: 'order_A' }];
  assert.equal(pickCapturedPayment(payments, 'order_B'), null);
  assert.equal(pickCapturedPayment(payments, 'order_A').gateway_order_id, 'order_A');
  assert.equal(pickCapturedPayment(payments, '').gateway_order_id, 'order_A');
});
