import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { createMentorApplication, validateMentorApplication } from '../src/services/mentorApplications.js';
import { buildMentorApplicationTeamEmail } from '../src/mail.js';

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

const cv = { filename: 'asha-cv.pdf', content: Buffer.from('%PDF-1.4'), contentType: 'application/pdf' };

function fakeDeps(overrides = {}) {
  const calls = { insert: [], email: [], metadata: [] };
  return {
    calls,
    insert: async (values) => {
      calls.insert.push(values);
      return { id: '00000000-0000-4000-8000-000000000001', created_at: new Date('2026-12-02T10:00:00Z'), ...values };
    },
    updateMetadata: async (id, metadata) => {
      calls.metadata.push({ id, metadata });
    },
    sendEmail: async (row, options) => {
      calls.email.push({ row, options });
      return { status: 'sent' };
    },
    ...overrides,
  };
}

describe('Mentor application validation', () => {
  test('normalizes a valid application', () => {
    const { errors, values } = validateMentorApplication(validPayload);
    assert.deepEqual(errors, {});
    assert.equal(values.personal_email, 'asha@example.com');
    assert.equal(values.mobile, '+15550000000');
    assert.equal(values.is_currently_working, true);
    assert.equal(values.years_experience, 12);
    assert.equal(values.linkedin_url, 'https://linkedin.com/in/asha');
    assert.equal(values.domain_expertise, 'Backend systems, interviewing');
    assert.equal(values.preferred_cohort, 'swe');
  });

  test('accepts free-text domain expertise and no preferred cohort', () => {
    const { errors, values } = validateMentorApplication({ ...validPayload, domain_expertise: 'Aptitude & soft skills', preferred_cohort: '' });
    assert.deepEqual(errors, {});
    assert.equal(values.preferred_cohort, null);
  });

  test('requires domain expertise and rejects unknown cohorts', () => {
    const { errors } = validateMentorApplication({ ...validPayload, domain_expertise: '  ', preferred_cohort: '42' });
    assert.ok(errors.domain_expertise);
    assert.ok(errors.preferred_cohort);
  });

  test('rejects a phone number without a country code', () => {
    const { errors } = validateMentorApplication({ ...validPayload, mobile: '5550000000' });
    assert.match(errors.mobile, /country code/i);
  });
});

describe('createMentorApplication', () => {
  test('saves the application and emails the team with the CV attached', async () => {
    const deps = fakeDeps();
    const row = await createMentorApplication(validPayload, { cv }, deps);
    assert.equal(deps.calls.insert.length, 1);
    assert.equal(deps.calls.insert[0].cv_filename, 'asha-cv.pdf');
    assert.equal(deps.calls.email.length, 1);
    assert.equal(deps.calls.email[0].options.attachments[0].filename, 'asha-cv.pdf');
    assert.equal(row.metadata.delivery.team_email.status, 'sent');
  });

  test('rejects a missing CV without saving anything', async () => {
    const deps = fakeDeps();
    await assert.rejects(createMentorApplication(validPayload, {}, deps), (error) => error.statusCode === 400 && !!error.details.cv);
    assert.equal(deps.calls.insert.length, 0);
  });

  test('a failed email does not fail the submission', async () => {
    const deps = fakeDeps({ sendEmail: async () => ({ status: 'failed', error: 'smtp down' }) });
    const row = await createMentorApplication(validPayload, { cv }, deps);
    assert.equal(row.metadata.delivery.team_email.status, 'failed');
  });
});

test('team email shows the cohort label and escapes applicant input', () => {
  const { values } = validateMentorApplication({ ...validPayload, name: '<b>Asha</b>' });
  const message = buildMentorApplicationTeamEmail({ id: 'abc', cv_filename: 'asha-cv.pdf', ...values });
  assert.match(message.subject, /Mentor application/);
  assert.match(message.html, /Software Engineering/);
  assert.match(message.html, /&lt;b&gt;Asha&lt;\/b&gt;/);
  assert.match(message.text, /Domain expertise: Backend systems, interviewing/);
});
