import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import db from '../src/db.js';
import { loginCustomerAccount, signupCustomerAccount } from '../src/customerAccounts/accounts.js';
import {
  createPrepnClient,
  isAccessExpired,
  PREPN_API_ORIGIN,
  PREPN_TESTS_URL,
  publicPrepnMessage,
  readGrant,
  readRefreshedTokens,
} from '../src/prepn/client.js';
import {
  chooseScholarshipPayment,
  ensurePrepnUserOnce,
  findCapturedScholarshipPayment,
  grantPrepnTestOnce,
  openScholarshipTest,
} from '../src/prepn/scholarship.js';
import { createCustomerAccountsRouter } from '../src/routes/customerAccounts.js';

const PASSWORD = 'correct-horse-battery';
const ACCESS = 'staff-access-token-aaaa';
const REFRESH = 'staff-refresh-token-bbb';
const NEXT_ACCESS = 'staff-access-token-cccc';
const ENQUIRY = '11111111-2222-4333-8444-555555555555';

after(async () => {
  await db.destroy();
});

function jsonResponse(status, body) {
  return {
    status,
    text: async () => JSON.stringify(body),
  };
}

function scriptedFetch(steps) {
  const calls = [];
  let index = 0;
  const fetchImpl = async (url, init) => {
    const step = steps[index];
    index += 1;
    calls.push({
      url: String(url),
      init,
      body: init?.body ? JSON.parse(init.body) : null,
      authorization: init?.headers?.Authorization || '',
    });
    if (!step) throw new Error(`unexpected fetch ${url}`);
    return jsonResponse(step.status, step.body);
  };
  return { fetchImpl, calls };
}

function clientEnv() {
  return { PREPN_STAFF_ACCESS_TOKEN: ACCESS, PREPN_STAFF_REFRESH_TOKEN: REFRESH };
}

describe('Prepn response reading', () => {
  test('reads a grant and rejects a non-test kind', () => {
    assert.deepEqual(readGrant({ data: { entitlement_uuid: 'ent', enquiry_uuid: ENQUIRY, kind: 'test' } }), {
      enquiryUuid: ENQUIRY,
    });
    assert.equal(readGrant({ data: { enquiry_uuid: ENQUIRY, kind: 'interview' } }), null);
  });

  test('reads an access token from the refresh body and does not invent one', () => {
    assert.equal(readRefreshedTokens({ data: { access_token: NEXT_ACCESS } }).access, NEXT_ACCESS);
    assert.equal(readRefreshedTokens({ access: NEXT_ACCESS }).access, NEXT_ACCESS);
    assert.equal(readRefreshedTokens({ data: { ok: true } }).access, '');
    assert.equal(readRefreshedTokens({ data: { access_token: 'short' } }).access, '');
  });

  test('treats an expired access token as refreshable and a 403 as final', () => {
    assert.equal(isAccessExpired(401, { detail: 'Token is expired' }), true);
    assert.equal(isAccessExpired(401, {}), true);
    assert.equal(isAccessExpired(403, { detail: 'Not allowed.' }), false);
    assert.equal(isAccessExpired(400, { message: 'No active user matches that id.' }), false);
  });

  test('surfaces the Prepn message and strips a bearer token', () => {
    const message = publicPrepnMessage({ detail: `Not allowed. Bearer ${ACCESS}` }, 403);
    assert.match(message, /Not allowed/);
    assert.equal(message.includes(ACCESS), false);
    assert.equal(message.includes('Bearer'), false);
  });
});

describe('Prepn HTTP client', () => {
  test('login-signup sends only the email and type', async () => {
    const { fetchImpl, calls } = scriptedFetch([{ status: 200, body: { data: { id: 'user' } } }]);
    const client = createPrepnClient({ fetchImpl, env: clientEnv(), store: { access: '', refresh: '' } });
    await client.loginSignup('asha@example.com');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `${PREPN_API_ORIGIN}/api/v1/users/login-signup/`);
    assert.deepEqual(calls[0].body, { login_signup_type: 'basic', email: 'asha@example.com' });
    assert.equal(calls[0].authorization, '');
    assert.equal(JSON.stringify(calls).includes(PASSWORD), false);
  });

  test('grant sends the staff bearer token and stores the enquiry', async () => {
    const { fetchImpl, calls } = scriptedFetch([
      { status: 201, body: { data: { entitlement_uuid: 'ent', enquiry_uuid: ENQUIRY, kind: 'test' } } },
    ]);
    const client = createPrepnClient({ fetchImpl, env: clientEnv(), store: { access: '', refresh: '' } });
    const grant = await client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' });
    assert.equal(grant.enquiryUuid, ENQUIRY);
    assert.equal(calls[0].url, `${PREPN_API_ORIGIN}/api/v1/surely-placed/test-interviews/`);
    assert.equal(calls[0].authorization, `Bearer ${ACCESS}`);
    assert.deepEqual(calls[0].body, { email: 'asha@example.com', external_ref: 'order_ABC' });
    assert.equal(calls[0].url.includes('?'), false);
  });

  test('an expired access token is refreshed once and the grant is retried once', async () => {
    const { fetchImpl, calls } = scriptedFetch([
      { status: 401, body: { detail: 'Token is expired' } },
      { status: 200, body: { data: { access_token: NEXT_ACCESS } } },
      { status: 201, body: { data: { enquiry_uuid: ENQUIRY, kind: 'test' } } },
      { status: 201, body: { data: { enquiry_uuid: ENQUIRY, kind: 'test' } } },
    ]);
    const store = { access: '', refresh: '' };
    const client = createPrepnClient({ fetchImpl, env: clientEnv(), store });
    const grant = await client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' });
    assert.equal(grant.enquiryUuid, ENQUIRY);
    assert.equal(store.access, NEXT_ACCESS);
    assert.equal(calls[1].url, `${PREPN_API_ORIGIN}/api/v1/users/refresh-token/`);
    assert.deepEqual(calls[1].body, { refresh_token: REFRESH });
    assert.equal(calls[1].authorization, '');
    assert.equal(calls[2].authorization, `Bearer ${NEXT_ACCESS}`);

    await client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' });
    assert.equal(calls.length, 4);
    assert.equal(calls[3].authorization, `Bearer ${NEXT_ACCESS}`);
    assert.equal(calls.filter((call) => call.url.endsWith('/refresh-token/')).length, 1);
  });

  test('a failed refresh stops and does not grant again', async () => {
    const { fetchImpl, calls } = scriptedFetch([
      { status: 401, body: { detail: 'Token is expired' } },
      { status: 401, body: { detail: 'Refresh token is expired' } },
    ]);
    const client = createPrepnClient({ fetchImpl, env: clientEnv(), store: { access: '', refresh: '' } });
    await assert.rejects(
      () => client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' }),
      (error) => error.statusCode === 502 && error.publicMessage === 'Refresh token is expired'
    );
    assert.equal(calls.length, 2);
    assert.equal(calls.filter((call) => call.url.includes('test-interviews')).length, 1);
  });

  test('a refresh body without an access token is not turned into one', async () => {
    const { fetchImpl, calls } = scriptedFetch([
      { status: 401, body: { detail: 'Token is expired' } },
      { status: 200, body: { data: { ok: true } } },
    ]);
    const client = createPrepnClient({ fetchImpl, env: clientEnv(), store: { access: '', refresh: '' } });
    await assert.rejects(
      () => client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' }),
      (error) => error.publicMessage === 'Prepn did not return a new access token.'
    );
    assert.equal(calls.length, 2);
  });

  test('403 Not allowed is returned without a refresh', async () => {
    const { fetchImpl, calls } = scriptedFetch([{ status: 403, body: { detail: 'Not allowed.' } }]);
    const client = createPrepnClient({ fetchImpl, env: clientEnv(), store: { access: '', refresh: '' } });
    await assert.rejects(
      () => client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' }),
      (error) => error.publicMessage === 'Not allowed.'
    );
    assert.equal(calls.length, 1);
  });

  test('a missing staff token does not call Prepn', async () => {
    const { fetchImpl, calls } = scriptedFetch([]);
    const client = createPrepnClient({ fetchImpl, env: {}, store: { access: '', refresh: '' } });
    await assert.rejects(
      () => client.grantTest({ email: 'asha@example.com', externalRef: 'order_ABC' }),
      (error) => error.publicMessage === 'Prepn staff access is not configured.'
    );
    assert.equal(calls.length, 0);
  });
});

describe('scholarship payment selection', () => {
  const ours = {
    id: 'pay-1',
    lead_id: 'lead-1',
    status: 'captured',
    gateway_order_id: 'order_OURS',
    updated_at: '2026-12-08T10:00:00.000Z',
  };
  const theirs = {
    id: 'pay-2',
    lead_id: 'lead-2',
    status: 'captured',
    gateway_order_id: 'order_THEIRS',
    updated_at: '2026-12-08T11:00:00.000Z',
  };

  test('an order id is used only when it belongs to this scholarship lead or email', () => {
    assert.equal(chooseScholarshipPayment({ orderId: 'order_OURS', leadId: 'lead-1', email: 'asha@example.com', payments: [ours] }).id, 'pay-1');
    assert.equal(
      chooseScholarshipPayment({
        orderId: 'order_THEIRS',
        leadId: 'lead-1',
        email: 'asha@example.com',
        payments: [theirs],
      }),
      null
    );
    assert.equal(
      chooseScholarshipPayment({
        orderId: 'order_OURS',
        leadId: null,
        email: 'asha@example.com',
        leadEmail: 'other@example.com',
        payments: [ours],
      }),
      null
    );
    assert.equal(
      chooseScholarshipPayment({
        orderId: 'order_OURS',
        leadId: null,
        email: 'asha@example.com',
        leadEmail: 'Asha@Example.com',
        payments: [ours],
      }).id,
      'pay-1'
    );
  });

  test('lookup keeps a captured payment for the token lead when the submitted order is someone else', async () => {
    const payment = await findCapturedScholarshipPayment(
      { email: 'asha@example.com', token: 'token', orderId: 'order_THEIRS' },
      {
        async resolveLead() {
          return { id: 'lead-1' };
        },
        async paymentByOrderId() {
          return theirs;
        },
        async capturedForLead(leadId) {
          assert.equal(leadId, 'lead-1');
          return [ours];
        },
        async leadById() {
          throw new Error('should not load the other lead email when the token resolved');
        },
        async leadIdsByEmail() {
          return [];
        },
        async capturedForLeads() {
          return [];
        },
      }
    );
    assert.equal(payment.id, 'pay-1');
  });
});

describe('one Prepn user and one test', () => {
  test('login-signup runs once per email and the grant is skipped when the payment already has an enquiry', async () => {
    const account = { id: 'acc-1', email: 'asha@example.com', prepn_ensured_at: null };
    const payment = {
      id: 'pay-1',
      status: 'captured',
      gateway_order_id: 'order_OURS',
      prepn_enquiry_uuid: null,
      prepn_external_ref: null,
    };
    const calls = [];
    const gateway = {
      async transaction(work) {
        return work({
          lockAccount: async () => account,
          markEnsured: async () => {
            account.prepn_ensured_at = 'set';
          },
          lockPayment: async () => payment,
          saveGrant: async (_id, patch) => Object.assign(payment, patch),
        });
      },
      async loginSignup(email) {
        calls.push(['signup', email]);
      },
      async grant(input) {
        calls.push(['grant', input]);
        return { enquiryUuid: ENQUIRY };
      },
    };

    await ensurePrepnUserOnce('asha@example.com', gateway);
    const first = await grantPrepnTestOnce({ email: 'asha@example.com', payment }, gateway);
    await ensurePrepnUserOnce('asha@example.com', gateway);
    const second = await grantPrepnTestOnce({ email: 'asha@example.com', payment }, gateway);

    assert.equal(first.created, true);
    assert.equal(second.created, false);
    assert.equal(payment.prepn_enquiry_uuid, ENQUIRY);
    assert.equal(payment.prepn_external_ref, 'order_OURS');
    assert.deepEqual(calls, [
      ['signup', 'asha@example.com'],
      ['grant', { email: 'asha@example.com', externalRef: 'order_OURS' }],
    ]);
    assert.equal(JSON.stringify(calls).includes(PASSWORD), false);
  });

  test('a failed login-signup does not set the flag or grant', async () => {
    const account = { id: 'acc-1', prepn_ensured_at: null };
    let granted = 0;
    const gateway = {
      async transaction(work) {
        return work({
          lockAccount: async () => account,
          markEnsured: async () => {
            account.prepn_ensured_at = 'set';
          },
          lockPayment: async () => null,
          saveGrant: async () => {},
        });
      },
      async loginSignup() {
        const error = new Error('prepn_error');
        error.statusCode = 502;
        error.publicMessage = 'No active user matches that id.';
        throw error;
      },
      async grant() {
        granted += 1;
      },
    };
    await assert.rejects(() => ensurePrepnUserOnce('asha@example.com', gateway), (error) => error.publicMessage.includes('No active user'));
    assert.equal(account.prepn_ensured_at, null);
    assert.equal(granted, 0);
  });

  test('a paid login opens the test once, and a login with no scholarship context does not call Prepn', async () => {
    const calls = [];
    const deps = {
      async findCapturedPayment() {
        calls.push('find');
        return { id: 'pay-1', status: 'captured' };
      },
      async ensurePrepnUser(email) {
        calls.push(['ensure', email]);
      },
      async grantTestOnce(input) {
        calls.push(['grant', input.email, input.payment.id]);
      },
    };
    const opened = await openScholarshipTest({ email: 'asha@example.com', token: 'signed', orderId: 'order_OURS' }, deps);
    assert.deepEqual(opened, { redirectUrl: PREPN_TESTS_URL });
    assert.equal(await openScholarshipTest({ email: 'asha@example.com', token: '', orderId: '' }, deps), null);
    assert.deepEqual(calls, ['find', ['ensure', 'asha@example.com'], ['grant', 'asha@example.com', 'pay-1']]);
  });

  test('login and signup forward the email, token and order id, never the password', async () => {
    const accounts = [];
    const seen = [];
    const deps = {
      accounts,
      findAccountByEmail: async (email) => accounts.find((row) => row.email === email),
      insertAccount: async (values) => {
        const row = { id: 'acc-1', ...values };
        accounts.push(row);
        return row;
      },
      touchLogin: async (id) => {
        const row = accounts.find((item) => item.id === id);
        if (row) row.last_login_at = 'touched';
      },
      findApplication: async () => null,
      findCustomerByEmail: async () => null,
      hashPassword: async (password) => `hash:${password}`,
      verifyPassword: async (password, passwordHash) => passwordHash === `hash:${password}`,
      provisionScholarship: async (input) => {
        seen.push(input);
        assert.equal('password' in input, false);
        return { redirectUrl: PREPN_TESTS_URL };
      },
    };
    const signup = await signupCustomerAccount(
      {
        fullName: 'Asha Rao',
        email: 'asha@example.com',
        phone: '+919876543210',
        password: PASSWORD,
        token: 'signed-token',
        orderId: 'order_OURS',
      },
      deps
    );
    const login = await loginCustomerAccount(
      { email: 'asha@example.com', password: PASSWORD, token: 'signed-token', orderId: 'order_OURS' },
      deps
    );
    assert.deepEqual(signup, { redirectUrl: PREPN_TESTS_URL });
    assert.deepEqual(login, { redirectUrl: PREPN_TESTS_URL });
    assert.equal(seen.length, 2);
    assert.deepEqual(seen[0], { email: 'asha@example.com', token: 'signed-token', orderId: 'order_OURS' });
    assert.equal(JSON.stringify(seen).includes(PASSWORD), false);
  });
});

describe('POST /api/customer-accounts Prepn outcome', () => {
  async function withServer(deps, fn) {
    const app = express();
    app.use(express.json());
    app.use('/api/customer-accounts', createCustomerAccountsRouter(deps));
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      await fn(`http://127.0.0.1:${server.address().port}/api/customer-accounts`);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }

  function accountDeps(provisionScholarship) {
    const accounts = [
      {
        id: 'acc-1',
        email: 'asha@example.com',
        password_hash: `hash:${PASSWORD}`,
      },
    ];
    return {
      findAccountByEmail: async (email) => accounts.find((row) => row.email === email),
      insertAccount: async () => {},
      touchLogin: async () => {},
      findApplication: async () => null,
      findCustomerByEmail: async () => null,
      hashPassword: async (password) => `hash:${password}`,
      verifyPassword: async (password, passwordHash) => passwordHash === `hash:${password}`,
      provisionScholarship,
    };
  }

  test('a paid login returns only the Prepn tests URL', async () => {
    const deps = accountDeps(async () => ({ redirectUrl: PREPN_TESTS_URL }));
    await withServer(deps, async (url) => {
      const response = await fetch(`${url}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'asha@example.com', password: PASSWORD, token: 'signed', orderId: 'order_OURS' }),
      });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.redirectUrl, 'https://prepn.ai/tests');
      assert.equal(body.redirectUrl.includes('?'), false);
      assert.equal(JSON.stringify(body).includes(ACCESS), false);
      assert.equal(JSON.stringify(body).includes(PASSWORD), false);
    });
  });

  test('a Prepn failure stays on the scholarship flow and shows the Prepn message', async () => {
    const error = new Error('prepn_error');
    error.statusCode = 502;
    error.publicMessage = `No active user matches that id. Bearer ${ACCESS}`;
    const deps = accountDeps(async () => {
      throw error;
    });
    await withServer(deps, async (url) => {
      const response = await fetch(`${url}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'asha@example.com', password: PASSWORD, token: 'signed', orderId: 'order_OURS' }),
      });
      const body = await response.json();
      assert.equal(response.status, 502);
      assert.equal(body.error, 'prepn_error');
      assert.match(body.message, /No active user matches that id/);
      assert.equal(body.message.includes(ACCESS), false);
      assert.equal(JSON.stringify(body).includes(PASSWORD), false);
    });
  });

  test('an unconfirmed payment does not call Prepn and a bad password does not either', async () => {
    let calls = 0;
    const deps = accountDeps(async () => {
      calls += 1;
      const error = new Error('payment_not_confirmed');
      error.statusCode = 422;
      throw error;
    });
    await withServer(deps, async (url) => {
      const unpaid = await fetch(`${url}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'asha@example.com', password: PASSWORD, token: 'signed' }),
      });
      assert.equal(unpaid.status, 422);
      assert.equal((await unpaid.json()).error, 'payment_not_confirmed');

      const rejected = await fetch(`${url}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'asha@example.com', password: 'wrong-horse-battery', token: 'signed' }),
      });
      assert.equal(rejected.status, 401);
      assert.equal(calls, 1);
    });
  });
});
