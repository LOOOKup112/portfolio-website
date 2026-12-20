// Blog helpers shared by public and admin endpoints.
import { HttpError } from './http.js';
import { str, bool, url, slugify, stringList, uniqueSlug } from './validate.js';
import { sanitizeHtml } from './sanitize.js';

export const LIVE = "p.status IN ('published','scheduled') AND p.published_at IS NOT NULL AND p.published_at <= ?";

export const readingMinutes = (html) => {
  const words = html.replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
};

export async function attachTags(env, posts) {
  if (!posts.length) return posts;
  const ids = posts.map((p) => p.id);
  const { results } = await env.DB.prepare(
    `SELECT pt.post_id, t.name, t.slug FROM blog_post_tags pt JOIN blog_tags t ON t.id = pt.tag_id WHERE pt.post_id IN (${ids.map(() => '?').join(',')}) ORDER BY t.name`
  ).bind(...ids).all();
  const map = new Map();
  for (const r of results) { if (!map.has(r.post_id)) map.set(r.post_id, []); map.get(r.post_id).push({ name: r.name, slug: r.slug }); }
  for (const p of posts) p.tags = map.get(p.id) || [];
  return posts;
}

export const isLive = (p, now) => ['published', 'scheduled'].includes(p.status) && p.published_at && p.published_at <= now;

// Validates + normalises input for create/update. `existing` enables partial updates.
export async function buildPost(env, body, existing, adminName) {
  const has = (k) => body[k] !== undefined;
  const d = {
    title: has('title') ? str(body.title, 'title', { required: true, max: 200 }) : existing?.title,
    excerpt: has('excerpt') ? str(body.excerpt, 'excerpt', { max: 400 }) : (existing?.excerpt ?? ''),
    content_html: has('content_html') ? await sanitizeHtml(body.content_html) : (existing?.content_html ?? ''),
    featured_image: has('featured_image') ? url(body.featured_image, 'featured_image') : (existing?.featured_image ?? ''),
    category_id: existing?.category_id ?? null,
    status: has('status') ? body.status : (existing?.status ?? 'draft'),
    is_featured: has('is_featured') ? bool(body.is_featured) : (existing?.is_featured ?? 0),
    seo_title: has('seo_title') ? str(body.seo_title, 'seo_title', { max: 120 }) : (existing?.seo_title ?? ''),
    seo_description: has('seo_description') ? str(body.seo_description, 'seo_description', { max: 300 }) : (existing?.seo_description ?? ''),
    author_name: has('author_name') ? str(body.author_name, 'author_name', { max: 80 }) : (existing?.author_name || adminName || ''),
    published_at: existing?.published_at ?? null,
  };
  if (!d.title) throw new HttpError(422, 'title is required.', { title: 'required' });
  if (!['draft', 'published', 'scheduled'].includes(d.status)) throw new HttpError(422, 'status must be draft, published or scheduled.', { status: 'invalid' });

  if (has('category_id')) {
    if (body.category_id === null || body.category_id === '') d.category_id = null;
    else {
      const id = parseInt(body.category_id, 10);
      const cat = Number.isFinite(id) ? await env.DB.prepare('SELECT id FROM blog_categories WHERE id = ?').bind(id).first() : null;
      if (!cat) throw new HttpError(422, 'Selected category does not exist.', { category_id: 'invalid' });
      d.category_id = id;
    }
  }

  const now = new Date();
  if (has('published_at') && body.published_at) {
    const t = new Date(body.published_at);
    if (isNaN(t)) throw new HttpError(422, 'published_at is not a valid date.', { published_at: 'invalid' });
    d.published_at = t.toISOString();
  }
  const iso = now.toISOString();
  if (d.status === 'published') {
    if (!d.published_at || (!has('published_at') && d.published_at > iso)) d.published_at = iso;
    else if (d.published_at > iso) d.status = 'scheduled';
  } else if (d.status === 'scheduled') {
    if (!d.published_at) throw new HttpError(422, 'A publish date is required for scheduled posts.', { published_at: 'required' });
    if (d.published_at <= now.toISOString()) d.status = 'published';
  }

  d.reading_minutes = readingMinutes(d.content_html);
  const tags = has('tags') ? stringList(body.tags, 'tags', { maxItems: 15, maxLen: 40 }) : undefined;
  d.slug = await uniqueSlug(env, 'blog_posts', (has('slug') && body.slug) ? body.slug : (existing?.slug || d.title), existing?.id || 0);
  return { d, tags };
}

export function tagStatements(env, postId, tags) {
  const stmts = [env.DB.prepare('DELETE FROM blog_post_tags WHERE post_id = ?').bind(postId)];
  for (const name of tags) {
    const slug = slugify(name);
    stmts.push(env.DB.prepare('INSERT INTO blog_tags (name, slug) VALUES (?, ?) ON CONFLICT(slug) DO NOTHING').bind(name, slug));
    stmts.push(env.DB.prepare('INSERT OR IGNORE INTO blog_post_tags (post_id, tag_id) SELECT ?, id FROM blog_tags WHERE slug = ?').bind(postId, slug));
  }
  stmts.push(env.DB.prepare('DELETE FROM blog_tags WHERE id NOT IN (SELECT tag_id FROM blog_post_tags)'));
  return stmts;
}
