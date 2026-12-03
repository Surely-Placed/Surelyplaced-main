import { DB_SCHEMA } from '../src/db-schema.js';

/**
 * Affirm Direct API persistence. Additive only: every object created here is prefixed `affirm_`
 * and nothing outside the Affirm tables is touched. Foreign keys never cascade deletes, so
 * financial records cannot disappear with a parent row.
 */

const STATUS = {
  purpose: ['CAREER_SERVICES_INVOICE', 'ASSESSMENT', 'MOCK_INTERVIEW', 'MENTORSHIP', 'PLACEMENT_PROGRAM', 'CUSTOM_SERVICE'],
  fulfillment: [
    'ACKNOWLEDGEMENT_EMAIL',
    'ASSESSMENT_LINK',
    'MOCK_INTERVIEW_LINK',
    'MENTORSHIP_ONBOARDING',
    'CAREER_SERVICES_CONFIRMATION',
    'CUSTOM',
    'NONE',
  ],
  invoice: ['OPEN', 'PAYMENT_PENDING', 'PAID', 'CANCELLED', 'EXPIRED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REVIEW_REQUIRED'],
  session: [
    'CREATED',
    'CHECKOUT_STARTED',
    'CONFIRMATION_RECEIVED',
    'AUTHORIZATION_PENDING',
    'COMPLETED',
    'CANCELLED',
    'FAILED',
    'EXPIRED',
  ],
  transaction: [
    'AUTHORIZATION_PENDING',
    'AUTHORIZED',
    'CAPTURE_PENDING',
    'CAPTURED',
    'VOID_PENDING',
    'VOIDED',
    'REFUND_PENDING',
    'PARTIALLY_REFUNDED',
    'REFUNDED',
    'FAILED',
    'EXPIRED',
    'RECONCILIATION_REQUIRED',
  ],
  operationType: ['AUTHORIZE', 'CAPTURE', 'VOID', 'REFUND', 'RECONCILE', 'UPDATE'],
  operation: ['PENDING', 'IN_FLIGHT', 'SUCCEEDED', 'FAILED', 'UNKNOWN', 'CANCELLED'],
  refund: ['PENDING', 'SUCCEEDED', 'FAILED', 'UNKNOWN'],
  fulfillmentStatus: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'RETRY_PENDING', 'AWAITING_CONFIGURATION', 'CANCELLED'],
  actor: ['SYSTEM', 'ADMIN', 'CUSTOMER', 'PROVIDER'],
};

const list = (values) => values.map((v) => `'${v}'`).join(', ');

export function buildUpSql(s) {
  const t = (name) => `"${s}".${name}`;
  return [
    `CREATE SEQUENCE ${t('affirm_invoice_number_seq')} START 1001`,

    `CREATE TABLE ${t('affirm_products')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      slug varchar(80) NOT NULL,
      name varchar(160) NOT NULL,
      description varchar(2000) NOT NULL DEFAULT '',
      payment_purpose varchar(40) NOT NULL,
      amount_cents integer NOT NULL,
      currency char(3) NOT NULL DEFAULT 'USD',
      is_active boolean NOT NULL DEFAULT false,
      public_checkout_enabled boolean NOT NULL DEFAULT false,
      fulfillment_type varchar(40) NOT NULL DEFAULT 'ACKNOWLEDGEMENT_EMAIL',
      fulfillment_config jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_by varchar(255),
      updated_by varchar(255),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT affirm_products_slug_unique UNIQUE (slug),
      CONSTRAINT affirm_products_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
      CONSTRAINT affirm_products_purpose_check CHECK (payment_purpose IN (${list(STATUS.purpose)})),
      CONSTRAINT affirm_products_amount_check CHECK (amount_cents > 0),
      CONSTRAINT affirm_products_currency_check CHECK (currency = 'USD'),
      CONSTRAINT affirm_products_fulfillment_check CHECK (fulfillment_type IN (${list(STATUS.fulfillment)}))
    )`,

    `CREATE TABLE ${t('affirm_invoices')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_number varchar(32) NOT NULL DEFAULT ('SPAF-' || lpad(nextval('"${s}".affirm_invoice_number_seq')::text, 6, '0')),
      product_id uuid REFERENCES ${t('affirm_products')}(id) ON DELETE RESTRICT,
      source varchar(20) NOT NULL,
      payment_purpose varchar(40) NOT NULL,
      environment varchar(12) NOT NULL,
      candidate_name varchar(160) NOT NULL,
      candidate_email varchar(255) NOT NULL,
      candidate_phone varchar(20),
      billing_details jsonb,
      service_name varchar(160) NOT NULL,
      service_description varchar(2000) NOT NULL DEFAULT '',
      amount_cents integer NOT NULL,
      currency char(3) NOT NULL DEFAULT 'USD',
      status varchar(24) NOT NULL DEFAULT 'OPEN',
      fulfillment_type varchar(40) NOT NULL,
      fulfillment_config jsonb NOT NULL DEFAULT '{}'::jsonb,
      terms_accepted_at timestamptz,
      request_idempotency_key varchar(160),
      request_fingerprint varchar(64),
      created_by varchar(255),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz,
      paid_at timestamptz,
      cancelled_at timestamptz,
      CONSTRAINT affirm_invoices_invoice_number_unique UNIQUE (invoice_number),
      CONSTRAINT affirm_invoices_request_idempotency_key_unique UNIQUE (request_idempotency_key),
      CONSTRAINT affirm_invoices_source_check CHECK (source IN ('PUBLIC_CHECKOUT', 'ADMIN_GENERATED')),
      CONSTRAINT affirm_invoices_purpose_check CHECK (payment_purpose IN (${list(STATUS.purpose)})),
      CONSTRAINT affirm_invoices_environment_check CHECK (environment IN ('sandbox', 'production')),
      CONSTRAINT affirm_invoices_amount_check CHECK (amount_cents > 0),
      CONSTRAINT affirm_invoices_currency_check CHECK (currency = 'USD'),
      CONSTRAINT affirm_invoices_status_check CHECK (status IN (${list(STATUS.invoice)})),
      CONSTRAINT affirm_invoices_fulfillment_check CHECK (fulfillment_type IN (${list(STATUS.fulfillment)})),
      CONSTRAINT affirm_invoices_paid_at_check CHECK (status NOT IN ('PAID', 'PARTIALLY_REFUNDED', 'REFUNDED') OR paid_at IS NOT NULL)
    )`,
    `CREATE INDEX affirm_invoices_status_idx ON ${t('affirm_invoices')} (status)`,
    `CREATE INDEX affirm_invoices_candidate_email_idx ON ${t('affirm_invoices')} (lower(candidate_email))`,
    `CREATE INDEX affirm_invoices_created_at_idx ON ${t('affirm_invoices')} (created_at DESC)`,
    `CREATE INDEX affirm_invoices_product_id_idx ON ${t('affirm_invoices')} (product_id)`,

    `CREATE TABLE ${t('affirm_payment_links')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id uuid NOT NULL REFERENCES ${t('affirm_invoices')}(id) ON DELETE RESTRICT,
      token_hash char(64) NOT NULL,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_by varchar(255),
      created_at timestamptz NOT NULL DEFAULT now(),
      last_accessed_at timestamptz,
      CONSTRAINT affirm_payment_links_token_hash_unique UNIQUE (token_hash)
    )`,
    `CREATE INDEX affirm_payment_links_invoice_id_idx ON ${t('affirm_payment_links')} (invoice_id)`,

    `CREATE TABLE ${t('affirm_checkout_sessions')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id uuid NOT NULL REFERENCES ${t('affirm_invoices')}(id) ON DELETE RESTRICT,
      merchant_order_id varchar(64) NOT NULL,
      checkout_correlation_token_hash char(64) NOT NULL,
      affirm_checkout_id varchar(64),
      checkout_token_hash char(64),
      status varchar(24) NOT NULL DEFAULT 'CREATED',
      environment varchar(12) NOT NULL,
      amount_cents integer NOT NULL,
      currency char(3) NOT NULL DEFAULT 'USD',
      failure_code varchar(64),
      expires_at timestamptz NOT NULL,
      confirmed_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT affirm_checkout_sessions_merchant_order_id_unique UNIQUE (merchant_order_id),
      CONSTRAINT affirm_checkout_sessions_correlation_unique UNIQUE (checkout_correlation_token_hash),
      CONSTRAINT affirm_checkout_sessions_checkout_token_hash_unique UNIQUE (checkout_token_hash),
      CONSTRAINT affirm_checkout_sessions_status_check CHECK (status IN (${list(STATUS.session)})),
      CONSTRAINT affirm_checkout_sessions_environment_check CHECK (environment IN ('sandbox', 'production')),
      CONSTRAINT affirm_checkout_sessions_amount_check CHECK (amount_cents > 0),
      CONSTRAINT affirm_checkout_sessions_currency_check CHECK (currency = 'USD')
    )`,
    `CREATE INDEX affirm_checkout_sessions_invoice_id_idx ON ${t('affirm_checkout_sessions')} (invoice_id)`,
    `CREATE INDEX affirm_checkout_sessions_status_idx ON ${t('affirm_checkout_sessions')} (status)`,
    `CREATE UNIQUE INDEX affirm_checkout_sessions_one_confirming_per_invoice
       ON ${t('affirm_checkout_sessions')} (invoice_id)
       WHERE status IN ('CONFIRMATION_RECEIVED', 'AUTHORIZATION_PENDING')`,

    `CREATE TABLE ${t('affirm_transactions')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id uuid NOT NULL REFERENCES ${t('affirm_invoices')}(id) ON DELETE RESTRICT,
      checkout_session_id uuid NOT NULL REFERENCES ${t('affirm_checkout_sessions')}(id) ON DELETE RESTRICT,
      merchant_order_id varchar(64) NOT NULL,
      affirm_transaction_id varchar(64),
      affirm_checkout_id varchar(64),
      environment varchar(12) NOT NULL,
      amount_cents integer NOT NULL,
      currency char(3) NOT NULL DEFAULT 'USD',
      status varchar(32) NOT NULL DEFAULT 'AUTHORIZATION_PENDING',
      provider_status varchar(32),
      amount_captured_cents integer NOT NULL DEFAULT 0,
      amount_refunded_cents integer NOT NULL DEFAULT 0,
      authorization_expires_at timestamptz,
      authorized_at timestamptz,
      captured_at timestamptz,
      voided_at timestamptz,
      failure_code varchar(64),
      failure_message varchar(300),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT affirm_transactions_checkout_session_id_unique UNIQUE (checkout_session_id),
      CONSTRAINT affirm_transactions_merchant_order_id_unique UNIQUE (merchant_order_id),
      CONSTRAINT affirm_transactions_affirm_transaction_id_unique UNIQUE (affirm_transaction_id),
      CONSTRAINT affirm_transactions_status_check CHECK (status IN (${list(STATUS.transaction)})),
      CONSTRAINT affirm_transactions_environment_check CHECK (environment IN ('sandbox', 'production')),
      CONSTRAINT affirm_transactions_amount_check CHECK (amount_cents > 0),
      CONSTRAINT affirm_transactions_currency_check CHECK (currency = 'USD'),
      CONSTRAINT affirm_transactions_captured_check CHECK (amount_captured_cents >= 0 AND amount_captured_cents <= amount_cents),
      CONSTRAINT affirm_transactions_refunded_check CHECK (amount_refunded_cents >= 0 AND amount_refunded_cents <= amount_captured_cents)
    )`,
    `CREATE INDEX affirm_transactions_invoice_id_idx ON ${t('affirm_transactions')} (invoice_id)`,
    `CREATE INDEX affirm_transactions_status_idx ON ${t('affirm_transactions')} (status)`,
    `CREATE UNIQUE INDEX affirm_transactions_one_live_per_invoice
       ON ${t('affirm_transactions')} (invoice_id)
       WHERE status NOT IN ('VOIDED', 'FAILED', 'EXPIRED')`,

    `CREATE TABLE ${t('affirm_refunds')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      transaction_id uuid NOT NULL REFERENCES ${t('affirm_transactions')}(id) ON DELETE RESTRICT,
      affirm_refund_reference varchar(64),
      amount_cents integer NOT NULL,
      currency char(3) NOT NULL DEFAULT 'USD',
      reason varchar(500) NOT NULL DEFAULT '',
      status varchar(16) NOT NULL DEFAULT 'PENDING',
      idempotency_key varchar(160) NOT NULL,
      initiated_by varchar(255),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      completed_at timestamptz,
      CONSTRAINT affirm_refunds_idempotency_key_unique UNIQUE (idempotency_key),
      CONSTRAINT affirm_refunds_amount_check CHECK (amount_cents > 0),
      CONSTRAINT affirm_refunds_currency_check CHECK (currency = 'USD'),
      CONSTRAINT affirm_refunds_status_check CHECK (status IN (${list(STATUS.refund)}))
    )`,
    `CREATE INDEX affirm_refunds_transaction_id_idx ON ${t('affirm_refunds')} (transaction_id)`,

    `CREATE TABLE ${t('affirm_transaction_operations')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      transaction_id uuid REFERENCES ${t('affirm_transactions')}(id) ON DELETE RESTRICT,
      checkout_session_id uuid REFERENCES ${t('affirm_checkout_sessions')}(id) ON DELETE RESTRICT,
      refund_id uuid REFERENCES ${t('affirm_refunds')}(id) ON DELETE RESTRICT,
      operation_type varchar(16) NOT NULL,
      idempotency_key varchar(160) NOT NULL,
      merchant_reference varchar(128),
      operation_status varchar(16) NOT NULL DEFAULT 'PENDING',
      amount_cents integer,
      attempt_count integer NOT NULL DEFAULT 0,
      next_retry_at timestamptz,
      last_attempt_at timestamptz,
      initiated_by varchar(255),
      error_code varchar(64),
      error_message varchar(300),
      sanitized_provider_response jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      completed_at timestamptz,
      CONSTRAINT affirm_transaction_operations_idempotency_key_unique UNIQUE (idempotency_key),
      CONSTRAINT affirm_transaction_operations_type_check CHECK (operation_type IN (${list(STATUS.operationType)})),
      CONSTRAINT affirm_transaction_operations_status_check CHECK (operation_status IN (${list(STATUS.operation)})),
      CONSTRAINT affirm_transaction_operations_target_check CHECK (transaction_id IS NOT NULL OR checkout_session_id IS NOT NULL),
      CONSTRAINT affirm_transaction_operations_amount_check CHECK (amount_cents IS NULL OR amount_cents > 0)
    )`,
    `CREATE INDEX affirm_transaction_operations_transaction_id_idx ON ${t('affirm_transaction_operations')} (transaction_id)`,
    `CREATE INDEX affirm_transaction_operations_pending_idx ON ${t('affirm_transaction_operations')} (operation_status, next_retry_at)
       WHERE operation_status IN ('PENDING', 'IN_FLIGHT', 'UNKNOWN')`,

    `CREATE TABLE ${t('affirm_audit_events')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id uuid REFERENCES ${t('affirm_invoices')}(id) ON DELETE RESTRICT,
      transaction_id uuid REFERENCES ${t('affirm_transactions')}(id) ON DELETE RESTRICT,
      event_type varchar(64) NOT NULL,
      actor_type varchar(16) NOT NULL,
      actor_id varchar(255),
      sanitized_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT affirm_audit_events_actor_check CHECK (actor_type IN (${list(STATUS.actor)}))
    )`,
    `CREATE INDEX affirm_audit_events_invoice_id_idx ON ${t('affirm_audit_events')} (invoice_id, created_at)`,
    `CREATE INDEX affirm_audit_events_transaction_id_idx ON ${t('affirm_audit_events')} (transaction_id)`,

    `CREATE TABLE ${t('affirm_fulfillment_events')} (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id uuid NOT NULL REFERENCES ${t('affirm_invoices')}(id) ON DELETE RESTRICT,
      transaction_id uuid NOT NULL REFERENCES ${t('affirm_transactions')}(id) ON DELETE RESTRICT,
      event_type varchar(64) NOT NULL,
      fulfillment_type varchar(40) NOT NULL,
      payload jsonb NOT NULL,
      status varchar(24) NOT NULL DEFAULT 'PENDING',
      idempotency_key varchar(200) NOT NULL,
      attempt_count integer NOT NULL DEFAULT 0,
      next_retry_at timestamptz,
      locked_until timestamptz,
      last_error varchar(500),
      result jsonb,
      processed_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT affirm_fulfillment_events_idempotency_key_unique UNIQUE (idempotency_key),
      CONSTRAINT affirm_fulfillment_events_type_check CHECK (fulfillment_type IN (${list(STATUS.fulfillment)})),
      CONSTRAINT affirm_fulfillment_events_status_check CHECK (status IN (${list(STATUS.fulfillmentStatus)}))
    )`,
    `CREATE INDEX affirm_fulfillment_events_invoice_id_idx ON ${t('affirm_fulfillment_events')} (invoice_id)`,
    `CREATE INDEX affirm_fulfillment_events_due_idx ON ${t('affirm_fulfillment_events')} (status, next_retry_at)`,

    `CREATE TABLE ${t('affirm_reconciliation_checkpoints')} (
      name varchar(64) PRIMARY KEY,
      cursor jsonb NOT NULL DEFAULT '{}'::jsonb,
      last_run_at timestamptz,
      last_result jsonb,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`,
  ];
}

export const AFFIRM_TABLES = [
  'affirm_reconciliation_checkpoints',
  'affirm_fulfillment_events',
  'affirm_audit_events',
  'affirm_transaction_operations',
  'affirm_refunds',
  'affirm_transactions',
  'affirm_checkout_sessions',
  'affirm_payment_links',
  'affirm_invoices',
  'affirm_products',
];

/** @param {import('knex').Knex} knex */
export async function up(knex) {
  if (await knex.schema.withSchema(DB_SCHEMA).hasTable('affirm_invoices')) return;
  for (const statement of buildUpSql(DB_SCHEMA)) {
    await knex.raw(statement);
  }
}

/**
 * Refuses to drop anything once an invoice or transaction exists, so a rollback can never delete
 * real Affirm customer or financial records. Disable the integration with AFFIRM_ENABLED=false instead.
 *
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  if (!(await knex.schema.withSchema(DB_SCHEMA).hasTable('affirm_invoices'))) return;
  for (const name of ['affirm_invoices', 'affirm_transactions']) {
    const [{ count }] = await knex.withSchema(DB_SCHEMA).from(name).count({ count: '*' });
    if (Number(count) > 0) {
      throw new Error(
        `Refusing to roll back the Affirm tables: ${name} has ${count} record(s). Set AFFIRM_ENABLED=false to disable the integration instead.`
      );
    }
  }
  for (const name of AFFIRM_TABLES) {
    await knex.raw(`DROP TABLE IF EXISTS "${DB_SCHEMA}".${name}`);
  }
  await knex.raw(`DROP SEQUENCE IF EXISTS "${DB_SCHEMA}".affirm_invoice_number_seq`);
}
