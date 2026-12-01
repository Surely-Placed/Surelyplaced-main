import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Mentor applications from /coach-form. The CV itself is not stored; it is attached to the team email.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  const schema = knex.schema.withSchema(DB_SCHEMA);
  if (await schema.hasTable('mentor_applications')) return;

  await knex.schema.withSchema(DB_SCHEMA).createTable('mentor_applications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name', 255).notNullable();
    table.string('personal_email', 255).notNullable();
    table.string('mobile', 50).notNullable();
    table.boolean('is_currently_working').notNullable();
    table.string('current_role', 255).notNullable();
    table.string('company', 255).notNullable();
    table.integer('years_experience').notNullable();
    table.string('work_email', 255).notNullable();
    table.string('linkedin_url', 500).notNullable();
    table.string('domain_expertise', 500).notNullable();
    table.string('preferred_cohort', 32).nullable();
    table.string('cv_filename', 255).notNullable();
    table.jsonb('metadata').notNullable().defaultTo('{}');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['personal_email']);
    table.index(['created_at']);
  });
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  await knex.schema.withSchema(DB_SCHEMA).dropTableIfExists('mentor_applications');
}
