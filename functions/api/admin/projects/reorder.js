import { handle, ok, readJson, HttpError } from '../../../_lib/http.js';

// POST { ids: [3, 1, 2] } -> sets sort_order according to the array order.
export const onRequestPost = handle(async ({ request, env }) => {
  const { ids } = await readJson(request, 20_000);
  if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some((i) => !Number.isInteger(i))) throw new HttpError(422, 'ids must be an array of project ids.');
  await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE portfolio_projects SET sort_order = ? WHERE id = ?').bind(i + 1, id)));
  return ok({ reordered: true });
});
