import { $, api, safe, esc, safeHref, initPage, setMeta, reveal, socialLinks } from './common.js';

const s = await initPage();
setMeta({ title: 'Contact', description: 'Get in touch.' }, s);
const pg = (await safe(api('/api/pages/contact')))?.page?.content || {};
$('#contact-heading').textContent = pg.heading || 'Get in touch';
$('#contact-intro').textContent = pg.intro || '';
const email = pg.email || s.email;
$('#contact-info').innerHTML = [
  email && ['Email', `<a href="mailto:${esc(email)}">${esc(email)}</a>`], pg.phone && ['Phone', esc(pg.phone)],
  pg.location && ['Location', esc(pg.location)], pg.availability && ['Availability', esc(pg.availability)],
].filter(Boolean).map(([k, v]) => `<li><strong>${k}</strong>${v}</li>`).join('') + `<li><strong>Elsewhere</strong><div class="socials">${socialLinks(s)}</div></li>`;

const form = $('#contact-form'), status = $('#form-status'), btn = $('#submit-btn');
const loadedAt = Date.now();
let tsToken = '';

if (s.turnstile_site_key) {
  const sc = document.createElement('script'); sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true;
  sc.onload = () => { const t = setInterval(() => { if (window.turnstile) { clearInterval(t); window.turnstile.render('#turnstile', { sitekey: s.turnstile_site_key, callback: (tok) => { tsToken = tok; } }); } }, 100); };
  document.head.append(sc);
}

const setErr = (name, msg) => { const f = form.elements[name].closest('.field'); f.classList.toggle('invalid', !!msg); $('.err', f).textContent = msg || ''; };
function validate() {
  const v = Object.fromEntries(new FormData(form));
  const errs = {};
  if ((v.name || '').trim().length < 2) errs.name = 'Please enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((v.email || '').trim())) errs.email = 'Please enter a valid email address.';
  if ((v.subject || '').trim().length < 2) errs.subject = 'Please add a subject.';
  if ((v.message || '').trim().length < 10) errs.message = 'Your message should be at least 10 characters.';
  for (const n of ['name', 'email', 'subject', 'message']) setErr(n, errs[n]);
  return !Object.keys(errs).length;
}
form.addEventListener('submit', async (e) => {
  e.preventDefault(); status.innerHTML = '';
  if (!validate()) { form.querySelector('.invalid input, .invalid textarea')?.focus(); return; }
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    const v = Object.fromEntries(new FormData(form));
    await api('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: v.name, email: v.email, subject: v.subject, message: v.message, website: v.website, elapsed_ms: Date.now() - loadedAt, turnstile_token: tsToken }) });
    form.reset(); status.innerHTML = '<div class="alert success" role="status">Thank you! Your message has been sent. I will reply as soon as possible.</div>';
    if (window.turnstile) window.turnstile.reset();
  } catch (err) {
    if (err.details) for (const [k, msg] of Object.entries(err.details)) if (form.elements[k]) setErr(k, err.message);
    status.innerHTML = `<div class="alert error" role="alert">${esc(err.message)}</div>`;
  } finally { btn.disabled = false; btn.textContent = 'Send message'; }
});
reveal();
