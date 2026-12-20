import { handle, ok, fail, readJson, HttpError } from '../../_lib/http.js';
import { hashPassword, verifyPassword } from '../../_lib/crypto.js';

export const onRequestPost = handle(async ({ request, env, data }) => {
  const body = await readJson(request, 5000);
  const current = String(body.current_password || ''), next = String(body.new_password || '');
  if (next.length < 12) throw new HttpError(422, 'The new password must be at least 12 characters long.', { new_password: 'too_short' });
  if (next.length > 1024) throw new HttpError(422, 'The new password is too long.');
  const row = await env.DB.prepare('SELECT password_hash FROM admins WHERE id = ?').bind(data.admin.id).first();
  if (!row || !(await verifyPassword(current, row.password_hash))) return fail(403, 'Your current password is incorrect.', 'INVALID_CREDENTIALS');
  await env.DB.batch([
    env.DB.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').bind(await hashPassword(next), data.admin.id),
    env.DB.prepare('DELETE FROM sessions WHERE admin_id = ? AND id != ?').bind(data.admin.id, data.session.id), // sign out other devices
  ]);
  return ok({ changed: true });
});
