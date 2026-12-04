import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { createBookedCall } from '../src/services/bookedCalls.js';
import {
  buildCallbackSummary,
  normalizeTimezone,
  validateCallbackRequest,
} from '../src/services/bookCallRequest.js';
import { bookedCallSheetFields } from '../src/services/bookedCallSheet.js';
import { buildBookCallAcknowledgementEmail, buildBookCallTeamEmail } from '../src/mail.js';

const MEETING_PATTERN = /zoom|meet\.google|google\.com\/calendar|calendar invite|BEGIN:VCALENDAR|\.ics|join (on|the) (zoom|meeting)/i;

const validPayload = {
  request_type: 'callback',
  name: 'Priya Sharma',
  email: 'Priya@Example.com',
  mobile: '+971 50 123 4567',
  preferred_call_window: 'afternoon',
  timezone: 'Asia/Dubai',
  source: '/',
  sms_consent: false,
  sms_consent_source: '/',
  sms_consent_disclosure_version: 'sms_v1',
};

function fakeDeps(overrides = {}) {
  const rows = [];
  const calls = { insert: 0, sheet: 0, emails: 0, consent: 0, metadata: 0 };
  const deps = {
    rows,
    calls,
    findByIdempotencyKey: async (key) => rows.find((r) => r.idempotency_key === key),
    insert: async (values) => {
      calls.insert += 1;
      const row = { id: `00000000-0000-4000-8000-00000000000${rows.length + 1}`, created_at: new Date('2026-12-01T10:00:00Z'), ...values };
      rows.push(row);
      return row;
    },
    updateMetadata: async (id, metadata) => {
      calls.metadata += 1;
      const row = rows.find((r) => r.id === id);
      if (row) row.metadata = metadata;
    },
    syncSheet: async () => {
      calls.sheet += 1;
      return { ok: true, via: 'webhook' };
    },
    sendEmails: async () => {
      calls.emails += 1;
      return { acknowledgement: { status: 'sent' }, team: { status: 'sent' } };
    },
    applySmsConsent: async () => {
      calls.consent += 1;
    },
    ...overrides,
  };
  return deps;
}

describe('Book A Call callback validation', () => {
  test('normalizes WhatsApp number to E.164 and keeps the country code', () => {
    const v = validateCallbackRequest(validPayload);
    assert.deepEqual(v.errors, {});
    assert.equal(v.mobile, '+971501234567');
    assert.equal(v.email, 'priya@example.com');
    assert.equal(v.preferredCallWindow, 'afternoon');
    assert.equal(v.timezone, 'Asia/Dubai');
  });

  test('Dubai application with a blank LinkedIn (optional) still validates', () => {
    const v = validateCallbackRequest({
      ...validPayload,
      source: '/dubai',
      details: { City: 'Dubai', LinkedIn: '', Role: 'Software engineer' },
    });
    assert.deepEqual(v.errors, {});
    assert.equal('LinkedIn' in v.details, false);
    assert.equal(v.details.City, 'Dubai');
  });

  test('accepts 00 international prefix', () => {
    const v = validateCallbackRequest({ ...validPayload, mobile: '0044 7911 123456' });
    assert.equal(v.mobile, '+447911123456');
  });

  test('rejects numbers without a country code', () => {
    const v = validateCallbackRequest({ ...validPayload, mobile: '9876543210' });
    assert.match(v.errors.mobile, /country code/i);
  });

  test('requires name, email, window and timezone', () => {
    const v = validateCallbackRequest({ request_type: 'callback' });
    assert.ok(v.errors.name);
    assert.ok(v.errors.email);
    assert.ok(v.errors.mobile);
    assert.ok(v.errors.timezone);
    assert.ok(v.errors.preferred_call_window);
  });

  test('rejects unknown call windows, invalid emails and invalid timezones', () => {
    const v = validateCallbackRequest({ ...validPayload, preferred_call_window: 'midnight', email: 'nope', timezone: 'Mars/Base' });
    assert.ok(v.errors.preferred_call_window);
    assert.ok(v.errors.email);
    assert.ok(v.errors.timezone);
  });

  test('timezone accepts IANA zones and UTC offsets', () => {
    assert.equal(normalizeTimezone('America/New_York'), 'America/New_York');
    assert.equal(normalizeTimezone('UTC+05:30'), 'UTC+05:30');
    assert.equal(normalizeTimezone('not/a-zone'), '');
  });
});

describe('createBookedCall', () => {
  test('persists once, syncs the sheet, sends emails and never stores meeting data', async () => {
    const deps = fakeDeps();
    const { row, replayed, delivery } = await createBookedCall(validPayload, { idempotencyKey: 'key-1' }, deps);

    assert.equal(replayed, false);
    assert.equal(deps.calls.insert, 1);
    assert.equal(deps.calls.sheet, 1);
    assert.equal(deps.calls.emails, 1);
    assert.equal(deps.calls.consent, 1);
    assert.equal(row.preferred_datetime, null);
    assert.equal(row.preferred_call_window, 'afternoon');
    assert.equal(row.zoom_meeting_id, null);
    assert.equal(row.zoom_join_url, null);
    assert.equal(row.mobile, '+971501234567');
    assert.equal(row.idempotency_key, 'key-1');
    assert.equal(row.metadata.request_type, 'callback');
    assert.equal(delivery.sheet.status, 'synced');
    assert.equal(delivery.acknowledgement_email.status, 'sent');
    assert.equal(deps.rows[0].metadata.delivery.sheet.status, 'synced');
  });

  test('a retry with the same idempotency key replays without new side effects', async () => {
    const deps = fakeDeps();
    const first = await createBookedCall(validPayload, { idempotencyKey: 'retry-key' }, deps);
    const second = await createBookedCall(validPayload, { idempotencyKey: 'retry-key' }, deps);

    assert.equal(second.replayed, true);
    assert.equal(second.row.id, first.row.id);
    assert.equal(deps.calls.insert, 1);
    assert.equal(deps.calls.sheet, 1);
    assert.equal(deps.calls.emails, 1);
    assert.equal(second.delivery.acknowledgement_email.status, 'sent');
  });

  test('a concurrent duplicate (unique violation) returns the winning row', async () => {
    const deps = fakeDeps();
    const winner = { id: 'winner', idempotency_key: 'race', metadata: { delivery: {} } };
    deps.findByIdempotencyKey = async () => (deps.calls.insert ? winner : undefined);
    deps.insert = async () => {
      deps.calls.insert += 1;
      const error = new Error('duplicate key value violates unique constraint');
      error.code = '23505';
      throw error;
    };
    const result = await createBookedCall(validPayload, { idempotencyKey: 'race' }, deps);
    assert.equal(result.replayed, true);
    assert.equal(result.row.id, 'winner');
    assert.equal(deps.calls.sheet, 0);
    assert.equal(deps.calls.emails, 0);
  });

  test('sheet failure is recorded, reported to the team email and does not lose the request', async () => {
    let sheetSeenByMail;
    const deps = fakeDeps({
      syncSheet: async () => {
        throw new Error('Apps Script 500');
      },
      sendEmails: async (_row, { sheet }) => {
        sheetSeenByMail = sheet;
        return { acknowledgement: { status: 'sent' }, team: { status: 'sent' } };
      },
    });
    const { delivery } = await createBookedCall(validPayload, {}, deps);
    assert.equal(delivery.sheet.status, 'failed');
    assert.match(delivery.sheet.error, /Apps Script 500/);
    assert.equal(sheetSeenByMail.status, 'failed');
    assert.equal(deps.rows.length, 1);
    assert.equal(deps.rows[0].metadata.delivery.sheet.status, 'failed');
  });

  test('acknowledgement email failure is surfaced in the delivery status', async () => {
    const deps = fakeDeps({
      sendEmails: async () => ({ acknowledgement: { status: 'failed', error: 'SMTP down' }, team: { status: 'sent' } }),
    });
    const { delivery } = await createBookedCall(validPayload, {}, deps);
    assert.equal(delivery.acknowledgement_email.status, 'failed');
  });

  test('validation errors throw 400 before anything is persisted', async () => {
    const deps = fakeDeps();
    await assert.rejects(
      () => createBookedCall({ ...validPayload, email: '' }, {}, deps),
      (error) => error.statusCode === 400 && Boolean(error.details.email)
    );
    assert.equal(deps.calls.insert, 0);
  });

  test('only a dubai application sends the scholarship payment email', async () => {
    const paymentCalls = { dubai: 0, other: 0 };
    const dubai = fakeDeps({
      sendScholarshipPaymentEmail: async () => {
        paymentCalls.dubai += 1;
      },
    });
    await createBookedCall({ ...validPayload, source: '/dubai' }, {}, dubai);
    assert.equal(paymentCalls.dubai, 1);

    const other = fakeDeps({
      sendScholarshipPaymentEmail: async () => {
        paymentCalls.other += 1;
      },
    });
    await createBookedCall(validPayload, {}, other);
    assert.equal(paymentCalls.other, 0);
  });

  test('a failed dubai payment email still returns the saved request', async () => {
    const deps = fakeDeps({
      sendScholarshipPaymentEmail: async () => {
        throw new Error('smtp down');
      },
    });
    const { row, replayed } = await createBookedCall({ ...validPayload, source: '/dubai' }, {}, deps);
    assert.equal(replayed, false);
    assert.equal(row.metadata.source, '/dubai');
    assert.equal(deps.calls.insert, 1);
  });

  test('legacy exact-datetime payloads are still accepted', async () => {
    const deps = fakeDeps();
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const { row } = await createBookedCall(
      { name: 'Old Client', mobile: '+19175550774', preferred_datetime: future, timezone: 'UTC-05:00', query: 'Hello' },
      {},
      deps
    );
    assert.equal(row.metadata.request_type, 'legacy_datetime');
    assert.equal(row.zoom_join_url, null);
  });
});

describe('Booked Calls sheet mapping', () => {
  const row = {
    id: 'abc',
    name: 'Priya Sharma',
    mobile: '+971501234567',
    email: 'priya@example.com',
    preferred_datetime: null,
    preferred_call_window: 'evening',
    timezone: 'Asia/Dubai',
    query: 'Interested in Super 20',
    zoom_meeting_id: null,
    zoom_join_url: null,
    created_at: new Date('2026-12-01T10:00:00Z'),
    metadata: { request_type: 'callback', source: '/book-a-call', details: { Track: 'Data' } },
  };

  test('maps callback requests onto the existing columns', () => {
    const fields = bookedCallSheetFields(row);
    assert.deepEqual(Object.keys(fields), [
      'name',
      'mobile',
      'email',
      'preferred_datetime',
      'timezone',
      'query',
      'zoom_meeting_id',
      'zoom_join_url',
      'created_at',
    ]);
    assert.equal(fields.mobile, '+971501234567');
    assert.equal(fields.preferred_datetime, 'Callback · Evening (4pm to 8pm)');
    assert.equal(fields.timezone, 'Asia/Dubai (UTC+04:00)');
    assert.equal(fields.zoom_meeting_id, '');
    assert.equal(fields.zoom_join_url, '');
    assert.equal(fields.created_at, '2026-12-01T10:00:00.000Z');
    assert.match(fields.query, /Preferred window: Evening/);
    assert.match(fields.query, /Message: Interested in Super 20/);
    assert.match(fields.query, /Track: Data/);
  });

  test('summary tells the team to contact the customer', () => {
    assert.match(buildCallbackSummary(row), /advisor to contact via WhatsApp or email/);
  });
});

describe('Book A Call emails', () => {
  const row = {
    id: '1234abcd-0000-4000-8000-000000000000',
    name: 'Priya Sharma',
    mobile: '+971501234567',
    email: 'priya@example.com',
    preferred_call_window: 'morning',
    timezone: 'Asia/Dubai',
    query: '',
    metadata: { request_type: 'callback', source: '/' },
  };

  test('acknowledgement confirms receipt and the WhatsApp/email follow-up, with no meeting link', () => {
    const { subject, html, text } = buildBookCallAcknowledgementEmail(row);
    assert.match(subject, /received your call request/i);
    for (const body of [html, text]) {
      assert.match(body, /request for a call has been received/);
      assert.match(body, /advisor will contact you on WhatsApp or by email/);
      assert.match(body, /confirm a suitable time for the call/);
      assert.match(body, /Morning \(9am to 12pm\)/);
      assert.doesNotMatch(body, MEETING_PATTERN);
    }
    assert.doesNotMatch(html, /<a /);
  });

  test('acknowledgement escapes customer-provided names', () => {
    const { html } = buildBookCallAcknowledgementEmail({ ...row, name: '<script>x</script>' });
    assert.doesNotMatch(html, /<script>/);
  });

  test('team notification flags sheet failures for manual follow-up', () => {
    const { html } = buildBookCallTeamEmail(row, {
      sheet: { status: 'failed', error: 'timeout' },
      acknowledgement: { status: 'sent' },
    });
    assert.match(html, /add this request to the Booked Calls sheet manually/);
    assert.match(html, /No meeting has been scheduled automatically/);
    assert.doesNotMatch(html, /Zoom join link|Open Zoom link/);
  });
});
