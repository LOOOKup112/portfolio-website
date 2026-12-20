import { $, api, esc, initPage, setMeta, reveal, postCard, skeletons, stateBox } from './common.js';

const s = await initPage();
const params = new URLSearchParams(location.search);
const q = params.get('q') || '', category = params.get('category') || '', tag = params.get('tag') || '', page = Math.max(1, parseInt(params.get('page'), 10) || 1);
setMeta({ title: 'Blog', description: 'Articles, tutorials and notes.' }, s);
$('#q').value = q;
const list = $('#posts'), featuredBox = $('#featured');
list.innerHTML = skeletons(3);

const href = (over) => {
  const p = new URLSearchParams({ ...(q && { q }), ...(category && { category }), ...(tag && { tag }), ...over });
  for (const [k, v] of [...p]) if (!v) p.delete(k);
  const str = p.toString();
  return '/blog' + (str ? '?' + str : '');
};

try {
  const filtering = q || category || tag;
  const qs = new URLSearchParams({ page, limit: 9, ...(q && { q }), ...(category && { category }), ...(tag && { tag }) });
  const [data, feat] = await Promise.all([api('/api/blogs?' + qs), !filtering && page === 1 ? api('/api/blogs?featured=1&limit=2').catch(() => null) : null]);

  $('#cats').innerHTML = [`<a class="chip${!category ? ' active' : ''}" href="${href({ category: '', page: '' })}">All</a>`, ...data.categories.map((c) => `<a class="chip${category === c.slug ? ' active' : ''}" href="${href({ category: c.slug, page: '' })}">${esc(c.name)} (${c.count})</a>`)].join('');
  $('#tags').innerHTML = data.tags.map((t) => `<a class="chip${tag === t.slug ? ' active' : ''}" href="${href({ tag: tag === t.slug ? '' : t.slug, page: '' })}">#${esc(t.name)}</a>`).join('');
  $('#tag-wrap').hidden = !data.tags.length;

  const featIds = new Set((feat?.posts || []).map((p) => p.id));
  if (feat?.posts?.length) { featuredBox.innerHTML = `<h2 class="reveal">Featured</h2><div class="grid" style="grid-template-columns:1fr">${feat.posts.map((p) => postCard(p, { large: true })).join('')}</div>`; featuredBox.hidden = false; }
  const posts = data.posts.filter((p) => page !== 1 || !featIds.has(p.id));
  const info = [q && `matching “${q}”`, category && `in ${data.categories.find((c) => c.slug === category)?.name || category}`, tag && `tagged #${tag}`].filter(Boolean).join(' ');
  $('#result-info').textContent = filtering ? `${data.pagination.total} article${data.pagination.total === 1 ? '' : 's'} ${info}` : '';
  list.innerHTML = posts.length ? posts.map((p) => postCard(p)).join('') : (featIds.size ? '' : stateBox('No articles found', filtering ? 'Try a different search or clear the filters.' : 'Nothing has been published yet.'));

  const { pages } = data.pagination;
  if (pages > 1) {
    const nums = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    let html = page > 1 ? `<a href="${href({ page: page - 1 })}" rel="prev">← Prev</a>` : '<span class="disabled">← Prev</span>', last = 0;
    for (const n of nums) { if (n - last > 1) html += '<span>…</span>'; html += n === page ? `<span class="current" aria-current="page">${n}</span>` : `<a href="${href({ page: n })}">${n}</a>`; last = n; }
    html += page < pages ? `<a href="${href({ page: page + 1 })}" rel="next">Next →</a>` : '<span class="disabled">Next →</span>';
    $('#pagination').innerHTML = html;
  }
  reveal();
} catch (e) { list.innerHTML = stateBox('Could not load articles', e.message); }
