// Gates the admin HTML pages: anonymous visitors are redirected to the login page.
import { getSession } from '../_lib/auth.js';

const PUBLIC_PATHS = new Set(['/admin/login', '/admin/login.html']);

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let session = null;
  try { session = await getSession(context.env, context.request); } catch { /* DB not ready: treat as logged out */ }

  if (PUBLIC_PATHS.has(path)) {
    if (session) return Response.redirect(new URL('/admin/dashboard', url), 302);
  } else if (!session) {
    return Response.redirect(new URL('/admin/login', url), 302);
  }
  const res = await context.next();
  const h = new Headers(res.headers);
  h.set('Cache-Control', 'no-store');
  h.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(res.body, { status: res.status, headers: h });
}
