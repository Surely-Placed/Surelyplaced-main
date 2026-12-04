import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Adds resume_url (Google Drive link of the uploaded resume) to dubai_eligibility_leads. Additive only.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasColumn('dubai_eligibility_leads', 'resume_url')) return;
  await knex.schema.withSchema(DB_SCHEMA).alterTable('dubai_eligibility_leads', (table) => {
    table.string('resume_url', 500).nullable();
  });
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  await knex.schema.withSchema(DB_SCHEMA).alterTable('dubai_eligibility_leads', (table) => {
    table.dropColumn('resume_url');
  });
}
