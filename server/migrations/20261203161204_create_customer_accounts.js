import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Password accounts for programme customers. Additive only: the customers table is untouched.
 * `programme` and `source` are plain strings so a new programme does not need a migration.
 * city, role and experience mirror the profile fields the Dubai application already collects
 * (stored on the application, not as columns on customers).
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasTable('customer_accounts')) return;

  await knex.schema.withSchema(DB_SCHEMA).createTable('customer_accounts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('customer_id')
      .nullable()
      .references('id')
      .inTable(`${DB_SCHEMA}.customers`)
      .onDelete('SET NULL');

    table.string('full_name', 255).notNullable();
    table.string('email', 320).notNullable();
    table.string('phone', 50).notNullable();
    table.string('password_hash', 255).notNullable();

    table.string('programme', 64).notNullable();
    table.string('source', 120).notNullable();
    table.boolean('email_verified').notNullable().defaultTo(false);
    table.timestamp('last_login_at', { useTz: true }).nullable();

    table.string('city', 255).nullable();
    table.string('role', 255).nullable();
    table.string('experience', 255).nullable();

    table.timestamps(true, true);

    table.unique(['email']);
    table.index(['customer_id']);
  });
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  await knex.schema.withSchema(DB_SCHEMA).dropTableIfExists('customer_accounts');
}
