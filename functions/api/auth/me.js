import { handle, ok, fail } from '../../_lib/http.js';
import { getSession } from '../../_lib/auth.js';

export const onRequestGet = handle(async ({ request, env }) => {
  const session = await getSession(env, request);
  if (!session) return fail(401, 'Not authenticated.', 'UNAUTHENTICATED');
  return ok({ admin: session.admin, csrfToken: session.csrf });
});
