# Security overview

## Authentication
- **First-time setup** is a local CLI script (`scripts/setup-admin.js`); no public registration endpoint exists. It refuses to create a second admin.
- Passwords: PBKDF2-HMAC-SHA256, 100 000 iterations (the Workers maximum), 16-byte random salt, constant-time comparison. A dummy hash is verified for unknown e-mails to equalise timing.
- Sessions: 256-bit random token in an **HttpOnly, SameSite=Strict, Secure** (`__Host-` prefixed on HTTPS) cookie, valid 7 days. Only the SHA-256 of the token is stored in D1, so a database leak cannot be replayed. Logout and password change invalidate sessions.
- **Rate limiting:** 5 failed logins / 15 min per IP and 10 per e-mail; contact form 5 / hour per IP.
- Authorization is enforced **server-side**: `functions/api/admin/_middleware.js` guards every `/api/admin/*` route and `functions/admin/_middleware.js` guards the admin HTML.

## CSRF
Every state-changing admin request must carry the per-session `X-CSRF-Token` header (constant-time compared) **and** pass an `Origin` check, on top of `SameSite=Strict` cookies.

## Injection and XSS
- All SQL uses prepared statements with bound parameters; sort fields and table names are never user-controlled.
- Rich HTML (posts, project descriptions, custom pages) is sanitised **on the server** with an allow-list based on Cloudflare’s `HTMLRewriter` HTML parser: scripts, styles, iframes, forms, SVG, event handlers, `style` attributes and `javascript:`/`data:` URLs are removed. Plain-text fields are escaped when rendered.
- A strict Content-Security-Policy (`script-src 'self'` plus Turnstile, no inline scripts, `frame-ancestors 'none'`, `object-src 'none'`) is applied via `pages/_headers` and by functions that serve HTML.

## Uploads
Only JPEG/PNG/GIF/WebP, ≤ 5 MB, detected by **magic bytes** (client MIME type/extension ignored). SVG is rejected. Random file names, served with the detected type, `nosniff` and a sandboxing CSP header.

## Secrets & privacy
No secrets exist in frontend code. Secrets (`TURNSTILE_SECRET`, `RESEND_API_KEY`, `IP_HASH_SALT`) live in `.dev.vars` (git-ignored) or Cloudflare encrypted secrets. Visitor IPs are stored only as salted SHA-256 hashes with contact messages; mention this in your privacy policy.

## Hardening checklist for your deployment
1. Use a long, unique admin password (≥ 12 chars, manager-generated).
2. Enable Turnstile for the contact form.
3. Add Cloudflare Access or WAF rules in front of `/admin/*` for extra protection (optional).
4. Keep `wrangler` updated (`npm update`) and export D1 backups regularly.

Report vulnerabilities privately to the repository owner.
