import { handle, ok, intParam } from '../../_lib/http.js';
import { LIVE, attachTags } from '../../_lib/posts.js';
import { likeTerm } from '../../_lib/validate.js';

const COLS = `p.id, p.title, p.slug, p.excerpt, p.featured_image, p.is_featured, p.reading_minutes, p.published_at, p.author_name,
  c.name AS category_name, c.slug AS category_slug`;

export const onRequestGet = handle(async ({ request, env }) => {
  const u = new URL(request.url);
  const page = intParam(u.searchParams.get('page'), 1, 1, 10000);
  const limit = intParam(u.searchParams.get('limit'), 9, 1, 24);
  const q = (u.searchParams.get('q') || '').trim().slice(0, 100);
  const category = (u.searchParams.get('category') || '').trim();
  const tag = (u.searchParams.get('tag') || '').trim();
  const featured = u.searchParams.get('featured') === '1';
  const now = new Date().toISOString();

  let where = `WHERE ${LIVE}`; const args = [now];
  if (category) { where += ' AND c.slug = ?'; args.push(category); }
  if (tag) { where += ' AND EXISTS (SELECT 1 FROM blog_post_tags pt JOIN blog_tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = ?)'; args.push(tag); }
  if (featured) where += ' AND p.is_featured = 1';
  if (q) { where += " AND (p.title LIKE ? ESCAPE '\\' OR p.excerpt LIKE ? ESCAPE '\\' OR p.content_html LIKE ? ESCAPE '\\')"; const l = likeTerm(q); args.push(l, l, l); }

  const from = 'FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id';
  const total = (await env.DB.prepare(`SELECT COUNT(*) AS n ${from} ${where}`).bind(...args).first()).n;
  const { results } = await env.DB.prepare(`SELECT ${COLS} ${from} ${where} ORDER BY p.published_at DESC, p.id DESC LIMIT ? OFFSET ?`).bind(...args, limit, (page - 1) * limit).all();
  await attachTags(env, results);

  const [cats, tags] = await env.DB.batch([
    env.DB.prepare(`SELECT c.name, c.slug, COUNT(p.id) AS count FROM blog_categories c JOIN blog_posts p ON p.category_id = c.id AND ${LIVE} GROUP BY c.id ORDER BY c.name`).bind(now),
    env.DB.prepare(`SELECT t.name, t.slug, COUNT(p.id) AS count FROM blog_tags t JOIN blog_post_tags pt ON pt.tag_id = t.id JOIN blog_posts p ON p.id = pt.post_id AND ${LIVE} GROUP BY t.id ORDER BY count DESC, t.name LIMIT 30`).bind(now),
  ]);

  return ok({
    posts: results,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    categories: cats.results, tags: tags.results,
  });
});
