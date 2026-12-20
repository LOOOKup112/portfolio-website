import { $, api, esc, initPage, setMeta } from './common.js';

const s = await initPage();
const slug = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
try {
  const { page } = await api('/api/pages/' + encodeURIComponent(slug));
  setMeta({ title: page.seo_title || page.title, description: page.seo_description }, s);
  $('#page-body').innerHTML = `<header class="article-head"><h1>${esc(page.title)}</h1></header><div class="prose">${page.content}</div>`;
} catch (e) {
  $('#page-body').innerHTML = `<div class="err-page"><div><h1>404</h1><p class="muted">${esc(e.message)}</p><a class="btn btn-primary" href="/">Go home</a></div></div>`;
}
