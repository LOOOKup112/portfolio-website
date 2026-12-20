#!/usr/bin/env node
/**
 * End-to-end smoke test against a running site (local or deployed).
 *   BASE_URL=http://localhost:8788 ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... node scripts/smoke-test.mjs
 * It creates temporary records (prefixed "SMOKE") and deletes them again.
 * Note: the contact form check inserts one message and deletes it afterwards.
 */
const BASE = (process.env.BASE_URL || 'http://localhost:8788').replace(/\/$/, '');
const EMAIL = process.env.ADMIN_EMAIL, PASSWORD = process.env.ADMIN_PASSWORD;
if (!EMAIL || !PASSWORD) { console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD.'); process.exit(1); }

let passed = 0, failed = 0, cookie = '', csrf = '';
const check = (name, cond, extra = '') => { if (cond) { passed++; console.log(`  ✔ ${name}`); } else { failed++; console.log(`  ✘ ${name} ${extra}`); } };

async function call(method, path, body, { auth = true, headers = {}, raw = false } = {}) {
  const h = { Accept: 'application/json' };
  if (auth && cookie) h.Cookie = cookie;
  if (auth && csrf && method !== 'GET') h['X-CSRF-Token'] = csrf;
  Object.assign(h, headers);
  let payload = body;
  if (body && !raw && typeof body === 'object') { payload = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
  const res = await fetch(BASE + path, { method, headers: h, body: payload, redirect: 'manual' });
  let data = null; const text = await res.text(); try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

console.log(`Smoke test against ${BASE}\n`);

console.log('Public pages');
for (const p of ['/', '/portfolio', '/blog', '/contact', '/admin/login']) { const r = await call('GET', p, null, { auth: false }); check(`GET ${p} -> 200`, r.status === 200, `(got ${r.status})`); }
check('Unknown URL -> 404 page', (await call('GET', '/definitely-not-here', null, { auth: false })).status === 404);

console.log('Public API');
let r = await call('GET', '/api/settings', null, { auth: false }); check('GET /api/settings', r.status === 200 && r.data.data.settings.site_name);
r = await call('GET', '/api/pages', null, { auth: false }); check('GET /api/pages has home', r.data.data.pages.some((p) => p.slug === 'home'));
r = await call('GET', '/api/projects', null, { auth: false }); check('GET /api/projects', r.status === 200 && Array.isArray(r.data.data.projects));
r = await call('GET', '/api/blogs', null, { auth: false }); check('GET /api/blogs', r.status === 200 && r.data.data.posts.length >= 1);
const firstSlug = r.data.data.posts[0]?.slug;
r = await call('GET', `/api/blogs/${firstSlug}`, null, { auth: false }); check('GET /api/blogs/:slug', r.status === 200 && r.data.data.post.content_html);
r = await call('GET', '/api/blogs/does-not-exist', null, { auth: false }); check('Missing article -> 404', r.status === 404);
r = await call('GET', `/blog/${firstSlug}`, null, { auth: false }); check('Article page renders with SEO tags', r.status === 200 && /og:title/.test(r.data));
r = await call('GET', '/blog/does-not-exist', null, { auth: false }); check('Missing article page -> 404', r.status === 404);
r = await call('GET', '/sitemap.xml', null, { auth: false }); check('sitemap.xml', r.status === 200 && /<urlset/.test(r.data));
r = await call('GET', '/robots.txt', null, { auth: false }); check('robots.txt', r.status === 200 && /Sitemap/.test(r.data));

console.log('Authorization');
for (const [m, p] of [['GET', '/api/admin/stats'], ['GET', '/api/admin/blogs'], ['POST', '/api/admin/blogs'], ['PUT', '/api/admin/settings'], ['GET', '/api/admin/messages'], ['POST', '/api/admin/upload']]) {
  r = await call(m, p, m === 'GET' ? null : {}, { auth: false }); check(`${m} ${p} without session -> 401`, r.status === 401, `(got ${r.status})`);
}
r = await call('GET', '/admin/dashboard', null, { auth: false }); check('Admin HTML redirects anonymous users to login', r.status === 302 && /\/admin\/login/.test(r.headers.get('location') || ''));
r = await call('GET', '/api/auth/me', null, { auth: false }); check('GET /api/auth/me anonymous -> 401', r.status === 401);
r = await call('POST', '/api/auth/login', { email: EMAIL, password: 'wrong-password-123' }, { auth: false }); check('Invalid login rejected', r.status === 401);

console.log('Login');
r = await call('POST', '/api/auth/login', { email: EMAIL, password: PASSWORD }, { auth: false });
check('Valid login -> 200', r.status === 200, JSON.stringify(r.data));
const setCookie = r.headers.get('set-cookie') || '';
check('Cookie is HttpOnly + SameSite=Strict', /HttpOnly/i.test(setCookie) && /SameSite=Strict/i.test(setCookie));
cookie = setCookie.split(';')[0]; csrf = r.data?.data?.csrfToken || '';
r = await call('GET', '/api/auth/me'); check('GET /api/auth/me authenticated', r.status === 200 && r.data.data.admin.email === EMAIL.toLowerCase());
r = await call('GET', '/admin/dashboard'); check('Admin HTML served when logged in', r.status === 200);
r = await call('POST', '/api/admin/blogs', { title: 'x' }, { headers: { 'X-CSRF-Token': 'bad' } }); check('Wrong CSRF token -> 403', r.status === 403);
r = await call('GET', '/api/admin/stats'); check('GET /api/admin/stats', r.status === 200 && r.data.data.counts.published_posts >= 1);

console.log('Blog CRUD');
r = await call('GET', '/api/admin/categories'); const catId = r.data.data.categories[0]?.id;
const evil = '<h2 id="x">Hello</h2><p onclick="alert(1)">Text <script>alert(1)</script><a href="javascript:alert(1)">bad</a> <a href="https://example.com">good</a></p><img src=x onerror=alert(1)><img src="/media/uploads/a.png" alt="ok"><iframe src="https://evil.test"></iframe><pre><code class="language-js">let a = 1 < 2;</code></pre>';
r = await call('POST', '/api/admin/blogs', { title: 'SMOKE test post', content_html: evil, status: 'draft', category_id: catId, tags: ['smoke', 'testing'] });
check('Create draft post -> 201', r.status === 201, JSON.stringify(r.data));
const post = r.data?.data?.post; const html = post?.content_html || '';
check('XSS sanitised (script/onclick/onerror/iframe/javascript:)', html && !/<script|onclick|onerror|<iframe|javascript:/i.test(html), html);
check('Safe markup preserved', /<h2 id="x">/.test(html) && /href="https:\/\/example.com"/.test(html) && /<pre><code class="language-js">/.test(html), html);
check('Tags saved', post?.tags?.length === 2);
r = await call('GET', `/api/blogs/${post.slug}`, null, { auth: false }); check('Draft is NOT public', r.status === 404);
r = await call('PUT', `/api/admin/blogs/${post.id}`, { status: 'published', title: 'SMOKE test post (edited)' }); check('Publish via PUT', r.status === 200 && r.data.data.post.status === 'published' && r.data.data.post.published_at, JSON.stringify(r.data));
r = await call('GET', `/api/blogs/${post.slug}`, null, { auth: false }); check('Published post is public', r.status === 200 && r.data.data.post.title.includes('edited'));
r = await call('GET', '/api/blogs?q=SMOKE', null, { auth: false }); check('Search finds post', r.data.data.posts.some((p) => p.id === post.id));
r = await call('GET', '/api/blogs?tag=smoke', null, { auth: false }); check('Tag filter works', r.data.data.posts.length === 1);
const future = new Date(Date.now() + 86400000).toISOString();
r = await call('PUT', `/api/admin/blogs/${post.id}`, { status: 'scheduled', published_at: future }); check('Schedule post', r.status === 200 && r.data.data.post.status === 'scheduled');
r = await call('GET', `/api/blogs/${post.slug}`, null, { auth: false }); check('Scheduled (future) post is NOT public', r.status === 404);
r = await call('PUT', `/api/admin/blogs/${post.id}`, { status: 'draft' }); check('Unpublish', r.status === 200 && r.data.data.post.status === 'draft');
r = await call('DELETE', `/api/admin/blogs/${post.id}`); check('Delete post', r.status === 200);
r = await call('GET', `/api/admin/blogs/${post.id}`); check('Deleted post is gone', r.status === 404);
r = await call('POST', '/api/admin/blogs', { title: '' }); check('Validation error -> 422', r.status === 422);

console.log('Categories');
r = await call('POST', '/api/admin/categories', { name: 'SMOKE cat' }); check('Create category', r.status === 201); const cid = r.data?.data?.category?.id;
r = await call('PUT', `/api/admin/categories/${cid}`, { name: 'SMOKE cat 2' }); check('Rename category', r.status === 200);
r = await call('DELETE', `/api/admin/categories/${cid}`); check('Delete category', r.status === 200);

console.log('Projects');
r = await call('POST', '/api/admin/projects', { title: 'SMOKE project', summary: 's', description_html: '<p>hi<script>x</script></p>', technologies: ['JS', 'D1'], github_url: 'https://github.com/x/y', category: 'Web', is_published: false, thumbnail: '' });
check('Create project', r.status === 201, JSON.stringify(r.data)); const pid = r.data?.data?.project?.id;
r = await call('GET', '/api/projects', null, { auth: false }); check('Unpublished project hidden', !r.data.data.projects.some((p) => p.id === pid));
r = await call('PUT', `/api/admin/projects/${pid}`, { is_published: true, is_featured: true }); check('Publish + feature project', r.status === 200 && r.data.data.project.is_published === true);
r = await call('GET', '/api/projects?featured=1', null, { auth: false }); check('Featured project visible', r.data.data.projects.some((p) => p.id === pid));
r = await call('POST', '/api/admin/projects', { title: 'SMOKE bad', github_url: 'javascript:alert(1)' }); check('javascript: URL rejected', r.status === 422);
r = await call('GET', '/api/admin/projects'); const ids = r.data.data.projects.map((p) => p.id).reverse();
r = await call('POST', '/api/admin/projects/reorder', { ids }); check('Reorder projects', r.status === 200);
r = await call('DELETE', `/api/admin/projects/${pid}`); check('Delete project', r.status === 200);

console.log('Pages');
r = await call('GET', '/api/admin/pages/home'); const home = r.data?.data?.page?.content;
check('Read home page content', r.status === 200 && home?.headline);
r = await call('PUT', '/api/admin/pages/home', { content: { ...home, headline: 'SMOKE headline' } }); check('Edit home page', r.status === 200);
r = await call('GET', '/api/pages/home', null, { auth: false }); check('Edit visible publicly', r.data.data.page.content.headline === 'SMOKE headline');
await call('PUT', '/api/admin/pages/home', { content: home });
r = await call('POST', '/api/admin/pages', { title: 'SMOKE page', content: '<p>Hi</p><script>1</script>', is_published: true }); check('Create custom page', r.status === 201); const pslug = r.data?.data?.page?.slug;
r = await call('GET', `/p/${pslug}`, null, { auth: false }); check('Custom page served', r.status === 200);
r = await call('PUT', `/api/admin/pages/${pslug}`, { is_published: false }); r = await call('GET', `/p/${pslug}`, null, { auth: false }); check('Unpublished custom page -> 404', r.status === 404);
r = await call('POST', '/api/admin/pages', { title: 'Admin', slug: 'admin' }); check('Reserved slug rejected', r.status === 422);
r = await call('DELETE', `/api/admin/pages/${pslug}`); check('Delete custom page', r.status === 200);
r = await call('DELETE', '/api/admin/pages/home'); check('System page cannot be deleted', r.status === 404);

console.log('Contact form');
r = await call('POST', '/api/contact', { name: 'Bot', email: 'bot@example.com', subject: 'spam', message: 'spam spam spam spam', website: 'http://spam', elapsed_ms: 9000 }, { auth: false }); check('Honeypot silently accepted (not stored)', r.status === 200);
r = await call('POST', '/api/contact', { name: 'A', email: 'nope', subject: '', message: 'short', elapsed_ms: 9000 }, { auth: false }); check('Invalid contact input -> 422', r.status === 422);
r = await call('POST', '/api/contact', { name: 'Smoke Tester', email: 'smoke@example.com', subject: 'SMOKE hello', message: 'This is a smoke-test message <b>not html</b>.', elapsed_ms: 9000 }, { auth: false }); check('Valid contact -> 201', r.status === 201, JSON.stringify(r.data));
r = await call('GET', '/api/admin/messages?q=SMOKE'); const msg = r.data?.data?.messages?.[0];
check('Message appears in inbox (unread)', msg && msg.is_read === false && !r.data.data.messages.some((m) => m.name === 'Bot'));
r = await call('PUT', `/api/admin/messages/${msg.id}`, { is_read: true }); check('Mark as read', r.status === 200);
r = await call('GET', '/api/admin/messages?filter=unread&q=SMOKE'); check('Unread filter', r.data.data.messages.length === 0);
r = await call('DELETE', `/api/admin/messages/${msg.id}`); check('Delete message', r.status === 200);

console.log('Settings');
r = await call('PUT', '/api/admin/settings', { footer_text: 'SMOKE footer' }); check('Update settings', r.status === 200 && r.data.data.settings.footer_text === 'SMOKE footer');
r = await call('PUT', '/api/admin/settings', { accent_color: 'red' }); check('Invalid colour rejected', r.status === 422);
r = await call('PUT', '/api/admin/settings', { social_github: 'javascript:alert(1)' }); check('Unsafe social URL rejected', r.status === 422);
await call('PUT', '/api/admin/settings', { footer_text: 'Built with Cloudflare Pages, D1 and R2.' });

console.log('Uploads');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
let fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'pixel.png');
r = await call('POST', '/api/admin/upload', fd, { raw: true }); check('Upload PNG -> 201', r.status === 201, JSON.stringify(r.data));
const media = r.data?.data?.url;
if (media) { const m = await call('GET', media, null, { auth: false }); check('Uploaded image is served with image/png', m.status === 200 && m.headers.get('content-type') === 'image/png'); }
fd = new FormData(); fd.append('file', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/png' }), 'evil.png');
r = await call('POST', '/api/admin/upload', fd, { raw: true }); check('Fake image / SVG rejected (magic-byte check)', r.status === 415);

console.log('Logout');
r = await call('POST', '/api/auth/logout'); check('Logout', r.status === 200);
r = await call('GET', '/api/admin/stats'); check('Session invalid after logout', r.status === 401);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
