import { $, api, esc, safeHref, fmtDate, initPage, setMeta, reveal, postCard, stateBox } from './common.js';

const s = await initPage();
const slug = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
const box = $('#article');

try {
  const { post, related } = await api('/api/blogs/' + encodeURIComponent(slug));
  setMeta({ title: post.seo_title || post.title, description: post.seo_description || post.excerpt }, s);
  const url = location.origin + '/blog/' + post.slug, enc = encodeURIComponent;
  box.innerHTML = `<header class="article-head">
      <div class="chips" style="margin-bottom:1rem">${post.category_name ? `<a class="chip accent" href="/blog?category=${enc(post.category_slug)}">${esc(post.category_name)}</a>` : ''}</div>
      <h1>${esc(post.title)}</h1>
      <div class="meta-line"><span>By ${esc(post.author_name || s.owner_name || 'Author')}</span><time datetime="${esc(post.published_at)}">${esc(fmtDate(post.published_at))}</time><span>${post.reading_minutes} min read</span></div></header>
    ${post.featured_image ? `<figure class="cover"><img src="${esc(safeHref(post.featured_image))}" alt=""></figure>` : ''}
    <div class="prose">${post.content_html}</div>
    ${post.tags.length ? `<div class="chips" style="margin-top:2rem">${post.tags.map((t) => `<a class="chip" href="/blog?tag=${enc(t.slug)}">#${esc(t.name)}</a>`).join('')}</div>` : ''}
    <div class="share"><strong>Share</strong>
      <a class="chip" target="_blank" rel="noopener noreferrer" href="https://twitter.com/intent/tweet?text=${enc(post.title)}&url=${enc(url)}">X / Twitter</a>
      <a class="chip" target="_blank" rel="noopener noreferrer" href="https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}">LinkedIn</a>
      <a class="chip" target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/sharer/sharer.php?u=${enc(url)}">Facebook</a>
      <a class="chip" href="mailto:?subject=${enc(post.title)}&body=${enc(url)}">Email</a>
      <button type="button" class="chip" id="copy-link" style="cursor:pointer;border:0;font:inherit">Copy link</button></div>
    <div class="author-box"><div class="dot">${esc((post.author_name || s.owner_name || 'A')[0].toUpperCase())}</div><div><strong>${esc(post.author_name || s.owner_name || '')}</strong><div class="muted">${esc(s.owner_title || '')}</div></div></div>`;
  $('#copy-link').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Copied!'; } catch { e.target.textContent = url; } });
  if (related.length) { $('#related-grid').innerHTML = related.map((p) => postCard(p)).join(''); $('#related').hidden = false; }
  reveal();
} catch (e) {
  box.innerHTML = `<div class="err-page"><div><h1>${e.status === 404 ? '404' : 'Oops'}</h1><p class="muted">${esc(e.status === 404 ? 'That article could not be found.' : e.message)}</p><a class="btn btn-primary" href="/blog">Back to blog</a></div></div>`;
  setMeta({ title: 'Article not found' }, s);
}
