import { handle, ok, fail, readJson } from '../../../_lib/http.js';
import { bool } from '../../../_lib/validate.js';

export const onRequestPut = handle(async ({ params, request, env }) => {
  const body = await readJson(request, 1000);
  const r = await env.DB.prepare('UPDATE contact_messages SET is_read = ? WHERE id = ?').bind(bool(body.is_read), parseInt(params.id, 10)).run();
  return r.meta.changes ? ok({ updated: true }) : fail(404, 'Message not found.');
});

export const onRequestDelete = handle(async ({ params, env }) => {
  const r = await env.DB.prepare('DELETE FROM contact_messages WHERE id = ?').bind(parseInt(params.id, 10)).run();
  return r.meta.changes ? ok({ deleted: true }) : fail(404, 'Message not found.');
});
