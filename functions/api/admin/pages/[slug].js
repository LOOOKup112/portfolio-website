import { handle, ok, fail, readJson, HttpError } from '../../../_lib/http.js';
import { str, bool } from '../../../_lib/validate.js';
import { sanitizeHtml } from '../../../_lib/sanitize.js';
import { safeParse } from './index.js';

// Structured content of system pages may only contain text, numbers, booleans, arrays and plain objects.
function cleanJson(v, depth = 0) {
  if (depth > 5) throw new HttpError(422, 'Content is nested too deeply.');
  if (typeof v === 'string') return v.slice(0, 8000);
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (Array.isArray(v)) { if (v.length > 50) throw new HttpError(422, 'Too many list items.'); return v.map((x) => cleanJson(x, depth + 1)); }
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) { if (/^[\w-]{1,40}$/.test(k)) out[k] = cleanJson(val, depth + 1); }
    return out;
  }
  return '';
}

export const onRequestGet = handle(async ({ params, env }) => {
  const r = await env.DB.prepare('SELECT * FROM pages WHERE slug = ?').bind(params.slug).first();
  if (!r) return fail(404, 'Page not found.');
  return ok({ page: r.kind === 'system' ? { ...r, content: safeParse(r.content) } : r });
});

export const onRequestPut = handle(async ({ params, request, env }) => {
  const existing = await env.DB.prepare('SELECT * FROM pages WHERE slug = ?').bind(params.slug).first();
  if (!existing) return fail(404, 'Page not found.');
  const body = await readJson(request, 800_000);
  const title = body.title !== undefined ? str(body.title, 'title', { required: true, max: 120 }) : existing.title;
  let content = existing.content;
  if (body.content !== undefined) {
    if (existing.kind === 'system') {
      if (typeof body.content !== 'object' || body.content === null || Array.isArray(body.content)) throw new HttpError(422, 'content must be an object.');
      content = JSON.stringify(cleanJson(body.content));
      if (content.length > 100000) throw new HttpError(413, 'Content is too large.');
    } else content = await sanitizeHtml(body.content);
  }
  const isPublished = existing.kind === 'system' ? 1 : (body.is_published !== undefined ? bool(body.is_published) : existing.is_published);
  await env.DB.prepare('UPDATE pages SET title=?, content=?, is_published=?, seo_title=?, seo_description=?, updated_at=? WHERE slug=?').bind(
    title, content, isPublished,
    body.seo_title !== undefined ? str(body.seo_title, 'seo_title', { max: 120 }) : existing.seo_title,
    body.seo_description !== undefined ? str(body.seo_description, 'seo_description', { max: 300 }) : existing.seo_description,
    new Date().toISOString(), params.slug
  ).run();
  return ok({ updated: true });
});

export const onRequestDelete = handle(async ({ params, env }) => {
  const r = await env.DB.prepare("DELETE FROM pages WHERE slug = ? AND kind = 'custom'").bind(params.slug).run();
  return r.meta.changes ? ok({ deleted: true }) : fail(404, 'Custom page not found (built-in pages cannot be deleted).');
});
