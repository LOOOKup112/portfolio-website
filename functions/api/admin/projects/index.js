import { handle, ok, readJson } from '../../../_lib/http.js';
import { mapProject } from '../../projects/index.js';
import { projectFields, insertProject } from './_shared.js';

export const onRequestGet = handle(async ({ env }) => {
  const { results } = await env.DB.prepare('SELECT * FROM portfolio_projects ORDER BY sort_order ASC, id DESC').all();
  return ok({ projects: results.map(mapProject) });
});

export const onRequestPost = handle(async ({ request, env }) => {
  const body = await readJson(request, 1_000_000);
  const d = await projectFields(env, body, null);
  const id = await insertProject(env, d);
  const row = await env.DB.prepare('SELECT * FROM portfolio_projects WHERE id = ?').bind(id).first();
  return ok({ project: mapProject(row) }, 201);
});
