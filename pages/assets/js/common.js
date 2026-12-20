// Shared helpers for all public pages.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeHref = (u) => (/^(https?:|mailto:|tel:|\/(?!\/)|#)/i.test(String(u || '').trim()) ? String(u).trim() : '#');
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '');
export const paragraphs = (text) => String(text || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

export async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { Accept: 'application/json', ...(opts.headers || {}) }, ...opts });
  let body = null;
  try { body = await res.json(); } catch { /* not json */ }
  if (!res.ok || !body || body.success === false) {
    const err = new Error(body?.error?.message || `Request failed (${res.status})`);
    err.status = res.status; err.details = body?.error?.details;
    throw err;
  }
  return body.data;
}
export const safe = (p) => p.catch(() => null);

let settingsPromise;
export const getSettings = () => (settingsPromise ||= api('/api/settings').then((d) => d.settings).catch(() => ({})));

const NAV = [['/', 'Home', 'home'], ['/portfolio', 'Portfolio', 'portfolio'], ['/blog', 'Blog', 'blog'], ['/contact', 'Contact', 'contact']];
const SOCIAL = [['github', 'GitHub'], ['linkedin', 'LinkedIn'], ['twitter', 'X / Twitter'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['facebook', 'Facebook']];
export const socialLinks = (s) => SOCIAL.filter(([k]) => s['social_' + k]).map(([k, label]) => `<a href="${esc(safeHref(s['social_' + k]))}" target="_blank" rel="noopener noreferrer">${label}</a>`).join('');

export function setMeta({ title, description }, s) {
  const site = s?.site_name || '';
  document.title = title ? (site && title !== site ? `${title} | ${site}` : title) : site;
  const m = $('meta[name="description"]');
  if (m && (description || s?.meta_description)) m.setAttribute('content', description || s.meta_description);
}

function applySettings(s) {
  const root = document.documentElement.style;
  if (/^#[0-9a-f]{6}$/i.test(s.accent_color || '')) root.setProperty('--accent-light', s.accent_color);
  if (/^#[0-9a-f]{6}$/i.test(s.accent_color_dark || '')) root.setProperty('--accent-dark', s.accent_color_dark);
  if (s.favicon_url) { const l = $('link[rel="icon"]'); if (l) { l.href = s.favicon_url; l.removeAttribute('type'); } }
}

const ICONS = {
  sun: '<svg class="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg class="i-moon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
};

function renderChrome(s) {
  const page = document.body.dataset.page;
  const name = esc(s.site_name || 'Portfolio');
  const header = $('#site-header');
  if (header) {
    header.innerHTML = `<header class="site-header"><div class="container nav">
      <a class="brand" href="/" aria-label="${name} home">${s.logo_url ? `<img src="${esc(safeHref(s.logo_url))}" alt="">` : ''}<span>${name}</span></a>
      <nav aria-label="Main"><ul class="nav-links" id="nav-links">${NAV.map(([h, l, k]) => `<li><a href="${h}"${k === page ? ' aria-current="page"' : ''}>${l}</a></li>`).join('')}</ul></nav>
      <div class="nav-actions">
        <button class="icon-btn" id="theme-toggle" type="button" aria-label="Toggle dark mode">${ICONS.sun}${ICONS.moon}</button>
        <button class="icon-btn menu-btn" id="menu-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nav-links">${ICONS.menu}</button>
      </div></div></header>`;
    $('#theme-toggle').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch { /* ignore */ }
    });
    const btn = $('#menu-btn'), links = $('#nav-links');
    btn.addEventListener('click', () => { const open = links.classList.toggle('open'); btn.setAttribute('aria-expanded', String(open)); });
    links.addEventListener('click', (e) => { if (e.target.closest('a')) links.classList.remove('open'); });
    const onScroll = () => $('.site-header').classList.toggle('scrolled', window.scrollY > 8);
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
  }
  const footer = $('#site-footer');
  if (footer) {
    footer.innerHTML = `<footer class="site-footer"><div class="container">
      <div class="footer-grid"><div><a class="brand" href="/"><span>${name}</span></a><p>${esc(s.site_tagline || '')}</p><div class="socials">${socialLinks(s)}</div></div>
      <ul class="footer-links">${NAV.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join('')}</ul></div>
      <div class="copyright"><span>© ${new Date().getFullYear()} ${esc(s.owner_name || s.site_name || '')}. All rights reserved.</span><span>${esc(s.footer_text || '')}</span></div></div></footer>`;
  }
}

export function reveal(root = document) {
  const els = $$('.reveal:not(.in)', root);
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.08 });
  els.forEach((e) => io.observe(e));
}

export async function initPage() {
  const s = await getSettings();
  applySettings(s);
  renderChrome(s);
  return s;
}

export const skeletons = (n = 3) => Array.from({ length: n }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
export const stateBox = (title, text = '') => `<div class="state"><strong>${esc(title)}</strong>${esc(text)}</div>`;

export function postCard(p, { large = false } = {}) {
  const thumb = p.featured_image ? `<img loading="lazy" src="${esc(safeHref(p.featured_image))}" alt="">` : `<span class="ph">${esc((p.title || '?')[0].toUpperCase())}</span>`;
  const tags = (p.tags || []).slice(0, 3).map((t) => `<span class="chip">#${esc(t.name)}</span>`).join('');
  return `<a class="pcard reveal${large ? ' featured-post' : ''}" href="/blog/${encodeURIComponent(p.slug)}">
    <div class="thumb">${thumb}</div>
    <div class="body"><div class="row">${p.category_name ? `<span class="chip accent">${esc(p.category_name)}</span>` : ''}<span>${esc(fmtDate(p.published_at))}</span><span>· ${p.reading_minutes} min read</span></div>
    <h3>${esc(p.title)}</h3>${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}${tags ? `<div class="chips tags">${tags}</div>` : ''}</div></a>`;
}

export function projectCard(p) {
  const thumb = p.thumbnail ? `<img loading="lazy" src="${esc(safeHref(p.thumbnail))}" alt="">` : `<span class="ph">${esc((p.title || '?')[0].toUpperCase())}</span>`;
  return `<button type="button" class="pcard reveal" data-project="${esc(p.slug)}" aria-haspopup="dialog">
    <div class="thumb">${thumb}</div>
    <div class="body"><div class="row">${p.category ? `<span class="chip accent">${esc(p.category)}</span>` : ''}</div>
    <h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p>
    <div class="chips tags">${(p.technologies || []).slice(0, 4).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div></div></button>`;
}

// Shared project detail dialog. `getProjects` returns the loaded list.
export function projectDialog(container, getProjects) {
  let dlg = $('#project-dialog');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'project-dialog'; dlg.setAttribute('aria-label', 'Project details');
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    dlg.addEventListener('close', () => { if (location.hash.startsWith('#project-')) history.replaceState(null, '', location.pathname + location.search); });
  }
  const open = (slug) => {
    const p = getProjects().find((x) => x.slug === slug);
    if (!p) return;
    dlg.innerHTML = `<div class="dialog-body"><button class="icon-btn dialog-close" data-close type="button" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      ${p.thumbnail ? `<div class="dialog-cover"><img src="${esc(safeHref(p.thumbnail))}" alt=""></div>` : ''}
      ${p.category ? `<span class="chip accent">${esc(p.category)}</span>` : ''}<h2 style="margin-top:.6rem">${esc(p.title)}</h2>
      <p class="muted">${esc(p.summary)}</p><div class="prose" style="font-size:1rem">${p.description_html}</div>
      <div class="chips" style="margin:1rem 0">${(p.technologies || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      <div class="hero-cta" style="margin:0">${p.live_url ? `<a class="btn btn-primary" href="${esc(safeHref(p.live_url))}" target="_blank" rel="noopener noreferrer">Live demo ↗</a>` : ''}${p.github_url ? `<a class="btn btn-ghost" href="${esc(safeHref(p.github_url))}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ''}</div></div>`;
    if (!dlg.open) dlg.showModal();
    history.replaceState(null, '', '#project-' + slug);
  };
  container.addEventListener('click', (e) => { const b = e.target.closest('[data-project]'); if (b) open(b.dataset.project); });
  return { open, openFromHash() { if (location.hash.startsWith('#project-')) open(decodeURIComponent(location.hash.slice(9))); } };
}
