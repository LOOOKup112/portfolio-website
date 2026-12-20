// Shared HTTP helpers: structured JSON responses, errors, body parsing.
const CODES = { 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 405: 'METHOD_NOT_ALLOWED', 409: 'CONFLICT', 413: 'PAYLOAD_TOO_LARGE', 415: 'UNSUPPORTED_MEDIA_TYPE', 422: 'VALIDATION_ERROR', 429: 'RATE_LIMITED', 500: 'INTERNAL_ERROR', 503: 'UNAVAILABLE' };

export class HttpError extends Error {
  constructor(status, message, details, code) { super(message); this.status = status; this.details = details; this.code = code; }
}

export function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}
export const ok = (data, status = 200, headers) => json({ success: true, data }, status, headers);
export const fail = (status, message, code, details) =>
  json({ success: false, error: { code: code || CODES[status] || 'ERROR', message, ...(details ? { details } : {}) } }, status);

export async function readJson(request, maxBytes = 2_000_000) {
  const len = Number(request.headers.get('content-length') || 0);
  if (len > maxBytes) throw new HttpError(413, 'Request body is too large.');
  if (!(request.headers.get('content-type') || '').includes('application/json')) throw new HttpError(415, 'Content-Type must be application/json.');
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, 'Request body is too large.');
  try {
    const v = JSON.parse(text);
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v;
  } catch { throw new HttpError(400, 'Request body must be a valid JSON object.'); }
}

export function handle(fn) {
  return async (ctx) => {
    try { return await fn(ctx); }
    catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message, e.code, e.details);
      console.error('Unhandled error:', e && e.stack ? e.stack : e);
      return fail(500, 'Something went wrong on the server.');
    }
  };
}

export const intParam = (v, def, min, max) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
export const nowIso = () => new Date().toISOString();
