import { renderShell, notFoundPage } from '../_lib/shell.js';
import { getSettings } from '../_lib/settings.js';

export async function onRequestGet(ctx) {
  const { env, params, request } = ctx;
  const origin = new URL(request.url).origin;
  const page = await env.DB.prepare("SELECT title, seo_title, seo_description FROM pages WHERE slug = ? AND kind = 'custom' AND is_published = 1").bind(params.slug).first();
  if (!page) return notFoundPage(ctx);
  const s = await getSettings(env);
  return renderShell(ctx, '/page', {
    title: `${page.seo_title || page.title} | ${s.site_name || ''}`, description: page.seo_description || s.meta_description || '',
    image: s.og_image, canonical: `${origin}/p/${params.slug}`, noindex: s.allow_indexing === '0',
  });
}
