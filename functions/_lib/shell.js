// Helpers for functions that serve a static HTML "shell" with server-injected SEO tags.
export const CSP = "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; frame-src https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";

export const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function fetchAsset(ctx, path) {
  let res = await ctx.env.ASSETS.fetch(new URL(path, ctx.request.url));
  for (let i = 0; i < 2 && res.status >= 300 && res.status < 400; i++) {
    const loc = res.headers.get('Location');
    if (!loc) break;
    res = await ctx.env.ASSETS.fetch(new URL(loc, ctx.request.url));
  }
  return res;
}

function withHeaders(res, status) {
  const h = new Headers(res.headers);
  h.delete('content-length');
  h.set('Content-Security-Policy', CSP);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Cache-Control', 'no-cache');
  return new Response(res.body, { status: status || res.status, headers: h });
}

export async function notFoundPage(ctx) {
  const res = await fetchAsset(ctx, '/404');
  return withHeaders(res, 404);
}

export async function renderShell(ctx, assetPath, { title, description, image, canonical, type = 'website', noindex = false }) {
  const res = await fetchAsset(ctx, assetPath);
  const tags = [
    `<link rel="canonical" href="${escAttr(canonical)}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:title" content="${escAttr(title)}">`,
    `<meta property="og:description" content="${escAttr(description)}">`,
    `<meta property="og:url" content="${escAttr(canonical)}">`,
    image ? `<meta property="og:image" content="${escAttr(new URL(image, canonical).href)}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    noindex ? '<meta name="robots" content="noindex">' : '',
  ].join('\n');
  const rewritten = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', description); } })
    .on('head', { element(e) { e.append(tags, { html: true }); } })
    .transform(res);
  return withHeaders(rewritten, 200);
}
