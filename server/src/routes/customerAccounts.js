import { Router } from 'express';
import { signAccountProof } from '../customerAccounts/accountProof.js';
import { loginCustomerAccount, prefillCustomerAccount, signupCustomerAccount } from '../customerAccounts/accounts.js';

const SUCCESS_MESSAGE = 'Working ! Will provide dashboard later';

function logFailure(action, error) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  const message = error instanceof Error ? error.message : 'unknown error';
  console.error(`customer-accounts ${action} failed`, code || message);
}

function sendKnownOrServerError(error, res, action) {
  if (error?.statusCode === 400) return res.status(400).json({ error: 'invalid_input' });
  if (error?.statusCode === 401) return res.status(401).json({ error: 'invalid_credentials' });
  if (error?.statusCode === 409) return res.status(409).json({ error: 'account_exists' });
  logFailure(action, error);
  return res.status(500).json({ error: 'server_error' });
}

export function createCustomerAccountsRouter(deps) {
  const router = Router();

  router.get('/prefill', async (req, res) => {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const prefill = await prefillCustomerAccount(token, deps);
      if (!prefill) return res.status(401).json({ error: 'invalid_token' });
      return res.json(prefill);
    } catch (error) {
      return sendKnownOrServerError(error, res, 'prefill');
    }
  });

  router.post('/signup', async (req, res) => {
    // TODO: issue session + redirect to dashboard
    // TODO: rate limiting
    try {
      const account = await signupCustomerAccount(req.body, deps);
      return res.status(201).json({ message: SUCCESS_MESSAGE, accountProof: signAccountProof(account?.email) });
    } catch (error) {
      return sendKnownOrServerError(error, res, 'signup');
    }
  });

  router.post('/login', async (req, res) => {
    // TODO: issue session + redirect to dashboard
    // TODO: rate limiting
    try {
      const account = await loginCustomerAccount(req.body, deps);
      return res.status(200).json({ message: SUCCESS_MESSAGE, accountProof: signAccountProof(account?.email) });
    } catch (error) {
      return sendKnownOrServerError(error, res, 'login');
    }
  });

  return router;
}

export default createCustomerAccountsRouter();
