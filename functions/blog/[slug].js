import { renderShell, notFoundPage } from '../_lib/shell.js';
import { getSettings } from '../_lib/settings.js';
import { LIVE } from '../_lib/posts.js';

export async function onRequestGet(ctx) {
  const { env, params, request } = ctx;
  const origin = new URL(request.url).origin;
  const now = new Date().toISOString();
  const post = await env.DB.prepare(`SELECT p.title, p.excerpt, p.featured_image, p.seo_title, p.seo_description FROM blog_posts p WHERE p.slug = ? AND ${LIVE}`).bind(params.slug, now).first();
  if (!post) return notFoundPage(ctx);
  const s = await getSettings(env);
  const title = `${post.seo_title || post.title} | ${s.site_name || 'Blog'}`;
  return renderShell(ctx, '/post', {
    title, description: post.seo_description || post.excerpt || s.meta_description || '',
    image: post.featured_image || s.og_image, canonical: `${origin}/blog/${params.slug}`, type: 'article',
    noindex: s.allow_indexing === '0',
  });
}
