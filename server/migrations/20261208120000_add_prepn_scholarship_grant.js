import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Scholarship → Prepn. One login-signup flag per account email, and one granted
 * test per captured scholarship payment. Additive columns only.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (!(await knex.schema.withSchema(DB_SCHEMA).hasColumn('customer_accounts', 'prepn_ensured_at'))) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('customer_accounts', (table) => {
      table.timestamp('prepn_ensured_at', { useTz: true }).nullable();
    });
  }

  if (!(await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', 'prepn_enquiry_uuid'))) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => {
      table.string('prepn_enquiry_uuid', 64).nullable();
    });
  }

  if (!(await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', 'prepn_external_ref'))) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => {
      table.string('prepn_external_ref', 128).nullable();
    });
  }
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasColumn('customer_accounts', 'prepn_ensured_at')) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('customer_accounts', (table) => {
      table.dropColumn('prepn_ensured_at');
    });
  }
  if (await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', 'prepn_enquiry_uuid')) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => {
      table.dropColumn('prepn_enquiry_uuid');
    });
  }
  if (await knex.schema.withSchema(DB_SCHEMA).hasColumn('razorpay_payments', 'prepn_external_ref')) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('razorpay_payments', (table) => {
      table.dropColumn('prepn_external_ref');
    });
  }
}
