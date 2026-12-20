import { initAdmin, api, h, toast, field, imageField, confirmBox, modal, esc, showFieldErrors } from './core.js';
import { createEditor } from './editor.js';

const id = parseInt(new URLSearchParams(location.search).get('id'), 10) || null;
const root = await initAdmin('blogs', id ? 'Edit post' : 'New post');
const [{ categories }, { tags: allTags }] = await Promise.all([api('/api/admin/categories'), api('/api/admin/tags')]);
let post = { title: '', slug: '', excerpt: '', content_html: '', featured_image: '', category_id: null, status: 'draft', is_featured: 0, seo_title: '', seo_description: '', author_name: '', published_at: null, tags: [] };
if (id) { try { post = (await api('/api/admin/blogs/' + id)).post; } catch (e) { root.append(h('div', { class: 'empty' }, e.message)); throw e; } }

let dirty = false; const mark = () => { dirty = true; };
window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

const toLocal = (iso) => { if (!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const title = h('input', { type: 'text', class: 'title-input', value: post.title, placeholder: 'Post title', maxlength: 200, 'aria-label': 'Title' });
const slug = h('input', { type: 'text', value: post.slug, placeholder: 'auto-generated-from-title', maxlength: 80 });
const excerpt = h('textarea', { rows: 3, maxlength: 400, style: 'min-height:80px' }); excerpt.value = post.excerpt;
const editor = createEditor(post.content_html, mark);
const image = imageField('Featured image', post.featured_image);
const category = h('select', null, h('option', { value: '' }, 'Uncategorised'), categories.map((c) => h('option', { value: c.id }, c.name))); category.value = post.category_id ?? '';
const tagsIn = h('input', { type: 'text', value: post.tags.map((t) => t.name).join(', '), placeholder: 'tag one, tag two', list: 'tag-list', maxlength: 400 });
const status = h('select', null, ['draft', 'published', 'scheduled'].map((s) => h('option', { value: s }, s[0].toUpperCase() + s.slice(1)))); status.value = post.status;
const when = h('input', { type: 'datetime-local', value: toLocal(post.published_at) });
const featured = h('input', { type: 'checkbox' }); featured.checked = !!post.is_featured;
const author = h('input', { type: 'text', value: post.author_name, maxlength: 80, placeholder: 'Defaults to your account name' });
const seoTitle = h('input', { type: 'text', value: post.seo_title, maxlength: 120, placeholder: 'Defaults to the post title' });
const seoDesc = h('textarea', { maxlength: 300, rows: 3, style: 'min-height:80px' }); seoDesc.value = post.seo_description;
const count = h('div', { class: 'hint' }); const upCount = () => { count.textContent = `${seoDesc.value.length}/160 recommended`; }; seoDesc.addEventListener('input', upCount); upCount();
const whenField = field('Publish date', when, 'Required for scheduled posts. Leave empty to publish immediately.', 'published_at');
const syncWhen = () => { whenField.hidden = status.value === 'draft'; }; status.addEventListener('change', syncWhen); syncWhen();
if (!id) title.addEventListener('input', () => { if (!slug.dataset.touched) slug.placeholder = title.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
slug.addEventListener('input', () => { slug.dataset.touched = '1'; });
[title, slug, excerpt, category, tagsIn, status, when, featured, author, seoTitle, seoDesc].forEach((e) => e.addEventListener('input', mark));

const form = h('div');
async function save(forceStatus) {
  showFieldErrors(form, null);
  if (forceStatus) status.value = forceStatus; syncWhen();
  const body = {
    title: title.value, slug: slug.value, excerpt: excerpt.value, content_html: editor.getHtml(), featured_image: image.input.value.trim(),
    category_id: category.value || null, tags: tagsIn.value, status: status.value, is_featured: featured.checked, author_name: author.value, seo_title: seoTitle.value, seo_description: seoDesc.value,
  };
  if (status.value !== 'draft' && when.value) body.published_at = new Date(when.value).toISOString();
  try {
    const res = post.id ? await api('/api/admin/blogs/' + post.id, { method: 'PUT', body }) : await api('/api/admin/blogs', { method: 'POST', body });
    post = res.post; dirty = false; slug.value = post.slug; status.value = post.status; when.value = toLocal(post.published_at); syncWhen();
    if (!id && post.id) history.replaceState(null, '', '?id=' + post.id);
    toast(post.status === 'published' ? 'Post saved and published' : post.status === 'scheduled' ? 'Post scheduled' : 'Draft saved', 'success');
    deleteBtn.hidden = false; viewBtn.hidden = post.status !== 'published'; viewBtn.href = '/blog/' + post.slug;
  } catch (e) { toast(e.message, 'error'); showFieldErrors(form, e.details); }
}
function preview() {
  const theme = document.documentElement.getAttribute('data-theme');
  const doc = `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><link rel="stylesheet" href="/assets/css/site.css"></head><body><main class="container"><article class="article"><header class="article-head"><h1>${esc(title.value || 'Untitled')}</h1><div class="meta-line"><span>Preview</span></div></header>${image.input.value ? `<figure class="cover"><img src="${esc(image.input.value)}" alt=""></figure>` : ''}<div class="prose">${editor.getHtml()}</div></article></main></body></html>`;
  const frame = h('iframe', { class: 'preview-frame', sandbox: '', title: 'Article preview' }); frame.srcdoc = doc;
  modal({ title: 'Preview (unsaved content, scripts disabled)', body: frame, wide: true, actions: [{ label: 'Close' }] });
}
const deleteBtn = h('button', { class: 'btn btn-danger btn-sm', type: 'button', hidden: !post.id, onclick: async () => { if (!(await confirmBox(`Delete “${post.title}”?`))) return; try { await api('/api/admin/blogs/' + post.id, { method: 'DELETE' }); dirty = false; location.href = '/admin/blogs'; } catch (e) { toast(e.message, 'error'); } } }, 'Delete');
const viewBtn = h('a', { class: 'btn btn-ghost btn-sm', target: '_blank', rel: 'noopener', hidden: post.status !== 'published', href: '/blog/' + post.slug }, 'View live');

form.append(h('div', { class: 'toolbar sticky-actions' }, h('a', { class: 'btn btn-ghost btn-sm', href: '/admin/blogs' }, '← Posts'), h('span', { class: 'spacer' }), viewBtn, deleteBtn,
  h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: preview }, 'Preview'), h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => save('draft') }, 'Save draft'),
  h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => save() }, 'Save'), h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => save('published') }, 'Publish now')),
  h('div', { class: 'editor-layout' },
    h('div', { class: 'form-grid' }, field(null, title, null, 'title'), field(null, editor.el, 'Use the HTML button for source editing. Content is sanitised on save.', 'content_html'), field('Excerpt', excerpt, 'Short summary shown on listing pages.', 'excerpt')),
    h('div', { class: 'form-grid' },
      h('section', { class: 'panel' }, h('header', null, h('h2', null, 'Publishing')), h('div', { class: 'panel-body form-grid' }, field('Status', status, null, 'status'), whenField, h('label', { class: 'check' }, featured, 'Featured article'), field('Author', author, null, 'author_name'))),
      h('section', { class: 'panel' }, h('header', null, h('h2', null, 'Organise')), h('div', { class: 'panel-body form-grid' }, field('Category', category, null, 'category_id'), field('Tags', tagsIn, 'Comma separated', 'tags'), field('URL slug', slug, null, 'slug'),
        h('datalist', { id: 'tag-list' }, allTags.map((t) => h('option', { value: t.name }))))),
      h('section', { class: 'panel' }, h('header', null, h('h2', null, 'Image')), h('div', { class: 'panel-body' }, image)),
      h('section', { class: 'panel' }, h('header', null, h('h2', null, 'SEO')), h('div', { class: 'panel-body form-grid' }, field('SEO title', seoTitle, null, 'seo_title'), field('Meta description', seoDesc, null, 'seo_description'), count)))));
root.append(form);
