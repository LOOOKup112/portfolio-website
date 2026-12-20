import { HttpError } from './http.js';

export function str(v, field, { max = 255, min = 0, required = false } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw new HttpError(422, `${field} is required.`, { [field]: 'required' });
    return '';
  }
  if (typeof v !== 'string') throw new HttpError(422, `${field} must be text.`, { [field]: 'invalid' });
  const s = v.trim();
  if (required && !s) throw new HttpError(422, `${field} is required.`, { [field]: 'required' });
  if (s.length < min) throw new HttpError(422, `${field} must be at least ${min} characters.`, { [field]: 'too_short' });
  if (s.length > max) throw new HttpError(422, `${field} must be at most ${max} characters.`, { [field]: 'too_long' });
  return s;
}

export const bool = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);

export function slugify(s) {
  const slug = String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '');
  return slug || 'item';
}

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 254;

// Accepts '', site-relative paths ("/media/..") and http(s) URLs. Rejects javascript:, data:, protocol-relative, etc.
export function url(v, field, { max = 500 } = {}) {
  const s = str(v, field, { max });
  if (!s) return '';
  if (/[\u0000-\u001f\u007f\s]/.test(s)) throw new HttpError(422, `${field} is not a valid URL.`, { [field]: 'invalid' });
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') return s;
  } catch { /* fallthrough */ }
  throw new HttpError(422, `${field} must be a valid http(s) URL or a path starting with "/".`, { [field]: 'invalid' });
}

export const likeTerm = (q) => `%${String(q).replace(/[\\%_]/g, (c) => '\\' + c)}%`;

export function stringList(v, field, { maxItems = 20, maxLen = 40 } = {}) {
  let arr = v;
  if (typeof v === 'string') arr = v.split(',');
  if (!Array.isArray(arr)) throw new HttpError(422, `${field} must be a list.`, { [field]: 'invalid' });
  const out = [];
  for (const item of arr) {
    const s = String(item ?? '').trim().replace(/\s+/g, ' ');
    if (!s) continue;
    if (s.length > maxLen) throw new HttpError(422, `Each item in ${field} must be at most ${maxLen} characters.`, { [field]: 'too_long' });
    if (!out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  }
  if (out.length > maxItems) throw new HttpError(422, `${field} may have at most ${maxItems} items.`, { [field]: 'too_many' });
  return out;
}

export async function uniqueSlug(env, table, base, excludeId = 0) {
  const root = slugify(base);
  let slug = root, n = 1;
  for (;;) {
    const row = await env.DB.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).bind(slug, excludeId).first();
    if (!row) return slug;
    n += 1; slug = `${root}-${n}`;
  }
}
