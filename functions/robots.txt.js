import { getSettings } from './_lib/settings.js';

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const settings = await getSettings(env).catch(() => ({}));
  const body = settings.allow_indexing === '0'
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nDisallow: /admin/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
