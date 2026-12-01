import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Book A Call becomes a callback request: the customer picks a call window instead of an exact time.
 * Additive only: existing rows keep their preferred_datetime.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  const schema = knex.schema.withSchema(DB_SCHEMA);
  if (!(await schema.hasTable('booked_calls'))) return;

  const hasWindow = await knex.schema.withSchema(DB_SCHEMA).hasColumn('booked_calls', 'preferred_call_window');
  const hasKey = await knex.schema.withSchema(DB_SCHEMA).hasColumn('booked_calls', 'idempotency_key');

  if (!hasWindow || !hasKey) {
    await knex.schema.withSchema(DB_SCHEMA).alterTable('booked_calls', (table) => {
      if (!hasWindow) table.string('preferred_call_window', 32).nullable();
      if (!hasKey) {
        table.string('idempotency_key', 128).nullable();
        table.unique(['idempotency_key']);
      }
    });
  }

  await knex.raw('ALTER TABLE ??.?? ALTER COLUMN ?? DROP NOT NULL', [
    DB_SCHEMA,
    'booked_calls',
    'preferred_datetime',
  ]);
}

/**
 * preferred_datetime stays nullable on rollback: callback rows have no exact time.
 *
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  const schema = knex.schema.withSchema(DB_SCHEMA);
  if (!(await schema.hasTable('booked_calls'))) return;
  if (!(await knex.schema.withSchema(DB_SCHEMA).hasColumn('booked_calls', 'preferred_call_window'))) return;

  await knex.schema.withSchema(DB_SCHEMA).alterTable('booked_calls', (table) => {
    table.dropColumn('preferred_call_window');
  });
}
