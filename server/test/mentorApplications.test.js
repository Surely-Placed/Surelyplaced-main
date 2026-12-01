import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import express from 'express';
import {
  MentorApplicationError,
  submitMentorApplication,
  validateMentorApplication,
} from '../src/services/mentorApplications.js';
import { createMentorApplicationsRouter } from '../src/routes/mentorApplications.js';
import { buildMentorApplicationEmail } from '../src/mail.js';
import { detectResumeType, sanitizeResumeFilename } from '../src/utils/resumeFile.js';

const validPayload = {
  name: 'Asha Rao',
  personal_email: 'Asha@Example.com',
  mobile: '+1 555 000 0000',
  is_currently_working: 'true',
  current_role: 'Staff Engineer',
  company: 'Acme',
  years_experience: '12',
  work_email: 'asha@acme.com',
  linkedin_url: 'linkedin.com/in/asha',
  domain_expertise: 'Backend systems, interviewing',
  preferred_cohort: 'swe',
};

const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
const DOC = Buffer.concat([
  Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  Buffer.alloc(64),
  Buffer.from('WordDocument', 'utf16le'),
]);
const DOCX = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  Buffer.alloc(32),
  Buffer.from('[Content_Types].xml word/document.xml'),
  Buffer.from([0x50, 0x4b, 0x05, 0x06]),
  Buffer.alloc(18),
]);

const cv = { path: '/tmp/x', filename: 'asha-cv.pdf', mimeType: 'application/pdf', size: PDF.length, sha256: 'a'.repeat(64) };
const KEY = 'test-key-0000000000000001';

/** In-memory stand-in for the mentor_applications table with the same atomic claim rules as the SQL. */
function fakeDeps(overrides = {}) {
  const rows = [];
  const calls = { emails: [], logs: [] };
  let seq = 0;
  const deps = {
    rows,
    calls,
    insertClaimed: async (values) => {
      if (rows.some((r) => r.idempotency_key === values.idempotency_key)) return null;
      const row = {
        id: `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
        created_at: new Date('2026-12-02T10:00:00Z'),
        email_status: 'sending',
        email_attempts: 1,
        email_last_attempt_at: new Date(),
        ...values,
      };
      rows.push(row);
      return { ...row };
    },
    findByKey: async (key) => {
      const row = rows.find((r) => r.idempotency_key === key);
      return row ? { ...row } : undefined;
    },
    claimForRetry: async (id) => {
      const row = rows.find((r) => r.id === id);
      if (!row || !['pending', 'failed'].includes(row.email_status)) return null;
      Object.assign(row, { email_status: 'sending', email_attempts: row.email_attempts + 1 });
      return { ...row };
    },
    markSent: async (id, messageId) => {
      Object.assign(rows.find((r) => r.id === id), { email_status: 'sent', email_message_id: messageId, email_sent_at: new Date() });
    },
    markFailed: async (id, reason) => {
      Object.assign(rows.find((r) => r.id === id), { email_status: 'failed', email_error: reason });
    },
    sendEmail: async (row, options) => {
      calls.emails.push({ row, options });
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { messageId: `<msg-${calls.emails.length}@test>` };
    },
    log: (event, fields) => calls.logs.push({ event, ...fields }),
    ...overrides,
  };
  return deps;
}

describe('validateMentorApplication', () => {
  test('normalizes every submitted field', () => {
    const { errors, values } = validateMentorApplication(validPayload);
    assert.deepEqual(errors, {});
    assert.deepEqual(values, {
      name: 'Asha Rao',
      personal_email: 'asha@example.com',
      mobile: '+15550000000',
      is_currently_working: true,
      current_role: 'Staff Engineer',
      company: 'Acme',
      years_experience: 12,
      work_email: 'asha@acme.com',
      linkedin_url: 'https://linkedin.com/in/asha',
      domain_expertise: 'Backend systems, interviewing',
      preferred_cohort: 'swe',
    });
  });

  test('domain expertise is free text and the cohort is optional', () => {
    const { errors, values } = validateMentorApplication({ ...validPayload, domain_expertise: 'Aptitude & soft skills', preferred_cohort: '' });
    assert.deepEqual(errors, {});
    assert.equal(values.domain_expertise, 'Aptitude & soft skills');
    assert.equal(values.preferred_cohort, null);
  });

  test('accepts each of the six original cohort values and nothing else', () => {
    for (const value of ['swe', 'data', 'cloud', 'pm', 'design', 'comm']) {
      assert.deepEqual(validateMentorApplication({ ...validPayload, preferred_cohort: value }).errors, {});
    }
    for (const value of ['42', 'toString', '__proto__', 'Software Engineering']) {
      assert.ok(validateMentorApplication({ ...validPayload, preferred_cohort: value }).errors.preferred_cohort, value);
    }
  });

  test('flags every required field when empty', () => {
    const { errors } = validateMentorApplication({});
    assert.deepEqual(Object.keys(errors).sort(), [
      'company',
      'current_role',
      'domain_expertise',
      'is_currently_working',
      'linkedin_url',
      'mobile',
      'name',
      'personal_email',
      'work_email',
      'years_experience',
    ]);
  });

  test('rejects phone numbers without a country code, like the form', () => {
    assert.match(validateMentorApplication({ ...validPayload, mobile: '5550000000' }).errors.mobile, /country code/i);
    assert.equal(validateMentorApplication({ ...validPayload, mobile: '0044 7911 123456' }).values.mobile, '+447911123456');
  });

  test('blocks header and recipient injection', () => {
    const { errors, values } = validateMentorApplication({
      ...validPayload,
      name: 'Asha\r\nBcc: victim@example.com',
      personal_email: 'a@b.co,victim@example.com',
    });
    assert.ok(errors.personal_email);
    assert.doesNotMatch(values.name, /[\r\n]/);
  });

  test('years of experience must be 0-99', () => {
    assert.ok(validateMentorApplication({ ...validPayload, years_experience: '123' }).errors.years_experience);
    assert.ok(validateMentorApplication({ ...validPayload, years_experience: 'ten' }).errors.years_experience);
    assert.equal(validateMentorApplication({ ...validPayload, years_experience: '0' }).values.years_experience, 0);
  });

  test('team email shows the cohort label and escapes applicant input', () => {
    const { values } = validateMentorApplication({ ...validPayload, name: '<b>Asha</b>' });
    const message = buildMentorApplicationEmail({ id: 'abc', cv_filename: 'asha-cv.pdf', ...values });
    assert.equal(message.subject, 'Mentorship Program Application - <b>Asha</b>');
    assert.match(message.html, /Software Engineering/);
    assert.match(message.html, /&lt;b&gt;Asha&lt;\/b&gt;/);
    assert.doesNotMatch(message.html, /<b>Asha<\/b>/);
    assert.match(message.text, /Domain Expertise: Backend systems, interviewing/);
  });
});

describe('resume file checks', () => {
  test('detects PDF, DOC and DOCX by content', () => {
    assert.equal(detectResumeType(PDF), 'pdf');
    assert.equal(detectResumeType(DOC), 'doc');
    assert.equal(detectResumeType(DOCX), 'docx');
  });

  test('rejects renamed, truncated and non-Word files', () => {
    assert.equal(detectResumeType(Buffer.from('MZ\x90\x00 this is an exe')), null);
    assert.equal(detectResumeType(Buffer.from('plain text pretending to be a pdf')), null);
    assert.equal(detectResumeType(PDF.subarray(0, 20)), null);
    assert.equal(detectResumeType(Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(40)])), null);
    assert.equal(detectResumeType(DOC.subarray(0, 40)), null);
  });

  test('sanitizes filenames and forces the detected extension', () => {
    assert.equal(sanitizeResumeFilename('../../etc/passwd.pdf', 'pdf'), 'passwd.pdf');
    assert.equal(sanitizeResumeFilename('C:\\Users\\me\\My CV "final".docx', 'docx'), 'My CV_final.docx');
    assert.equal(sanitizeResumeFilename('cv.exe.pdf', 'pdf'), 'cv.exe.pdf');
    assert.equal(sanitizeResumeFilename('résumé\r\n.pdf', 'pdf'), 'résumé.pdf');
    assert.equal(sanitizeResumeFilename('', 'doc'), 'resume.doc');
  });
});

describe('submitMentorApplication', () => {
  test('saves every field and resume metadata, then emails with the resume attached', async () => {
    const deps = fakeDeps();
    const { row, replayed } = await submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps);
    assert.equal(replayed, false);
    assert.equal(deps.rows.length, 1);
    const saved = deps.rows[0];
    assert.equal(saved.idempotency_key, KEY);
    assert.equal(saved.domain_expertise, 'Backend systems, interviewing');
    assert.equal(saved.preferred_cohort, 'swe');
    assert.equal(saved.cv_filename, 'asha-cv.pdf');
    assert.equal(saved.cv_mime_type, 'application/pdf');
    assert.equal(saved.cv_size_bytes, PDF.length);
    assert.equal(saved.cv_storage_key, null);
    assert.equal(saved.email_status, 'sent');
    assert.equal(saved.email_message_id, '<msg-1@test>');
    assert.ok(saved.email_sent_at);
    assert.deepEqual(deps.calls.emails[0].options.attachment, { filename: 'asha-cv.pdf', path: '/tmp/x', contentType: 'application/pdf' });
    assert.equal(row.email_status, 'sent');
  });

  test('a retry of an already-sent submission does not save or email again', async () => {
    const deps = fakeDeps();
    await submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps);
    const again = await submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps);
    assert.equal(again.replayed, true);
    assert.equal(deps.rows.length, 1);
    assert.equal(deps.calls.emails.length, 1);
  });

  test('concurrent duplicates create one row and one email', async () => {
    const deps = fakeDeps();
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps))
    );
    assert.equal(deps.rows.length, 1);
    assert.equal(deps.calls.emails.length, 1);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length >= 1, true);
    for (const r of results.filter((x) => x.status === 'rejected')) {
      assert.equal(r.reason.code, 'in_progress');
      assert.equal(r.reason.status, 409);
    }
  });

  test('email failure keeps the row as failed, then a retry with the same key sends it without a new row', async () => {
    let fail = true;
    const deps = fakeDeps();
    const send = deps.sendEmail;
    deps.sendEmail = async (...args) => {
      if (fail) throw Object.assign(new Error('Connection timeout to smtp for asha@example.com'), { code: 'ETIMEDOUT' });
      return send(...args);
    };

    await assert.rejects(submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps), (error) => {
      return error instanceof MentorApplicationError && error.status === 503 && error.code === 'email_failed' && error.retryable;
    });
    assert.equal(deps.rows[0].email_status, 'failed');
    assert.equal(deps.rows[0].email_error, 'ETIMEDOUT');
    assert.equal(deps.rows[0].email_message_id, undefined);
    assert.ok(!JSON.stringify(deps.calls.logs).includes('asha'), 'logs contain no applicant data');

    fail = false;
    const retry = await submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps);
    assert.equal(retry.replayed, false);
    assert.equal(deps.rows.length, 1);
    assert.equal(deps.rows[0].email_status, 'sent');
    assert.equal(deps.rows[0].email_attempts, 2);
  });

  test('the same key with different data is rejected', async () => {
    const deps = fakeDeps({ sendEmail: async () => Promise.reject(new Error('down')) });
    await assert.rejects(submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps));
    await assert.rejects(
      submitMentorApplication({ ...validPayload, company: 'Other' }, { idempotencyKey: KEY, cv }, deps),
      (error) => error.code === 'idempotency_mismatch' && error.status === 409
    );
    assert.equal(deps.rows.length, 1);
  });

  test('a new key for the same applicant is a new application', async () => {
    const deps = fakeDeps();
    await submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps);
    await submitMentorApplication(validPayload, { idempotencyKey: 'test-key-0000000000000002', cv }, deps);
    assert.equal(deps.rows.length, 2);
  });

  test('a database failure surfaces as an error and sends nothing', async () => {
    const deps = fakeDeps({ insertClaimed: async () => Promise.reject(new Error('connection refused')) });
    await assert.rejects(submitMentorApplication(validPayload, { idempotencyKey: KEY, cv }, deps), /connection refused/);
    assert.equal(deps.calls.emails.length, 0);
  });

  test('validation errors are reported before anything is saved', async () => {
    const deps = fakeDeps();
    await assert.rejects(
      submitMentorApplication({ ...validPayload, domain_expertise: ' ' }, { idempotencyKey: KEY, cv }, deps),
      (error) => error.status === 400 && !!error.details.domain_expertise
    );
    assert.equal(deps.rows.length, 0);
  });
});

describe('POST /api/mentor-applications (HTTP)', () => {
  async function withServer(deps, fn) {
    const app = express();
    app.use('/api/mentor-applications', createMentorApplicationsRouter(deps));
    const server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      await fn(`http://127.0.0.1:${server.address().port}/api/mentor-applications`);
    } finally {
      server.close();
    }
  }

  function form(fields = validPayload, file = { bytes: PDF, name: 'Asha CV.pdf', type: 'application/pdf' }) {
    const body = new FormData();
    for (const [k, v] of Object.entries(fields)) body.append(k, v);
    if (file) body.append('cv', new Blob([file.bytes], { type: file.type }), file.name);
    return body;
  }

  const post = (url, body, key = KEY) =>
    fetch(url, { method: 'POST', body, headers: key ? { 'Idempotency-Key': key } : {} }).then(async (r) => ({ status: r.status, json: await r.json() }));

  async function tempFilesLeft() {
    return (await fs.readdir(os.tmpdir())).filter((f) => f.startsWith('sp-mentor-')).length;
  }

  test('accepts a multipart application, attaches the exact uploaded bytes and cleans up the temp file', async () => {
    const deps = fakeDeps();
    let attachedBytes;
    deps.sendEmail = async (row, { attachment }) => {
      attachedBytes = await fs.readFile(attachment.path);
      assert.equal(path.dirname(attachment.path), os.tmpdir());
      return { messageId: '<m@test>' };
    };
    const before = await tempFilesLeft();
    await withServer(deps, async (url) => {
      const res = await post(url, form());
      assert.equal(res.status, 201);
      assert.equal(res.json.status, 'received');
      assert.equal(res.json.id, deps.rows[0].id);
    });
    assert.ok(attachedBytes.equals(PDF), 'attachment bytes match the upload');
    assert.equal(deps.rows[0].cv_filename, 'Asha CV.pdf');
    assert.equal(deps.rows[0].cv_mime_type, 'application/pdf');
    assert.equal(await tempFilesLeft(), before);
  });

  test('DOC and DOCX uploads are accepted with the right MIME type', async () => {
    const deps = fakeDeps();
    await withServer(deps, async (url) => {
      assert.equal((await post(url, form(validPayload, { bytes: DOC, name: 'cv.doc', type: 'application/octet-stream' }), 'key-doc-000000000000')).status, 201);
      assert.equal((await post(url, form(validPayload, { bytes: DOCX, name: 'cv.docx', type: 'text/plain' }), 'key-docx-00000000000')).status, 201);
    });
    assert.deepEqual(
      deps.rows.map((r) => r.cv_mime_type),
      ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    );
  });

  test('a replayed request returns 200 without a second email', async () => {
    const deps = fakeDeps();
    await withServer(deps, async (url) => {
      assert.equal((await post(url, form())).status, 201);
      const again = await post(url, form());
      assert.equal(again.status, 200);
      assert.equal(again.json.replayed, true);
    });
    assert.equal(deps.calls.emails.length, 1);
  });

  test('missing resume, wrong type, disguised file and oversized file are rejected', async () => {
    const deps = fakeDeps();
    const before = await tempFilesLeft();
    await withServer(deps, async (url) => {
      const missing = await post(url, form(validPayload, null));
      assert.equal(missing.status, 400);
      assert.ok(missing.json.errors.cv);

      const txt = await post(url, form(validPayload, { bytes: Buffer.from('hello'), name: 'cv.txt', type: 'text/plain' }));
      assert.equal(txt.status, 400);
      assert.equal(txt.json.code, 'unsupported_file');

      const disguised = await post(url, form(validPayload, { bytes: Buffer.from('MZ not really a pdf'), name: 'cv.pdf', type: 'application/pdf' }));
      assert.equal(disguised.status, 400);
      assert.equal(disguised.json.code, 'unsupported_file');

      const mismatched = await post(url, form(validPayload, { bytes: DOCX, name: 'cv.pdf', type: 'application/pdf' }));
      assert.equal(mismatched.status, 400);

      const big = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]);
      const oversized = await post(url, form(validPayload, { bytes: big, name: 'cv.pdf', type: 'application/pdf' }));
      assert.equal(oversized.status, 413);
      assert.equal(oversized.json.code, 'file_too_large');
    });
    assert.equal(deps.rows.length, 0);
    assert.equal(deps.calls.emails.length, 0);
    assert.equal(await tempFilesLeft(), before);
  });

  test('field validation, missing idempotency key and email failure return JSON errors without internals', async () => {
    const deps = fakeDeps({ sendEmail: async () => Promise.reject(Object.assign(new Error('535 auth failed for webinar@'), { code: 'EAUTH' })) });
    await withServer(deps, async (url) => {
      const invalid = await post(url, form({ ...validPayload, domain_expertise: '' }));
      assert.equal(invalid.status, 400);
      assert.equal(invalid.json.errors.domain_expertise, 'Domain expertise is required');

      const noKey = await post(url, form(), null);
      assert.equal(noKey.status, 400);
      assert.equal(noKey.json.code, 'invalid_idempotency_key');

      const failed = await post(url, form());
      assert.equal(failed.status, 503);
      assert.equal(failed.json.code, 'email_failed');
      assert.equal(failed.json.retryable, true);
      assert.doesNotMatch(JSON.stringify(failed.json), /535|webinar|auth/i);
    });
    assert.equal(deps.rows[0].email_status, 'failed');
  });

  test('a database failure returns a generic 500', async () => {
    const deps = fakeDeps({ insertClaimed: async () => Promise.reject(new Error('password authentication failed for user neondb_owner')) });
    await withServer(deps, async (url) => {
      const res = await post(url, form());
      assert.equal(res.status, 500);
      assert.equal(res.json.code, 'internal');
      assert.doesNotMatch(JSON.stringify(res.json), /neondb|password/);
    });
  });
});
