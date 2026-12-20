import { $, api, safe, esc, safeHref, paragraphs, initPage, setMeta, reveal, socialLinks, postCard, projectCard, projectDialog, skeletons, stateBox } from './common.js';

const s = await initPage();
const main = $('#main');
main.innerHTML = '<div class="container"><div class="skeleton" style="min-height:60vh"></div></div>';

const [pagesData, projData, blogData] = await Promise.all([safe(api('/api/pages')), safe(api('/api/projects?featured=1&limit=3')), safe(api('/api/blogs?limit=3'))]);
const pages = Object.fromEntries((pagesData?.pages || []).map((p) => [p.slug, p.content || {}]));
const home = pages.home || {}, about = pages.about || {}, skills = pages.skills || {}, exp = pages.experience || {}, edu = pages.education || {};
const name = s.owner_name || s.site_name || '';
const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
setMeta({ title: s.site_tagline ? `${s.site_name} – ${s.site_tagline}` : s.site_name, description: s.meta_description }, s);
document.title = s.site_tagline ? `${s.site_name} – ${s.site_tagline}` : (s.site_name || 'Home');

const timeline = (items, a, b) => (items || []).map((i) => `<li class="reveal"><h3>${esc(i[a])}</h3><div class="meta">${esc(i[b])}${i.period ? ` · ${esc(i.period)}` : ''}</div><p class="muted">${esc(i.description)}</p></li>`).join('');
const projects = projData?.projects || [];

main.innerHTML = `
<section class="hero"><div class="container hero-grid">
  <div><span class="eyebrow">${esc(home.eyebrow || 'Welcome')}</span><h1>${esc(home.headline || s.owner_title || name)}</h1>
    <p class="lead">${esc(home.intro || s.site_tagline || '')}</p>
    <div class="hero-cta">${home.cta_primary_label ? `<a class="btn btn-primary" href="${esc(safeHref(home.cta_primary_url))}">${esc(home.cta_primary_label)} →</a>` : ''}${home.cta_secondary_label ? `<a class="btn btn-ghost" href="${esc(safeHref(home.cta_secondary_url))}">${esc(home.cta_secondary_label)}</a>` : ''}</div>
    <div class="socials">${socialLinks(s)}</div></div>
  <div class="avatar">${s.profile_photo ? `<img src="${esc(safeHref(s.profile_photo))}" alt="Portrait of ${esc(name)}">` : `<div class="initials" aria-hidden="true">${esc(initials)}</div>`}</div>
</div></section>

<section id="about" class="alt"><div class="container about-grid">
  <div class="reveal"><h2>${esc(about.heading || 'About me')}</h2><div class="about-body">${paragraphs(about.body)}</div></div>
  <div class="stats reveal">${(about.stats || []).map((x) => `<div class="stat"><strong>${esc(x.value)}</strong><span>${esc(x.label)}</span></div>`).join('')}</div>
</div></section>

<section id="skills"><div class="container"><div class="section-head reveal"><h2>${esc(skills.heading || 'Skills')}</h2></div>
  <div class="skill-groups">${(skills.groups || []).map((g) => `<div class="card reveal"><h3>${esc(g.name)}</h3><div class="chips">${String(g.items || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>`).join('')}</div>
</div></section>

<section id="projects" class="alt"><div class="container"><div class="section-head reveal"><h2>Featured projects</h2><a href="/portfolio">View all projects →</a></div>
  <div class="grid" id="featured-projects">${projData ? (projects.length ? projects.map(projectCard).join('') : stateBox('No featured projects yet', 'Mark a project as featured in the admin dashboard.')) : stateBox('Could not load projects', 'Please try again later.')}</div>
</div></section>

<section id="experience"><div class="container two-col">
  <div><div class="section-head reveal"><h2>${esc(exp.heading || 'Experience')}</h2></div><ul class="timeline">${timeline(exp.items, 'role', 'company')}</ul></div>
  <div><div class="section-head reveal"><h2>${esc(edu.heading || 'Education')}</h2></div><ul class="timeline">${timeline(edu.items, 'degree', 'school')}</ul></div>
</div></section>

<section id="posts" class="alt"><div class="container"><div class="section-head reveal"><h2>Latest from the blog</h2><a href="/blog">Read all articles →</a></div>
  <div class="grid">${blogData ? ((blogData.posts || []).length ? blogData.posts.map((p) => postCard(p)).join('') : stateBox('No articles yet', 'Check back soon.')) : stateBox('Could not load articles', 'Please try again later.')}</div>
</div></section>

<section><div class="container"><div class="cta-band reveal"><h2>${esc(home.cta_title || 'Let us work together')}</h2><p>${esc(home.cta_text || '')}</p><a class="btn" href="/contact">Contact me →</a></div></div></section>`;

const dlg = projectDialog($('#featured-projects'), () => projects);
dlg.openFromHash();
reveal();
