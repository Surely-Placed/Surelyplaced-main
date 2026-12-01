import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Mentorship applications from /coach-form. Additive only.
 * The resume file is not stored here (no object storage is configured); it is attached to the
 * notification email, and only its metadata is kept. cv_storage_key stays null until storage exists.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasTable('mentor_applications')) return;

  await knex.schema.withSchema(DB_SCHEMA).createTable('mentor_applications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('idempotency_key', 128).notNullable().unique();
    table.string('request_fingerprint', 64).notNullable();

    table.string('name', 255).notNullable();
    table.string('personal_email', 255).notNullable();
    table.string('mobile', 20).notNullable();

    table.boolean('is_currently_working').notNullable();
    table.string('current_role', 255).notNullable();
    table.string('company', 255).notNullable();
    table.smallint('years_experience').notNullable();
    table.string('work_email', 255).notNullable();
    table.string('linkedin_url', 500).notNullable();
    table.string('domain_expertise', 500).notNullable();
    table.string('preferred_cohort', 32).nullable();

    table.string('cv_filename', 160).notNullable();
    table.string('cv_mime_type', 100).notNullable();
    table.integer('cv_size_bytes').notNullable();
    table.string('cv_sha256', 64).notNullable();
    table.string('cv_storage_key', 500).nullable();

    table.string('email_status', 16).notNullable().defaultTo('pending');
    table.smallint('email_attempts').notNullable().defaultTo(0);
    table.timestamp('email_last_attempt_at', { useTz: true }).nullable();
    table.timestamp('email_sent_at', { useTz: true }).nullable();
    table.string('email_message_id', 255).nullable();
    table.string('email_error', 300).nullable();

    table.string('source', 120).notNullable().defaultTo('/coach-form');
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());

    table.index(['personal_email']);
    table.index(['created_at']);
    table.index(['email_status']);
  });

  await knex.raw(
    `ALTER TABLE ??.mentor_applications
       ADD CONSTRAINT mentor_applications_email_status_check
         CHECK (email_status IN ('pending', 'sending', 'sent', 'failed')),
       ADD CONSTRAINT mentor_applications_years_experience_check
         CHECK (years_experience BETWEEN 0 AND 99),
       ADD CONSTRAINT mentor_applications_cv_size_check
         CHECK (cv_size_bytes > 0 AND cv_size_bytes <= 10485760)`,
    [DB_SCHEMA]
  );
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  await knex.schema.withSchema(DB_SCHEMA).dropTableIfExists('mentor_applications');
}
