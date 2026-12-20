// Runs before EVERY /api/admin/* endpoint: authentication + CSRF + origin checks.
import { fail } from '../../_lib/http.js';
import { getSession, assertCsrf } from '../../_lib/auth.js';
import { HttpError } from '../../_lib/http.js';

export async function onRequest(context) {
  const { request, env } = context;
  try {
    const session = await getSession(env, request);
    if (!session) return fail(401, 'Authentication required.', 'UNAUTHENTICATED');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) assertCsrf(request, session);
    context.data.admin = session.admin;
    context.data.session = session;
    return await context.next();
  } catch (e) {
    if (e instanceof HttpError) return fail(e.status, e.message, e.code, e.details);
    console.error(e);
    return fail(500, 'Something went wrong on the server.');
  }
}
