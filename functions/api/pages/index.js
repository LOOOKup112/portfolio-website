import { handle, ok } from '../../_lib/http.js';

export function mapPage(r) {
  let content = r.content;
  if (r.kind === 'system') { try { content = JSON.parse(r.content || '{}'); } catch { content = {}; } }
  return { slug: r.slug, title: r.title, kind: r.kind, content, seo_title: r.seo_title, seo_description: r.seo_description, updated_at: r.updated_at };
}

export const onRequestGet = handle(async ({ env }) => {
  const { results } = await env.DB.prepare('SELECT slug, title, kind, content, seo_title, seo_description, updated_at FROM pages WHERE is_published = 1 ORDER BY kind, title').all();
  return ok({ pages: results.map(mapPage) });
});
