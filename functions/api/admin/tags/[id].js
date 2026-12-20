import { handle, ok, fail } from '../../../_lib/http.js';

export const onRequestDelete = handle(async ({ params, env }) => {
  const r = await env.DB.prepare('DELETE FROM blog_tags WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return r.meta.changes ? ok({ deleted: true }) : fail(404, 'Tag not found.');
});
