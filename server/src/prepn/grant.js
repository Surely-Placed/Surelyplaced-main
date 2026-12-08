/**
 * Scholarship payment → one Prepn user and one granted test, through the Prepn admin.
 *
 * The admin grant has no field for our payment id and creates a new test on every submit,
 * so the duplicate check lives here, on the razorpay_payments row:
 *
 *   null      → nothing sent yet. Claimable.
 *   pending   → a worker holds the claim and has not submitted grant-test. Claimable again
 *               once older than CLAIM_STALE_MS (the worker died before granting).
 *   granting  → grant-test is being submitted. Never retried automatically.
 *   review    → grant-test was submitted and the outcome is unknown. Never retried automatically.
 *   granted   → done. prepn_granted_at is set.
 *
 * A failure before grant-test, or a grant-test that Prepn clearly refused, clears the claim
 * so the success page can try again.
 *
 * The grant runs only from the success page, after the customer account step, so the test goes
 * to the account email (proven by that step) rather than the email typed on the Dubai form.
 * The email used is kept in prepn_email, and the handoff signs that same email in on Prepn.
 */
import crypto from 'crypto';
import { config } from '../config.js';
import db, { trxTable } from '../db.js';
import { createAdminSession, normalizeAdminBase } from './admin.js';

export const CLAIM_STALE_MS = 5 * 60 * 1000;
export const DEFAULT_TEST_PAGE = 'https://prepn.ai/tests';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** The test page must be an https page on prepn.ai. Anything else falls back to the default. */
export function safeTestPage(value) {
  try {
    const url = new URL(String(value || '').trim());
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return DEFAULT_TEST_PAGE;
    if (host !== 'prepn.ai' && !host.endsWith('.prepn.ai')) return DEFAULT_TEST_PAGE;
    if (host.startsWith('api.')) return DEFAULT_TEST_PAGE;
    return url.toString();
  } catch {
    return DEFAULT_TEST_PAGE;
  }
}

export function prepnSettings(source = config.prepn) {
  const base = normalizeAdminBase(source?.adminBase);
  const username = String(source?.adminUsername || '').trim();
  const password = String(source?.adminPassword || '');
  return {
    enabled: Boolean(base && username && password),
    base,
    username,
    password,
    testPage: safeTestPage(source?.testPage || `${String(source?.site || 'https://prepn.ai').trim().replace(/\/+$/, '')}/tests`),
  };
}

/** Stable Prepn username for an email, so a retry finds the user it created before. */
export function adminUsernameFor(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const local = normalized.split('@')[0].replace(/[^a-z0-9._+-]/g, '').slice(0, 40) || 'user';
  const digest = crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 10);
  return `sp-${local}-${digest}`;
}

function errorCode(error) {
  const code = typeof error?.code === 'string' ? error.code : '';
  return /^[a-z0-9_]{1,60}$/.test(code) ? code : 'prepn_error';
}

/**
 * Runs the grant for one captured payment at most once, for `email` when given (the proven
 * account email), else the lead's email. Returns { state, code?, email? } where state is
 * granted | disabled | not_found | not_captured | in_progress | review | failed, and email is
 * the address the test was granted to, when known.
 */
export async function runPrepnGrant(gatewayOrderId, deps, { email: preferredEmail = '' } = {}) {
  const { store, settings, openAdmin, log = () => {} } = deps;
  if (!settings.enabled) return { state: 'disabled' };

  const preferred = String(preferredEmail || '').trim().toLowerCase();
  const claim = await store.claim(String(gatewayOrderId || ''), { email: EMAIL_PATTERN.test(preferred) ? preferred : '' });
  if (claim.state !== 'claimed') {
    const granted = claim.state === 'granted' && claim.email ? { email: String(claim.email).trim().toLowerCase() } : {};
    return { state: claim.state, ...granted };
  }

  const { payment } = claim;
  const email = String(claim.email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    await store.release(payment.id, 'missing_email');
    return { state: 'failed', code: 'missing_email' };
  }

  let submitting = false;
  let submitted = false;
  try {
    const admin = openAdmin(settings);
    await admin.login();

    // A Prepn user saved by an earlier try belongs to that try's email. Reuse it only for the same email.
    const previousEmail = String(payment.prepn_email || '').trim().toLowerCase();
    const sameEmail = !previousEmail || previousEmail === email;
    let userId = sameEmail && payment.prepn_user_id ? String(payment.prepn_user_id) : '';
    let fresh = Boolean(userId && payment.prepn_user_created);
    if (!userId) {
      userId = await admin.findUserIdByEmail(email);
      fresh = false;
    }
    if (!userId) {
      const username = adminUsernameFor(email);
      userId = (await admin.findUserIdByUsername(username)) || (await admin.createUser(username));
      fresh = true;
    }
    if (String(payment.prepn_user_id || '') !== userId || !sameEmail) await store.saveUser(payment.id, userId, fresh);

    const userPage = await admin.ensureProfile(userId, { email, name: claim.name, fresh });

    await store.markGranting(payment.id);
    submitting = true;
    await admin.grantTest(userId, userPage);
    submitted = true;
    await store.markGranted(payment.id);
    log('info', `[prepn] granted test for order ${payment.gateway_order_id}`);
    return { state: 'granted', email };
  } catch (error) {
    const code = errorCode(error);
    if (submitted || (submitting && error?.ambiguous)) {
      await store.markReview(payment.id, code).catch(() => {});
      log('error', `[prepn] grant for order ${payment.gateway_order_id} needs review: ${code}`);
      return { state: 'review', code };
    }
    await store.release(payment.id, code).catch(() => {});
    log('error', `[prepn] grant for order ${payment.gateway_order_id} failed: ${code}`);
    return { state: 'failed', code };
  }
}

function stateOf(row, now) {
  if (!row) return 'not_found';
  if (row.status !== 'captured') return 'not_captured';
  if (row.prepn_granted_at || row.prepn_grant_status === 'granted') return 'granted';
  if (row.prepn_grant_status === 'granting' || row.prepn_grant_status === 'review') return 'review';
  if (row.prepn_grant_status === 'pending') {
    const claimedAt = row.prepn_grant_claimed_at ? new Date(row.prepn_grant_claimed_at).getTime() : 0;
    if (claimedAt && now - claimedAt < CLAIM_STALE_MS) return 'in_progress';
  }
  return 'claimable';
}

export { stateOf as grantStateOf };

export const databaseGrantStore = {
  /** Claims the payment for `email` (the account email) when given, else the lead email. */
  async claim(gatewayOrderId, { email: preferred = '' } = {}) {
    return db.transaction(async (trx) => {
      const row = await trxTable(trx, 'razorpay_payments').where({ gateway_order_id: gatewayOrderId }).forUpdate().first();
      const state = stateOf(row, Date.now());
      if (state !== 'claimable') return { state, email: row?.prepn_email || '' };
      const lead = await trxTable(trx, 'dubai_eligibility_leads').where({ id: row.lead_id }).first();
      const email = String(preferred || lead?.email || '').trim().toLowerCase().slice(0, 255);
      await trxTable(trx, 'razorpay_payments').where({ id: row.id }).update({
        prepn_grant_status: 'pending',
        prepn_grant_claimed_at: db.fn.now(),
        prepn_grant_error: null,
        prepn_email: email || null,
        updated_at: db.fn.now(),
      });
      return { state: 'claimed', payment: row, email, name: lead?.name || '' };
    });
  },
  saveUser(id, userId, created) {
    return trxTable(db, 'razorpay_payments').where({ id }).update({
      prepn_user_id: String(userId).slice(0, 64),
      prepn_user_created: Boolean(created),
      updated_at: db.fn.now(),
    });
  },
  markGranting(id) {
    return trxTable(db, 'razorpay_payments')
      .where({ id, prepn_grant_status: 'pending' })
      .update({ prepn_grant_status: 'granting', updated_at: db.fn.now() })
      .then((count) => {
        if (count !== 1) {
          const error = new Error('claim_lost');
          error.code = 'claim_lost';
          throw error;
        }
      });
  },
  markGranted(id) {
    return trxTable(db, 'razorpay_payments').where({ id }).update({
      prepn_grant_status: 'granted',
      prepn_granted_at: db.fn.now(),
      prepn_grant_error: null,
      updated_at: db.fn.now(),
    });
  },
  markReview(id, code) {
    return trxTable(db, 'razorpay_payments').where({ id }).update({
      prepn_grant_status: 'review',
      prepn_grant_error: String(code).slice(0, 120),
      updated_at: db.fn.now(),
    });
  },
  release(id, code) {
    return trxTable(db, 'razorpay_payments')
      .where({ id })
      .whereIn('prepn_grant_status', ['pending'])
      .update({
        prepn_grant_status: null,
        prepn_grant_claimed_at: null,
        prepn_grant_error: String(code).slice(0, 120),
        updated_at: db.fn.now(),
      });
  },
};

function productionDeps() {
  return {
    store: databaseGrantStore,
    settings: prepnSettings(),
    openAdmin: (settings) =>
      createAdminSession({ base: settings.base, username: settings.username, password: settings.password }),
    log: (level, message) => (level === 'error' ? console.error(message) : console.log(message)),
  };
}

export function grantPrepnTest(gatewayOrderId, deps = productionDeps()) {
  return runPrepnGrant(gatewayOrderId, deps);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The success page's handoff. Grants to `email` (the proven account email) when given.
 * Waits for a grant another request is running. Returns { state, redirectUrl?, email? }.
 */
export async function openPrepnTest(gatewayOrderId, { email = '', deps = productionDeps(), waitMs = 25000, pollMs = 1500 } = {}) {
  const deadline = Date.now() + waitMs;
  let result = await runPrepnGrant(gatewayOrderId, deps, { email });
  while (result.state === 'in_progress' && Date.now() < deadline) {
    await sleep(pollMs);
    result = await runPrepnGrant(gatewayOrderId, deps, { email });
  }
  if (result.state === 'granted') return { ...result, redirectUrl: deps.settings.testPage };
  return result;
}
