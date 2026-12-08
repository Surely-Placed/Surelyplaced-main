import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const nodeEnv = process.env.NODE_ENV || 'development';
const envFile = nodeEnv === 'production' ? '.env.production' : '.env.development';

dotenv.config({ path: path.join(rootDir, envFile) });
// Local secrets (Razorpay, sheet). Gitignored. Does not override variables already set.
dotenv.config({ path: path.join(rootDir, '.env') });

function requireEnv(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name, fallback = '') {
  return process.env[name] ?? fallback;
}

export const PAYMENT_CURRENCY = 'USD';

export const config = {
  nodeEnv,
  port: Number(process.env.PORT || 8080),
  frontendOrigin: optionalEnv('FRONTEND_ORIGIN', 'http://localhost:3000'),
  siteUrl: optionalEnv('SITE_URL', 'http://localhost:3000'),
  databaseUrl: optionalEnv('DATABASE_URL'),
  db: {
    host: optionalEnv('DB_HOST', 'localhost'),
    port: Number(process.env.DB_PORT || 5432),
    database: optionalEnv('DB_NAME', 'theplugin'),
    user: optionalEnv('DB_USER', 'postgres'),
    password: optionalEnv('DB_PASSWORD', ''),
    schema: optionalEnv('DB_SCHEMA', 'surelyplaced'),
  },
  paypal: {
    clientId: optionalEnv('PAYPAL_CLIENT_ID'),
    clientSecret: optionalEnv('PAYPAL_CLIENT_SECRET'),
    mode: optionalEnv('PAYPAL_MODE', 'sandbox'), // sandbox | live
    webhookId: optionalEnv('PAYPAL_WEBHOOK_ID'),
  },
  razorpay: {
    keyId: optionalEnv('RAZORPAY_KEY_ID'),
    keySecret: optionalEnv('RAZORPAY_KEY_SECRET'),
    webhookSecret: optionalEnv('RAZORPAY_WEBHOOK_SECRET'),
  },
  smtp: {
    host: optionalEnv('SMTP_HOST'),
    port: Number(process.env.SMTP_PORT || 587),
    user: optionalEnv('SMTP_USER'),
    pass: optionalEnv('SMTP_APP_PASSWORD'),
    to: optionalEnv('CONTACT_TO_EMAIL'),
    from: optionalEnv('CONTACT_FROM_EMAIL'),
    webinarNotify: optionalEnv('WEBINAR_NOTIFY_EMAIL', optionalEnv('CONTACT_TO_EMAIL')),
    // Sender for Book A Call and mentorship emails. Never falls back to CONTACT_FROM_EMAIL (the webinar sender).
    // With Gmail it must be SMTP_USER itself or a verified "Send mail as" address of it, unless CONTACT_SMTP_* is set.
    contactSender: optionalEnv('CONTACT_SENDER_EMAIL') || optionalEnv('BOOK_CALL_FROM_EMAIL') || 'contact@surelyplaced.com',
    contactUser: optionalEnv('CONTACT_SMTP_USER'),
    contactPass: optionalEnv('CONTACT_SMTP_APP_PASSWORD'),
  },
  mentorApplications: {
    to: 'contact@surelyplaced.com',
  },
  zoom: {
    accountId: optionalEnv('ZOOM_ACCOUNT_ID'),
    clientId: optionalEnv('ZOOM_CLIENT_ID'),
    clientSecret: optionalEnv('ZOOM_CLIENT_SECRET'),
    // Optional fallback if no active webinar_events row yet
    meetingId: optionalEnv('ZOOM_MEETING_ID') || optionalEnv('ZOOM_WEBINAR_ID'),
    webinarId: optionalEnv('ZOOM_WEBINAR_ID') || optionalEnv('ZOOM_MEETING_ID'),
  },
  admin: {
    email: optionalEnv('WEBINAR_ADMIN_EMAIL', 'webinar@surelyplaced.com'),
    password: optionalEnv('WEBINAR_ADMIN_PASSWORD', 'webinarSSG@123'),
    tokenSecret: optionalEnv('WEBINAR_ADMIN_TOKEN_SECRET', 'sp-webinar-ops-token-v1'),
  },
  // Prepn admin session, used on this server only after a scholarship payment is captured.
  // Every value has a default. An empty username or password skips the Prepn call instead of failing boot.
  prepn: {
    adminBase: optionalEnv('PREPN_ADMIN_BASE', 'https://api.prepn.ai/admin'),
    adminUsername: optionalEnv('PREPN_ADMIN_USERNAME', ''),
    adminPassword: optionalEnv('PREPN_ADMIN_PASSWORD', ''),
    // Empty: <PREPN_SITE>/tests.
    testPage: optionalEnv('PREPN_TEST_PAGE', ''),
    // Shared with Prepn. Signs the email prefill on the handoff redirect. Empty: no prefill.
    handoffSecret: optionalEnv('PREPN_HANDOFF_SECRET', ''),
    // One-time session handoff (no OTP). Uses the admin login above unless both of these are set.
    // No staff login at all: no session, the user signs in on Prepn with email OTP.
    apiBase: optionalEnv('PREPN_API_BASE', 'https://api.prepn.ai/api/v1'),
    site: optionalEnv('PREPN_SITE', 'https://prepn.ai'),
    handoffUsername: optionalEnv('PREPN_HANDOFF_USERNAME', ''),
    handoffPassword: optionalEnv('PREPN_HANDOFF_PASSWORD', ''),
  },
  googleSheets: {
    // Google Apps Script web app URL (POST JSON). Sheet can be public/shared.
    webhookUrl: optionalEnv('GOOGLE_SHEETS_WEBHOOK_URL'),
  },
  webinarRegistrationSheet: {
    webhookUrl: optionalEnv('WEBINAR_REGISTRATION_SHEET_WEBHOOK_URL'),
  },
  enrollmentSheet: {
    spreadsheetId: optionalEnv('ENROLLMENT_SHEET_SPREADSHEET_ID'),
    sheetName: optionalEnv('ENROLLMENT_SHEET_NAME', 'Enrollment Requests'),
  },
  bookedCallSheet: {
    spreadsheetId: optionalEnv('BOOKED_CALL_SHEET_SPREADSHEET_ID'),
    sheetName: optionalEnv('BOOKED_CALL_SHEET_NAME', 'Booked Calls'),
    webhookUrl: optionalEnv('BOOKED_CALL_SHEET_WEBHOOK_URL'),
  },
  scholarship: {
    // HMAC secret for Dubai scholarship payment links. Required before those emails can be signed.
    tokenSecret: optionalEnv('SCHOLARSHIP_TOKEN_SECRET'),
  },
  dubaiLeadsSheet: {
    webhookUrl: optionalEnv('DUBAI_LEADS_SHEET_WEBHOOK_URL') || optionalEnv('GSHEET_WEBHOOK_URL'),
  },
  paymentsSheet: {
    // New Apps Script on the Payments spreadsheet only. Not the Dubai leads web app.
    webhookUrl: optionalEnv('PAYMENTS_SHEET_WEBHOOK_URL'),
  },
  smsConsentCrm: {
    webhookUrl: optionalEnv('SMS_CONSENT_CRM_WEBHOOK_URL'),
  },
  googleServiceAccount: {
    json: optionalEnv('GOOGLE_SERVICE_ACCOUNT_JSON'),
    credentialsPath: optionalEnv('GOOGLE_APPLICATION_CREDENTIALS'),
  },
};

export function assertPaymentsConfig() {
  requireEnv('PAYPAL_CLIENT_ID', config.paypal.clientId);
  requireEnv('PAYPAL_CLIENT_SECRET', config.paypal.clientSecret);
}
