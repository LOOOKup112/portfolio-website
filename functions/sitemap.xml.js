import { getSettings } from './_lib/settings.js';
import { LIVE } from './_lib/posts.js';

const x = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const settings = await getSettings(env).catch(() => ({}));
  if (settings.allow_indexing === '0') return new Response('', { status: 404 });
  const now = new Date().toISOString();
  const urls = ['/', '/portfolio', '/blog', '/contact'].map((p) => ({ loc: origin + p }));
  const posts = await env.DB.prepare(`SELECT p.slug, p.updated_at FROM blog_posts p WHERE ${LIVE} ORDER BY p.published_at DESC LIMIT 1000`).bind(now).all();
  for (const p of posts.results) urls.push({ loc: `${origin}/blog/${p.slug}`, lastmod: p.updated_at });
  const pages = await env.DB.prepare("SELECT slug, updated_at FROM pages WHERE kind = 'custom' AND is_published = 1").all();
  for (const p of pages.results) urls.push({ loc: `${origin}/p/${p.slug}`, lastmod: p.updated_at });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${x(u.loc)}</loc>${u.lastmod ? `<lastmod>${x(u.lastmod)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
