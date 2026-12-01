import test, { describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { config } from '../src/config.js';

const realCreateTransport = nodemailer.createTransport.bind(nodemailer);
const renderer = realCreateTransport({ streamTransport: true, buffer: true, newline: 'unix' });
const sent = [];
let nextResult = null;

// No real SMTP: every transporter records the message and returns a provider-style result.
nodemailer.createTransport = (options) => ({
  options,
  async sendMail(message) {
    sent.push({ auth: options.auth?.user, message });
    if (nextResult instanceof Error) throw nextResult;
    return nextResult || { messageId: '<id@test>', accepted: [].concat(message.to).map((t) => t.address || t), rejected: [] };
  },
});

Object.assign(config.smtp, {
  host: 'smtp.test',
  port: 587,
  user: 'webinar@surelyplaced.com',
  pass: 'test-only',
  from: 'webinar@surelyplaced.com',
  to: 'webinar@surelyplaced.com',
  webinarNotify: 'webinar@surelyplaced.com',
  contactSender: 'contact@surelyplaced.com',
  contactUser: '',
  contactPass: '',
});

const mail = await import('../src/mail.js');

async function render(message) {
  const { message: raw } = await renderer.sendMail(message);
  return raw.toString().replace(/\r\n/g, '\n');
}

function header(raw, name) {
  const head = raw.split('\n\n')[0].replace(/\n[ \t]+/g, ' ');
  return head.split('\n').find((l) => l.toLowerCase().startsWith(`${name.toLowerCase()}:`))?.slice(name.length + 1).trim();
}

const bookedCall = {
  id: '6f1c2d3e-0000-4000-8000-000000000001',
  name: 'Priya Sharma',
  email: 'priya@example.com',
  mobile: '+971501234567',
  preferred_call_window: 'afternoon',
  timezone: 'Asia/Dubai',
  metadata: { source: '/', details: {}, sms_consent: false },
};

beforeEach(() => {
  sent.length = 0;
  nextResult = null;
});

describe('Book A Call emails', () => {
  test('acknowledgement is sent from Surely Placed <contact@surelyplaced.com> with Reply-To contact@', async () => {
    const result = await mail.sendBookCallEmails(bookedCall, { sheet: { status: 'synced' } });
    assert.equal(result.acknowledgement.status, 'sent');
    assert.equal(result.team.status, 'sent');

    const ack = sent.find((s) => s.message.to === 'priya@example.com').message;
    const raw = await render(ack);
    assert.equal(header(raw, 'From'), 'Surely Placed <contact@surelyplaced.com>');
    assert.equal(header(raw, 'Reply-To'), 'contact@surelyplaced.com');
    assert.doesNotMatch(header(raw, 'From'), /webinar/);
  });

  test('acknowledgement content and subject are unchanged', async () => {
    await mail.sendBookCallEmails(bookedCall, { sheet: { status: 'synced' } });
    const ack = sent.find((s) => s.message.to === 'priya@example.com').message;
    const expected = mail.buildBookCallAcknowledgementEmail(bookedCall);
    assert.equal(ack.subject, "We've received your call request | Surely Placed");
    assert.equal(ack.subject, expected.subject);
    assert.equal(ack.html, expected.html);
    assert.equal(ack.text, expected.text);
    assert.match(ack.text, /contact us at contact@surelyplaced\.com/);
  });

  test('never falls back to the webinar sender, even when CONTACT_FROM_EMAIL is the webinar address', async () => {
    await mail.sendBookCallEmails(bookedCall, {});
    for (const { message } of sent) {
      assert.deepEqual(message.from, { name: 'Surely Placed', address: 'contact@surelyplaced.com' });
    }
  });
});

describe('webinar emails keep their sender', () => {
  test('webinar join OTP is still sent from "Surely Placed Webinar" <webinar@surelyplaced.com>', async () => {
    await mail.sendWebinarJoinOtpEmail({ to: 'attendee@example.com', name: 'Sam', otp: '123456' });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].message.from, '"Surely Placed Webinar" <webinar@surelyplaced.com>');
    assert.equal(sent[0].auth, 'webinar@surelyplaced.com');
  });

  test('waitlist alert still uses the webinar sender and team inbox', async () => {
    await mail.sendWaitlistSignupAlert({ name: 'Sam', email: 'sam@example.com', contact: '+15550000000' });
    assert.equal(sent[0].message.from, '"Surely Placed Webinar" <webinar@surelyplaced.com>');
    assert.equal(sent[0].message.to, 'webinar@surelyplaced.com');
  });
});

describe('mentorship application email', () => {
  const application = {
    id: '0b6e1aea-3bfb-4461-85f9-647a12bfcf42',
    created_at: new Date('2026-12-02T10:30:00Z'),
    name: 'Rahul Sharma',
    personal_email: 'rahul@example.com',
    mobile: '+919876543210',
    is_currently_working: true,
    current_role: 'Engineering Manager',
    company: 'Acme <b>Corp</b>',
    years_experience: 14,
    work_email: 'rahul@acme.com',
    linkedin_url: 'https://linkedin.com/in/rahul',
    domain_expertise: 'Tech, Management & Communication',
    preferred_cohort: 'pm',
    cv_filename: 'Rahul Sharma CV.pdf',
  };
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), crypto.randomBytes(256 * 1024), Buffer.from('\n%%EOF\n')]);
  const attachment = { filename: 'Rahul Sharma CV.pdf', content: pdf, contentType: 'application/pdf' };

  test('goes to contact@surelyplaced.com with the required subject, Reply-To and sender', async () => {
    const raw = await render(mail.buildMentorApplicationMessage(application, attachment));
    assert.equal(header(raw, 'To'), 'contact@surelyplaced.com');
    assert.equal(header(raw, 'From'), 'Surely Placed <contact@surelyplaced.com>');
    assert.equal(header(raw, 'Reply-To'), 'Rahul Sharma <rahul@example.com>');
    assert.equal(header(raw, 'Subject'), 'Mentorship Program Application - Rahul Sharma');
  });

  test('the attachment decodes to the exact uploaded bytes with the right type and filename', async () => {
    const raw = await render(mail.buildMentorApplicationMessage(application, attachment));
    const part = raw.split(/\n--/).find((p) => /Content-Type: application\/pdf/i.test(p));
    assert.ok(part, 'has a PDF part');
    assert.match(part, /Content-Disposition: attachment;\s*filename="Rahul Sharma CV\.pdf"/);
    const decoded = Buffer.from(part.split('\n\n').slice(1).join('').replace(/\s+/g, ''), 'base64');
    assert.equal(crypto.createHash('sha256').update(decoded).digest('hex'), crypto.createHash('sha256').update(pdf).digest('hex'));
  });

  test('body lists every field in sections, escapes applicant input and has a text alternative', () => {
    const { html, text } = mail.buildMentorApplicationEmail(application);
    for (const label of [
      'Personal Information',
      'Professional Background',
      'Application Details',
      'Full Name',
      'Personal Email',
      'Phone Number',
      'Currently Employed',
      'Current or Most Recent Role',
      'Current or Most Recent Company',
      'Years of Experience',
      'Work Email',
      'LinkedIn Profile / Portfolio',
      'Domain Expertise',
      'Preferred Cohorts to Coach',
      'Application ID',
      'Submitted At',
      'Resume Filename',
    ]) {
      assert.ok(html.includes(label) && text.includes(label), label);
    }
    assert.match(html, /Acme &lt;b&gt;Corp&lt;\/b&gt;/);
    assert.match(text, /Preferred Cohorts to Coach: Product & Program Management/);
    assert.match(text, /Submitted At: 2026-12-02 10:30:00 UTC/);
  });

  test('a recipient the provider did not accept is reported as a failure', async () => {
    nextResult = { messageId: '<x@test>', accepted: [], rejected: ['contact@surelyplaced.com'] };
    await assert.rejects(mail.sendMentorApplicationEmail(application, { attachment }), (e) => e.code === 'RECIPIENT_NOT_ACCEPTED');
  });

  test('provider errors propagate so the caller records the failure', async () => {
    nextResult = Object.assign(new Error('Message size exceeds fixed limit'), { responseCode: 552 });
    await assert.rejects(mail.sendMentorApplicationEmail(application, { attachment }), /size exceeds/);
  });

  test('returns the provider message id on acceptance', async () => {
    const result = await mail.sendMentorApplicationEmail(application, { attachment });
    assert.deepEqual(result, { messageId: '<id@test>' });
    assert.equal(sent[0].message.to, 'contact@surelyplaced.com');
  });
});
