import { handle, ok, readJson, HttpError } from '../../../_lib/http.js';
import { str, bool, slugify } from '../../../_lib/validate.js';
import { sanitizeHtml } from '../../../_lib/sanitize.js';

export const RESERVED = ['home','about','skills','experience','education','contact','admin','api','blog','portfolio','assets','media','p','post','page','login','sitemap','robots','404'];

export const onRequestGet = handle(async ({ env }) => {
  const { results } = await env.DB.prepare('SELECT id, slug, title, kind, content, is_published, seo_title, seo_description, updated_at FROM pages ORDER BY kind DESC, title').all();
  return ok({ pages: results.map((r) => (r.kind === 'system' ? { ...r, content: safeParse(r.content) } : r)) });
});

export function safeParse(s) { try { return JSON.parse(s || '{}'); } catch { return {}; } }

export const onRequestPost = handle(async ({ request, env }) => {
  const body = await readJson(request, 800_000);
  const title = str(body.title, 'title', { required: true, max: 120 });
  const slug = slugify(body.slug || title);
  if (RESERVED.includes(slug)) throw new HttpError(422, 'That slug is reserved. Please choose another.', { slug: 'reserved' });
  if (await env.DB.prepare('SELECT 1 FROM pages WHERE slug = ?').bind(slug).first()) throw new HttpError(409, 'A page with this slug already exists.');
  const content = await sanitizeHtml(body.content);
  await env.DB.prepare("INSERT INTO pages (slug, title, kind, content, is_published, seo_title, seo_description) VALUES (?, ?, 'custom', ?, ?, ?, ?)")
    .bind(slug, title, content, bool(body.is_published ?? 1), str(body.seo_title, 'seo_title', { max: 120 }), str(body.seo_description, 'seo_description', { max: 300 })).run();
  return ok({ page: { slug, title, kind: 'custom' } }, 201);
});
