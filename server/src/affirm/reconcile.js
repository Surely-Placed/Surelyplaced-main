import { affirmConfig } from './config.js';
import { T, raw, SCHEMA, audit, withTx, now, AffirmError } from './repo.js';
import {
  reclaimOperationById,
  recoverAuthorization,
  recoverStaleConfirmation,
  executeCapture,
  executeVoid,
  executeRefund,
  syncTransaction,
} from './payments.js';
import { createFulfillmentEvents } from './fulfillment.js';
import { affirmLog } from './redact.js';

/**
 * Reconciliation. Runs on demand (admin button or `npm run affirm:reconcile`); there is no in-process
 * scheduler. Each step is safe to repeat and to run concurrently with live traffic: every change goes
 * through the same guarded claim/finalize paths as normal requests.
 */

const STALE_CONFIRMATION_MS = 30 * 60_000;
const STALE_IN_FLIGHT_MS = 2 * 60_000;
const ADVISORY_LOCK_KEY = 0x5341_4646; // "SAFF": one reconciliation run at a time across machines.

function errorText(error) {
  return String(error?.message || error).slice(0, 200);
}

export async function expireStaleRecords() {
  const sessions = await T('affirm_checkout_sessions')
    .whereIn('status', ['CREATED', 'CHECKOUT_STARTED'])
    .where('expires_at', '<', now())
    .update({ status: 'EXPIRED', updated_at: now() });
  const invoices = await T('affirm_invoices')
    .where({ status: 'OPEN' })
    .whereNotNull('expires_at')
    .where('expires_at', '<', now())
    .update({ status: 'EXPIRED', updated_at: now() })
    .returning('id');
  if (invoices.length) {
    await withTx(async (trx) => {
      for (const { id } of invoices) await audit(trx, { invoiceId: id, eventType: 'INVOICE_EXPIRED' });
    });
  }
  return { sessions_expired: sessions, invoices_expired: invoices.length };
}

export async function recoverOperations({ limit = 50 } = {}) {
  const staleBefore = new Date(Date.now() - STALE_IN_FLIGHT_MS);
  const due = await T('affirm_transaction_operations')
    .where((w) =>
      w
        .where((u) => u.whereIn('operation_status', ['PENDING', 'UNKNOWN']).whereNotNull('next_retry_at').where('next_retry_at', '<=', now()))
        .orWhere((s) => s.where('operation_status', 'IN_FLIGHT').where('last_attempt_at', '<', staleBefore))
    )
    .orderBy('created_at')
    .limit(limit);
  const results = [];
  for (const candidate of due) {
    const { op, claimed } = await reclaimOperationById(candidate.id);
    if (!claimed) continue;
    try {
      const tx = op.transaction_id ? await T('affirm_transactions').where({ id: op.transaction_id }).first() : null;
      let outcome = 'processed';
      switch (op.operation_type) {
        case 'AUTHORIZE':
          outcome = await recoverAuthorization(op);
          break;
        case 'CAPTURE':
          await executeCapture(tx, op, { type: 'SYSTEM', id: 'reconciliation' });
          break;
        case 'VOID':
          await executeVoid(tx, op, { type: 'SYSTEM', id: 'reconciliation' });
          break;
        case 'REFUND': {
          const refund = await T('affirm_refunds').where({ id: op.refund_id }).first();
          await executeRefund(tx, refund, op, { type: 'SYSTEM', id: 'reconciliation' });
          break;
        }
        default:
          outcome = 'unsupported';
      }
      results.push({ operation_id: op.id, type: op.operation_type, outcome });
    } catch (error) {
      results.push({ operation_id: op.id, type: op.operation_type, outcome: 'error', error: error instanceof AffirmError ? error.code : errorText(error) });
      affirmLog('warn', 'affirm_reconcile_operation_error', { operation_id: op.id, error: errorText(error) });
    }
  }
  return results;
}

export async function recoverStaleConfirmations({ limit = 25 } = {}) {
  const sessions = await T('affirm_checkout_sessions')
    .where({ status: 'CONFIRMATION_RECEIVED' })
    .where('confirmed_at', '<', new Date(Date.now() - STALE_CONFIRMATION_MS))
    .limit(limit);
  const results = [];
  for (const session of sessions) {
    try {
      results.push({ session_id: session.id, outcome: await recoverStaleConfirmation(session) });
    } catch (error) {
      results.push({ session_id: session.id, outcome: 'error', error: errorText(error) });
    }
  }
  return results;
}

/** Compares local transactions with Affirm: captures, voids, expiries, disputes and external refunds. */
export async function syncTransactions({ limit = 100, lookbackDays = 120 } = {}) {
  const since = new Date(Date.now() - lookbackDays * 86_400_000);
  const rows = await T('affirm_transactions')
    .whereNotNull('affirm_transaction_id')
    .whereIn('status', ['AUTHORIZED', 'CAPTURED', 'PARTIALLY_REFUNDED', 'RECONCILIATION_REQUIRED'])
    .where('updated_at', '>', since)
    .whereNotExists(function pendingOps() {
      this.select(raw('1'))
        .from(`${SCHEMA}.affirm_transaction_operations as o`)
        .whereRaw('o.transaction_id = affirm_transactions.id')
        .whereIn('o.operation_status', ['PENDING', 'IN_FLIGHT', 'UNKNOWN']);
    })
    .orderBy('updated_at')
    .limit(limit);
  const results = [];
  for (const tx of rows) {
    try {
      const r = await syncTransaction(tx.id);
      if (r.changed) results.push({ transaction_id: tx.id, ...r });
    } catch (error) {
      results.push({ transaction_id: tx.id, error: error instanceof AffirmError ? error.code : errorText(error) });
    }
  }
  return { checked: rows.length, changed: results };
}

/** Paid invoices must always have their fulfillment events; recreate any that are missing. */
export async function ensureFulfillmentEvents() {
  const rows = await T('affirm_transactions as t')
    .join('affirm_invoices as i', 'i.id', 't.invoice_id')
    .whereIn('t.status', ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REFUND_PENDING'])
    .whereIn('i.status', ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'])
    .whereNotExists(function missing() {
      this.select(raw('1')).from(`${SCHEMA}.affirm_fulfillment_events as f`).whereRaw('f.transaction_id = t.id');
    })
    .select('t.id as transaction_id', 'i.id as invoice_id')
    .limit(100);
  let created = 0;
  for (const row of rows) {
    await withTx(async (trx) => {
      const invoice = await T('affirm_invoices', trx).where({ id: row.invoice_id }).first();
      const tx = await T('affirm_transactions', trx).where({ id: row.transaction_id }).first();
      const inserted = await createFulfillmentEvents(trx, invoice, tx, tx.captured_at);
      created += inserted.length;
      if (inserted.length) await audit(trx, { invoiceId: invoice.id, transactionId: tx.id, eventType: 'FULFILLMENT_EVENTS_RECREATED', metadata: { count: inserted.length } });
    });
  }
  return { created };
}

async function saveCheckpoint(name, result) {
  await raw(
    `INSERT INTO "${SCHEMA}".affirm_reconciliation_checkpoints (name, last_run_at, last_result, updated_at)
     VALUES (?, now(), ?::jsonb, now())
     ON CONFLICT (name) DO UPDATE SET last_run_at = now(), last_result = EXCLUDED.last_result, updated_at = now()`,
    [name, JSON.stringify(result)]
  );
}

/**
 * Full reconciliation pass, serialized by a Postgres advisory lock held on one dedicated
 * connection (released in `finally`; no transaction stays open during Affirm calls).
 */
export async function runReconciliation(options = {}) {
  const cfg = affirmConfig();
  if (!cfg.ready) throw new AffirmError(503, 'affirm_not_ready', 'The Affirm integration is not enabled or not fully configured.');
  const db = (await import('../db.js')).default;
  const conn = await db.client.acquireConnection();
  try {
    const { rows } = await conn.query('SELECT pg_try_advisory_lock($1) AS locked', [ADVISORY_LOCK_KEY]);
    if (!rows[0].locked) return { skipped: 'another_reconciliation_is_running' };
    try {
      const started = Date.now();
      const result = {
        environment: cfg.environment,
        expired: await expireStaleRecords(),
        operations: await recoverOperations(options),
        stale_confirmations: await recoverStaleConfirmations(options),
        transactions: await syncTransactions(options),
        fulfillment: await ensureFulfillmentEvents(),
      };
      result.duration_ms = Date.now() - started;
      await saveCheckpoint('full_reconciliation', result);
      affirmLog('info', 'affirm_reconciliation_completed', { duration_ms: result.duration_ms, operations: result.operations.length, changed: result.transactions.changed.length });
      return result;
    } finally {
      await conn.query('SELECT pg_advisory_unlock($1)', [ADVISORY_LOCK_KEY]);
    }
  } finally {
    await db.client.releaseConnection(conn);
  }
}
