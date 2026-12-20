import { initAdmin, api, h, fmtDate, statusBadge, toast, confirmBox, modal, pager, debounce, field, promptBox } from './core.js';

const root = await initAdmin('blogs', 'Blog posts');
const state = { q: '', status: '', category: '', page: 1 };
let categories = [];

const search = h('input', { type: 'search', class: 'grow', placeholder: 'Search posts…', 'aria-label': 'Search posts' });
const statusSel = h('select', { 'aria-label': 'Status' }, h('option', { value: '' }, 'All statuses'), ['published', 'draft', 'scheduled'].map((s) => h('option', { value: s }, s)));
const catSel = h('select', { 'aria-label': 'Category' });
const listBox = h('div');
root.append(h('div', { class: 'toolbar' }, search, statusSel, catSel, h('span', { class: 'spacer' }),
  h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: manageTaxonomy }, 'Categories & tags'), h('a', { class: 'btn btn-primary btn-sm', href: '/admin/blog-editor' }, '+ New post')), h('section', { class: 'panel' }, listBox));

async function loadCats() {
  categories = (await api('/api/admin/categories')).categories;
  catSel.replaceChildren(h('option', { value: '' }, 'All categories'), categories.map((c) => h('option', { value: c.id }, c.name)));
  catSel.value = state.category;
}
async function load() {
  listBox.replaceChildren(h('div', { class: 'empty' }, 'Loading…'));
  try {
    const qs = new URLSearchParams({ page: state.page, ...(state.q && { q: state.q }), ...(state.status && { status: state.status }), ...(state.category && { category: state.category }) });
    const { posts, pagination } = await api('/api/admin/blogs?' + qs);
    if (!posts.length) { listBox.replaceChildren(h('div', { class: 'empty' }, state.q || state.status || state.category ? 'No posts match your filters.' : 'No posts yet. Click “New post” to write one.')); return; }
    listBox.replaceChildren(h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', null, h('tr', null, ['Title', 'Status', 'Category', 'Date', ''].map((t) => h('th', null, t)))),
      h('tbody', null, posts.map((p) => h('tr', null,
        h('td', null, h('a', { class: 'title', href: `/admin/blog-editor?id=${p.id}` }, p.title), p.is_featured ? h('span', { class: 'chip accent', style: 'margin-left:.5rem' }, 'featured') : null, h('div', { class: 'sub' }, '/blog/' + p.slug)),
        h('td', null, statusBadge(p.status)), h('td', null, p.category_name || '—'),
        h('td', null, h('div', null, fmtDate(p.published_at || p.updated_at)), h('div', { class: 'sub' }, p.published_at ? 'Publish date' : 'Last edited')),
        h('td', null, h('div', { class: 'actions' },
          p.status === 'published' ? h('a', { class: 'btn btn-ghost btn-sm', href: '/blog/' + p.slug, target: '_blank', rel: 'noopener' }, 'View') : null,
          h('a', { class: 'btn btn-ghost btn-sm', href: `/admin/blog-editor?id=${p.id}` }, 'Edit'),
          h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => setStatus(p, p.status === 'draft' ? 'published' : 'draft') }, p.status === 'draft' ? 'Publish' : 'Unpublish'),
          h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => remove(p) }, 'Delete')))))))), pager(pagination, (n) => { state.page = n; load(); }));
  } catch (e) { listBox.replaceChildren(h('div', { class: 'empty' }, e.message)); }
}
async function setStatus(p, status) { try { await api(`/api/admin/blogs/${p.id}`, { method: 'PUT', body: { status } }); toast(status === 'published' ? 'Post published' : 'Post unpublished', 'success'); load(); } catch (e) { toast(e.message, 'error'); } }
async function remove(p) { if (!(await confirmBox(`Delete “${p.title}”? This cannot be undone.`))) return; try { await api(`/api/admin/blogs/${p.id}`, { method: 'DELETE' }); toast('Post deleted', 'success'); load(); } catch (e) { toast(e.message, 'error'); } }

async function manageTaxonomy() {
  const body = h('div');
  const render = async () => {
    const [{ categories: cats }, { tags }] = await Promise.all([api('/api/admin/categories'), api('/api/admin/tags')]);
    const catList = h('ul', { class: 'list-plain' }, cats.map((c) => h('li', null, h('span', null, c.name, ' ', h('span', { class: 'muted' }, `(${c.post_count})`)), h('span', { class: 'actions' },
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { const n = await promptBox('Rename category', 'Name', c.name); if (n) try { await api(`/api/admin/categories/${c.id}`, { method: 'PUT', body: { name: n } }); render(); } catch (e) { toast(e.message, 'error'); } } }, 'Rename'),
      h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: async () => { if (await confirmBox(`Delete category “${c.name}”? Posts keep existing but become uncategorised.`)) try { await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }); render(); } catch (e) { toast(e.message, 'error'); } } }, 'Delete')))));
    const nameIn = h('input', { type: 'text', placeholder: 'New category name', maxlength: 60 });
    const add = h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => { if (!nameIn.value.trim()) return; try { await api('/api/admin/categories', { method: 'POST', body: { name: nameIn.value } }); render(); } catch (e) { toast(e.message, 'error'); } } }, 'Add');
    const tagList = tags.length ? h('div', { class: 'chips' }, tags.map((t) => h('span', { class: 'chip' }, `#${t.name} (${t.post_count}) `, h('button', { type: 'button', title: 'Delete tag', style: 'all:unset;cursor:pointer;color:var(--danger)', onclick: async () => { if (await confirmBox(`Delete tag “${t.name}”?`)) try { await api(`/api/admin/tags/${t.id}`, { method: 'DELETE' }); render(); } catch (e) { toast(e.message, 'error'); } } }, '✕')))) : h('p', { class: 'muted' }, 'No tags yet. Tags are created when you add them to a post.');
    body.replaceChildren(h('h3', null, 'Categories'), catList, h('div', { class: 'toolbar', style: 'margin-top:.75rem' }, nameIn, add), h('h3', { style: 'margin-top:1.5rem' }, 'Tags'), tagList);
  };
  await render();
  const m = modal({ title: 'Categories & tags', body, actions: [{ label: 'Done' }] });
  m.dialog.addEventListener('close', loadCats);
}

search.addEventListener('input', debounce(() => { state.q = search.value.trim(); state.page = 1; load(); }));
statusSel.addEventListener('change', () => { state.status = statusSel.value; state.page = 1; load(); });
catSel.addEventListener('change', () => { state.category = catSel.value; state.page = 1; load(); });
await loadCats(); load();
