#!/usr/bin/env node
/**
 * One reconciliation pass against Affirm, then exit. Safe to run repeatedly or from cron; a second
 * concurrent run is skipped via a Postgres advisory lock.
 *
 *   npm run affirm:reconcile
 *   npm run affirm:reconcile -- --transaction <uuid>   (sync a single transaction)
 */
import db from '../src/db.js';
import { runReconciliation } from '../src/affirm/reconcile.js';
import { syncTransaction } from '../src/affirm/payments.js';

const args = process.argv.slice(2);
const txIndex = args.indexOf('--transaction');

try {
  const result =
    txIndex >= 0 ? await syncTransaction(String(args[txIndex + 1] || '')) : await runReconciliation({ limit: Number(process.env.AFFIRM_RECONCILE_LIMIT) || 50 });
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = 0;
} catch (error) {
  console.error(JSON.stringify({ error: error.code || 'reconciliation_failed', message: String(error.message).slice(0, 300) }));
  process.exitCode = 1;
} finally {
  await db.destroy();
}
