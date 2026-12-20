import { handle, ok, fail, readJson, HttpError } from '../../_lib/http.js';
import { verifyPassword } from '../../_lib/crypto.js';
import { createSession, sessionCookie, clientIp, assertSameOrigin } from '../../_lib/auth.js';
import { rateLimit, recordHit, clearHits, cleanup } from '../../_lib/ratelimit.js';

// Used to equalise timing when the e-mail does not exist.
const DUMMY_HASH = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

export const onRequestPost = handle(async ({ request, env, waitUntil }) => {
  assertSameOrigin(request);
  const body = await readJson(request, 10_000);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(body.password || '');
  if (!email || !password || password.length > 1024) throw new HttpError(400, 'Email and password are required.');

  const ipKey = `ip:${clientIp(request)}`;
  const mailKey = `email:${email}`;
  const allowed = (await rateLimit(env, 'login', ipKey, { max: 5, windowSec: 900 })) && (await rateLimit(env, 'login', mailKey, { max: 10, windowSec: 900 }));
  if (!allowed) return fail(429, 'Too many failed attempts. Please try again in 15 minutes.');

  const admin = await env.DB.prepare('SELECT id, email, name, password_hash FROM admins WHERE email = ?').bind(email).first();
  const valid = await verifyPassword(password, admin ? admin.password_hash : DUMMY_HASH);
  if (!admin || !valid) {
    await recordHit(env, 'login', ipKey);
    await recordHit(env, 'login', mailKey);
    return fail(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  await clearHits(env, 'login', ipKey);
  await clearHits(env, 'login', mailKey);
  const s = await createSession(env, request, admin.id);
  await env.DB.prepare('UPDATE admins SET last_login_at = ? WHERE id = ?').bind(new Date().toISOString(), admin.id).run();
  await cleanup(env);
  return ok({ admin: { id: admin.id, email: admin.email, name: admin.name }, csrfToken: s.csrf }, 200, { 'Set-Cookie': sessionCookie(request, s.token, s.maxAge) });
});
