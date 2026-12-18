import test, { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import db from '../src/db.js';
import { applicantName, sendCorrectedPaymentLink } from '../src/scholarship/paymentLink.js';

after(async () => {
  await db.destroy();
});

function memoryDeps(seed = {}) {
  const state = {
    calls: seed.calls ? [...seed.calls] : [],
    leads: seed.leads ? [...seed.leads] : [],
    paidEmails: new Set(seed.paidEmails || []),
    sent: [],
    failSend: Boolean(seed.failSend),
  };
  return {
    state,
    findDubaiCall(email) {
      return state.calls.find((row) => row.email === email) || null;
    },
    insertCall({ email, name }) {
      const row = { id: `call-${state.calls.length + 1}`, email, name, metadata: { source: '/dubai' } };
      state.calls.push(row);
      return row;
    },
    findLead(email) {
      return state.leads.find((row) => row.email === email) || null;
    },
    insertLead({ email, name }) {
      const row = { id: `lead-${state.leads.length + 1}`, email, name };
      state.leads.push(row);
      return row;
    },
    hasCapturedPayment(email) {
      return state.paidEmails.has(email);
    },
    async sendEmail(row) {
      if (state.failSend) throw new Error('smtp down');
      state.sent.push(row);
    },
  };
}

describe('corrected scholarship payment link', () => {
  test('uses a given name and falls back to a greeting', () => {
    assert.equal(applicantName('a@b.co', '  Priya   Sharma '), 'Priya Sharma');
    assert.equal(applicantName('a@b.co', ''), 'there');
  });

  test('stores the corrected email and sends the payment link to it', async () => {
    const deps = memoryDeps();
    const result = await sendCorrectedPaymentLink({ email: ' Right@Example.com ' }, deps);
    assert.equal(result.ok, true);
    assert.equal(result.applicationId, 'call-1');
    assert.equal(deps.state.calls[0].email, 'right@example.com');
    assert.equal(deps.state.calls[0].metadata.source, '/dubai');
    assert.equal(deps.state.leads[0].email, 'right@example.com');
    assert.deepEqual(deps.state.sent, [{ id: 'call-1', email: 'right@example.com', name: 'there' }]);
  });

  test('a second call reuses the application and sends the link again', async () => {
    const deps = memoryDeps();
    await sendCorrectedPaymentLink({ email: 'right@example.com', name: 'Priya' }, deps);
    await sendCorrectedPaymentLink({ email: 'right@example.com' }, deps);
    assert.equal(deps.state.calls.length, 1);
    assert.equal(deps.state.leads.length, 1);
    assert.equal(deps.state.sent.length, 2);
    assert.equal(deps.state.sent[1].name, 'Priya');
  });

  test('does not send a link when this email has already paid', async () => {
    const deps = memoryDeps({ paidEmails: ['right@example.com'] });
    await assert.rejects(
      () => sendCorrectedPaymentLink({ email: 'right@example.com' }, deps),
      (error) => error.statusCode === 409
    );
    assert.equal(deps.state.calls.length, 0);
    assert.equal(deps.state.sent.length, 0);
  });

  test('rejects a bad email before writing anything', async () => {
    const deps = memoryDeps();
    await assert.rejects(
      () => sendCorrectedPaymentLink({ email: 'not-an-email' }, deps),
      (error) => error.statusCode === 400
    );
    assert.equal(deps.state.calls.length, 0);
  });

  test('a stored lead name is used when the request omits one', async () => {
    const deps = memoryDeps({ leads: [{ id: 'lead-9', email: 'right@example.com', name: 'Priya Sharma' }] });
    await sendCorrectedPaymentLink({ email: 'right@example.com' }, deps);
    assert.equal(deps.state.calls[0].name, 'Priya Sharma');
    assert.equal(deps.state.sent[0].name, 'Priya Sharma');
    assert.equal(deps.state.leads.length, 1);
  });

  test('a mail failure leaves the application so a retry can send', async () => {
    const deps = memoryDeps({ failSend: true });
    await assert.rejects(
      () => sendCorrectedPaymentLink({ email: 'right@example.com' }, deps),
      (error) => error.statusCode === 503
    );
    assert.equal(deps.state.calls.length, 1);
    deps.state.failSend = false;
    const result = await sendCorrectedPaymentLink({ email: 'right@example.com' }, deps);
    assert.equal(result.applicationId, 'call-1');
    assert.equal(deps.state.sent.length, 1);
  });
});

describe('POST /api/scholarship/payment-link', () => {
  test('rejects a bad email with 400', async () => {
    const app = express();
    app.use(express.json());
    const { default: router } = await import('../src/routes/scholarship.js');
    app.use('/api/scholarship', router);

    const server = app.listen(0);
    try {
      const { port } = server.address();
      const bad = await fetch(`http://127.0.0.1:${port}/api/scholarship/payment-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nope' }),
      });
      assert.equal(bad.status, 400);
      assert.deepEqual(await bad.json(), { error: 'invalid_input' });
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
