import { handle, ok } from '../../../_lib/http.js';

export const onRequestGet = handle(async ({ env }) => {
  const { results } = await env.DB.prepare(
    'SELECT t.id, t.name, t.slug, (SELECT COUNT(*) FROM blog_post_tags pt WHERE pt.tag_id = t.id) AS post_count FROM blog_tags t ORDER BY t.name'
  ).all();
  return ok({ tags: results });
});
