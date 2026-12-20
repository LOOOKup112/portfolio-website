import { handle, ok, intParam } from '../../_lib/http.js';

export function mapProject(r) {
  let technologies = [];
  try { technologies = JSON.parse(r.technologies || '[]'); } catch { /* ignore */ }
  return { ...r, technologies, is_featured: !!r.is_featured, is_published: !!r.is_published };
}

export const onRequestGet = handle(async ({ request, env }) => {
  const u = new URL(request.url);
  const featured = u.searchParams.get('featured') === '1';
  const limit = intParam(u.searchParams.get('limit'), 100, 1, 100);
  const { results } = await env.DB.prepare(
    `SELECT id, title, slug, summary, description_html, thumbnail, category, technologies, github_url, live_url, is_featured, sort_order
       FROM portfolio_projects WHERE is_published = 1 ${featured ? 'AND is_featured = 1' : ''}
      ORDER BY sort_order ASC, id DESC LIMIT ?`
  ).bind(limit).all();
  const projects = results.map(mapProject);
  const categories = [...new Set(projects.map((p) => p.category).filter(Boolean))].sort();
  return ok({ projects, categories });
});
