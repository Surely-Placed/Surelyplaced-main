import { config } from '../config.js';
import db, { table } from '../db.js';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const str = (value, max) => {
  const s = String(value ?? '').trim();
  return s ? s.slice(0, max) : null;
};
const bool = (value) => (value === undefined || value === null || value === '' ? null : value === true || value === 'true');

/** POSTs the lead to the Dubai leads Apps Script. Fire-and-forget: errors are logged, never thrown. */
export function syncDubaiLeadToSheet(row) {
  const { webhookUrl } = config.dubaiLeadsSheet;
  if (!webhookUrl || !row) return;
  const lead = { ...row };
  for (const key of ['created_at', 'updated_at']) {
    if (lead[key] instanceof Date) lead[key] = lead[key].toISOString();
  }
  fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    redirect: 'follow',
    body: JSON.stringify({ lead }),
  })
    .then(async (res) => {
      const text = await res.text().catch(() => '');
      if (!res.ok || /"ok"\s*:\s*false/.test(text)) {
        console.error(`[dubaiLeads] Sheet webhook failed for lead ${row.id}: HTTP ${res.status} ${text.slice(0, 200)}`);
      }
    })
    .catch((err) => console.error(`[dubaiLeads] Sheet webhook failed for lead ${row.id}:`, err?.message || err));
}

export async function saveDubaiLeadStep1(body = {}) {
  const name = str(body.name, 255);
  const email = String(body.email || '').trim().toLowerCase();
  if (!name || !EMAIL_PATTERN.test(email) || email.length > 255) throw httpError(400, 'invalid_input');

  const [row] = await table('dubai_eligibility_leads')
    .insert({
      step_completed: 1,
      name,
      email,
      country_code: str(body.cc, 8),
      phone: str(body.phone, 32),
      mobile: str(body.mobile, 20),
      source: str(body.source, 120) || '/dubai',
    })
    .returning('*');
  syncDubaiLeadToSheet(row);
  return row;
}

export async function saveDubaiLeadStep2(body = {}) {
  const id = typeof body.id === 'string' && UUID_PATTERN.test(body.id) ? body.id : null;
  const email = String(body.email || '').trim().toLowerCase();
  if (!id && !EMAIL_PATTERN.test(email)) throw httpError(400, 'invalid_input');

  const update = {
    step_completed: 2,
    city: str(body.city, 255),
    role: str(body.role, 100),
    experience: str(body.exp, 100),
    linkedin_url: str(body.linkedin, 500),
    notice_period: str(body.notice, 100),
    heard_from: str(body.heard, 100),
    contact_consent: bool(body.consent),
    fee_ack: bool(body.feeAck),
    sms_consent: bool(body.sms),
    resume_filename: str(body.resumeFilename, 255),
    updated_at: db.fn.now(),
  };

  let target = id ? await table('dubai_eligibility_leads').where({ id }).first() : null;
  if (!target && email) {
    target = await table('dubai_eligibility_leads').where({ email }).orderBy('created_at', 'desc').first();
  }
  if (!target) throw httpError(404, 'not_found');

  const [row] = await table('dubai_eligibility_leads').where({ id: target.id }).update(update).returning('*');
  syncDubaiLeadToSheet(row);
  return row;
}
