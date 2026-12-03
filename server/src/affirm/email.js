import { getContactTransporter } from '../mail.js';
import { affirmConfig } from './config.js';
import { formatUsd } from './money.js';

/**
 * Affirm-specific emails. They reuse the existing contact@ SMTP transport but have their own
 * templates, so no existing email workflow or global sender setting changes.
 */

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function layout({ title, paragraphs, rows, footer }) {
  const rowHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;font-size:14px;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:6px 0;color:#111827;font-size:14px">${escapeHtml(value)}</td></tr>`
    )
    .join('');
  return `<!doctype html><html><body style="margin:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td><h1 style="margin:0 0 16px;font-size:20px;color:#111827">${escapeHtml(title)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#374151">${p}</p>`).join('')}
<table role="presentation" style="margin:8px 0 18px;border-collapse:collapse">${rowHtml}</table>
<p style="margin:0;font-size:13px;line-height:1.5;color:#6b7280">${footer}</p>
</td></tr></table></td></tr></table></body></html>`;
}

function plain({ title, lines, rows, footer }) {
  return [title, '', ...lines, '', ...rows.map(([l, v]) => `${l}: ${v}`), '', footer].join('\n');
}

/** Payment acknowledgement. Never contains a payment link token, card data or credentials. */
export function buildAcknowledgementEmail(payload, { variant = 'ACKNOWLEDGEMENT_EMAIL' } = {}) {
  const cfg = affirmConfig();
  const firstName = String(payload.candidate_name || '').trim().split(/\s+/)[0] || 'there';
  const paidOn = new Date(payload.captured_at || Date.now()).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' });
  const rows = [
    ['Reference', payload.invoice_number],
    ['Service', payload.service_name],
    ['Amount paid', formatUsd(payload.amount_cents)],
    ['Payment method', 'Affirm'],
    ['Date', paidOn],
  ];
  const nextSteps =
    payload.next_steps ||
    (variant === 'CAREER_SERVICES_CONFIRMATION'
      ? 'Our team will contact you shortly with the next steps for your service.'
      : 'Our team will be in touch with the next steps.');
  const title = variant === 'CAREER_SERVICES_CONFIRMATION' ? 'Your Surely Placed service is confirmed' : 'Payment received';
  const subject = `${title} | ${payload.invoice_number}`;
  const intro = `Hi ${escapeHtml(firstName)}, thank you. We have received your payment through Affirm for ${escapeHtml(payload.service_name)}.`;
  const affirmNote = 'Your Affirm loan terms and repayment schedule are managed in your Affirm account.';
  const footer = `Questions? Reply to this email or write to ${escapeHtml(cfg.supportEmail)}.`;
  return {
    subject,
    html: layout({ title, paragraphs: [intro, escapeHtml(nextSteps), escapeHtml(affirmNote)], rows, footer }),
    text: plain({ title, lines: [intro.replace(/&[a-z#0-9]+;/g, ''), nextSteps, affirmNote], rows, footer: `Questions? Write to ${cfg.supportEmail}.` }),
  };
}

/** Service onboarding message built only from admin-configured instructions or link. */
export function buildInstructionsEmail(payload, { title, instructions, linkUrl }) {
  const cfg = affirmConfig();
  const firstName = String(payload.candidate_name || '').trim().split(/\s+/)[0] || 'there';
  const paragraphs = [`Hi ${escapeHtml(firstName)}, here are the next steps for ${escapeHtml(payload.service_name)}.`];
  if (instructions) paragraphs.push(escapeHtml(instructions));
  if (linkUrl) paragraphs.push(`<a href="${escapeHtml(linkUrl)}" style="color:#1d4ed8">${escapeHtml(linkUrl)}</a>`);
  const rows = [['Reference', payload.invoice_number]];
  return {
    subject: `${title} | ${payload.invoice_number}`,
    html: layout({ title, paragraphs, rows, footer: `Questions? Write to ${escapeHtml(cfg.supportEmail)}.` }),
    text: plain({ title, lines: [instructions || '', linkUrl || ''].filter(Boolean), rows, footer: `Questions? Write to ${cfg.supportEmail}.` }),
  };
}

export class MailDeliveryError extends Error {
  constructor(message, { retryable, ambiguous }) {
    super(message);
    this.name = 'MailDeliveryError';
    this.retryable = retryable;
    this.ambiguous = ambiguous;
  }
}

/**
 * Classifies nodemailer failures. Errors before the message body was handed over are safe to retry;
 * a failure during or after DATA may already have been delivered, so it is never resent automatically.
 */
export function classifyMailError(error) {
  const command = String(error?.command || '').toUpperCase();
  const responseCode = Number(error?.responseCode);
  const afterData = command === 'DATA' || command === 'MESSAGE' || command === '';
  if (Number.isInteger(responseCode) && responseCode >= 500 && responseCode < 600) {
    return new MailDeliveryError(`SMTP rejected the message (${responseCode})`, { retryable: false, ambiguous: false });
  }
  if (Number.isInteger(responseCode) && responseCode >= 400 && responseCode < 500) {
    return new MailDeliveryError(`SMTP temporarily refused the message (${responseCode})`, { retryable: true, ambiguous: false });
  }
  if (['ECONNECTION', 'EDNS', 'EAUTH', 'ECONNREFUSED'].includes(error?.code) || (command && !afterData)) {
    return new MailDeliveryError(`SMTP connection failed before sending (${error?.code || command})`, { retryable: true, ambiguous: false });
  }
  return new MailDeliveryError('SMTP delivery outcome is unknown; verify before resending', { retryable: false, ambiguous: true });
}

let transportFactory = getContactTransporter;
/** Test hook. */
export function setAffirmMailTransport(factory) {
  transportFactory = factory || getContactTransporter;
}

/**
 * Sends one email. In sandbox every message is redirected to AFFIRM_SANDBOX_EMAIL_RECIPIENT so no
 * real customer is ever emailed during testing.
 */
export async function sendAffirmEmail({ to, message, messageId }) {
  const cfg = affirmConfig();
  const recipient = cfg.isProduction ? to : cfg.sandboxEmailRecipient;
  if (!recipient) return { skipped: 'sandbox_test_recipient_missing' };
  const transport = transportFactory();
  if (!transport) return { skipped: 'smtp_not_configured' };
  try {
    const info = await transport.sendMail({
      from: { name: 'Surely Placed', address: cfg.emailFrom },
      replyTo: cfg.supportEmail,
      to: recipient,
      subject: cfg.isProduction ? message.subject : `[Affirm sandbox] ${message.subject}`,
      html: message.html,
      text: message.text,
      messageId,
    });
    return { sent: true, sandbox_redirected: !cfg.isProduction, provider_message_id: info?.messageId ? String(info.messageId).slice(0, 200) : null };
  } catch (error) {
    throw classifyMailError(error);
  }
}
