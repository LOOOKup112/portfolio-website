import { handle, ok, readJson } from '../../../_lib/http.js';
import { str, uniqueSlug } from '../../../_lib/validate.js';
import { HttpError } from '../../../_lib/http.js';

export const onRequestGet = handle(async ({ env }) => {
  const { results } = await env.DB.prepare(
    'SELECT c.id, c.name, c.slug, c.description, (SELECT COUNT(*) FROM blog_posts p WHERE p.category_id = c.id) AS post_count FROM blog_categories c ORDER BY c.name'
  ).all();
  return ok({ categories: results });
});

export const onRequestPost = handle(async ({ request, env }) => {
  const body = await readJson(request, 10_000);
  const name = str(body.name, 'name', { required: true, max: 60 });
  const description = str(body.description, 'description', { max: 200 });
  if (await env.DB.prepare('SELECT 1 FROM blog_categories WHERE name = ? COLLATE NOCASE').bind(name).first()) throw new HttpError(409, 'A category with this name already exists.');
  const slug = await uniqueSlug(env, 'blog_categories', name);
  const r = await env.DB.prepare('INSERT INTO blog_categories (name, slug, description) VALUES (?, ?, ?)').bind(name, slug, description).run();
  return ok({ category: { id: r.meta.last_row_id, name, slug, description, post_count: 0 } }, 201);
});
