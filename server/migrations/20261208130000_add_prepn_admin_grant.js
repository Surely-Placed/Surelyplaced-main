import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Scholarship → Prepn admin grant. One granted test per captured razorpay_payments row.
 * Additive, nullable columns only. See src/prepn/grant.js for the status values.
 */
const COLUMNS = [
  ['prepn_grant_status', (table) => table.string('prepn_grant_status', 16).nullable()],
  ['prepn_grant_claimed_at', (table) => table.timestamp('prepn_grant_claimed_at', { useTz: true }).nullable()],
  ['prepn_granted_at', (table) => table.timestamp('prepn_granted_at', { useTz: true }).nullable()],
  ['prepn_user_id', (table) => table.string('prepn_user_id', 64).nullable()],
  ['prepn_user_created', (table) => table.boolean('prepn_user_created').nullable()],
  ['prepn_grant_error', (table) => table.string('prepn_grant_error', 120).nullable()],
];

/**
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  for (const [name, add] of COLUMNS) {
    if (await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', name)) continue;
    await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', add);
  }
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  for (const [name] of [...COLUMNS].reverse()) {
    if (!(await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', name))) continue;
    await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => table.dropColumn(name));
  }
}
