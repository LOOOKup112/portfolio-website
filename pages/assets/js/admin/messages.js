import { initAdmin, api, h, fmtDate, toast, confirmBox, modal, pager, debounce } from './core.js';

const root = await initAdmin('messages', 'Messages');
const state = { q: '', filter: '', page: 1 };
const search = h('input', { type: 'search', class: 'grow', placeholder: 'Search messages…', 'aria-label': 'Search messages' });
const filter = h('select', { 'aria-label': 'Filter' }, h('option', { value: '' }, 'All messages'), h('option', { value: 'unread' }, 'Unread'), h('option', { value: 'read' }, 'Read'));
const box = h('section', { class: 'panel' });
root.append(h('div', { class: 'toolbar' }, search, filter), box);

async function load() {
  try {
    const qs = new URLSearchParams({ page: state.page, ...(state.q && { q: state.q }), ...(state.filter && { filter: state.filter }) });
    const { messages, pagination, unread } = await api('/api/admin/messages?' + qs);
    const badge = document.getElementById('unread-badge'); if (badge) { badge.textContent = unread; badge.hidden = !unread; }
    if (!messages.length) { box.replaceChildren(h('div', { class: 'empty' }, state.q || state.filter ? 'No messages match.' : 'Your inbox is empty. Messages from the contact form will appear here.')); return; }
    box.replaceChildren(h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ['From', 'Subject', 'Received', ''].map((t) => h('th', null, t)))),
      h('tbody', null, messages.map((m) => h('tr', { class: m.is_read ? '' : 'unread' },
        h('td', null, m.name, h('div', { class: 'sub' }, m.email)), h('td', null, h('a', { href: '#', class: 'title', onclick: (e) => { e.preventDefault(); open(m); } }, m.subject), h('div', { class: 'sub' }, m.message.slice(0, 80))),
        h('td', null, fmtDate(m.created_at)),
        h('td', null, h('div', { class: 'actions' }, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => open(m) }, 'View'),
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => setRead(m, !m.is_read) }, m.is_read ? 'Mark unread' : 'Mark read'),
          h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => remove(m) }, 'Delete')))))))), pager(pagination, (n) => { state.page = n; load(); }));
  } catch (e) { box.replaceChildren(h('div', { class: 'empty' }, e.message)); }
}
async function setRead(m, is_read) { try { await api('/api/admin/messages/' + m.id, { method: 'PUT', body: { is_read } }); load(); } catch (e) { toast(e.message, 'error'); } }
async function remove(m, after) { if (!(await confirmBox(`Delete the message from ${m.name}?`))) return; try { await api('/api/admin/messages/' + m.id, { method: 'DELETE' }); toast('Message deleted', 'success'); after?.(); load(); } catch (e) { toast(e.message, 'error'); } }
function open(m) {
  if (!m.is_read) { m.is_read = true; api('/api/admin/messages/' + m.id, { method: 'PUT', body: { is_read: true } }).then(load).catch(() => {}); }
  const mod = modal({ title: m.subject, wide: true, body: h('div', null, h('p', null, h('strong', null, m.name), ' · ', h('a', { href: 'mailto:' + m.email }, m.email)), h('p', { class: 'muted' }, 'Received ' + fmtDate(m.created_at)), h('div', { class: 'msg-body' }, m.message)),
    actions: [{ label: 'Close' }, { label: 'Mark unread', onClick: async () => { await setRead(m, false); } }, { label: 'Delete', variant: 'danger', onClick: async (close) => { close(); await remove(m); return false; } }, { label: 'Reply by email', variant: 'primary', onClick: () => { location.href = `mailto:${m.email}?subject=${encodeURIComponent('Re: ' + m.subject)}`; return false; } }] });
  return mod;
}
search.addEventListener('input', debounce(() => { state.q = search.value.trim(); state.page = 1; load(); }));
filter.addEventListener('change', () => { state.filter = filter.value; state.page = 1; load(); });
load();
