import { handle, ok } from '../../_lib/http.js';
import { getSession, destroySession, assertCsrf, sessionCookie } from '../../_lib/auth.js';

export const onRequestPost = handle(async ({ request, env }) => {
  const session = await getSession(env, request);
  if (session) { assertCsrf(request, session); await destroySession(env, session.id); }
  return ok({ loggedOut: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
});
