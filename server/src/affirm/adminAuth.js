import { config } from '../config.js';
import { requireAdmin } from '../middleware/adminAuth.js';

/**
 * Affirm admin boundary: the existing ops-dashboard login (no new auth system), plus a fail-closed
 * check. Financial actions stay unavailable while the admin token secret or password are the
 * defaults published in source, because tokens signed with a public secret can be forged.
 */

const SOURCE_DEFAULT_SECRET = 'sp-webinar-ops-token-v1';
const SOURCE_DEFAULT_PASSWORD = 'webinarSSG@123';

export function adminHardeningProblems(admin = config.admin, env = process.env) {
  const problems = [];
  if (!admin.tokenSecret || admin.tokenSecret === SOURCE_DEFAULT_SECRET || admin.tokenSecret.length < 32) {
    problems.push('WEBINAR_ADMIN_TOKEN_SECRET must be set to a private random value of at least 32 characters');
  }
  if (!admin.password || admin.password === SOURCE_DEFAULT_PASSWORD || admin.password.length < 12) {
    problems.push('WEBINAR_ADMIN_PASSWORD must be changed from the default and be at least 12 characters');
  }
  const localOverride =
    (env.NODE_ENV || 'development') !== 'production' &&
    (env.AFFIRM_ENV || 'sandbox') === 'sandbox' &&
    /^(1|true|yes)$/i.test(String(env.AFFIRM_ALLOW_DEFAULT_ADMIN_CREDENTIALS_FOR_LOCAL_SANDBOX || ''));
  return localOverride ? [] : problems;
}

/** Authenticates first so unauthenticated callers cannot learn whether the admin credentials are weak. */
export function requireAffirmAdmin(req, res, next) {
  return requireAdmin(req, res, () => {
    const problems = adminHardeningProblems();
    if (problems.length) {
      return res.status(503).json({ error: 'Affirm administration is locked until the admin credentials are hardened.', code: 'admin_auth_not_hardened', problems });
    }
    req.affirmActor = { type: 'ADMIN', id: config.admin.email || 'admin' };
    return next();
  });
}
