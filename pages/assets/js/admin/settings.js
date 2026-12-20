import { initAdmin, api, h, toast, field, imageField, showFieldErrors } from './core.js';

const root = await initAdmin('settings', 'Website settings');
const { settings: s } = await api('/api/settings');
const inputs = {};
const text = (key, label, hint, type = 'text') => { const i = h('input', { type, value: s[key] || '' }); inputs[key] = () => i.value; return field(label, i, hint, key); };
const area = (key, label, hint) => { const i = h('textarea', { rows: 3, style: 'min-height:80px' }); i.value = s[key] || ''; inputs[key] = () => i.value; return field(label, i, hint, key); };
const img = (key, label) => { const f = imageField(label, s[key] || ''); inputs[key] = () => f.input.value.trim(); return f; };
const color = (key, label, def) => { const c = h('input', { type: 'color', value: s[key] || def }), t = h('input', { type: 'text', value: s[key] || def, maxlength: 7 }); c.addEventListener('input', () => { t.value = c.value; }); t.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(t.value)) c.value = t.value; }); inputs[key] = () => t.value; return field(label, h('div', { class: 'color-field' }, c, t), null, key); };
const check = (key, label) => { const i = h('input', { type: 'checkbox' }); i.checked = s[key] === '1'; inputs[key] = () => i.checked; return h('label', { class: 'check' }, i, label); };
const card = (title, ...kids) => h('section', { class: 'panel' }, h('header', null, h('h2', null, title)), h('div', { class: 'panel-body form-grid' }, kids));

const form = h('div', { class: 'form-grid', style: 'max-width:820px' },
  card('General', h('div', { class: 'form-grid two' }, text('site_name', 'Website name'), text('site_tagline', 'Tagline')), h('div', { class: 'form-grid two' }, text('owner_name', 'Your name'), text('owner_title', 'Professional title')), text('email', 'Public email address', null, 'email'), text('footer_text', 'Footer text')),
  card('Branding', img('logo_url', 'Logo (optional, replaces nothing – shown beside the name)'), img('favicon_url', 'Favicon (PNG recommended)'), img('profile_photo', 'Profile photo')),
  card('Theme colours', h('div', { class: 'form-grid two' }, color('accent_color', 'Accent colour (light mode)', '#0f766e'), color('accent_color_dark', 'Accent colour (dark mode)', '#2dd4bf'))),
  card('Social links', h('div', { class: 'form-grid two' }, text('social_github', 'GitHub URL'), text('social_linkedin', 'LinkedIn URL'), text('social_twitter', 'X / Twitter URL'), text('social_instagram', 'Instagram URL'), text('social_youtube', 'YouTube URL'), text('social_facebook', 'Facebook URL'))),
  card('SEO', area('meta_description', 'Default meta description', 'Shown in search results. 120–160 characters works well.'), img('og_image', 'Default social sharing image'), check('allow_indexing', 'Allow search engines to index the website')),
  card('Security', text('turnstile_site_key', 'Cloudflare Turnstile site key (optional)', 'Enables CAPTCHA on the contact form. Also set the TURNSTILE_SECRET secret in Cloudflare.')),
  h('div', null, h('button', { class: 'btn btn-primary', type: 'button', id: 'save' }, 'Save settings')));
root.append(form);
document.getElementById('save').addEventListener('click', async (e) => {
  e.target.disabled = true; showFieldErrors(form, null);
  try { const body = {}; for (const [k, g] of Object.entries(inputs)) body[k] = g(); await api('/api/admin/settings', { method: 'PUT', body }); toast('Settings saved', 'success'); }
  catch (err) { showFieldErrors(form, err.details); toast(err.message, 'error'); } finally { e.target.disabled = false; }
});

const cur = h('input', { type: 'password', autocomplete: 'current-password' }), nw = h('input', { type: 'password', autocomplete: 'new-password', minlength: 12 });
root.append(h('div', { style: 'max-width:820px;margin-top:1.25rem' }, card('Change password', h('div', { class: 'form-grid two' }, field('Current password', cur), field('New password', nw, 'At least 12 characters. Other devices will be signed out.')),
  h('div', null, h('button', { class: 'btn btn-ghost', type: 'button', onclick: async (e) => { e.target.disabled = true; try { await api('/api/admin/password', { method: 'POST', body: { current_password: cur.value, new_password: nw.value } }); cur.value = nw.value = ''; toast('Password changed', 'success'); } catch (er) { toast(er.message, 'error'); } finally { e.target.disabled = false; } } }, 'Update password')))));
