// Serves uploaded files from R2: /media/uploads/2026/abc.png
export async function onRequestGet({ params, env, request }) {
  if (!env.UPLOADS) return new Response('Storage not configured', { status: 503 });
  const parts = Array.isArray(params.path) ? params.path : [params.path];
  const key = parts.join('/');
  if (!/^uploads\/[\w/-]+\.(png|jpe?g|gif|webp)$/i.test(key) || key.includes('..')) return new Response('Not found', { status: 404 });
  const obj = await env.UPLOADS.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  const etag = obj.httpEtag;
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      ETag: etag,
    },
  });
}
