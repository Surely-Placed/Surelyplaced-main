#!/usr/bin/env node
/**
 * Processes due Affirm fulfillment events, then exits.
 *
 *   npm run affirm:fulfillment                 (process due PENDING / RETRY_PENDING events)
 *   npm run affirm:fulfillment -- --retry <id> (re-queue one FAILED / AWAITING_CONFIGURATION event, then process it)
 *   npm run affirm:fulfillment -- --list FAILED
 */
import db from '../src/db.js';
import { processDueFulfillment, retryFulfillmentEvent, listFulfillmentEvents } from '../src/affirm/fulfillment.js';

const args = process.argv.slice(2);
const flagValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

try {
  let result;
  if (args.includes('--list')) {
    result = await listFulfillmentEvents({ status: flagValue('--list'), pageSize: 100 });
  } else if (args.includes('--retry')) {
    const id = String(flagValue('--retry') || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw Object.assign(new Error('Pass a fulfillment event id'), { code: 'invalid_id' });
    await retryFulfillmentEvent(id, { type: 'SYSTEM', id: 'cli' });
    result = await processDueFulfillment({ ids: [id], limit: 1 });
  } else {
    result = await processDueFulfillment({ limit: Number(process.env.AFFIRM_FULFILLMENT_BATCH) || 25 });
  }
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(JSON.stringify({ error: error.code || 'fulfillment_failed', message: String(error.message).slice(0, 300) }));
  process.exitCode = 1;
} finally {
  await db.destroy();
}
