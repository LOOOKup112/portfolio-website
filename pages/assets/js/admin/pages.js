import { initAdmin, api, h, toast, confirmBox, modal, field, fmtDate, showFieldErrors } from './core.js';
import { createEditor } from './editor.js';

const root = await initAdmin('pages', 'Pages & content');

// Form schemas for the built-in pages (rendered as friendly forms instead of raw JSON).
const T = (key, label, hint) => ({ key, label, hint, type: 'text' }), A = (key, label, hint) => ({ key, label, hint, type: 'textarea' });
const SCHEMAS = {
  home: { desc: 'Hero section and call-to-action on the home page', fields: [T('eyebrow', 'Small badge text'), T('headline', 'Headline'), A('intro', 'Introduction'), T('cta_primary_label', 'Primary button label'), T('cta_primary_url', 'Primary button link'), T('cta_secondary_label', 'Secondary button label'), T('cta_secondary_url', 'Secondary button link'), T('cta_title', 'Bottom call-to-action title'), A('cta_text', 'Bottom call-to-action text')] },
  about: { desc: 'About me section and highlight numbers', fields: [T('heading', 'Heading'), A('body', 'About text', 'Separate paragraphs with a blank line.'), { key: 'stats', label: 'Highlights', type: 'list', add: 'Add highlight', item: [T('value', 'Value (e.g. 8+)'), T('label', 'Label')] }] },
  skills: { desc: 'Skills & technologies', fields: [T('heading', 'Heading'), { key: 'groups', label: 'Skill groups', type: 'list', add: 'Add group', item: [T('name', 'Group name'), A('items', 'Skills', 'Comma separated')] }] },
  experience: { desc: 'Professional experience timeline', fields: [T('heading', 'Heading'), { key: 'items', label: 'Positions', type: 'list', add: 'Add position', item: [T('role', 'Role'), T('company', 'Company'), T('period', 'Period'), A('description', 'Description')] }] },
  education: { desc: 'Education timeline', fields: [T('heading', 'Heading'), { key: 'items', label: 'Entries', type: 'list', add: 'Add entry', item: [T('degree', 'Degree / course'), T('school', 'School'), T('period', 'Period'), A('description', 'Description')] }] },
  contact: { desc: 'Contact page text and contact information', fields: [T('heading', 'Heading'), A('intro', 'Introduction'), T('email', 'Email'), T('phone', 'Phone'), T('location', 'Location'), T('availability', 'Availability note')] },
};

function renderFields(fields, data) {
  const getters = [];
  const wrap = h('div', { class: 'form-grid' });
  for (const f of fields) {
    if (f.type === 'list') {
      const list = h('div', { class: 'repeater' }); const rows = [];
      const addRow = (vals = {}) => {
        const inner = renderFields(f.item, vals); const rm = h('button', { type: 'button', class: 'btn btn-danger btn-sm rm' }, 'Remove');
        const row = h('div', { class: 'repeat-item' }, rm, inner.el); rows.push({ row, get: inner.get });
        rm.addEventListener('click', () => { rows.splice(rows.findIndex((r) => r.row === row), 1); row.remove(); }); list.append(row);
      };
      (data[f.key] || []).forEach(addRow);
      wrap.append(field(f.label, list), h('div', null, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => addRow() }, '+ ' + f.add)));
      getters.push((o) => { o[f.key] = rows.map((r) => r.get()); });
    } else {
      const input = f.type === 'textarea' ? h('textarea', { rows: 4, style: 'min-height:90px' }) : h('input', { type: 'text' }); input.value = data[f.key] ?? '';
      wrap.append(field(f.label, input, f.hint)); getters.push((o) => { o[f.key] = input.value; });
    }
  }
  return { el: wrap, get: () => { const o = {}; getters.forEach((g) => g(o)); return o; } };
}

function seoFields(pg) {
  const t = h('input', { type: 'text', value: pg.seo_title, maxlength: 120 }), d = h('textarea', { rows: 2, maxlength: 300, style: 'min-height:70px' }); d.value = pg.seo_description;
  return { el: h('div', { class: 'form-grid' }, field('SEO title', t), field('SEO description', d)), get: () => ({ seo_title: t.value, seo_description: d.value }) };
}

async function editSystem(slug) {
  const { page } = await api('/api/admin/pages/' + slug);
  const form = renderFields(SCHEMAS[slug].fields, page.content), seo = seoFields(page);
  modal({ title: `Edit: ${page.title}`, wide: true, body: h('div', { class: 'form-grid' }, form.el, h('h3', null, 'SEO'), seo.el),
    actions: [{ label: 'Cancel' }, { label: 'Save changes', variant: 'primary', onClick: async () => { await api('/api/admin/pages/' + slug, { method: 'PUT', body: { content: form.get(), ...seo.get() } }); toast('Page updated', 'success'); load(); } }] });
}

async function editCustom(slug) {
  const page = slug ? (await api('/api/admin/pages/' + slug)).page : { title: '', slug: '', content: '', is_published: 1, seo_title: '', seo_description: '' };
  const title = h('input', { type: 'text', value: page.title, maxlength: 120 }), slugIn = h('input', { type: 'text', value: page.slug, maxlength: 80, placeholder: 'auto from title', disabled: !!slug });
  const editor = createEditor(page.content), seo = seoFields(page), pub = h('input', { type: 'checkbox' }); pub.checked = !!page.is_published;
  const body = h('div', { class: 'form-grid' }, h('div', { class: 'form-grid two' }, field('Title', title, null, 'title'), field('URL slug', slugIn, slug ? 'Page URL: /p/' + slug : 'Page will be available at /p/<slug>', 'slug')), field('Content', editor.el), h('label', { class: 'check' }, pub, 'Published'), seo.el);
  modal({ title: slug ? 'Edit page' : 'New page', wide: true, body, actions: [{ label: 'Cancel' }, { label: 'Save page', variant: 'primary', onClick: async () => {
    showFieldErrors(body, null);
    const payload = { title: title.value, content: editor.getHtml(), is_published: pub.checked, ...seo.get() };
    try { if (slug) await api('/api/admin/pages/' + slug, { method: 'PUT', body: payload }); else await api('/api/admin/pages', { method: 'POST', body: { ...payload, slug: slugIn.value } }); toast('Page saved', 'success'); load(); }
    catch (e) { showFieldErrors(body, e.details); toast(e.message, 'error'); return false; } } }] });
}

const sys = h('section', { class: 'panel' }), cust = h('section', { class: 'panel' });
root.append(sys, cust);
async function load() {
  const { pages } = await api('/api/admin/pages');
  sys.replaceChildren(h('header', null, h('h2', null, 'Website sections')), h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('tbody', null, pages.filter((p) => p.kind === 'system').map((p) => h('tr', null,
    h('td', null, h('strong', null, p.title), h('div', { class: 'sub' }, SCHEMAS[p.slug]?.desc || '')), h('td', null, 'Updated ' + fmtDate(p.updated_at)), h('td', null, h('div', { class: 'actions' }, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => editSystem(p.slug) }, 'Edit')))))))));
  const custom = pages.filter((p) => p.kind === 'custom');
  cust.replaceChildren(h('header', null, h('h2', null, 'Custom pages'), h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => editCustom(null) }, '+ New page')),
    custom.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('tbody', null, custom.map((p) => h('tr', null, h('td', null, h('strong', null, p.title), h('div', { class: 'sub' }, '/p/' + p.slug)),
      h('td', null, h('span', { class: 'badge-s ' + (p.is_published ? 'published' : 'draft') }, p.is_published ? 'published' : 'unpublished')),
      h('td', null, h('div', { class: 'actions' }, p.is_published ? h('a', { class: 'btn btn-ghost btn-sm', href: '/p/' + p.slug, target: '_blank', rel: 'noopener' }, 'View') : null,
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => editCustom(p.slug) }, 'Edit'),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => { await api('/api/admin/pages/' + p.slug, { method: 'PUT', body: { is_published: !p.is_published } }); load(); } }, p.is_published ? 'Unpublish' : 'Publish'),
        h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: async () => { if (await confirmBox(`Delete page “${p.title}”?`)) { await api('/api/admin/pages/' + p.slug, { method: 'DELETE' }); toast('Page deleted', 'success'); load(); } } }, 'Delete')))))))) : h('div', { class: 'empty' }, 'No custom pages yet. Create one for things like “Uses”, “Privacy policy” or “Now”.'));
}
load().catch((e) => toast(e.message, 'error'));
