import { table } from '../db.js';
import { sendMentorApplicationEmail } from '../mail.js';
import { MENTOR_COHORTS } from './mentorCohorts.js';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function text(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

function normalizeMobile(value) {
  let v = String(value ?? '').trim();
  if (v.startsWith('00')) v = '+' + v.slice(2);
  const digits = v.replace(/\D/g, '');
  return v.startsWith('+') && digits.length >= 8 && digits.length <= 15 ? `+${digits}` : '';
}

function normalizeUrl(value) {
  const raw = text(value, 500);
  if (!raw) return '';
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withScheme).hostname.includes('.') ? withScheme : '';
  } catch {
    return '';
  }
}

export function validateMentorApplication(payload = {}) {
  const errors = {};

  const name = text(payload.name, 255);
  const personalEmail = text(payload.personal_email, 255).toLowerCase();
  const mobile = normalizeMobile(payload.mobile);
  const working = String(payload.is_currently_working ?? '').trim().toLowerCase();
  const currentRole = text(payload.current_role, 255);
  const company = text(payload.company, 255);
  const yearsRaw = text(payload.years_experience, 10);
  const yearsExperience = Number.parseInt(yearsRaw, 10);
  const workEmail = text(payload.work_email, 255).toLowerCase();
  const linkedinUrl = normalizeUrl(payload.linkedin_url);
  const domainExpertise = text(payload.domain_expertise, 500);
  const preferredCohort = text(payload.preferred_cohort, 32);

  if (!name) errors.name = 'Name is required';
  if (!personalEmail) errors.personal_email = 'Email is required';
  else if (!EMAIL_PATTERN.test(personalEmail)) errors.personal_email = 'Enter a valid email address';
  if (!mobile) errors.mobile = 'Enter a phone number with country code, e.g. +1 555 000 0000';
  if (working !== 'true' && working !== 'false') errors.is_currently_working = 'Tell us whether you are currently working';
  if (!currentRole) errors.current_role = 'Role is required';
  if (!company) errors.company = 'Company is required';
  if (!/^\d{1,2}/.test(yearsRaw) || Number.isNaN(yearsExperience)) errors.years_experience = 'Enter your years of experience as a number';
  if (!workEmail) errors.work_email = 'Work email is required';
  else if (!EMAIL_PATTERN.test(workEmail)) errors.work_email = 'Enter a valid email address';
  if (!linkedinUrl) errors.linkedin_url = 'Enter a valid link, e.g. linkedin.com/in/your-name';
  if (!domainExpertise) errors.domain_expertise = 'Domain expertise is required';
  if (preferredCohort && !MENTOR_COHORTS[preferredCohort]) errors.preferred_cohort = 'Choose a cohort from the list';

  return {
    errors,
    values: {
      name,
      personal_email: personalEmail,
      mobile,
      is_currently_working: working === 'true',
      current_role: currentRole,
      company,
      years_experience: yearsExperience,
      work_email: workEmail,
      linkedin_url: linkedinUrl,
      domain_expertise: domainExpertise,
      preferred_cohort: preferredCohort || null,
    },
  };
}

export const defaultMentorApplicationDeps = {
  insert: async (values) => {
    const [row] = await table('mentor_applications').insert(values).returning('*');
    return row;
  },
  updateMetadata: (id, metadata) => table('mentor_applications').where({ id }).update({ metadata }),
  sendEmail: sendMentorApplicationEmail,
};

/** Saves a mentor application, then emails the team with the CV attached. A failed email does not fail the request. */
export async function createMentorApplication(payload = {}, { cv } = {}, deps = defaultMentorApplicationDeps) {
  const { errors, values } = validateMentorApplication(payload);
  if (!cv) errors.cv = 'Upload your resume / CV';

  if (Object.keys(errors).length) {
    const error = new Error('Validation failed');
    error.statusCode = 400;
    error.details = errors;
    throw error;
  }

  const row = await deps.insert({ ...values, cv_filename: text(cv.filename, 255), metadata: { source: '/coach-form' } });

  const team_email = await deps.sendEmail(row, {
    attachments: [{ filename: cv.filename, content: cv.content, contentType: cv.contentType }],
  });

  const metadata = { ...(row.metadata || {}), delivery: { team_email } };
  try {
    await deps.updateMetadata(row.id, metadata);
  } catch (metaError) {
    console.error('Mentor application delivery status save failed:', metaError.message);
  }

  return { ...row, metadata };
}
