import { handle, ok, fail, readJson } from '../../../_lib/http.js';
import { buildPost, tagStatements, attachTags } from '../../../_lib/posts.js';

const load = async (env, id) => {
  const post = await env.DB.prepare('SELECT * FROM blog_posts WHERE id = ?').bind(id).first();
  if (post) await attachTags(env, [post]);
  return post;
};

export const onRequestGet = handle(async ({ params, env }) => {
  const post = await load(env, parseInt(params.id, 10));
  return post ? ok({ post }) : fail(404, 'Post not found.');
});

// Partial updates are supported: only send the fields that change (e.g. {status:"draft"}).
export const onRequestPut = handle(async ({ params, request, env, data }) => {
  const id = parseInt(params.id, 10);
  const existing = await load(env, id);
  if (!existing) return fail(404, 'Post not found.');
  const body = await readJson(request, 2_000_000);
  const { d, tags } = await buildPost(env, body, existing, data.admin.name);
  const stmts = [env.DB.prepare(
    `UPDATE blog_posts SET title=?, slug=?, excerpt=?, content_html=?, featured_image=?, category_id=?, status=?, is_featured=?, seo_title=?, seo_description=?,
       author_name=?, reading_minutes=?, published_at=?, updated_at=? WHERE id=?`
  ).bind(d.title, d.slug, d.excerpt, d.content_html, d.featured_image, d.category_id, d.status, d.is_featured, d.seo_title, d.seo_description, d.author_name, d.reading_minutes, d.published_at, new Date().toISOString(), id)];
  if (tags) stmts.push(...tagStatements(env, id, tags));
  await env.DB.batch(stmts);
  return ok({ post: await load(env, id) });
});

export const onRequestDelete = handle(async ({ params, env }) => {
  const id = parseInt(params.id, 10);
  const res = await env.DB.prepare('DELETE FROM blog_posts WHERE id = ?').bind(id).run();
  if (!res.meta.changes) return fail(404, 'Post not found.');
  await env.DB.prepare('DELETE FROM blog_tags WHERE id NOT IN (SELECT tag_id FROM blog_post_tags)').run();
  return ok({ deleted: true });
});
