import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * The email the Prepn test was granted to: the customer account email from the success page,
 * else the Dubai lead email. The handoff signs this email in on Prepn, so the session always
 * opens the Prepn user that holds the test. Additive and nullable.
 */
/**
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', 'prepn_email')) return;
  await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => table.string('prepn_email', 255).nullable());
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  if (!(await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', 'prepn_email'))) return;
  await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => table.dropColumn('prepn_email'));
}
