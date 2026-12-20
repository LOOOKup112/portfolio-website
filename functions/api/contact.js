import { handle, ok, fail, readJson } from '../_lib/http.js';
import { str, isEmail } from '../_lib/validate.js';
import { HttpError } from '../_lib/http.js';
import { assertSameOrigin, clientIp } from '../_lib/auth.js';
import { rateLimit, recordHit } from '../_lib/ratelimit.js';
import { sha256Hex } from '../_lib/crypto.js';
import { getSettings } from '../_lib/settings.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip });
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  const data = await res.json().catch(() => ({}));
  return !!data.success;
}

async function notify(env, msg, fallbackTo) {
  const to = env.NOTIFY_EMAIL || fallbackTo;
  if (!env.RESEND_API_KEY || !to || !env.MAIL_FROM) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.MAIL_FROM, to: [to], reply_to: msg.email,
        subject: `New contact message: ${msg.subject || '(no subject)'}`.slice(0, 200),
        html: `<p><strong>${esc(msg.name)}</strong> &lt;${esc(msg.email)}&gt;</p><p><strong>${esc(msg.subject)}</strong></p><p style="white-space:pre-wrap">${esc(msg.message)}</p>`,
      }),
    });
  } catch (e) { console.error('Email notification failed', e); }
}

export const onRequestPost = handle(async (ctx) => {
  const { request, env } = ctx;
  assertSameOrigin(request);
  const body = await readJson(request, 20_000);
  const ip = clientIp(request);

  // Spam protection 1: honeypot + minimum fill time -> pretend success so bots learn nothing.
  const elapsed = Number(body.elapsed_ms || 0);
  if (body.website || elapsed < 2000) return ok({ received: true });

  // Spam protection 2: rate limit per visitor.
  if (!(await rateLimit(env, 'contact', `ip:${ip}`, { max: 5, windowSec: 3600 }))) return fail(429, 'You have sent several messages recently. Please try again later.');

  // Spam protection 3: Cloudflare Turnstile (only when TURNSTILE_SECRET is configured).
  if (!(await verifyTurnstile(env, body.turnstile_token, ip))) throw new HttpError(400, 'Spam check failed. Please reload the page and try again.', undefined, 'CAPTCHA_FAILED');

  const name = str(body.name, 'name', { required: true, min: 2, max: 100 });
  const email = str(body.email, 'email', { required: true, max: 254 });
  if (!isEmail(email)) throw new HttpError(422, 'Please enter a valid email address.', { email: 'invalid' });
  const subject = str(body.subject, 'subject', { required: true, min: 2, max: 150 });
  const message = str(body.message, 'message', { required: true, min: 10, max: 5000 });

  await recordHit(env, 'contact', `ip:${ip}`);
  const ipHash = await sha256Hex(ip + (env.IP_HASH_SALT || ''));
  await env.DB.prepare('INSERT INTO contact_messages (name, email, subject, message, ip_hash) VALUES (?, ?, ?, ?, ?)').bind(name, email, subject, message, ipHash).run();

  const work = (async () => { const s = await getSettings(env); await notify(env, { name, email, subject, message }, s.email); })();
  if (ctx.waitUntil) ctx.waitUntil(work);
  return ok({ received: true }, 201);
});
