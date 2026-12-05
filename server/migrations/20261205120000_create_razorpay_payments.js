import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Dubai scholarship Razorpay payments. Isolated from payments, payment_events and orders.
 * The scholarship page does not create orders rows, so this table has no order_id.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasTable('razorpay_payments')) return;

  await knex.schema.withSchema(DB_SCHEMA).createTable('razorpay_payments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('lead_id')
      .notNullable()
      .references('id')
      .inTable(`${DB_SCHEMA}.dubai_eligibility_leads`)
      .onDelete('RESTRICT');
    table.string('gateway_order_id', 64).notNullable().unique();
    table.string('gateway_payment_id', 64).nullable().unique();
    table.integer('amount').notNullable();
    table.string('currency', 3).notNullable().defaultTo('INR');
    table.string('status', 32).notNullable().defaultTo('created');
    table.string('last_event', 120).nullable();
    table.jsonb('last_event_payload').nullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());

    table.index(['lead_id']);
    table.index(['status']);
  });
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  await knex.schema.withSchema(DB_SCHEMA).dropTableIfExists('razorpay_payments');
}
