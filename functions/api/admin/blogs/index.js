import { handle, ok, readJson, intParam } from '../../../_lib/http.js';
import { buildPost, tagStatements, attachTags } from '../../../_lib/posts.js';
import { likeTerm } from '../../../_lib/validate.js';

export const onRequestGet = handle(async ({ request, env }) => {
  const u = new URL(request.url);
  const page = intParam(u.searchParams.get('page'), 1, 1, 10000);
  const limit = intParam(u.searchParams.get('limit'), 15, 1, 100);
  const q = (u.searchParams.get('q') || '').trim().slice(0, 100);
  const status = u.searchParams.get('status') || '';
  const category = parseInt(u.searchParams.get('category'), 10);

  let where = 'WHERE 1=1'; const args = [];
  if (['draft', 'published', 'scheduled'].includes(status)) { where += ' AND p.status = ?'; args.push(status); }
  if (Number.isFinite(category)) { where += ' AND p.category_id = ?'; args.push(category); }
  if (q) { where += " AND (p.title LIKE ? ESCAPE '\\' OR p.excerpt LIKE ? ESCAPE '\\')"; args.push(likeTerm(q), likeTerm(q)); }

  const from = 'FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id';
  const total = (await env.DB.prepare(`SELECT COUNT(*) AS n ${from} ${where}`).bind(...args).first()).n;
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.title, p.slug, p.excerpt, p.status, p.is_featured, p.published_at, p.updated_at, p.created_at, p.category_id, c.name AS category_name
       ${from} ${where} ORDER BY p.updated_at DESC, p.id DESC LIMIT ? OFFSET ?`
  ).bind(...args, limit, (page - 1) * limit).all();
  await attachTags(env, results);
  return ok({ posts: results, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
});

export const onRequestPost = handle(async ({ request, env, data }) => {
  const body = await readJson(request, 2_000_000);
  const { d, tags } = await buildPost(env, body, null, data.admin.name);
  const res = await env.DB.prepare(
    `INSERT INTO blog_posts (title, slug, excerpt, content_html, featured_image, category_id, status, is_featured, seo_title, seo_description, author_name, reading_minutes, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(d.title, d.slug, d.excerpt, d.content_html, d.featured_image, d.category_id, d.status, d.is_featured, d.seo_title, d.seo_description, d.author_name, d.reading_minutes, d.published_at).run();
  const id = res.meta.last_row_id;
  if (tags && tags.length) await env.DB.batch(tagStatements(env, id, tags));
  const post = await env.DB.prepare('SELECT * FROM blog_posts WHERE id = ?').bind(id).first();
  await attachTags(env, [post]);
  return ok({ post }, 201);
});
