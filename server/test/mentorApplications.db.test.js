// Exercises the real SQL against the local development database. Run with: MENTOR_DB_TEST=1 npm test
import test, { describe, after } from 'node:test';
import assert from 'node:assert/strict';

const enabled = process.env.MENTOR_DB_TEST === '1' && (process.env.NODE_ENV || 'development') === 'development';

describe('mentor_applications (local database)', { skip: !enabled && 'set MENTOR_DB_TEST=1 to run against the local dev database' }, async () => {
  const { default: db, table } = await import('../src/db.js');
  const { defaultMentorApplicationDeps, submitMentorApplication } = await import('../src/services/mentorApplications.js');

  const PREFIX = `dbtest-${Date.now()}-`;
  const payload = {
    name: 'Db Test',
    personal_email: 'dbtest@example.com',
    mobile: '+15550000000',
    is_currently_working: 'false',
    current_role: 'Engineer',
    company: 'Acme',
    years_experience: '7',
    work_email: 'dbtest@acme.com',
    linkedin_url: 'linkedin.com/in/dbtest',
    domain_expertise: 'Data, Communication',
    preferred_cohort: '',
  };
  const cv = { path: '/tmp/none', filename: 'cv.pdf', mimeType: 'application/pdf', size: 1234, sha256: 'b'.repeat(64) };

  function deps(sendEmail) {
    return { ...defaultMentorApplicationDeps, sendEmail, log: () => {} };
  }

  after(async () => {
    await table('mentor_applications').where('idempotency_key', 'like', `${PREFIX}%`).del();
    await db.destroy();
  });

  test('concurrent duplicates with one key produce one row and one email', async () => {
    let emails = 0;
    const send = async () => {
      emails += 1;
      await new Promise((resolve) => setTimeout(resolve, 50));
      return { messageId: '<db@test>' };
    };
    const key = `${PREFIX}concurrent`;
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => submitMentorApplication(payload, { idempotencyKey: key, cv }, deps(send)))
    );
    const rows = await table('mentor_applications').where({ idempotency_key: key });
    assert.equal(rows.length, 1);
    assert.equal(emails, 1);
    assert.equal(rows[0].email_status, 'sent');
    assert.equal(rows[0].email_message_id, '<db@test>');
    assert.ok(rows[0].email_sent_at);
    for (const r of results.filter((x) => x.status === 'rejected')) assert.equal(r.reason.code, 'in_progress');
  });

  test('every field is persisted with the right types', async () => {
    const key = `${PREFIX}fields`;
    await submitMentorApplication(payload, { idempotencyKey: key, cv }, deps(async () => ({ messageId: '<f@test>' })));
    const row = await table('mentor_applications').where({ idempotency_key: key }).first();
    assert.equal(row.name, 'Db Test');
    assert.equal(row.personal_email, 'dbtest@example.com');
    assert.equal(row.mobile, '+15550000000');
    assert.equal(row.is_currently_working, false);
    assert.equal(row.current_role, 'Engineer');
    assert.equal(row.company, 'Acme');
    assert.equal(row.years_experience, 7);
    assert.equal(row.work_email, 'dbtest@acme.com');
    assert.equal(row.linkedin_url, 'https://linkedin.com/in/dbtest');
    assert.equal(row.domain_expertise, 'Data, Communication');
    assert.equal(row.preferred_cohort, null);
    assert.equal(row.cv_filename, 'cv.pdf');
    assert.equal(row.cv_mime_type, 'application/pdf');
    assert.equal(row.cv_size_bytes, 1234);
    assert.equal(row.cv_sha256, 'b'.repeat(64));
    assert.equal(row.cv_storage_key, null);
    assert.equal(row.email_attempts, 1);
    assert.equal(row.source, '/coach-form');
    assert.ok(row.created_at instanceof Date && row.updated_at instanceof Date);
  });

  test('a failed send is recorded and a retry with the same key reuses the row', async () => {
    const key = `${PREFIX}retry`;
    await assert.rejects(
      submitMentorApplication(payload, { idempotencyKey: key, cv }, deps(async () => Promise.reject(Object.assign(new Error('x'), { code: 'ECONNECTION' })))),
      (e) => e.code === 'email_failed'
    );
    let row = await table('mentor_applications').where({ idempotency_key: key }).first();
    assert.equal(row.email_status, 'failed');
    assert.equal(row.email_error, 'ECONNECTION');
    assert.equal(row.email_sent_at, null);

    await submitMentorApplication(payload, { idempotencyKey: key, cv }, deps(async () => ({ messageId: '<r@test>' })));
    const rows = await table('mentor_applications').where({ idempotency_key: key });
    assert.equal(rows.length, 1);
    row = rows[0];
    assert.equal(row.email_status, 'sent');
    assert.equal(row.email_attempts, 2);
    assert.equal(row.email_error, null);
  });

  test('constraints reject invalid status, years and file sizes', async () => {
    const base = {
      idempotency_key: `${PREFIX}constraint`,
      request_fingerprint: 'c'.repeat(64),
      name: 'x',
      personal_email: 'x@y.co',
      mobile: '+15550000000',
      is_currently_working: true,
      current_role: 'r',
      company: 'c',
      years_experience: 1,
      work_email: 'x@y.co',
      linkedin_url: 'https://x.co',
      domain_expertise: 'd',
      cv_filename: 'cv.pdf',
      cv_mime_type: 'application/pdf',
      cv_size_bytes: 10,
      cv_sha256: 'd'.repeat(64),
    };
    await assert.rejects(table('mentor_applications').insert({ ...base, email_status: 'delivered' }), /email_status_check/);
    await assert.rejects(table('mentor_applications').insert({ ...base, years_experience: 120 }), /years_experience_check/);
    await assert.rejects(table('mentor_applications').insert({ ...base, cv_size_bytes: 11 * 1024 * 1024 }), /cv_size_check/);
  });
});
