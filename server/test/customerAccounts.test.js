import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import db from '../src/db.js';
import { signScholarshipToken } from '../src/scholarship/token.js';
import { loginCustomerAccount, prefillCustomerAccount, signupCustomerAccount } from '../src/customerAccounts/accounts.js';
import { hashPassword, verifyPassword } from '../src/customerAccounts/password.js';
import { normalizeAccountPhone } from '../src/customerAccounts/validation.js';
import { createCustomerAccountsRouter } from '../src/routes/customerAccounts.js';

process.env.SCHOLARSHIP_TOKEN_SECRET = 'test-scholarship-secret';

after(async () => {
  await db.destroy();
});

const APPLICATION_ID = '6b1b1c2a-4f3e-4a1b-9c2d-0e1f2a3b4c5d';
const CUSTOMER_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

function application(overrides = {}) {
  return {
    id: APPLICATION_ID,
    name: 'Asha Rao',
    email: 'Asha@Example.com',
    mobile: '+91 98765 43210',
    metadata: {
      source: '/dubai',
      details: { City: 'Pune, India', Role: 'Software development', Experience: '3 to 5 years' },
    },
    ...overrides,
  };
}

function fakeDeps(seed = {}) {
  const accounts = [];
  const applications = seed.applications || [];
  const customers = seed.customers || [];
  return {
    accounts,
    findAccountByEmail: async (email) => accounts.find((row) => row.email === email),
    insertAccount: async (values) => {
      if (accounts.some((row) => row.email === values.email)) {
        const error = new Error('duplicate key');
        error.code = '23505';
        throw error;
      }
      const row = { id: `acc-${accounts.length + 1}`, ...values };
      accounts.push(row);
      return row;
    },
    touchLogin: async (id) => {
      const row = accounts.find((item) => item.id === id);
      if (row) row.last_login_at = 'touched';
    },
    findApplication: async (id) => applications.find((row) => row.id === id),
    findCustomerByEmail: async (email) => customers.find((row) => String(row.email).toLowerCase() === email),
    hashPassword: async (password) => `hash:${password}`,
    verifyPassword: async (password, passwordHash) => passwordHash === `hash:${password}`,
  };
}

const signupBody = {
  fullName: 'Asha Rao',
  email: ' Asha@Example.com ',
  phone: '+91 98765 43210',
  password: 'correct-horse',
};

describe('account field validation', () => {
  test('phone accepts the same E.164 shapes the Dubai form submits', () => {
    assert.equal(normalizeAccountPhone('+91 98765 43210'), '+919876543210');
    assert.equal(normalizeAccountPhone('00919876543210'), '+919876543210');
    assert.equal(normalizeAccountPhone('9876543210'), null);
    assert.equal(normalizeAccountPhone('+0123'), null);
  });

  test('bcrypt cost 12 round-trips a password', async () => {
    const hash = await hashPassword('correct-horse');
    assert.match(hash, /^\$2[aby]\$12\$/);
    assert.equal(await verifyPassword('correct-horse', hash), true);
    assert.equal(await verifyPassword('wrong-horse', hash), false);
  });
});

describe('customer account signup and login', () => {
  test('signup without a token stores a dubai account and no customer link', async () => {
    const deps = fakeDeps();
    await signupCustomerAccount(signupBody, deps);
    assert.equal(deps.accounts.length, 1);
    const row = deps.accounts[0];
    assert.equal(row.email, 'asha@example.com');
    assert.equal(row.full_name, 'Asha Rao');
    assert.equal(row.phone, '+919876543210');
    assert.equal(row.password_hash, 'hash:correct-horse');
    assert.equal(row.programme, 'dubai');
    assert.equal(row.source, 'scholarship_payment_success');
    assert.equal(row.email_verified, false);
    assert.equal(row.customer_id, null);
    assert.equal(row.city, null);
  });

  test('a verified token links the customers row and copies profile fields', async () => {
    const deps = fakeDeps({
      applications: [application()],
      customers: [{ id: CUSTOMER_ID, email: 'asha@example.com' }],
    });
    await signupCustomerAccount({ ...signupBody, token: signScholarshipToken(APPLICATION_ID), customerId: 'from-the-client' }, deps);
    assert.equal(deps.accounts[0].customer_id, CUSTOMER_ID);
    assert.equal(deps.accounts[0].city, 'Pune, India');
    assert.equal(deps.accounts[0].role, 'Software development');
    assert.equal(deps.accounts[0].experience, '3 to 5 years');
  });

  test('edited profile fields are kept, and a bad token does not link a customer', async () => {
    const deps = fakeDeps({
      applications: [application()],
      customers: [{ id: CUSTOMER_ID, email: 'asha@example.com' }],
    });
    await signupCustomerAccount(
      { ...signupBody, token: 'not-a-token', city: 'Dubai', role: '', experience: '1 year' },
      deps
    );
    assert.equal(deps.accounts[0].customer_id, null);
    assert.equal(deps.accounts[0].city, 'Dubai');
    assert.equal(deps.accounts[0].role, null);
    assert.equal(deps.accounts[0].experience, '1 year');
  });

  test('an existing email is a conflict, including a unique-constraint race', async () => {
    const deps = fakeDeps();
    await signupCustomerAccount(signupBody, deps);
    await assert.rejects(signupCustomerAccount(signupBody, deps), (error) => error.statusCode === 409);
    deps.findAccountByEmail = async () => null;
    await assert.rejects(signupCustomerAccount({ ...signupBody, email: 'asha@example.com' }, deps), (error) => error.statusCode === 409);
  });

  test('signup rejects a short password, a bad phone and a missing name', async () => {
    const deps = fakeDeps();
    await assert.rejects(signupCustomerAccount({ ...signupBody, password: 'short' }, deps), (error) => error.statusCode === 400);
    await assert.rejects(signupCustomerAccount({ ...signupBody, phone: '98765' }, deps), (error) => error.statusCode === 400);
    await assert.rejects(signupCustomerAccount({ ...signupBody, fullName: 'A' }, deps), (error) => error.statusCode === 400);
    assert.equal(deps.accounts.length, 0);
  });

  test('login updates last_login_at and rejects unknown and wrong passwords the same way', async () => {
    const deps = fakeDeps();
    await signupCustomerAccount(signupBody, deps);
    await loginCustomerAccount({ email: 'ASHA@example.com', password: 'correct-horse' }, deps);
    assert.equal(deps.accounts[0].last_login_at, 'touched');
    await assert.rejects(loginCustomerAccount({ email: 'asha@example.com', password: 'wrong-horse' }, deps), (error) => error.statusCode === 401 && error.message === 'invalid_credentials');
    await assert.rejects(loginCustomerAccount({ email: 'missing@example.com', password: 'correct-horse' }, deps), (error) => error.statusCode === 401 && error.message === 'invalid_credentials');
  });

  test('prefill returns journey fields and never a customer id', async () => {
    const deps = fakeDeps({
      applications: [application()],
      customers: [{ id: CUSTOMER_ID, email: 'asha@example.com' }],
    });
    const prefill = await prefillCustomerAccount(signScholarshipToken(APPLICATION_ID), deps);
    assert.deepEqual(prefill, {
      fullName: 'Asha Rao',
      email: 'asha@example.com',
      phone: '+919876543210',
      city: 'Pune, India',
      role: 'Software development',
      experience: '3 to 5 years',
    });
    assert.equal('customerId' in prefill, false);
    assert.equal(await prefillCustomerAccount('nope', deps), null);
    assert.equal(await prefillCustomerAccount('', deps), null);
  });
});

describe('POST /api/customer-accounts', () => {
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

  async function post(url, path, body) {
    const response = await fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  }

  test('signup and login return the working message and a proof of the account email', async () => {
    const { verifyAccountProof } = await import('../src/customerAccounts/accountProof.js');
    const deps = fakeDeps();
    await withServer(deps, async (url) => {
      const created = await post(url, '/signup', signupBody);
      assert.equal(created.status, 201);
      assert.deepEqual(Object.keys(created.json).sort(), ['accountProof', 'message']);
      assert.equal(created.json.message, 'Working ! Will provide dashboard later');
      assert.equal(verifyAccountProof(created.json.accountProof), 'asha@example.com');
      assert.equal(JSON.stringify(created.json).includes('password'), false);

      const loggedIn = await post(url, '/login', { email: 'asha@example.com', password: 'correct-horse' });
      assert.equal(loggedIn.status, 200);
      assert.equal(loggedIn.json.message, 'Working ! Will provide dashboard later');
      assert.equal(verifyAccountProof(loggedIn.json.accountProof), 'asha@example.com');

      const rejected = await post(url, '/login', { email: 'asha@example.com', password: 'wrong-horse' });
      assert.equal(rejected.status, 401);
      assert.deepEqual(rejected.json, { error: 'invalid_credentials' });

      const conflict = await post(url, '/signup', signupBody);
      assert.equal(conflict.status, 409);
      assert.deepEqual(conflict.json, { error: 'account_exists' });
    });
  });

  test('an unexpected failure is a server_error and the password is not logged', async () => {
    const deps = fakeDeps();
    deps.insertAccount = async () => {
      throw new Error('connection refused');
    };
    const original = console.error;
    const lines = [];
    console.error = (...args) => {
      lines.push(args.map((part) => String(part)).join(' '));
    };
    try {
      await withServer(deps, async (url) => {
        const failed = await post(url, '/signup', signupBody);
        assert.equal(failed.status, 500);
        assert.deepEqual(failed.json, { error: 'server_error' });
      });
    } finally {
      console.error = original;
    }
    assert.equal(lines.length > 0, true);
    assert.equal(lines.some((line) => line.includes('correct-horse')), false);
    assert.equal(lines.some((line) => line.includes('asha@example.com')), false);
  });
});
