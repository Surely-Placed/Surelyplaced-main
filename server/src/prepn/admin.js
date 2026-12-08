/**
 * Server-side Prepn Django admin session. One cookie jar per run.
 * The admin password is read from the environment by the caller and sent only to the
 * admin login form on the configured admin origin. It is never logged or returned.
 */
import {
  changelistIds,
  dropField,
  encodeFields,
  fieldValue,
  hasField,
  hasFormErrors,
  hasSuccessMessage,
  parseForms,
  setField,
} from './form.js';

const USER_PATH = 'users/user';
const PRIVILEGE_FIELDS = ['is_staff', 'is_superuser', 'is_test_account'];
const MAX_CANDIDATES = 10;

export class PrepnAdminError extends Error {
  /**
   * @param {string} code short, log-safe reason
   * @param {{ ambiguous?: boolean, status?: number }} [options] ambiguous: the request may have taken effect
   */
  constructor(code, { ambiguous = false, status = 0 } = {}) {
    super(code);
    this.code = code;
    this.ambiguous = ambiguous;
    this.status = status;
  }
}

export function normalizeAdminBase(value) {
  let url;
  try {
    url = new URL(String(value || '').trim());
  } catch {
    return '';
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return '';
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

function readCookie(header) {
  const [pair, ...attrs] = String(header).split(';');
  const index = pair.indexOf('=');
  if (index <= 0) return null;
  const name = pair.slice(0, index).trim();
  const value = pair.slice(index + 1).trim();
  const expired = attrs.some((attr) => /^\s*max-age\s*=\s*(0|-\d+)\s*$/i.test(attr)) || value === '""' || value === '';
  return { name, value, expired };
}

function splitName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') };
}

/**
 * @param {{ base: string, username: string, password: string, fetchImpl?: typeof fetch, timeoutMs?: number }} options
 */
export function createAdminSession({ base, username, password, fetchImpl = globalThis.fetch, timeoutMs = 15000 }) {
  const root = normalizeAdminBase(base);
  if (!root) throw new PrepnAdminError('admin_base_invalid');
  const origin = new URL(root).origin;
  const loginUrl = `${root}/login/`;
  const jar = new Map();

  const userUrl = (id) => `${root}/${USER_PATH}/${encodeURIComponent(id)}/change/`;

  function absorb(response) {
    const headers = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    for (const header of headers) {
      const cookie = readCookie(header);
      if (!cookie) continue;
      if (cookie.expired) jar.delete(cookie.name);
      else jar.set(cookie.name, cookie.value);
    }
  }

  function resolve(action, pageUrl) {
    const target = new URL(action || pageUrl, pageUrl);
    if (target.origin !== origin) throw new PrepnAdminError('admin_form_offsite');
    return target.toString();
  }

  async function request(url, { method = 'GET', fields, referer, ambiguous = false } = {}) {
    if (new URL(url).origin !== origin) throw new PrepnAdminError('admin_form_offsite');
    const headers = { Accept: 'text/html', 'User-Agent': 'SurelyPlaced-Scholarship/1.0' };
    if (jar.size) headers.Cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    const init = { method, headers, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) };
    if (method === 'POST') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      headers.Referer = referer || url;
      headers.Origin = origin;
      init.body = encodeFields(fields || []);
    }
    let response;
    try {
      response = await fetchImpl(url, init);
    } catch {
      throw new PrepnAdminError('admin_unreachable', { ambiguous });
    }
    absorb(response);
    let html = '';
    try {
      html = await response.text();
    } catch {
      throw new PrepnAdminError('admin_unreadable', { ambiguous, status: response.status });
    }
    return { status: response.status, location: response.headers.get('location') || '', html };
  }

  function isLoginRedirect(page) {
    return page.status >= 300 && page.status < 400 && /\/login\/?(\?|$)/.test(new URL(page.location || '/', origin).pathname + '?');
  }

  function postForm(forms, predicate) {
    return forms.find((form) => form.method === 'post' && predicate(form)) || null;
  }

  async function getPage(url, code) {
    const page = await request(url);
    if (isLoginRedirect(page)) throw new PrepnAdminError('admin_session_lost', { status: page.status });
    if (page.status !== 200) throw new PrepnAdminError(code, { status: page.status });
    return page;
  }

  async function login() {
    const page = await request(loginUrl);
    if (page.status !== 200) throw new PrepnAdminError('admin_login_unavailable', { status: page.status });
    const form = postForm(parseForms(page.html), (item) => hasField(item.fields, 'csrfmiddlewaretoken') && /name=["']?password\b/.test(item.html));
    if (!form) throw new PrepnAdminError('admin_login_form_missing');
    let fields = setField(form.fields, 'username', username);
    fields = setField(fields, 'password', password);
    if (!fieldValue(fields, 'next')) fields = setField(fields, 'next', new URL(`${root}/`).pathname);
    const result = await request(resolve(form.action, loginUrl), { method: 'POST', fields, referer: loginUrl });
    const redirected = result.status >= 300 && result.status < 400;
    if (!redirected || isLoginRedirect(result)) throw new PrepnAdminError('admin_login_failed', { status: result.status });
  }

  async function getUserForm(id) {
    const url = userUrl(id);
    const page = await getPage(url, 'admin_user_unavailable');
    const forms = parseForms(page.html);
    const form = postForm(forms, (item) => hasField(item.fields, 'email') && hasField(item.fields, 'csrfmiddlewaretoken'));
    if (!form) throw new PrepnAdminError('admin_user_form_missing');
    return { id: String(id), url, form, forms };
  }

  async function findUserId(query, matches) {
    const page = await getPage(`${root}/${USER_PATH}/?q=${encodeURIComponent(query)}`, 'admin_search_failed');
    const ids = changelistIds(page.html, `/${USER_PATH}`).slice(0, MAX_CANDIDATES);
    for (const id of ids) {
      const user = await getUserForm(id);
      if (matches(user.form.fields)) return id;
    }
    return '';
  }

  function findUserIdByEmail(email) {
    const wanted = String(email).trim().toLowerCase();
    return findUserId(wanted, (fields) => String(fieldValue(fields, 'email') || '').trim().toLowerCase() === wanted);
  }

  function findUserIdByUsername(name) {
    return findUserId(name, (fields) => fieldValue(fields, 'username') === name);
  }

  /** Creates a user with no usable password and returns its id. */
  async function createUser(newUsername) {
    const addUrl = `${root}/${USER_PATH}/add/`;
    const page = await getPage(addUrl, 'admin_add_unavailable');
    const form = postForm(parseForms(page.html), (item) => hasField(item.fields, 'username') && hasField(item.fields, 'csrfmiddlewaretoken'));
    if (!form) throw new PrepnAdminError('admin_add_form_missing');
    if (!/name=["']?usable_password\b/.test(form.html)) throw new PrepnAdminError('admin_add_form_has_no_password_toggle');
    let fields = setField(form.fields, 'username', newUsername);
    fields = setField(fields, 'usable_password', 'false');
    fields = setField(setField(fields, 'password1', ''), 'password2', '');
    for (const name of PRIVILEGE_FIELDS) fields = dropField(fields, name);
    const result = await request(resolve(form.action, addUrl), { method: 'POST', fields, referer: addUrl });
    if (isLoginRedirect(result)) throw new PrepnAdminError('admin_session_lost', { status: result.status });
    const match = /\/users\/user\/([0-9]+)\/change\//.exec(result.location || '');
    if (result.status >= 300 && result.status < 400 && match) return match[1];
    throw new PrepnAdminError('admin_create_failed', { status: result.status });
  }

  /**
   * Makes sure the user carries this email, and the name when the name is empty.
   * A user we created (fresh) also has staff, superuser and test-account cleared.
   * A user that already existed keeps its flags. Returns the user's change page.
   */
  async function ensureProfile(id, { email, name, fresh = false }) {
    const user = await getUserForm(id);
    const wanted = String(email).trim().toLowerCase();
    let fields = user.form.fields;
    let changed = false;

    if (String(fieldValue(fields, 'email') || '').trim().toLowerCase() !== wanted) {
      fields = setField(fields, 'email', wanted);
      changed = true;
    }
    const fullName = String(name || '').trim();
    if (fullName && hasField(fields, 'name') && !String(fieldValue(fields, 'name')).trim()) {
      fields = setField(fields, 'name', fullName.slice(0, 150));
      changed = true;
    } else if (fullName && hasField(fields, 'first_name') && !String(fieldValue(fields, 'first_name')).trim()) {
      const { first, last } = splitName(fullName);
      fields = setField(fields, 'first_name', first.slice(0, 150));
      if (hasField(fields, 'last_name') && !String(fieldValue(fields, 'last_name')).trim()) {
        fields = setField(fields, 'last_name', last.slice(0, 150));
      }
      changed = true;
    }
    if (fresh && PRIVILEGE_FIELDS.some((field) => hasField(fields, field))) {
      for (const field of PRIVILEGE_FIELDS) fields = dropField(fields, field);
      changed = true;
    }
    if (!changed) return user;

    const result = await request(resolve(user.form.action, user.url), { method: 'POST', fields, referer: user.url });
    if (isLoginRedirect(result)) throw new PrepnAdminError('admin_session_lost', { status: result.status });
    if (result.status < 300 || result.status >= 400 || hasFormErrors(result.html)) {
      throw new PrepnAdminError('admin_update_failed', { status: result.status });
    }
    const saved = await getUserForm(id);
    if (String(fieldValue(saved.form.fields, 'email') || '').trim().toLowerCase() !== wanted) {
      throw new PrepnAdminError('admin_email_not_saved');
    }
    return saved;
  }

  /**
   * Submits grant-test once. Throws PrepnAdminError with ambiguous=true when the
   * outcome is unknown, so the caller does not submit it again.
   */
  async function grantTest(id, userPage) {
    const url = `${root}/${USER_PATH}/${encodeURIComponent(id)}/grant-test/`;
    const page = userPage || (await getUserForm(id));
    const grantForm = postForm(page.forms, (item) => /grant-test\/?$/.test(item.action));
    const csrf = fieldValue(grantForm?.fields || page.form.fields, 'csrfmiddlewaretoken') || jar.get('csrftoken') || '';
    if (!csrf) throw new PrepnAdminError('admin_csrf_missing');
    const fields = grantForm ? setField(grantForm.fields, 'csrfmiddlewaretoken', csrf) : [['csrfmiddlewaretoken', csrf]];
    const target = grantForm ? resolve(grantForm.action, page.url) : url;
    if (!/\/grant-test\/$/.test(new URL(target).pathname)) throw new PrepnAdminError('admin_grant_form_offsite');

    const result = await request(target, { method: 'POST', fields, referer: page.url, ambiguous: true });
    if (isLoginRedirect(result)) throw new PrepnAdminError('admin_session_lost', { status: result.status });
    if (result.status >= 300 && result.status < 400) return;
    if (result.status === 200 && hasSuccessMessage(result.html)) return;
    if (result.status === 200 && hasFormErrors(result.html)) throw new PrepnAdminError('admin_grant_rejected', { status: 200 });
    if (result.status === 200 && parseForms(result.html).some((form) => /grant-test\/?$/.test(form.action))) {
      throw new PrepnAdminError('admin_grant_needs_confirmation', { status: 200 });
    }
    if (result.status >= 400 && result.status < 500) throw new PrepnAdminError('admin_grant_refused', { status: result.status });
    throw new PrepnAdminError('admin_grant_unknown', { ambiguous: true, status: result.status });
  }

  return { login, findUserIdByEmail, findUserIdByUsername, createUser, ensureProfile, grantTest };
}
