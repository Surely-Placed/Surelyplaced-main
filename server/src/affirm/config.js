import '../config.js';

export const AFFIRM_HOSTS = {
  sandbox: {
    api: 'https://sandbox.affirm.com',
    sdk: 'https://cdn1-sandbox.affirm.com/js/v2/affirm.js',
  },
  production: {
    api: 'https://api.affirm.com',
    sdk: 'https://cdn1.affirm.com/js/v2/affirm.js',
  },
};

export const CAPTURE_MODES = ['manual', 'automatic'];

function flag(env, name, fallback = false) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  return /^(1|true|yes|on)$/i.test(String(raw).trim());
}

function int(env, name, fallback, { min, max }) {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

function trimmed(env, name) {
  return String(env[name] ?? '').trim();
}

/**
 * Reads and validates the Affirm configuration. Never throws for missing credentials; instead it
 * reports what is missing so the integration stays disabled rather than failing open.
 */
export function loadAffirmConfig(env = process.env) {
  const problems = [];
  const environment = trimmed(env, 'AFFIRM_ENV') || 'sandbox';
  if (!['sandbox', 'production'].includes(environment)) {
    problems.push('AFFIRM_ENV must be "sandbox" or "production"');
  }
  const isProduction = environment === 'production';
  const productionEnabled = flag(env, 'AFFIRM_PRODUCTION_ENABLED');
  if (isProduction && !productionEnabled) {
    problems.push('AFFIRM_ENV=production requires AFFIRM_PRODUCTION_ENABLED=true');
  }

  const keys = {
    sandbox: {
      publicKey: trimmed(env, 'AFFIRM_SANDBOX_PUBLIC_API_KEY'),
      privateKey: trimmed(env, 'AFFIRM_SANDBOX_PRIVATE_API_KEY'),
    },
    production: {
      publicKey: trimmed(env, 'AFFIRM_PRODUCTION_PUBLIC_API_KEY'),
      privateKey: trimmed(env, 'AFFIRM_PRODUCTION_PRIVATE_API_KEY'),
    },
  };
  const selected = keys[environment] || { publicKey: '', privateKey: '' };
  if (!selected.publicKey || !selected.privateKey) {
    problems.push(`Missing ${environment} Affirm API keys (AFFIRM_${environment.toUpperCase()}_PUBLIC_API_KEY / _PRIVATE_API_KEY)`);
  }
  if (
    keys.sandbox.privateKey &&
    keys.production.privateKey &&
    (keys.sandbox.privateKey === keys.production.privateKey || keys.sandbox.publicKey === keys.production.publicKey)
  ) {
    problems.push('Sandbox and production Affirm keys must be different');
  }

  let apiBaseUrl = AFFIRM_HOSTS[environment]?.api || AFFIRM_HOSTS.sandbox.api;
  const override = trimmed(env, 'AFFIRM_API_BASE_URL_OVERRIDE');
  if (override) {
    if (isProduction || (env.NODE_ENV || 'development') === 'production') {
      problems.push('AFFIRM_API_BASE_URL_OVERRIDE is only allowed for local sandbox testing');
    } else {
      apiBaseUrl = override.replace(/\/$/, '');
    }
  }

  const requestedCapture = (trimmed(env, 'AFFIRM_CAPTURE_MODE') || 'manual').toLowerCase();
  if (!CAPTURE_MODES.includes(requestedCapture)) problems.push('AFFIRM_CAPTURE_MODE must be "manual" or "automatic"');
  const autoCaptureApproved = flag(env, 'AFFIRM_PRODUCTION_AUTO_CAPTURE_APPROVED');
  // Automatic production capture stays off until Affirm confirms the permitted capture timing.
  const captureMode =
    requestedCapture === 'automatic' && (!isProduction || autoCaptureApproved) ? 'automatic' : 'manual';

  const siteUrl = (trimmed(env, 'AFFIRM_SITE_URL') || trimmed(env, 'SITE_URL') || 'http://localhost:3000').replace(/\/$/, '');
  const apiPublicUrl = (trimmed(env, 'AFFIRM_API_PUBLIC_URL') || trimmed(env, 'API_PUBLIC_URL') || '').replace(/\/$/, '');
  if (isProduction && (!siteUrl.startsWith('https://') || (apiPublicUrl && !apiPublicUrl.startsWith('https://')))) {
    problems.push('Production Affirm callback and return URLs must use HTTPS');
  }
  if (isProduction && !apiPublicUrl) problems.push('AFFIRM_API_PUBLIC_URL is required in production (Affirm posts the redirect confirmation there)');

  const enabled = flag(env, 'AFFIRM_ENABLED');
  const ready = enabled && problems.length === 0;

  return {
    enabled,
    ready,
    problems,
    environment: isProduction ? 'production' : 'sandbox',
    isProduction,
    productionEnabled,
    publicKey: selected.publicKey,
    privateKey: selected.privateKey,
    apiBaseUrl,
    sdkUrl: AFFIRM_HOSTS[isProduction ? 'production' : 'sandbox'].sdk,
    merchantName: trimmed(env, 'AFFIRM_MERCHANT_NAME') || 'Surely Placed',
    captureMode,
    requestedCaptureMode: requestedCapture,
    publicCheckoutEnabled: flag(env, 'AFFIRM_PUBLIC_CHECKOUT_ENABLED'),
    invoiceCheckoutEnabled: flag(env, 'AFFIRM_INVOICE_CHECKOUT_ENABLED', !isProduction),
    paymentLinkTtlHours: int(env, 'AFFIRM_PAYMENT_LINK_TTL_HOURS', 168, { min: 1, max: 24 * 60 }),
    publicCheckoutTtlHours: int(env, 'AFFIRM_PUBLIC_CHECKOUT_TTL_HOURS', 24, { min: 1, max: 24 * 14 }),
    checkoutSessionTtlMinutes: int(env, 'AFFIRM_CHECKOUT_SESSION_TTL_MINUTES', 60, { min: 5, max: 24 * 60 }),
    requestTimeoutMs: int(env, 'AFFIRM_REQUEST_TIMEOUT_MS', 10_000, { min: 1000, max: 60_000 }),
    maxAmountCents: int(env, 'AFFIRM_MAX_AMOUNT_CENTS', 3_000_000, { min: 100, max: 10_000_000 }),
    minAmountCents: int(env, 'AFFIRM_MIN_AMOUNT_CENTS', 5000, { min: 1, max: 10_000_000 }),
    fulfillmentEnabled: flag(env, 'AFFIRM_FULFILLMENT_ENABLED'),
    acknowledgementEmailEnabled: flag(env, 'AFFIRM_ACKNOWLEDGEMENT_EMAIL_ENABLED'),
    emailFrom: trimmed(env, 'AFFIRM_EMAIL_FROM') || 'contact@surelyplaced.com',
    supportEmail: trimmed(env, 'AFFIRM_SUPPORT_EMAIL') || 'contact@surelyplaced.com',
    sandboxEmailRecipient: trimmed(env, 'AFFIRM_SANDBOX_EMAIL_RECIPIENT'),
    siteUrl,
    apiPublicUrl,
    assessmentProvider: trimmed(env, 'AFFIRM_ASSESSMENT_PROVIDER'),
  };
}

let cached;
export function affirmConfig() {
  cached ??= loadAffirmConfig();
  return cached;
}

/** Test hook: replace the active configuration. */
export function setAffirmConfig(next) {
  cached = next;
}

/** Customer-safe summary of the integration state. Never includes secrets. */
export function publicAffirmStatus(cfg = affirmConfig()) {
  return {
    enabled: cfg.ready,
    environment: cfg.environment,
    public_checkout_enabled: cfg.ready && cfg.publicCheckoutEnabled,
    invoice_checkout_enabled: cfg.ready && cfg.invoiceCheckoutEnabled,
  };
}
