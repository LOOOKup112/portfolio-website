// Core admin helpers: API client with CSRF, DOM builder, modals, toasts, layout shell.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  let value;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'value') value = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (['checked', 'disabled', 'selected', 'multiple', 'hidden', 'required'].includes(k)) e[k] = true;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) { if (kid === null || kid === undefined || kid === false) continue; e.append(kid.nodeType ? kid : document.createTextNode(String(kid))); }
  if (value !== undefined) e.value = value;
  return e;
}

let csrf = '', adminUser = null;
export const currentAdmin = () => adminUser;

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = { Accept: 'application/json' };
  let payload;
  if (form) payload = form; else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (method !== 'GET') headers['X-CSRF-Token'] = csrf;
  const res = await fetch(path, { method, headers, body: payload, credentials: 'same-origin' });
  let data = null; try { data = await res.json(); } catch { /* ignore */ }
  if (res.status === 401 && !path.startsWith('/api/auth/login')) { location.href = '/admin/login'; throw new Error('Session expired'); }
  if (!res.ok || !data || data.success === false) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.status = res.status; err.details = data?.error?.details; throw err;
  }
  return data.data;
}

export function toast(message, type = '') {
  let box = document.querySelector('.toasts');
  if (!box) { box = h('div', { class: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast ' + type, role: 'status' }, message);
  box.append(t); setTimeout(() => t.remove(), 4200);
}

export function modal({ title, body, actions = [], wide = false }) {
  const dlg = h('dialog', { class: wide ? 'wide' : '', 'aria-label': title });
  const close = () => { dlg.close(); };
  const foot = h('div', { class: 'dlg-foot' }, actions.map((a) => {
    const btn = h('button', { type: 'button', class: `btn btn-sm ${a.variant === 'primary' ? 'btn-primary' : a.variant === 'danger' ? 'btn-primary btn-danger-solid' : 'btn-ghost'}` }, a.label);
    btn.addEventListener('click', async () => {
      if (!a.onClick) return close();
      btn.disabled = true;
      try { const r = await a.onClick(close); if (r !== false) close(); } catch (e) { toast(e.message, 'error'); } finally { btn.disabled = false; }
    });
    return btn;
  }));
  dlg.append(h('div', { class: 'dlg-head' }, h('h2', null, title), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: close }, '✕')), h('div', { class: 'dlg-body' }, body), actions.length ? foot : null);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  document.body.append(dlg); dlg.showModal();
  return { dialog: dlg, close };
}

export const confirmBox = (message, confirmLabel = 'Delete') => new Promise((resolve) => {
  let done = false; const finish = (v) => { if (!done) { done = true; resolve(v); } };
  const m = modal({ title: 'Please confirm', body: h('p', null, message), actions: [{ label: 'Cancel', onClick: () => { finish(false); } }, { label: confirmLabel, variant: 'danger', onClick: () => { finish(true); } }] });
  m.dialog.addEventListener('close', () => finish(false));
});

export const promptBox = (title, label, value = '', placeholder = '') => new Promise((resolve) => {
  let done = false; const finish = (v) => { if (!done) { done = true; resolve(v); } };
  const input = h('input', { type: 'text', value, placeholder });
  const m = modal({ title, body: h('div', { class: 'field' }, h('label', null, label), input), actions: [{ label: 'Cancel', onClick: () => finish(null) }, { label: 'OK', variant: 'primary', onClick: () => finish(input.value.trim()) }] });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(input.value.trim()); m.close(); } });
  m.dialog.addEventListener('close', () => finish(null)); setTimeout(() => input.focus(), 30);
});

export async function uploadImage(file) {
  const fd = new FormData(); fd.append('file', file);
  return (await api('/api/admin/upload', { method: 'POST', form: fd })).url;
}

export function field(label, input, hint, errName) {
  return h('div', { class: 'field' }, label ? h('label', null, label) : null, input, hint ? h('div', { class: 'hint' }, hint) : null, h('div', { class: 'err', 'data-err': errName || '' }));
}
export function showFieldErrors(root, details) { root.querySelectorAll('.err').forEach((e) => { e.textContent = details?.[e.dataset.err] ? 'Please check this field.' : ''; }); }

// Image URL field with upload button + preview.
export function imageField(label, initial = '') {
  const input = h('input', { type: 'text', value: initial, placeholder: 'https://… or upload', maxlength: 500 });
  const img = h('img', { alt: '', hidden: !initial, src: initial || undefined });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', hidden: true });
  const sync = () => { const v = input.value.trim(); img.hidden = !v; if (v) img.src = v; };
  input.addEventListener('input', sync);
  const btn = h('button', { type: 'button', class: 'btn btn-ghost btn-sm' }, 'Upload');
  btn.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    if (!file.files[0]) return; btn.disabled = true; btn.textContent = 'Uploading…';
    try { input.value = await uploadImage(file.files[0]); sync(); toast('Image uploaded', 'success'); } catch (e) { toast(e.message, 'error'); } finally { btn.disabled = false; btn.textContent = 'Upload'; file.value = ''; }
  });
  const clear = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { input.value = ''; sync(); } }, 'Remove');
  const wrap = field(label, h('div', { class: 'img-field' }, img, input, btn, clear, file));
  wrap.input = input; return wrap;
}

export function pager(p, onPage) {
  return h('div', { class: 'pager' }, h('span', null, `${p.total} item${p.total === 1 ? '' : 's'} · page ${p.page} of ${p.pages}`),
    h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', disabled: p.page <= 1, onclick: () => onPage(p.page - 1) }, '← Previous'), h('button', { type: 'button', class: 'btn btn-ghost btn-sm', disabled: p.page >= p.pages, onclick: () => onPage(p.page + 1) }, 'Next →')));
}

export const statusBadge = (s) => h('span', { class: 'badge-s ' + s }, s);

const I = {
  dashboard: '<path d="M3 12l9-9 9 9M5 10v10h14V10"/>', blogs: '<path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5"/>', projects: '<path d="M3 7h18v13H3zM8 7V4h8v3"/>',
  pages: '<path d="M6 3h9l4 4v14H6zM14 3v5h5"/>', messages: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
  view: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', logout: '<path d="M9 4H4v16h5M16 8l4 4-4 4M20 12H9"/>', moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
};
const svg = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = I[k]; return s; };
const NAV = [['dashboard', 'Dashboard', '/admin/dashboard'], ['blogs', 'Blog posts', '/admin/blogs'], ['projects', 'Projects', '/admin/projects'], ['pages', 'Pages', '/admin/pages'], ['messages', 'Messages', '/admin/messages'], ['settings', 'Settings', '/admin/settings']];

export async function initAdmin(active, title) {
  const me = await api('/api/auth/me');
  csrf = me.csrfToken; adminUser = me.admin;
  const app = document.getElementById('app');
  const sidebar = h('aside', { class: 'sidebar', id: 'sidebar' },
    h('a', { class: 'brand', href: '/admin/dashboard' }, h('span', null, 'Site admin', h('small', null, 'Content manager'))),
    h('nav', { class: 'side-nav', 'aria-label': 'Admin' }, NAV.map(([k, label, href]) => { const a = h('a', { href, class: k === active ? 'active' : '', 'aria-current': k === active ? 'page' : undefined }, svg(k), label); if (k === 'messages') a.append(h('span', { class: 'badge', id: 'unread-badge', hidden: true })); return a; })),
    h('div', { class: 'side-foot' }, h('a', { href: '/', target: '_blank', rel: 'noopener' }, svg('view'), 'View website'),
      h('button', { type: 'button', onclick: async () => { try { await api('/api/auth/logout', { method: 'POST' }); } finally { location.href = '/admin/login'; } } }, svg('logout'), 'Log out')));
  const scrim = h('div', { class: 'scrim' });
  const toggle = () => { sidebar.classList.toggle('open'); scrim.classList.toggle('show'); };
  scrim.addEventListener('click', toggle);
  const content = h('div', { class: 'content', id: 'content' });
  const themeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Toggle dark mode', onclick: () => { const n = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', n); try { localStorage.setItem('theme', n); } catch { /* ignore */ } } }, svg('moon'));
  const main = h('div', { class: 'main-col' }, h('header', { class: 'topbar' }, h('button', { type: 'button', class: 'icon-btn menu-toggle', 'aria-label': 'Menu', onclick: toggle }, '☰'), h('h1', null, title), h('span', { class: 'who' }, me.admin.email), themeBtn), content);
  app.replaceChildren(h('div', { class: 'shell' }, sidebar, main, scrim));
  document.title = `${title} · Admin`;
  api('/api/admin/messages?limit=1&filter=unread').then((d) => { const b = document.getElementById('unread-badge'); if (b && d.unread) { b.textContent = d.unread; b.hidden = false; } }).catch(() => {});
  return content;
}
