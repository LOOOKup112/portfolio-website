import { handle, ok, fail, HttpError } from '../../_lib/http.js';
import { randomToken } from '../../_lib/crypto.js';

const MAX_BYTES = 5 * 1024 * 1024;

// Detect the real file type from its magic bytes (the client-supplied type/name is never trusted).
function detect(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['jpg', 'image/jpeg'];
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return ['png', 'image/png'];
  if (b.length > 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return ['gif', 'image/gif'];
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return ['webp', 'image/webp'];
  return null;
}

export const onRequestPost = handle(async ({ request, env }) => {
  if (!env.UPLOADS) return fail(503, 'File storage (R2) is not configured. Add the UPLOADS binding.', 'STORAGE_UNAVAILABLE');
  if (Number(request.headers.get('content-length') || 0) > MAX_BYTES + 100000) throw new HttpError(413, 'File is too large (max 5 MB).');
  if (!(request.headers.get('content-type') || '').includes('multipart/form-data')) throw new HttpError(415, 'Use multipart/form-data with a "file" field.');
  const form = await request.formData();
  const file = form.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') throw new HttpError(400, 'No file was uploaded.');
  if (file.size > MAX_BYTES) throw new HttpError(413, 'File is too large (max 5 MB).');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detect(bytes);
  if (!type) throw new HttpError(415, 'Only JPEG, PNG, GIF and WebP images are allowed.');
  const key = `uploads/${new Date().getUTCFullYear()}/${randomToken(16)}.${type[0]}`;
  await env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: type[1] } });
  return ok({ url: `/media/${key}`, key, size: bytes.length, type: type[1] }, 201);
});
