/**
 * Minimal HTML form reading for Django admin pages. Enough to resubmit a form with
 * every field it already holds, the way a browser would.
 */

const ATTR_PATTERN = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;

export function decodeEntities(text) {
  return String(text || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function parseAttrs(source) {
  const attrs = {};
  for (const match of String(source || '').matchAll(ATTR_PATTERN)) {
    const name = match[1].toLowerCase();
    if (name in attrs) continue;
    const raw = match[2] ?? match[3] ?? match[4];
    attrs[name] = raw === undefined ? '' : decodeEntities(raw);
  }
  return attrs;
}

const SKIPPED_INPUT_TYPES = new Set(['submit', 'button', 'image', 'file', 'reset']);

function readSelect(attrs, inner) {
  const options = [];
  for (const match of inner.matchAll(/<option\b([^>]*)>([\s\S]*?)(?=<option\b|<\/optgroup>|$)/gi)) {
    const optionAttrs = parseAttrs(match[1]);
    const label = decodeEntities(match[2].replace(/<\/option>[\s\S]*$/i, '')).trim();
    options.push({ value: 'value' in optionAttrs ? optionAttrs.value : label, selected: 'selected' in optionAttrs });
  }
  const chosen = options.filter((option) => option.selected);
  if ('multiple' in attrs) return chosen.map((option) => option.value);
  if (chosen.length) return [chosen[0].value];
  return options.length ? [options[0].value] : [];
}

/** Fields a browser would submit for this form body, in document order. */
export function readFields(body) {
  const fields = [];
  const source = String(body || '');
  const pattern = /<textarea\b([^>]*)>([\s\S]*?)<\/textarea>|<select\b([^>]*)>([\s\S]*?)<\/select>|<input\b([^>]*)>/gi;
  for (const match of source.matchAll(pattern)) {
    if (match[1] !== undefined) {
      const attrs = parseAttrs(match[1]);
      if (!attrs.name || 'disabled' in attrs) continue;
      fields.push([attrs.name, decodeEntities(match[2].replace(/^\r?\n/, ''))]);
    } else if (match[3] !== undefined) {
      const attrs = parseAttrs(match[3]);
      if (!attrs.name || 'disabled' in attrs) continue;
      for (const value of readSelect(attrs, match[4])) fields.push([attrs.name, value]);
    } else {
      const attrs = parseAttrs(match[5]);
      const type = (attrs.type || 'text').toLowerCase();
      if (!attrs.name || 'disabled' in attrs || SKIPPED_INPUT_TYPES.has(type)) continue;
      if ((type === 'checkbox' || type === 'radio') && !('checked' in attrs)) continue;
      const fallback = type === 'checkbox' || type === 'radio' ? 'on' : '';
      fields.push([attrs.name, 'value' in attrs ? attrs.value : fallback]);
    }
  }
  return fields;
}

/** Every <form> on the page with its attributes and submitted fields. */
export function parseForms(html) {
  const forms = [];
  for (const match of String(html || '').matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    const attrs = parseAttrs(match[1]);
    forms.push({
      id: attrs.id || '',
      action: attrs.action || '',
      method: (attrs.method || 'get').toLowerCase(),
      fields: readFields(match[2]),
      html: match[2],
    });
  }
  return forms;
}

export function fieldValue(fields, name) {
  const found = fields.find(([key]) => key === name);
  return found ? found[1] : undefined;
}

export function hasField(fields, name) {
  return fields.some(([key]) => key === name);
}

/** Replaces every value for name with one value, appending it when absent. */
export function setField(fields, name, value) {
  const rest = fields.filter(([key]) => key !== name);
  return [...rest, [name, String(value)]];
}

export function dropField(fields, name) {
  return fields.filter(([key]) => key !== name);
}

export function encodeFields(fields) {
  const params = new URLSearchParams();
  for (const [key, value] of fields) params.append(key, value);
  return params.toString();
}

/** True when a Django admin page reports form errors. */
export function hasFormErrors(html) {
  return /class="[^"]*\berrornote\b/.test(html) || /class="[^"]*\berrorlist\b/.test(html);
}

/** True when the Django messages list holds a success message. */
export function hasSuccessMessage(html) {
  return /<li\b[^>]*class="[^"]*\bsuccess\b/.test(html);
}

/** Object ids linked from a Django admin changelist: /<app>/<model>/<id>/change/. */
export function changelistIds(html, modelPath) {
  const escaped = modelPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`${escaped}/([0-9]+)/change/`, 'g');
  const ids = [];
  for (const match of String(html || '').matchAll(pattern)) {
    if (!ids.includes(match[1])) ids.push(match[1]);
  }
  return ids;
}
