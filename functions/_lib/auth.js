// Session management, cookies and CSRF checks.
import { HttpError } from './http.js';
import { randomToken, sha256Hex, safeEqual } from './crypto.js';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE_SECURE = '__Host-admin_session';
const COOKIE_PLAIN = 'admin_session';

export const isHttps = (request) => new URL(request.url).protocol === 'https:';
export const clientIp = (request) => request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'local';

function parseCookies(header) {
  const out = {};
  for (const part of (header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

export function sessionCookie(request, token, maxAgeSeconds) {
  const secure = isHttps(request);
  const name = secure ? COOKIE_SECURE : COOKIE_PLAIN;
  return `${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`;
}

function readToken(request) {
  const c = parseCookies(request.headers.get('Cookie'));
  return c[COOKIE_SECURE] || c[COOKIE_PLAIN] || null;
}

export async function createSession(env, request, adminId) {
  const token = randomToken(32);
  const csrf = randomToken(24);
  const expires = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await env.DB.prepare('INSERT INTO sessions (id, admin_id, csrf_token, ip, user_agent, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), adminId, csrf, clientIp(request), (request.headers.get('User-Agent') || '').slice(0, 300), expires).run();
  return { token, csrf, maxAge: SESSION_TTL_MS / 1000 };
}

export async function getSession(env, request) {
  const token = readToken(request);
  if (!token || token.length < 32 || token.length > 200) return null;
  const row = await env.DB.prepare(
    `SELECT s.id, s.csrf_token, a.id AS admin_id, a.email, a.name
       FROM sessions s JOIN admins a ON a.id = s.admin_id
      WHERE s.id = ? AND s.expires_at > ?`
  ).bind(await sha256Hex(token), new Date().toISOString()).first();
  if (!row) return null;
  return { id: row.id, csrf: row.csrf_token, admin: { id: row.admin_id, email: row.email, name: row.name } };
}

export async function destroySession(env, sessionId) {
  await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run();
}

// Browsers always send Origin on cross-site and same-site POST/PUT/DELETE; reject if it does not match.
export function assertSameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, 'Cross-origin request blocked.');
}

export function assertCsrf(request, session) {
  assertSameOrigin(request);
  const sent = request.headers.get('X-CSRF-Token') || '';
  if (!sent || !safeEqual(sent, session.csrf)) throw new HttpError(403, 'Invalid or missing CSRF token.', undefined, 'CSRF_FAILED');
}
