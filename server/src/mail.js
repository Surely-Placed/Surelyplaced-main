import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import { config } from './config.js';
import {
  buildGoogleCalendarUrl,
  buildWebinarConfirmationHtml,
} from './emails/webinarConfirmationHtml.js';
import { formatPreferredCallLabel } from './utils/calendarInvite.js';
import { callWindowLabel, formatTimezoneLabel } from './services/bookCallRequest.js';
import { buildWaitlistOpenedHtml } from './emails/waitlistOpenedHtml.js';
import { MENTOR_COHORTS } from './services/mentorCohorts.js';
import { signScholarshipToken } from './scholarship/token.js';

const WEBINAR_DATETIME = 'Sunday, July 20, 2026 · 8 PM ET';
const LOGO_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/assets/logo-icon.png');
const LOGO_CID = 'sp-logo';
const FROM_DISPLAY_NAME = 'Surely Placed Webinar';
const BOOK_CALL_FROM_NAME = 'Surely Placed';

let transporter;

function getTransporter() {
  if (!config.smtp.host || !config.smtp.user || !config.smtp.pass) {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }

  return transporter;
}

let contactTransporter;

/** Transport for the contact identity: its own mailbox when CONTACT_SMTP_* is set, otherwise the shared SMTP account. */
export function getContactTransporter() {
  if (!config.smtp.contactUser || !config.smtp.contactPass) return getTransporter();
  if (!config.smtp.host) return null;

  if (!contactTransporter) {
    contactTransporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: {
        user: config.smtp.contactUser,
        pass: config.smtp.contactPass,
      },
    });
  }

  return contactTransporter;
}

export function contactFrom() {
  return { name: BOOK_CALL_FROM_NAME, address: config.smtp.contactSender };
}

/** Gmail shows the mailbox local-part ("grow") unless a display name is set. */
function mailFrom(displayName = FROM_DISPLAY_NAME, address = config.smtp.from) {
  if (!address) return address;
  if (address.includes('<')) return address;
  return `"${displayName}" <${address}>`;
}

function formatAmount(amountMinor, currency) {
  const major = (amountMinor / 100).toFixed(2);
  if (currency === 'USD') return `$${major}`;
  return `${currency} ${major}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildEmailHtml({ title, intro, lines, footer, cta }) {
  const rows = lines
    .filter((line) => line.value)
    .map(
      (line) =>
        `<tr><td style="padding:8px 12px 8px 0;color:#555;font-size:14px;vertical-align:top;width:40%;">${escapeHtml(line.label)}</td><td style="padding:8px 0;color:#111;font-size:14px;font-weight:600;">${escapeHtml(line.value)}</td></tr>`
    )
    .join('');

  const ctaBlock =
    cta?.href && cta?.label
      ? `<p style="margin:24px 0 8px;"><a href="${escapeHtml(cta.href)}" style="display:inline-block;background:#2857C4;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:15px;font-weight:700;">${escapeHtml(cta.label)}</a></p>
         <p style="color:#666;font-size:12px;line-height:1.5;word-break:break-all;">If the button does not work, use this link:<br/><a href="${escapeHtml(cta.href)}" style="color:#2857C4;">${escapeHtml(cta.href)}</a></p>`
      : '';

  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#ffffff;">
      <h2 style="color:#2857C4;margin:0 0 12px;font-size:22px;">${escapeHtml(title)}</h2>
      ${intro ? `<p style="color:#444;font-size:15px;line-height:1.6;margin:0 0 20px;">${intro}</p>` : ''}
      <table style="width:100%;border-collapse:collapse;">${rows}</table>
      ${ctaBlock}
      <p style="color:#666;font-size:13px;margin-top:24px;line-height:1.5;">${footer || `Surely Placed · ${config.siteUrl}`}</p>
    </div>
  `;
}

function getRegistrationLines(order, customer) {
  const registration = order?.metadata?.registration || {};
  return [
    { label: 'Name', value: customer?.name },
    { label: 'Email', value: customer?.email },
    { label: 'Phone', value: customer?.contact },
    { label: 'Country', value: registration.country },
    { label: 'Current status', value: registration.status },
    { label: 'Visa status', value: registration.visa },
    { label: 'Experience', value: registration.experience },
  ];
}

function isWebinarOrder(plan, order) {
  return plan?.slug === 'webinar-live' || order?.metadata?.plan_slug === 'webinar-live';
}

function isFreeOrder(order) {
  return order?.amount_minor === 0 || order?.metadata?.payment_provider === 'free';
}

function getWebinarDatetimeLabel(order) {
  return (
    order?.metadata?.datetime_label ||
    order?.metadata?.datetimeLabel ||
    order?.metadata?.webinar_datetime_label ||
    WEBINAR_DATETIME
  );
}

export async function sendZoomRegistrationFailureAlert({ order, plan, customer, errorMessage }) {
  const transport = getTransporter();
  const teamEmail = config.smtp.webinarNotify || config.smtp.to;
  if (!transport || !teamEmail || !config.smtp.from) return;

  await transport.sendMail({
    from: mailFrom(),
    to: teamEmail,
    subject: `[Surely Placed] Zoom registration FAILED — ${customer?.name || order?.id}`,
    html: buildEmailHtml({
      title: 'Zoom webinar registration failed',
      intro:
        'Registration succeeded, but the attendee was not added to Zoom. Register them manually in Zoom or retry after checking ZOOM_* credentials.',
      lines: [
        { label: 'Customer', value: customer?.name },
        { label: 'Email', value: customer?.email },
        { label: 'Order ID', value: order?.id },
        { label: 'Plan', value: plan?.name || plan?.slug },
        { label: 'Error', value: errorMessage },
      ],
    }),
  });
}

export async function sendPaymentEmails({ order, plan, customer, payment }) {
  const transport = getTransporter();
  const teamEmail = config.smtp.webinarNotify || config.smtp.to;

  if (!transport || !teamEmail || !config.smtp.from) {
    console.warn('SMTP not configured — skipping payment emails');
    return;
  }

  const free = isFreeOrder(order);
  const amount = free ? 'Free' : formatAmount(order.amount_minor, order.currency);
  const webinar = isWebinarOrder(plan, order);
  const registrationLines = getRegistrationLines(order, customer);
  const zoom = order?.metadata?.zoom || {};
  const zoomJoinUrl = zoom.join_url || null;
  const portalJoinUrl = zoom.join_access_token
    ? `${(config.siteUrl || 'https://www.surelyplaced.com').replace(/\/$/, '')}/webinar/join?token=${encodeURIComponent(zoom.join_access_token)}`
    : null;
  // Customers get the single-device portal link; team email still gets raw Zoom URL for ops
  const customerJoinUrl = portalJoinUrl || zoomJoinUrl;
  const datetimeLabel = getWebinarDatetimeLabel(order);

  const paymentLines = [
    { label: 'Plan', value: plan?.name || 'N/A' },
    { label: free ? 'Price' : 'Amount paid', value: amount },
    { label: 'Webinar date', value: webinar ? datetimeLabel : null },
    { label: 'Order ID', value: order.id },
    { label: 'Payment ID', value: free ? null : payment?.paypal_payment_id || 'Confirmed' },
    { label: 'Zoom registrant ID', value: zoom.registrant_id || null },
    { label: 'Portal join link (1 device)', value: portalJoinUrl },
    { label: 'Zoom join link (raw)', value: zoomJoinUrl },
    {
      label: 'Zoom status',
      value: zoom.error ? `FAILED: ${zoom.error}` : zoomJoinUrl ? 'Registered' : null,
    },
    ...registrationLines,
  ];

  await transport.sendMail({
    from: mailFrom(),
    to: teamEmail,
    subject: webinar
      ? `[Surely Placed] New webinar registration — ${customer?.name}`
      : `[Surely Placed] Payment received — ${plan?.name}`,
    html: buildEmailHtml({
      title: webinar ? 'New webinar registration' : 'New payment received',
      intro: webinar
        ? free
          ? 'A new attendee has registered for the live career webinar.'
          : 'A new attendee has registered and paid for the live career webinar.'
        : 'A new payment has been completed on Surely Placed.',
      lines: paymentLines,
    }),
  });

  if (customer?.email) {
    const siteUrl = (config.siteUrl || 'https://www.surelyplaced.com').replace(/\/$/, '');
    const supportEmail = config.smtp.from || config.smtp.to || 'support@surelyplaced.com';

    const customerHtml = webinar
      ? buildWebinarConfirmationHtml({
          customerName: customer.name,
          datetimeLabel,
          amountPaid: free ? null : amount,
          orderId: order.id,
          joinUrl: customerJoinUrl,
          logoUrl: `cid:${LOGO_CID}`,
          siteUrl,
          supportEmail,
          eventTitle: plan?.name || 'Live Career Webinar',
          calendarUrl: buildGoogleCalendarUrl({
            title: plan?.name || 'Surely Placed Live Webinar',
            datetimeLabel,
            joinUrl: customerJoinUrl,
            siteUrl,
          }),
        })
      : buildEmailHtml({
          title: 'Payment confirmed',
          intro: 'Thank you for your payment. Your registration is confirmed.',
          lines: [
            { label: 'Event', value: plan?.name },
            { label: 'Amount paid', value: amount },
            { label: 'Status', value: 'Confirmed' },
            { label: 'Order ID', value: order.id },
          ],
          footer: `Questions? Reply to this email or contact us at ${supportEmail}.`,
        });

    await transport.sendMail({
      from: mailFrom(),
      to: customer.email,
      subject: webinar
        ? "You're registered! Surely Placed Live Webinar"
        : 'Your Surely Placed payment confirmation',
      html: customerHtml,
      ...(webinar
        ? {
            attachments: [
              {
                filename: 'logo-icon.png',
                path: LOGO_PATH,
                cid: LOGO_CID,
              },
            ],
          }
        : {}),
    });
  }
}

export async function sendWebinarJoinOtpEmail({ to, name, otp }) {
  const transport = getTransporter();
  if (!transport || !config.smtp.from) {
    throw new Error('SMTP is not configured — cannot send join verification code');
  }

  const safeName = name || 'there';
  await transport.sendMail({
    from: mailFrom(),
    to,
    subject: `${otp} is your Surely Placed webinar access code`,
    html: buildEmailHtml({
      title: 'Webinar access code',
      intro: `Hi ${safeName}, use this code to open your Zoom seat. It expires in 10 minutes.`,
      lines: [
        { label: 'Access code', value: String(otp) },
        {
          label: 'Note',
          value:
            'Only the email that registered for this webinar can use this code. Do not share it.',
        },
      ],
    }),
  });
}

export async function sendWaitlistSignupAlert({ name, email, contact, alreadyJoined = false }) {
  const transport = getTransporter();
  const teamEmail = config.smtp.webinarNotify || config.smtp.to;
  if (!transport || !teamEmail || !config.smtp.from) return;

  await transport.sendMail({
    from: mailFrom(),
    to: teamEmail,
    subject: alreadyJoined
      ? `[Surely Placed] Webinar waitlist (re-joined) — ${name}`
      : `[Surely Placed] Webinar waitlist — ${name}`,
    html: buildEmailHtml({
      title: alreadyJoined ? 'Waitlist signup (re-joined)' : 'New webinar waitlist signup',
      intro: alreadyJoined
        ? 'Someone already on the waitlist submitted the notify form again. They are re-queued for the next seats-open email.'
        : 'Someone wants to be notified when the next webinar is scheduled.',
      lines: [
        { label: 'Name', value: name },
        { label: 'Email', value: email },
        { label: 'Phone', value: contact },
        { label: 'Status', value: alreadyJoined ? 'Re-joined' : 'New' },
      ],
    }),
  });
}

/** Notify waitlist leads that a webinar is now open for registration. */
export async function sendWaitlistOpenedEmails({ recipients, webinar }) {
  const transport = getTransporter();
  if (!transport || !config.smtp.from || !recipients?.length) return;

  const title = webinar?.title || 'Live Career Webinar';
  const when = webinar?.datetimeLabel || webinar?.datetime_label || 'soon';
  const siteUrl = (config.siteUrl || 'https://www.surelyplaced.com').replace(/\/$/, '');
  const href = `${siteUrl}/webinar`;
  const supportEmail = config.smtp.from || config.smtp.to || 'support@surelyplaced.com';
  const priceCents = webinar?.priceCents ?? webinar?.price_cents;
  const priceLabel =
    typeof priceCents === 'number' ? `$${(priceCents / 100).toFixed(2)}` : null;
  const seatsTotal = webinar?.seatsTotal ?? webinar?.seats_total ?? null;

  for (const person of recipients) {
    if (!person?.email) continue;
    const html = buildWaitlistOpenedHtml({
      customerName: person.name,
      eventTitle: title,
      datetimeLabel: when,
      reserveUrl: href,
      logoUrl: `cid:${LOGO_CID}`,
      siteUrl,
      supportEmail,
      priceLabel,
      seatsTotal,
    });

    await transport.sendMail({
      from: mailFrom(),
      to: person.email,
      subject: `Seats are open — ${title}`,
      html,
      attachments: [
        {
          filename: 'logo-icon.png',
          path: LOGO_PATH,
          cid: LOGO_CID,
        },
      ],
    });
  }
}

function bookCallWhenLabel(bookedCall) {
  if (bookedCall.preferred_call_window) {
    return callWindowLabel(bookedCall.preferred_call_window) || bookedCall.metadata?.preferred_call_window_label || '';
  }
  return bookedCall.preferred_datetime
    ? formatPreferredCallLabel(bookedCall.preferred_datetime, bookedCall.timezone)
    : '';
}

/** Customer acknowledgement for a Book A Call request. Contains no meeting link or calendar invite. */
export function buildBookCallAcknowledgementEmail(bookedCall) {
  const siteUrl = (config.siteUrl || 'https://www.surelyplaced.com').replace(/\/$/, '');
  const supportEmail = config.smtp.contactSender;
  const firstName = String(bookedCall.name || '').trim().split(/\s+/)[0] || 'there';
  const whenLabel = bookCallWhenLabel(bookedCall);
  const timezone = bookedCall.preferred_call_window
    ? formatTimezoneLabel(bookedCall.timezone)
    : bookedCall.timezone;
  const reference = String(bookedCall.id || '').slice(0, 8).toUpperCase();

  const subject = "We've received your call request | Surely Placed";
  const intro =
    `Hi ${escapeHtml(firstName)}, thank you for reaching out to Surely Placed. Your request for a call has been received. ` +
    'A Surely Placed advisor will contact you on WhatsApp or by email to confirm a suitable time for the call.';
  const lines = [
    { label: 'Preferred time to call', value: whenLabel },
    { label: 'Your timezone', value: timezone },
    { label: 'WhatsApp number', value: bookedCall.mobile },
    { label: 'Reference', value: reference },
  ];

  const html = buildEmailHtml({
    title: "We've received your call request",
    intro,
    lines,
    footer: `There is nothing else you need to do for now. Questions? Reply to this email or contact us at ${escapeHtml(supportEmail)}.<br/>Surely Placed · ${escapeHtml(siteUrl)}`,
  });

  const text = [
    `Hi ${firstName},`,
    '',
    'Thank you for reaching out to Surely Placed. Your request for a call has been received.',
    'A Surely Placed advisor will contact you on WhatsApp or by email to confirm a suitable time for the call.',
    '',
    ...lines.filter((line) => line.value).map((line) => `${line.label}: ${line.value}`),
    '',
    `Questions? Reply to this email or contact us at ${supportEmail}.`,
    `Surely Placed · ${siteUrl}`,
  ].join('\n');

  return { subject, html, text };
}

function deliveryLabel(result) {
  if (!result) return null;
  if (result.status === 'failed') return `FAILED: ${result.error || 'unknown error'}`;
  if (result.status === 'skipped') return `Skipped (${result.reason || 'not configured'})`;
  return result.status;
}

export function buildBookCallTeamEmail(bookedCall, { sheet, acknowledgement } = {}) {
  const meta = bookedCall.metadata || {};
  const details = meta.details && typeof meta.details === 'object' ? meta.details : {};
  const sheetLine =
    sheet?.status === 'failed'
      ? `FAILED, add this request to the Booked Calls sheet manually (${sheet.error || 'unknown error'})`
      : deliveryLabel(sheet);

  const lines = [
    { label: 'Name', value: bookedCall.name },
    { label: 'WhatsApp / phone', value: bookedCall.mobile },
    { label: 'Email', value: bookedCall.email || '(not provided)' },
    { label: 'Preferred time', value: bookCallWhenLabel(bookedCall) },
    { label: 'Timezone', value: bookedCall.preferred_call_window ? formatTimezoneLabel(bookedCall.timezone) : bookedCall.timezone },
    { label: 'Message', value: bookedCall.query },
    { label: 'Source', value: meta.source },
    ...Object.entries(details).map(([label, value]) => ({ label, value })),
    { label: 'SMS consent', value: meta.sms_consent ? 'Yes' : 'No' },
    { label: 'Acknowledgement email', value: deliveryLabel(acknowledgement) },
    { label: 'Spreadsheet', value: sheetLine },
    { label: 'Request ID', value: bookedCall.id },
  ];

  return {
    subject: `[Surely Placed] Book a call request: ${bookedCall.name}`,
    html: buildEmailHtml({
      title: 'New Book A Call request',
      intro:
        'A customer asked for a call from the website. Contact them on WhatsApp or by email to confirm a suitable time. No meeting has been scheduled automatically.',
      lines,
    }),
  };
}

/**
 * Book A Call emails: acknowledgement to the customer, then a notification to the team.
 * Never throws; returns the delivery status of each email.
 */
export async function sendBookCallEmails(bookedCall, { sheet, attachments = [] } = {}) {
  const at = () => new Date().toISOString();
  const transport = getContactTransporter();
  const teamEmail = config.smtp.webinarNotify || config.smtp.to;
  const from = contactFrom();

  if (!transport) {
    console.warn('SMTP not configured; skipping book-a-call emails');
    const skipped = { status: 'skipped', reason: 'smtp_not_configured', at: at() };
    return { acknowledgement: skipped, team: skipped };
  }

  let acknowledgement;
  if (!bookedCall.email) {
    acknowledgement = { status: 'skipped', reason: 'no_email', at: at() };
  } else {
    try {
      const message = buildBookCallAcknowledgementEmail(bookedCall);
      await transport.sendMail({ from, replyTo: config.smtp.contactSender, to: bookedCall.email, ...message });
      acknowledgement = { status: 'sent', at: at() };
    } catch (error) {
      console.error('Book-a-call acknowledgement email failed:', error.message);
      acknowledgement = { status: 'failed', error: error.message.slice(0, 300), at: at() };
    }
  }

  let team;
  if (!teamEmail) {
    team = { status: 'skipped', reason: 'no_team_email', at: at() };
  } else {
    try {
      const message = buildBookCallTeamEmail(bookedCall, { sheet, acknowledgement });
      await transport.sendMail({ from, to: teamEmail, ...message, attachments });
      team = { status: 'sent', at: at() };
    } catch (error) {
      console.error('Book-a-call team email failed:', error.message);
      team = { status: 'failed', error: error.message.slice(0, 300), at: at() };
    }
  }

  return { acknowledgement, team };
}

function mentorCohortLabel(value) {
  return MENTOR_COHORTS[value] || value || 'Not specified';
}

/** Notification for a /coach-form mentorship application. Every applicant-provided value is escaped. */
export function buildMentorApplicationEmail(application) {
  const submittedAt = new Date(application.created_at || Date.now());
  const sections = [
    {
      title: 'Personal Information',
      lines: [
        { label: 'Full Name', value: application.name },
        { label: 'Personal Email', value: application.personal_email },
        { label: 'Phone Number', value: application.mobile },
      ],
    },
    {
      title: 'Professional Background',
      lines: [
        { label: 'Currently Employed', value: application.is_currently_working ? 'Yes' : 'No' },
        { label: 'Current or Most Recent Role', value: application.current_role },
        { label: 'Current or Most Recent Company', value: application.company },
        { label: 'Years of Experience', value: String(application.years_experience ?? '') },
        { label: 'Work Email', value: application.work_email },
        { label: 'LinkedIn Profile / Portfolio', value: application.linkedin_url },
        { label: 'Domain Expertise', value: application.domain_expertise },
        { label: 'Preferred Cohorts to Coach', value: mentorCohortLabel(application.preferred_cohort) },
      ],
    },
    {
      title: 'Application Details',
      lines: [
        { label: 'Application ID', value: application.id },
        { label: 'Submitted At', value: submittedAt.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC') },
        { label: 'Resume Filename', value: application.cv_filename },
      ],
    },
  ];

  const sectionHtml = sections
    .map(
      (section) =>
        `<h3 style="margin:24px 0 8px;color:#0E1B3D;font-size:16px;">${escapeHtml(section.title)}</h3>
      <table style="width:100%;border-collapse:collapse;">${section.lines
        .map(
          (line) =>
            `<tr><td style="padding:6px 12px 6px 0;color:#555;font-size:14px;vertical-align:top;width:42%;">${escapeHtml(line.label)}</td><td style="padding:6px 0;color:#111;font-size:14px;font-weight:600;word-break:break-word;">${escapeHtml(line.value || '—')}</td></tr>`
        )
        .join('')}</table>`
    )
    .join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#ffffff;">
      <h2 style="color:#2857C4;margin:0 0 12px;font-size:22px;">New Mentorship Program Application</h2>
      <p style="color:#444;font-size:15px;line-height:1.6;margin:0;">A new application has been submitted through the Surely Placed website. The applicant's resume is attached.</p>
      ${sectionHtml}
      <p style="color:#666;font-size:13px;margin-top:24px;line-height:1.5;">Reply to this email to contact the applicant directly.</p>
    </div>
  `;

  const text = [
    'New Mentorship Program Application',
    '',
    'A new application has been submitted through the Surely Placed website. The applicant\'s resume is attached.',
    ...sections.flatMap((section) => ['', section.title, ...section.lines.map((line) => `- ${line.label}: ${line.value || '—'}`)]),
  ].join('\n');

  return { subject: `Mentorship Program Application - ${application.name}`, html, text };
}

/** Full mail options for the mentorship notification. The recipient is fixed server-side. */
export function buildMentorApplicationMessage(application, attachment) {
  return {
    from: contactFrom(),
    to: config.mentorApplications.to,
    replyTo: { name: application.name, address: application.personal_email },
    ...buildMentorApplicationEmail(application),
    attachments: [attachment],
  };
}

/**
 * Sends the mentorship notification to contact@surelyplaced.com with the resume attached.
 * Throws when SMTP is not configured or the provider does not accept the message, so the caller can record the failure.
 */
export async function sendMentorApplicationEmail(application, { attachment }) {
  const transport = getContactTransporter();
  if (!transport) {
    const error = new Error('SMTP is not configured');
    error.code = 'SMTP_NOT_CONFIGURED';
    throw error;
  }

  const message = buildMentorApplicationMessage(application, attachment);
  const info = await transport.sendMail(message);

  if (!info?.accepted?.includes(message.to)) {
    const error = new Error('The mail server did not accept the recipient');
    error.code = 'RECIPIENT_NOT_ACCEPTED';
    throw error;
  }
  return { messageId: info.messageId || null };
}

const DUBAI_THANK_YOU_URL = 'https://www.surelyplaced.com/dubai/thank-you';

/** Payment link for a Dubai programme application. Sent only after the booked_calls row exists. */
export async function sendDubaiScholarshipPaymentEmail(bookedCall) {
  const transport = getContactTransporter();
  const to = String(bookedCall?.email || '').trim();
  if (!transport) {
    const error = new Error('SMTP is not configured');
    error.code = 'SMTP_NOT_CONFIGURED';
    throw error;
  }
  if (!to) {
    throw new Error('Applicant email is missing');
  }

  const siteUrl = String(config.siteUrl || '').replace(/\/$/, '');
  if (!siteUrl) {
    throw new Error('SITE_URL is not configured');
  }

  // DUBAI_STEP1_EMAIL_LINK_MODE=payment restores the signed scholarship payment link below.
  let href = DUBAI_THANK_YOU_URL;
  if (config.dubai?.step1EmailLinkMode === 'payment') {
    const token = signScholarshipToken(bookedCall.id);
    href = `${siteUrl}/scholarship?token=${encodeURIComponent(token)}`;
  }
  const firstName = String(bookedCall.name || '').trim().split(/\s+/)[0] || 'there';
  const html = buildEmailHtml({
    title: 'Complete your payment',
    intro: `Hi ${escapeHtml(firstName)}, complete payment to continue your Dubai programme application.`,
    lines: [],
    cta: { href, label: 'Complete payment' },
  });
  const text = [
    `Hi ${firstName},`,
    '',
    'Complete payment to continue your Dubai programme application.',
    '',
    href,
    '',
    `Surely Placed · ${siteUrl}`,
  ].join('\n');

  await transport.sendMail({
    from: contactFrom(),
    to,
    subject: 'Complete payment to continue your Dubai programme application',
    html,
    text,
  });
}

export async function sendAtsLeadNotification(lead, reportMeta = {}) {
  const transport = getTransporter();
  const to = config.smtp.webinarNotify || config.smtp.to;
  if (!transport || !to) return;

  const lines = [
    `Name: ${lead.name}`,
    `Email: ${lead.email}`,
    `Phone: ${lead.phone || '—'}`,
    `Visa: ${lead.visa || '—'}`,
    `Add-ons: ${lead.addons?.length ? lead.addons.join(', ') : 'none'}`,
    `ATS score: ${reportMeta.ats_score ?? '—'}`,
    `Target: ${reportMeta.target_role || '—'} @ ${reportMeta.target_company || '—'}`,
    `Mode: ${reportMeta.mode || '—'}`,
    `Report: ${reportMeta.report_id || '—'}`,
    `Source: resume-ats`,
  ];

  await transport.sendMail({
    from: mailFrom(),
    to,
    subject: `ATS lead — ${lead.name}${lead.addons?.includes('full_revamp') ? ' (revamp)' : ''}`,
    text: lines.join('\n'),
  });
}
