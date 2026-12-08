import db, { table, trxTable } from '../db.js';
import { resolveScholarshipLead } from '../services/razorpayPayments.js';
import { PREPN_TESTS_URL, prepnClient } from './client.js';

export { PREPN_TESTS_URL };

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Picks the captured scholarship payment this login is allowed to grant.
 * An order id must belong to the scholarship link's lead, or to a lead with the same email.
 */
export function chooseScholarshipPayment({ orderId, leadId, email, leadEmail, payments, emailScoped = false }) {
  const captured = (payments || []).filter((row) => row && row.status === 'captured');
  if (orderId) {
    const row = captured.find((item) => item.gateway_order_id === orderId) || null;
    if (!row) return null;
    if (leadId && String(row.lead_id) !== String(leadId)) return null;
    if (!leadId && normalize(leadEmail) !== normalize(email)) return null;
    return row;
  }
  const scoped = leadId
    ? captured.filter((item) => String(item.lead_id) === String(leadId))
    : emailScoped
      ? captured
      : [];
  if (!scoped.length) return null;
  return [...scoped].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0];
}

function normalize(value) {
  return String(value || '').trim().toLowerCase();
}

const productionIo = {
  resolveLead(token) {
    return resolveScholarshipLead({ token });
  },
  paymentByOrderId(orderId) {
    return table('razorpay_payments').where({ gateway_order_id: orderId }).first();
  },
  capturedForLead(leadId) {
    return table('razorpay_payments').where({ lead_id: leadId, status: 'captured' }).orderBy('updated_at', 'desc');
  },
  leadById(id) {
    return table('dubai_eligibility_leads').where({ id }).first();
  },
  async leadIdsByEmail(email) {
    const rows = await table('dubai_eligibility_leads').whereRaw('lower(email) = ?', [email]).select('id');
    return rows.map((row) => row.id);
  },
  capturedForLeads(ids) {
    return table('razorpay_payments').whereIn('lead_id', ids).where({ status: 'captured' }).orderBy('updated_at', 'desc');
  },
};

export async function findCapturedScholarshipPayment({ email, token, orderId }, io = productionIo) {
  let leadId = null;
  if (token) {
    try {
      const lead = await io.resolveLead(token);
      leadId = lead?.id ? String(lead.id) : null;
    } catch (error) {
      if (error?.statusCode === 500) throw error;
    }
  }

  if (orderId) {
    const row = await io.paymentByOrderId(orderId);
    let leadEmail = '';
    if (row && !leadId) {
      const lead = await io.leadById(row.lead_id);
      leadEmail = lead?.email || '';
    }
    const chosen = chooseScholarshipPayment({
      orderId,
      leadId,
      email,
      leadEmail,
      payments: row ? [row] : [],
    });
    if (chosen) return chosen;
  }

  if (leadId) {
    const payments = await io.capturedForLead(leadId);
    return chooseScholarshipPayment({ orderId: '', leadId, email, payments });
  }

  const normalized = normalize(email);
  if (!normalized) return null;
  const leadIds = await io.leadIdsByEmail(normalized);
  if (!leadIds.length) return null;
  const payments = await io.capturedForLeads(leadIds);
  return chooseScholarshipPayment({ orderId: '', leadId: null, email, payments, emailScoped: true });
}

export async function ensurePrepnUserOnce(email, gateway) {
  await gateway.transaction(async (trx) => {
    const account = await trx.lockAccount(email);
    if (!account) {
      const error = httpError(502, 'prepn_error');
      error.publicMessage = 'Your account could not be opened for the test. Please try again.';
      throw error;
    }
    if (account.prepn_ensured_at) return;
    await gateway.loginSignup(email);
    await trx.markEnsured(account.id);
  });
}

export async function grantPrepnTestOnce({ email, payment }, gateway) {
  return gateway.transaction(async (trx) => {
    const row = await trx.lockPayment(payment.id);
    if (!row || row.status !== 'captured') throw httpError(422, 'payment_not_confirmed');
    if (row.prepn_enquiry_uuid) return { enquiryUuid: row.prepn_enquiry_uuid, created: false };
    const externalRef = String(row.prepn_external_ref || row.gateway_order_id || row.id).slice(0, 128);
    const granted = await gateway.grant({ email, externalRef });
    await trx.saveGrant(row.id, {
      prepn_enquiry_uuid: granted.enquiryUuid,
      prepn_external_ref: externalRef,
    });
    return { enquiryUuid: granted.enquiryUuid, created: true };
  });
}

function productionGateway() {
  return {
    transaction(work) {
      return db.transaction(async (trx) =>
        work({
          lockAccount: (email) => trxTable(trx, 'customer_accounts').where({ email }).forUpdate().first(),
          markEnsured: (id) =>
            trxTable(trx, 'customer_accounts').where({ id }).update({
              prepn_ensured_at: db.fn.now(),
              updated_at: db.fn.now(),
            }),
          lockPayment: (id) => trxTable(trx, 'razorpay_payments').where({ id }).forUpdate().first(),
          saveGrant: (id, patch) =>
            trxTable(trx, 'razorpay_payments').where({ id }).update({
              ...patch,
              updated_at: db.fn.now(),
            }),
        })
      );
    },
    loginSignup: (email) => prepnClient.loginSignup(email),
    grant: (input) => prepnClient.grantTest(input),
  };
}

const defaultScholarshipDeps = {
  findCapturedPayment: (input) => findCapturedScholarshipPayment(input),
  ensurePrepnUser: (email) => ensurePrepnUserOnce(email, productionGateway()),
  grantTestOnce: (input) => grantPrepnTestOnce(input, productionGateway()),
};

/**
 * After a valid scholarship login, ensure the Prepn user once and grant one test
 * for this captured payment. Returns the tests URL, or null when this login is
 * not part of the scholarship payment flow.
 */
export async function openScholarshipTest({ email, token = '', orderId = '' }, deps = defaultScholarshipDeps) {
  const hinted = Boolean(String(token || '').trim() || orderId);
  if (!hinted) return null;
  const payment = await deps.findCapturedPayment({
    email,
    token: String(token || '').trim(),
    orderId: orderId || '',
  });
  if (!payment) throw httpError(422, 'payment_not_confirmed');
  await deps.ensurePrepnUser(email);
  await deps.grantTestOnce({ email, payment });
  return { redirectUrl: PREPN_TESTS_URL };
}
