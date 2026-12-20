import { initAdmin, api, h, toast, confirmBox, modal, field, imageField, showFieldErrors } from './core.js';
import { createEditor } from './editor.js';

const root = await initAdmin('projects', 'Portfolio projects');
const box = h('section', { class: 'panel' });
root.append(h('div', { class: 'toolbar' }, h('span', { class: 'muted' }, 'Use the arrows to change the order shown on the website.'), h('span', { class: 'spacer' }), h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => edit(null) }, '+ Add project')), box);
let projects = [];

async function load() {
  try { projects = (await api('/api/admin/projects')).projects; } catch (e) { box.replaceChildren(h('div', { class: 'empty' }, e.message)); return; }
  if (!projects.length) { box.replaceChildren(h('div', { class: 'empty' }, 'No projects yet. Add your first one!')); return; }
  box.replaceChildren(h('div', { class: 'table-wrap' }, h('table', { class: 'data' }, h('thead', null, h('tr', null, ['', 'Project', 'Category', 'Featured', 'Visible', 'Order', ''].map((t) => h('th', null, t)))),
    h('tbody', null, projects.map((p, i) => h('tr', null,
      h('td', null, p.thumbnail ? h('img', { class: 'thumb-sm', src: p.thumbnail, alt: '' }) : h('div', { class: 'thumb-sm' })),
      h('td', null, h('strong', null, p.title), h('div', { class: 'sub' }, (p.technologies || []).join(', '))), h('td', null, p.category || '—'),
      h('td', null, h('button', { class: 'star' + (p.is_featured ? ' on' : ''), type: 'button', title: 'Toggle featured', 'aria-pressed': String(p.is_featured), onclick: () => patch(p, { is_featured: !p.is_featured }) }, '★')),
      h('td', null, h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(p.is_published), 'aria-label': 'Published', onclick: () => patch(p, { is_published: !p.is_published }) })),
      h('td', null, h('div', { class: 'actions', style: 'justify-content:flex-start' }, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: i === 0, 'aria-label': 'Move up', onclick: () => move(i, -1) }, '↑'), h('button', { class: 'btn btn-ghost btn-sm', type: 'button', disabled: i === projects.length - 1, 'aria-label': 'Move down', onclick: () => move(i, 1) }, '↓'))),
      h('td', null, h('div', { class: 'actions' }, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => edit(p) }, 'Edit'), h('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => remove(p) }, 'Delete'))))))))); 
}
async function patch(p, body) { try { await api('/api/admin/projects/' + p.id, { method: 'PUT', body }); load(); } catch (e) { toast(e.message, 'error'); } }
async function move(i, d) { const ids = projects.map((p) => p.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; try { await api('/api/admin/projects/reorder', { method: 'POST', body: { ids } }); load(); } catch (e) { toast(e.message, 'error'); } }
async function remove(p) { if (!(await confirmBox(`Delete project “${p.title}”?`))) return; try { await api('/api/admin/projects/' + p.id, { method: 'DELETE' }); toast('Project deleted', 'success'); load(); } catch (e) { toast(e.message, 'error'); } }

function edit(p) {
  const d = p || { title: '', summary: '', description_html: '', thumbnail: '', category: '', technologies: [], github_url: '', live_url: '', is_featured: false, is_published: true };
  const title = h('input', { type: 'text', value: d.title, maxlength: 120 }), summary = h('textarea', { maxlength: 300, rows: 2, style: 'min-height:70px' }); summary.value = d.summary;
  const category = h('input', { type: 'text', value: d.category, maxlength: 40, placeholder: 'e.g. Web App', list: 'cat-list' });
  const cats = [...new Set(projects.map((x) => x.category).filter(Boolean))];
  const tech = h('input', { type: 'text', value: d.technologies.join(', '), placeholder: 'JavaScript, D1, Workers' });
  const gh = h('input', { type: 'url', value: d.github_url, placeholder: 'https://github.com/you/repo' }), live = h('input', { type: 'url', value: d.live_url, placeholder: 'https://…' });
  const thumb = imageField('Thumbnail', d.thumbnail), editor = createEditor(d.description_html);
  const feat = h('input', { type: 'checkbox' }); feat.checked = !!d.is_featured; const pub = h('input', { type: 'checkbox' }); pub.checked = !!d.is_published;
  const body = h('div', { class: 'form-grid' }, field('Title', title, null, 'title'), field('Short summary', summary, 'Shown on the project card.', 'summary'),
    h('div', { class: 'form-grid two' }, field('Category', category, null, 'category'), field('Technologies', tech, 'Comma separated', 'technologies')),
    h('div', { class: 'form-grid two' }, field('GitHub URL', gh, null, 'github_url'), field('Live demo URL', live, null, 'live_url')), thumb, field('Description', editor.el, null, 'description_html'),
    h('div', { class: 'form-grid two' }, h('label', { class: 'check' }, feat, 'Featured on home page'), h('label', { class: 'check' }, pub, 'Visible on website')), h('datalist', { id: 'cat-list' }, cats.map((c) => h('option', { value: c }))));
  modal({ title: p ? 'Edit project' : 'Add project', body, wide: true, actions: [{ label: 'Cancel' }, { label: 'Save project', variant: 'primary', onClick: async () => {
    showFieldErrors(body, null);
    const payload = { title: title.value, summary: summary.value, category: category.value, technologies: tech.value, github_url: gh.value, live_url: live.value, thumbnail: thumb.input.value.trim(), description_html: editor.getHtml(), is_featured: feat.checked, is_published: pub.checked };
    try { await (p ? api('/api/admin/projects/' + p.id, { method: 'PUT', body: payload }) : api('/api/admin/projects', { method: 'POST', body: payload })); toast('Project saved', 'success'); load(); }
    catch (e) { showFieldErrors(body, e.details); toast(e.message, 'error'); return false; } } }] });
}
load();
