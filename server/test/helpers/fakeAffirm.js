import http from 'http';
import crypto from 'crypto';

/**
 * Minimal local stand-in for the Affirm Direct API (sandbox shapes from docs.affirm.com), used by the
 * automated tests and local E2E runs. It is NOT Affirm: passing tests against it is not a substitute
 * for Affirm sandbox testing.
 *
 * Faults: fake.fault(operation, { mode, status, body, times })
 *   mode 'drop'          -> connection destroyed before anything is applied
 *   mode 'apply_then_drop' -> request applied, then connection destroyed (lost response)
 *   mode 'status'        -> HTTP error with the given status/body, nothing applied
 */
export function createFakeAffirm({ publicKey = 'test_public_key', privateKey = 'test_private_key' } = {}) {
  const checkouts = new Map();
  const transactions = new Map();
  const idempotency = new Map();
  const faults = [];
  const requests = [];
  const expectedAuth = `Basic ${Buffer.from(`${publicKey}:${privateKey}`).toString('base64')}`;

  const newId = (prefix) => `${prefix}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const event = (type, amount, extra = {}) => ({ id: newId('EV'), type, amount, created: new Date().toISOString(), currency: 'USD', ...extra });

  function takeFault(operation) {
    const i = faults.findIndex((f) => f.operation === operation);
    if (i < 0) return null;
    const f = faults[i];
    f.times -= 1;
    if (f.times <= 0) faults.splice(i, 1);
    return f;
  }

  function send(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  }

  const err = (status, code, message) => ({ status, body: { status_code: status, code, message, type: 'invalid_request' } });

  function handle(operation, method, parts, body, url) {
    if (operation === 'read_checkout') {
      const c = checkouts.get(parts[4]);
      return c ? { status: 200, body: { total: c.total, currency: c.currency, order_id: c.order_id, merchant: {} } } : err(404, 'not-found', 'Checkout not found');
    }
    if (operation === 'authorize') {
      const c = checkouts.get(body.transaction_id);
      if (!c) return err(400, 'invalid-checkout', 'Invalid checkout token');
      if (c.declined) return err(400, 'auth-declined', 'Authorization declined');
      if (c.used) return err(400, 'checkout-already-authorized', 'Checkout token already used');
      c.used = true;
      const amount = c.authorizeAmount ?? c.total;
      const tx = {
        id: newId('TX'),
        status: 'authorized',
        amount,
        amount_refunded: 0,
        currency: 'USD',
        order_id: body.order_id,
        checkout_id: body.transaction_id,
        provider_id: 1,
        created: new Date().toISOString(),
        authorization_expiration: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        events: [event('auth', amount)],
      };
      transactions.set(tx.id, tx);
      return { status: 200, body: tx };
    }
    if (operation === 'list_transactions') {
      const q = url.searchParams.get('query');
      const list = [...transactions.values()].filter((t) => !q || t.order_id === q || t.id === q);
      return { status: 200, body: { transactions: list, has_next: false, has_prev: false } };
    }
    if (operation === 'list_events') {
      return { status: 200, body: { transactions: [...transactions.values()].map((t) => ({ transaction_id: t.id, transaction_events: t.events })), next_page: null, prev_page: null } };
    }
    const tx = transactions.get(parts[4]);
    if (!tx) return err(404, 'not-found', 'Transaction not found');
    switch (operation) {
      case 'read_transaction':
        return { status: 200, body: tx };
      case 'capture': {
        if (tx.status !== 'authorized') return err(400, 'capture-invalid-state', `Cannot capture a ${tx.status} transaction`);
        tx.status = 'captured';
        const e = event('capture', tx.amount);
        tx.events.push(e);
        return { status: 200, body: e };
      }
      case 'void': {
        if (tx.status !== 'authorized') return err(400, 'void-invalid-state', `Cannot void a ${tx.status} transaction`);
        tx.status = 'voided';
        const e = event('void', tx.amount);
        tx.events.push(e);
        return { status: 200, body: e };
      }
      case 'refund': {
        if (!['captured', 'partially_refunded'].includes(tx.status)) return err(400, 'refund-invalid-state', `Cannot refund a ${tx.status} transaction`);
        if (!Number.isSafeInteger(body.amount) || body.amount <= 0 || body.amount > tx.amount - tx.amount_refunded) return err(400, 'refund-exceeded', 'Refund amount exceeds the refundable balance');
        tx.amount_refunded += body.amount;
        tx.status = tx.amount_refunded >= tx.amount ? 'refunded' : 'partially_refunded';
        const e = event('refund', body.amount, { reference_id: body.reference_id });
        tx.events.push(e);
        return { status: 200, body: e };
      }
      case 'update': {
        if (body.order_id) tx.order_id = body.order_id;
        const e = event('update', undefined);
        return { status: 200, body: e };
      }
      default:
        return err(404, 'not-found', 'Unknown endpoint');
    }
  }

  function route(method, pathname) {
    const parts = pathname.split('/');
    if (method === 'GET' && /^\/api\/v2\/checkout\/[^/]+$/.test(pathname)) return { operation: 'read_checkout', parts };
    if (pathname === '/api/v1/transactions') return { operation: method === 'POST' ? 'authorize' : 'list_transactions', parts };
    if (method === 'GET' && pathname === '/api/v1/transactions/events') return { operation: 'list_events', parts };
    const m = /^\/api\/v1\/transactions\/[^/]+(\/(capture|void|refund))?$/.exec(pathname);
    if (m) {
      if (method === 'GET') return { operation: 'read_transaction', parts };
      return { operation: m[2] || 'update', parts };
    }
    return { operation: 'unknown', parts };
  }

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const url = new URL(req.url, 'http://fake');
      const { operation, parts } = route(req.method, url.pathname);
      const key = req.headers['idempotency-key'] || null;
      requests.push({ operation, method: req.method, path: url.pathname, idempotencyKey: key, query: Object.fromEntries(url.searchParams) });
      if (req.headers.authorization !== expectedAuth) return send(res, 401, { status_code: 401, code: 'unauthorized', message: 'Invalid API keys' });
      let body = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        return send(res, 400, { status_code: 400, code: 'bad-json', message: 'Invalid JSON' });
      }
      const fault = takeFault(operation);
      if (fault?.mode === 'drop') return req.socket.destroy();
      if (fault?.mode === 'status') return send(res, fault.status, fault.body || { status_code: fault.status, message: 'Injected failure' });
      const scoped = key ? `${operation}:${key}` : null;
      let result;
      if (scoped && idempotency.has(scoped)) result = idempotency.get(scoped);
      else {
        result = handle(operation, req.method, parts, body, url);
        if (scoped && result.status < 500) idempotency.set(scoped, result);
      }
      if (fault?.mode === 'apply_then_drop') return req.socket.destroy();
      return send(res, result.status, result.body);
    });
  });

  return {
    server,
    requests,
    transactions,
    checkouts,
    async start() {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      this.url = `http://127.0.0.1:${server.address().port}`;
      return this.url;
    },
    async stop() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
    /** Registers the checkout Affirm.js would have created for `checkoutObject`. Returns the token. */
    addCheckout(checkoutObject, overrides = {}) {
      const token = newId('CK').padEnd(16, '0');
      checkouts.set(token, { total: checkoutObject.total, currency: checkoutObject.currency || 'USD', order_id: checkoutObject.order_id, ...overrides });
      return token;
    },
    fault(operation, { mode = 'drop', status, body, times = 1 } = {}) {
      faults.push({ operation, mode, status, body, times });
    },
    count(operation) {
      return requests.filter((r) => r.operation === operation).length;
    },
    keys(operation) {
      return requests.filter((r) => r.operation === operation).map((r) => r.idempotencyKey);
    },
    reset() {
      requests.length = 0;
      faults.length = 0;
    },
  };
}
