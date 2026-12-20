import { handle, ok, fail, readJson } from '../../../_lib/http.js';
import { mapProject } from '../../projects/index.js';
import { projectFields } from './_shared.js';

const load = (env, id) => env.DB.prepare('SELECT * FROM portfolio_projects WHERE id = ?').bind(id).first();

export const onRequestGet = handle(async ({ params, env }) => {
  const row = await load(env, parseInt(params.id, 10));
  return row ? ok({ project: mapProject(row) }) : fail(404, 'Project not found.');
});

export const onRequestPut = handle(async ({ params, request, env }) => {
  const id = parseInt(params.id, 10);
  const existing = await load(env, id);
  if (!existing) return fail(404, 'Project not found.');
  const d = await projectFields(env, await readJson(request, 1_000_000), existing);
  await env.DB.prepare(
    `UPDATE portfolio_projects SET title=?, slug=?, summary=?, description_html=?, thumbnail=?, category=?, technologies=?, github_url=?, live_url=?, is_featured=?, is_published=?, updated_at=? WHERE id=?`
  ).bind(d.title, d.slug, d.summary, d.description_html, d.thumbnail, d.category, d.technologies, d.github_url, d.live_url, d.is_featured, d.is_published, new Date().toISOString(), id).run();
  return ok({ project: mapProject(await load(env, id)) });
});

export const onRequestDelete = handle(async ({ params, env }) => {
  const r = await env.DB.prepare('DELETE FROM portfolio_projects WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return r.meta.changes ? ok({ deleted: true }) : fail(404, 'Project not found.');
});
