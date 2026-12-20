import { handle, ok, fail } from '../../_lib/http.js';
import { mapPage } from './index.js';

export const onRequestGet = handle(async ({ params, env }) => {
  const r = await env.DB.prepare('SELECT slug, title, kind, content, seo_title, seo_description, updated_at FROM pages WHERE slug = ? AND is_published = 1').bind(params.slug).first();
  if (!r) return fail(404, 'Page not found.');
  return ok({ page: mapPage(r) });
});
