// Server-side HTML sanitizer built on the Workers HTMLRewriter (a real HTML parser).
// Allow-list based: unknown tags are unwrapped, dangerous tags are removed with their content,
// attributes are re-set from a strict allow-list (so they are re-escaped on output).
import { HttpError } from './http.js';

const ALLOWED = new Set(['p','br','hr','h1','h2','h3','h4','h5','h6','strong','b','em','i','u','s','del','ins','mark','small','sub','sup','blockquote','pre','code','kbd','ul','ol','li','a','img','figure','figcaption','table','thead','tbody','tfoot','tr','th','td','caption','div','span']);
const DROP = new Set(['script','style','iframe','frame','frameset','object','embed','applet','noscript','template','svg','math','form','input','button','textarea','select','option','link','meta','base','title','head','audio','video','source','track','canvas','dialog','xmp','plaintext','noembed','noframes','portal']);
const ATTRS = {
  a: ['href', 'title', 'target'],
  img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
  th: ['colspan', 'rowspan', 'scope'], td: ['colspan', 'rowspan'],
  ol: ['start'], code: ['class'], pre: ['class'],
  h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'],
};

function urlAllowed(value, protocols) {
  const v = value.replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '').toLowerCase();
  if (!v) return false;
  if (v.startsWith('#')) return true;
  if (v.startsWith('//')) return false;
  if (v.startsWith('/')) return true;
  const m = v.match(/^([a-z][a-z0-9+.-]*):/);
  if (m) return protocols.includes(m[1] + ':');
  return !/^[^/?#]*:/.test(v); // relative URL without scheme
}

function cleanAttr(name, value) {
  switch (name) {
    case 'href': return urlAllowed(value, ['http:', 'https:', 'mailto:', 'tel:']) ? value.trim() : null;
    case 'src': return urlAllowed(value, ['http:', 'https:']) ? value.trim() : null;
    case 'target': return value === '_blank' ? '_blank' : null;
    case 'width': case 'height': case 'colspan': case 'rowspan': case 'start': return /^\d{1,4}$/.test(value) ? value : null;
    case 'loading': return value === 'lazy' ? 'lazy' : null;
    case 'scope': return ['row', 'col', 'rowgroup', 'colgroup'].includes(value) ? value : null;
    case 'class': return /^language-[\w+#-]{1,30}$/.test(value) ? value : null;
    case 'id': return /^[\w-]{1,80}$/.test(value) ? value : null;
    default: return value.slice(0, 500);
  }
}

export async function sanitizeHtml(input, maxLen = 600000) {
  const html = String(input ?? '');
  if (html.length > maxLen) throw new HttpError(413, 'Content is too large.');
  if (!html.trim()) return '';
  const rewriter = new HTMLRewriter()
    .on('*', {
      element(el) {
        const tag = el.tagName.toLowerCase();
        if (DROP.has(tag)) { el.remove(); return; }
        if (!ALLOWED.has(tag)) { el.removeAndKeepContent(); return; }
        const allowed = ATTRS[tag] || [];
        for (const [name] of [...el.attributes]) {
          const value = el.getAttribute(name) ?? '';
          el.removeAttribute(name);
          if (allowed.includes(name.toLowerCase())) {
            const clean = cleanAttr(name.toLowerCase(), value);
            if (clean !== null) el.setAttribute(name.toLowerCase(), clean);
          }
        }
        if (tag === 'a' && (el.getAttribute('target') || /^https?:/i.test(el.getAttribute('href') || ''))) el.setAttribute('rel', 'noopener noreferrer');
        if (tag === 'img' && !el.getAttribute('src')) el.remove();
      },
    })
    .onDocument({ comments(c) { c.remove(); } });
  const out = await rewriter.transform(new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })).text();
  return out.trim();
}
