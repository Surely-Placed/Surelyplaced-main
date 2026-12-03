import { affirmConfig } from './config.js';
import { T, audit, isUniqueViolation, AffirmError, withTx, now } from './repo.js';
import { validateProduct, parsePagination } from './validation.js';

const PUBLIC_FIELDS = ['slug', 'name', 'description', 'payment_purpose', 'amount_cents', 'currency'];

export function toPublicProduct(p) {
  return Object.fromEntries(PUBLIC_FIELDS.map((k) => [k, p[k]]));
}

/** Products a guest may buy right now. Nothing is purchasable until an admin activates it. */
export async function listPublicProducts() {
  const cfg = affirmConfig();
  if (!cfg.publicCheckoutEnabled) return [];
  const rows = await T('affirm_products').where({ is_active: true, public_checkout_enabled: true }).orderBy('name');
  return rows.map(toPublicProduct);
}

export async function getPurchasableProduct(slug) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(slug || '')) || slug.length > 80) return null;
  const cfg = affirmConfig();
  if (!cfg.publicCheckoutEnabled) return null;
  const row = await T('affirm_products').where({ slug, is_active: true, public_checkout_enabled: true }).first();
  if (!row) return null;
  if (row.amount_cents < cfg.minAmountCents || row.amount_cents > cfg.maxAmountCents) return null;
  return row;
}

export async function listProducts(query = {}) {
  const { page, pageSize, offset } = parsePagination(query);
  const [{ count }] = await T('affirm_products').count({ count: '*' });
  const rows = await T('affirm_products').orderBy('created_at', 'desc').limit(pageSize).offset(offset);
  return { items: rows, page, pageSize, total: Number(count) };
}

export async function getProduct(id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null;
  return T('affirm_products').where({ id }).first();
}

export async function createProduct(body, actor) {
  const cfg = affirmConfig();
  const input = validateProduct(body, { limits: cfg });
  try {
    return await withTx(async (trx) => {
      const [row] = await T('affirm_products', trx)
        .insert({ ...input, created_by: actor.id, updated_by: actor.id })
        .returning('*');
      await audit(trx, { eventType: 'PRODUCT_CREATED', actor, metadata: { product_id: row.id, slug: row.slug, amount_cents: row.amount_cents, is_active: row.is_active, public_checkout_enabled: row.public_checkout_enabled } });
      return row;
    });
  } catch (error) {
    if (isUniqueViolation(error, 'affirm_products_slug_unique')) throw new AffirmError(409, 'slug_taken', 'A product with this slug already exists.');
    throw error;
  }
}

/**
 * Price changes never touch existing invoices: invoices snapshot the product at creation, so only
 * future checkouts see the new amount.
 */
export async function updateProduct(id, body, actor) {
  const cfg = affirmConfig();
  const patch = validateProduct(body, { partial: true, limits: cfg });
  if (!Object.keys(patch).length) throw new AffirmError(400, 'nothing_to_update', 'No changes were supplied.');
  return withTx(async (trx) => {
    const before = await T('affirm_products', trx).where({ id }).forNoKeyUpdate().first();
    if (!before) throw new AffirmError(404, 'not_found', 'Product not found.');
    try {
      const [row] = await T('affirm_products', trx)
        .where({ id })
        .update({ ...patch, updated_by: actor.id, updated_at: now() })
        .returning('*');
      const changed = Object.keys(patch).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(row[k]));
      await audit(trx, {
        eventType: 'PRODUCT_UPDATED',
        actor,
        metadata: { product_id: id, changed, ...(changed.includes('amount_cents') ? { amount_before: before.amount_cents, amount_after: row.amount_cents } : {}) },
      });
      return row;
    } catch (error) {
      if (isUniqueViolation(error, 'affirm_products_slug_unique')) throw new AffirmError(409, 'slug_taken', 'A product with this slug already exists.');
      throw error;
    }
  });
}
