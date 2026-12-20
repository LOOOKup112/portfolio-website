import { str, bool, url, stringList, uniqueSlug } from '../../../_lib/validate.js';
import { sanitizeHtml } from '../../../_lib/sanitize.js';
import { HttpError } from '../../../_lib/http.js';

export async function projectFields(env, body, existing) {
  const has = (k) => body[k] !== undefined;
  const d = {
    title: has('title') ? str(body.title, 'title', { required: true, max: 120 }) : existing?.title,
    summary: has('summary') ? str(body.summary, 'summary', { max: 300 }) : (existing?.summary ?? ''),
    description_html: has('description_html') ? await sanitizeHtml(body.description_html) : (existing?.description_html ?? ''),
    thumbnail: has('thumbnail') ? url(body.thumbnail, 'thumbnail') : (existing?.thumbnail ?? ''),
    category: has('category') ? str(body.category, 'category', { max: 40 }) : (existing?.category ?? ''),
    technologies: has('technologies') ? JSON.stringify(stringList(body.technologies, 'technologies', { maxItems: 20, maxLen: 30 })) : (existing?.technologies ?? '[]'),
    github_url: has('github_url') ? url(body.github_url, 'github_url') : (existing?.github_url ?? ''),
    live_url: has('live_url') ? url(body.live_url, 'live_url') : (existing?.live_url ?? ''),
    is_featured: has('is_featured') ? bool(body.is_featured) : (existing?.is_featured ?? 0),
    is_published: has('is_published') ? bool(body.is_published) : (existing?.is_published ?? 1),
  };
  if (!d.title) throw new HttpError(422, 'title is required.', { title: 'required' });
  d.slug = await uniqueSlug(env, 'portfolio_projects', (has('slug') && body.slug) ? body.slug : (existing?.slug || d.title), existing?.id || 0);
  return d;
}

export async function insertProject(env, d) {
  const max = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM portfolio_projects').first();
  const r = await env.DB.prepare(
    `INSERT INTO portfolio_projects (title, slug, summary, description_html, thumbnail, category, technologies, github_url, live_url, is_featured, is_published, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(d.title, d.slug, d.summary, d.description_html, d.thumbnail, d.category, d.technologies, d.github_url, d.live_url, d.is_featured, d.is_published, max.m + 1).run();
  return r.meta.last_row_id;
}
