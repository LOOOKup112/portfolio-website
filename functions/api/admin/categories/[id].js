import { handle, ok, fail, readJson, HttpError } from '../../../_lib/http.js';
import { str, uniqueSlug } from '../../../_lib/validate.js';

export const onRequestPut = handle(async ({ params, request, env }) => {
  const id = parseInt(params.id, 10);
  const existing = await env.DB.prepare('SELECT * FROM blog_categories WHERE id = ?').bind(id).first();
  if (!existing) return fail(404, 'Category not found.');
  const body = await readJson(request, 10_000);
  const name = body.name !== undefined ? str(body.name, 'name', { required: true, max: 60 }) : existing.name;
  const description = body.description !== undefined ? str(body.description, 'description', { max: 200 }) : existing.description;
  const dup = await env.DB.prepare('SELECT 1 FROM blog_categories WHERE name = ? COLLATE NOCASE AND id != ?').bind(name, id).first();
  if (dup) throw new HttpError(409, 'A category with this name already exists.');
  const slug = name === existing.name ? existing.slug : await uniqueSlug(env, 'blog_categories', name, id);
  await env.DB.prepare('UPDATE blog_categories SET name=?, slug=?, description=? WHERE id=?').bind(name, slug, description, id).run();
  return ok({ category: { id, name, slug, description } });
});

export const onRequestDelete = handle(async ({ params, env }) => {
  const r = await env.DB.prepare('DELETE FROM blog_categories WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return r.meta.changes ? ok({ deleted: true }) : fail(404, 'Category not found.');
});
