import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * /dubai "Check Eligibility" leads, saved at step 1 and updated at step 2. Additive only:
 * creates this one table and touches no existing table.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasTable('dubai_eligibility_leads')) return;

  await knex.schema.withSchema(DB_SCHEMA).createTable('dubai_eligibility_leads', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.smallint('step_completed').notNullable().defaultTo(1);

    // Step 1
    table.string('name', 255).notNullable();
    table.string('email', 255).notNullable();
    table.string('country_code', 8).nullable();
    table.string('phone', 32).nullable();
    table.string('mobile', 20).nullable();

    // Step 2
    table.string('city', 255).nullable();
    table.string('role', 100).nullable();
    table.string('experience', 100).nullable();
    table.string('linkedin_url', 500).nullable();
    table.string('notice_period', 100).nullable();
    table.string('heard_from', 100).nullable();
    table.boolean('contact_consent').nullable();
    table.boolean('fee_ack').nullable();
    table.boolean('sms_consent').nullable();
    table.string('resume_filename', 255).nullable();

    table.string('source', 120).notNullable().defaultTo('/dubai');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());

    table.index(['email']);
    table.index(['created_at']);
  });
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  await knex.schema.withSchema(DB_SCHEMA).dropTableIfExists('dubai_eligibility_leads');
}
