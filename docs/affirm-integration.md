# Affirm direct API integration

Surely Placed accepts Affirm "pay over time" financing for career services through Affirm's direct API (Affirm.js checkout plus the server-side Transactions API). The integration runs inside the existing payments API (`server/`) and the Next.js site (`surely-placed-fe/`). It shares no tables, routes or code paths with PayPal, enrollments, webinars, mentorship, resume ATS or Book A Call.

- Backend: `server/src/affirm/*`, `server/src/routes/affirm.js`, `server/src/routes/adminAffirm.js`
- Database: `affirm_*` tables only (migration `server/migrations/20261203000001_create_affirm_tables.js`)
- Frontend: `/pay/affirm/*` pages (`src/app/(pay)`), `src/components/affirm/*`, `src/lib/affirm/*`
- Admin: **Affirm payments** in the existing ops dashboard (`/sp-webinar-ops/affirm`)
- API reference: [`affirm-openapi.yaml`](./affirm-openapi.yaml)

## 1. Flows

Both flows end in the same checkout session → transaction → invoice lifecycle.

**Flow A, public guest checkout.** The customer opens `/pay/affirm/service/<slug>` for a configured product, enters name, email, optional US mobile number and accepts the terms. No login or account is needed. The backend creates a `PUBLIC_CHECKOUT` invoice that snapshots the product's name, description, price and fulfillment settings, then returns an Affirm checkout object built from that snapshot.

**Flow B, admin invoice.** An admin creates an invoice in the ops dashboard (candidate, service, amount, purpose, fulfillment). The backend issues a single-use-per-invoice payment link `/pay/affirm/invoice/<token>`. The raw token is shown once; only its SHA-256 hash is stored. Issuing a new link revokes earlier ones.

**Checkout and confirmation (both flows).**

1. The browser calls `POST /api/affirm/products/:slug/checkout` or `POST /api/affirm/invoices/:token/checkout`. The response contains the checkout object (amounts from the database only), the public API key and the official Affirm.js URL.
2. The page loads Affirm.js (only the two official CDN URLs are accepted) and opens checkout in **modal** mode.
3. On success Affirm.js returns a `checkout_token`, which the browser sends with the opaque `session_ref` to `POST /api/affirm/checkout/confirm`.
4. The backend reads the checkout from Affirm (`GET /api/v2/checkout/{token}`) and verifies total, currency and order ID against the session. It then authorizes (`POST /api/v1/transactions`) and verifies the authorized amount again.
5. **Manual capture (default):** the invoice stays `PAYMENT_PENDING`, the customer sees "Affirm approved your purchase", and an admin captures later. **Automatic capture:** the backend captures immediately after authorization.
6. The invoice becomes `PAID` **only** after Affirm confirms a capture. The fulfillment events are inserted in the same database transaction.

A redirect fallback exists too: `user_confirmation_url` points at `POST /api/affirm/checkout/confirm/redirect?ref=…`, which runs the same confirmation and answers 303 to `/pay/affirm/confirmation`.

If the customer closes Affirm, the session is cancelled and they land on `/pay/affirm/cancelled`. Public invoices reopen so the customer can try again.

## 2. Source of truth for money

- Prices live in `affirm_products.amount_cents` and are copied into each invoice. Admin invoices carry their own amount.
- The browser never sends an amount. Requests containing `amount`, `amount_cents`, `total`, `price`, `currency` and similar fields are rejected with 400. Sensitive fields (card numbers, SSN, passwords, OTP) are also rejected.
- Before authorization, the backend compares Affirm's recorded checkout total with the session amount. After authorization, it checks Affirm's authorized amount. On any mismatch nothing is captured: the authorization is voided and the invoice is flagged.
- USD only. Limits come from `AFFIRM_MIN_AMOUNT_CENTS` (default $50) and `AFFIRM_MAX_AMOUNT_CENTS` (default $30,000).
- No product exists until an admin creates one. A product is purchasable only when `is_active`, its own `public_checkout_enabled` and the global `AFFIRM_PUBLIC_CHECKOUT_ENABLED` are all true.

## 3. State machines

Each machine is defined in `server/src/affirm/states.js`. Every update is guarded with `WHERE status IN (allowed sources)`.

| Machine | States |
| --- | --- |
| Invoice | OPEN, PAYMENT_PENDING, PAID, PARTIALLY_REFUNDED, REFUNDED, CANCELLED, EXPIRED, REVIEW_REQUIRED |
| Checkout session | CREATED, CHECKOUT_STARTED, CONFIRMATION_RECEIVED, AUTHORIZATION_PENDING, COMPLETED, CANCELLED, FAILED, EXPIRED |
| Transaction | AUTHORIZATION_PENDING, AUTHORIZED, CAPTURE_PENDING, CAPTURED, VOID_PENDING, VOIDED, REFUND_PENDING, PARTIALLY_REFUNDED, REFUNDED, FAILED, EXPIRED, RECONCILIATION_REQUIRED |
| Operation | PENDING, IN_FLIGHT, SUCCEEDED, FAILED, UNKNOWN |
| Fulfillment event | PENDING, PROCESSING, RETRY_PENDING, COMPLETED, FAILED, AWAITING_CONFIGURATION, CANCELLED |

The customer-facing status (`PAID`, `AWAITING_CAPTURE`, `PROCESSING`, `VERIFICATION_REQUIRED`, `CHECKOUT_CANCELLED`, `FAILED`, `UNPAID`, `REFUNDED`, `CANCELLED`, `EXPIRED`) is derived on the server from these states and never from URL parameters.

Database guarantees:

- One live transaction per invoice (partial unique index).
- One confirming session per invoice.
- Unique Affirm transaction ID, merchant order ID, checkout-token hash and idempotency keys.
- Captured and refunded amounts are bounded by CHECK constraints.

## 4. Idempotency, concurrency and recovery

Every Affirm call (authorize, capture, void, refund) goes through **claim → execute → finalize**:

1. **Claim:** in a short transaction, lock the invoice (always in the order invoice → session → transaction, using `FOR NO KEY UPDATE`), check the state, and insert an `affirm_transaction_operations` row with a deterministic idempotency key, for example `capture:<transaction id>`.
2. **Execute:** call Affirm with that `Idempotency-Key`, with **no database transaction open**.
3. **Finalize:** in a new transaction, re-lock, verify the response (amounts, IDs), and apply the state change, audit event and fulfillment events.

The rules:

- **No blind retries.** Timeouts, connection resets and 5xx responses mark the operation `UNKNOWN`; they never trigger a fresh request. Recovery first reads Affirm's state (`GET /transactions/{id}`, or `list` by order ID for authorizations). Only if the operation is confirmed not applied does it retry **with the same key**. A new key is never minted because a request timed out.
- `409 processing` and `403 idempotency key already used` are treated as "outcome pending" and resolved by reading state.
- Repeated confirmations with the same checkout token are replayed. A second, different token for a confirmed session is rejected.
- Refunds need a client-supplied `Idempotency-Key` header. Partial and multiple refunds are supported up to the captured amount; the admin UI keeps the same key when a refund is retried.
- Stale `IN_FLIGHT` operations (older than 2 minutes, e.g. after a crash) are reclaimed by reconciliation. Authorizations still unresolved after 30 minutes mark the invoice `REVIEW_REQUIRED`.

## 5. Reconciliation (no in-process scheduler)

`runReconciliation()` takes a Postgres advisory lock, so only one runs at a time even across machines. It then:

1. expires stale sessions, links and invoices;
2. recovers `PENDING`, `IN_FLIGHT` and `UNKNOWN` operations;
3. recovers stale confirmations;
4. syncs recent and open transactions with Affirm, detecting captures, refunds and voids made in the Affirm dashboard, authorization expiry and disputes;
5. recreates missing fulfillment events for paid invoices.

How to run it:

- Admin dashboard: **Reconcile with Affirm** (`POST /api/admin/affirm/reconcile`), and **Sync** on a transaction.
- CLI: `npm run affirm:reconcile`, or `npm run affirm:reconcile -- --transaction <uuid>`.
- Scheduling is left to the operator. Suggested: run the CLI every 15 minutes, e.g. a Fly scheduled machine running `node scripts/affirm-reconcile.js`. Concurrent runs are safe because of the advisory lock.

**Webhooks:** Affirm webhooks are not self-serve and must be enabled by Affirm for the merchant, so none are implemented. No event names or signature schemes are assumed. Reconciliation covers the same ground.

## 6. Fulfillment

When a capture is verified, the `PAID` update inserts `AFFIRM_PAYMENT_CAPTURED` events in the same transaction: always an `ACKNOWLEDGEMENT_EMAIL`, plus the configured action. After commit, the events are dispatched in-process (best effort), and the CLI or admin can process anything left.

- Workers claim events with `FOR UPDATE SKIP LOCKED` and a 5-minute lease.
- Retryable SMTP failures go to `RETRY_PENDING` with a backoff of 1, 5, 30, 120 and 720 minutes. A `PROCESSING` event whose worker died becomes `FAILED` rather than re-sent, because delivery is ambiguous; an admin can retry it deliberately.
- **Acknowledgement email:** sent from `AFFIRM_EMAIL_FROM` through the existing contact SMTP transport. No global mail settings change. In sandbox, every message goes **only** to `AFFIRM_SANDBOX_EMAIL_RECIPIENT` with an `[Affirm sandbox]` subject prefix. With no recipient configured, nothing is sent.
- **Assessment links:** no provider is contracted, so `ASSESSMENT_LINK` events wait in `AWAITING_CONFIGURATION` with reason `assessment_provider_not_configured`. No link is generated or claimed as delivered. A provider can be registered in `assessmentProviders` later.
- Requires `AFFIRM_FULFILLMENT_ENABLED=true` and `AFFIRM_ACKNOWLEDGEMENT_EMAIL_ENABLED=true`.

## 7. Security

- The private key exists only on the server (Basic auth to Affirm) and is never logged. Logs redact `Authorization`, checkout tokens, payment-link tokens and emails (`redact.js`).
- The frontend receives only the public key, at runtime, from the backend. A unit test fails if any frontend source references a private Affirm key or a `NEXT_PUBLIC_AFFIRM*` variable.
- Raw checkout tokens and payment-link tokens are never stored, only SHA-256 hashes. Session references are 256-bit random values.
- The public routes are not a proxy. Each one does one fixed thing, validates input strictly, and is rate-limited (checkout 10/min, confirm 20/min, reads 60/min per IP).
- `/pay/*` pages use their own root layout with **no analytics or tag managers**, and send `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`. `/pay/` is disallowed in `robots.txt`.
- The CSP adds only `https://cdn1.affirm.com` and `https://cdn1-sandbox.affirm.com` (scripts) and `https://*.affirm.com` (connect, frame). Re-check this in the browser console during live sandbox testing; Affirm's modal may need additional Affirm-owned origins.
- **Admin:** `/api/admin/affirm` reuses the existing webinar-ops bearer token (`requireAdmin`). It also **fails closed** with 503 `admin_auth_not_hardened` while `WEBINAR_ADMIN_TOKEN_SECRET` is the source default or shorter than 32 characters, or `WEBINAR_ADMIN_PASSWORD` is the default or shorter than 12. Every admin action is written to `affirm_audit_events`.
- The app never collects Affirm passwords, OTPs, SSNs or card data; Affirm handles all of that in its own window.

## 8. Configuration

All variables are listed with safe defaults in `server/.env.example` (Affirm block). The important ones:

| Variable | Default | Notes |
| --- | --- | --- |
| `AFFIRM_ENABLED` | false | Master switch. Off means 404 on public routes (except `/config`) and 503 on admin mutations |
| `AFFIRM_ENV` | sandbox | `production` also needs `AFFIRM_PRODUCTION_ENABLED=true` |
| `AFFIRM_SANDBOX_PUBLIC_API_KEY` / `_PRIVATE_API_KEY` | none | Fly secrets, never committed |
| `AFFIRM_PRODUCTION_PUBLIC_API_KEY` / `_PRIVATE_API_KEY` | none | Must differ from the sandbox keys |
| `AFFIRM_SITE_URL`, `AFFIRM_API_PUBLIC_URL` | `SITE_URL` / none | HTTPS required in production; `AFFIRM_API_PUBLIC_URL` is required in production |
| `AFFIRM_CAPTURE_MODE` | manual | `automatic` in production also needs `AFFIRM_PRODUCTION_AUTO_CAPTURE_APPROVED=true` |
| `AFFIRM_PUBLIC_CHECKOUT_ENABLED` | false | Global gate for product pages |
| `AFFIRM_INVOICE_CHECKOUT_ENABLED` | true in sandbox, false in production | Gate for invoice links |
| `AFFIRM_FULFILLMENT_ENABLED`, `AFFIRM_ACKNOWLEDGEMENT_EMAIL_ENABLED` | false | Fulfillment and email |
| `AFFIRM_SANDBOX_EMAIL_RECIPIENT` | none | The only inbox that receives sandbox emails |

`GET /api/admin/affirm/status` and the dashboard header list any configuration problems.

Frontend: no new variables. The pages use the existing `NEXT_PUBLIC_PAYMENTS_API_URL`.

## 9. Database migration and rollback

The migration creates 10 tables (`affirm_products`, `affirm_invoices`, `affirm_payment_links`, `affirm_checkout_sessions`, `affirm_transactions`, `affirm_refunds`, `affirm_transaction_operations`, `affirm_audit_events`, `affirm_fulfillment_events`, `affirm_reconciliation_checkpoints`), plus the sequence `affirm_invoice_number_seq`, 41 indexes and 69 constraints. Nothing else is altered. No foreign key points from or to a non-Affirm table. `up()` is a no-op when `affirm_invoices` already exists.

**Production state (applied 2 Dec 2026, Neon, schema `surelyplaced`).** Before applying, a read-only pre-flight confirmed: no `affirm_*` objects existed, the Affirm migration was the only pending one, all recorded migrations were present in the running image, the lock was free, and the role had CREATE privilege.

The DDL was then applied in one transaction (`lock_timeout` 5s), deliberately **without** inserting the `knex_migrations` row. Reason: the running release (v47) runs `knex migrate:latest` on every boot and does not contain this migration file. A recorded-but-missing migration would make any v47 restart fail with "migration directory is corrupt".

On the next deploy, `migrate:latest` runs this migration as a no-op and records it. This sequence was rehearsed end to end on an isolated database: v47 boot, apply, v47 restart, new release boot, re-run.

Post-apply verification: all 10 tables, the sequence, indexes and constraints present; every pre-existing table present with unchanged row counts; `knex_migrations` unchanged (18 rows); `/health` 200.

**Rollback (non-destructive).**

- **To switch the integration off:** set `AFFIRM_ENABLED=false` (or unset it) and restart. The tables stay, unused. This is the preferred rollback.
- **To roll back the code after deploying the new release:** `knex_migrations` will contain the Affirm row, and an older image without the migration file will refuse to boot. Either keep the migration file in the rollback build (recommended: deploy the previous code plus this one migration file), or delete only that bookkeeping row first: `DELETE FROM surelyplaced.knex_migrations WHERE name = '20261203000001_create_affirm_tables.js';`. The tables and data stay.
- **To remove the tables:** only while they are empty. `down()` refuses if `affirm_invoices` or `affirm_transactions` has rows. Never drop tables that hold payment records; financial records must be retained.

## 10. Operations runbook

| Situation | Action |
| --- | --- |
| Invoice `REVIEW_REQUIRED` | Open it in the dashboard and **Sync** the transaction, or run reconciliation. Act on what Affirm reports. Do not repeat the operation in the Affirm dashboard while an operation shows `UNKNOWN` |
| Authorization about to expire (manual capture) | Capture or void before `authorization_expires_at`. Reconciliation marks expired authorizations `EXPIRED` |
| Refund | Dashboard → invoice → **Refund** (amount and reason). Partial and multiple refunds are allowed. Refunds made directly in the Affirm dashboard are picked up by sync |
| Email failed | Fulfillment tab → **Retry** (warns that a failed send may already have been delivered) |
| Assessment awaiting configuration | Expected until a provider is configured. Contact the candidate manually |

## 11. Testing

| Suite | Command | Result |
| --- | --- | --- |
| Backend unit (all, incl. 29 Affirm) | `cd server && npm test` | 89/89 pass |
| Backend DB integration A–J (fake Affirm server, isolated `*_test` DB) | `AFFIRM_DB_TEST=1 DATABASE_URL=postgres://localhost/surelyplaced_affirm_test npm run test:affirm-db` | 50/50 pass, stable over repeated runs |
| Frontend unit | `cd surely-placed-fe && npm test` | 36/36 pass |
| Typecheck, lint, build | `npm run typecheck`, `npm run lint`, `NODE_ENV=production npm run build` | pass (lint: 0 errors) |
| Browser E2E (Chromium, fake Affirm API, mocked Affirm.js, local stack) | ad hoc driver, not committed | 14/14 pass |

The DB suite covers validation and amount integrity, idempotent session creation, both checkout flows, manual and automatic capture, mismatch handling, injected timeouts and dropped responses on every operation (including "applied then dropped"), crash recovery, concurrency (parallel confirmations, double capture), void, cancellation, partial and multiple refunds, reconciliation of out-of-band changes, fulfillment retries, sandbox email redirection, admin auth hardening and migration safety.

**Live Affirm sandbox testing has not been run**: no sandbox credentials are configured. All results above use a local fake Affirm API. To run it, set the sandbox keys as Fly secrets on a non-production deployment (or locally), create a test product, and pay with Affirm's sandbox test identities.

## 12. Before production

1. Affirm merchant approval for financing career services, and confirmation of the shipping/fulfillment fields for a non-shipped service.
2. Affirm's guidance on permitted capture timing for services (manual capture stays the default until then).
3. Live sandbox pass (section 11), including checking the CSP against the real modal.
4. Harden admin credentials: a private `WEBINAR_ADMIN_TOKEN_SECRET` of at least 32 characters and a non-default password. Production currently uses the source default, so the Affirm admin is locked.
5. Gmail "Send mail as" verification for `contact@surelyplaced.com`.
6. Final products, prices and copy, created in the dashboard. Decide where the `AffirmPayCta` link appears; it is not placed on any page.
7. Schedule `npm run affirm:reconcile` (and optionally `affirm:fulfillment`).
8. Then set the production keys, `AFFIRM_ENV=production`, `AFFIRM_PRODUCTION_ENABLED=true` and `AFFIRM_ENABLED=true`.
