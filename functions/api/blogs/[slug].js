import { handle, ok, fail } from '../../_lib/http.js';
import { LIVE, attachTags } from '../../_lib/posts.js';

export const onRequestGet = handle(async ({ params, env }) => {
  const now = new Date().toISOString();
  const post = await env.DB.prepare(
    `SELECT p.id, p.title, p.slug, p.excerpt, p.content_html, p.featured_image, p.is_featured, p.reading_minutes, p.published_at, p.updated_at,
            p.seo_title, p.seo_description, p.author_name, c.name AS category_name, c.slug AS category_slug
       FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id
      WHERE p.slug = ? AND ${LIVE}`
  ).bind(params.slug, now).first();
  if (!post) return fail(404, 'Article not found.');
  await attachTags(env, [post]);

  const { results: related } = await env.DB.prepare(
    `SELECT p.id, p.title, p.slug, p.excerpt, p.featured_image, p.reading_minutes, p.published_at, p.author_name, c.name AS category_name, c.slug AS category_slug,
            (SELECT COUNT(*) FROM blog_post_tags a JOIN blog_post_tags b ON a.tag_id = b.tag_id WHERE a.post_id = p.id AND b.post_id = ?) AS shared
       FROM blog_posts p LEFT JOIN blog_categories c ON c.id = p.category_id
      WHERE p.id != ? AND ${LIVE}
      ORDER BY shared DESC, (p.category_id IS NOT NULL AND p.category_id IS ?) DESC, p.published_at DESC LIMIT 3`
  ).bind(post.id, post.id, now, post.category_id ?? null).all();
  await attachTags(env, related);
  return ok({ post, related });
});
