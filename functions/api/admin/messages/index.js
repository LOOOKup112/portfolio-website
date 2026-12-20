import { handle, ok, intParam } from '../../../_lib/http.js';
import { likeTerm } from '../../../_lib/validate.js';

export const onRequestGet = handle(async ({ request, env }) => {
  const u = new URL(request.url);
  const page = intParam(u.searchParams.get('page'), 1, 1, 10000);
  const limit = intParam(u.searchParams.get('limit'), 15, 1, 100);
  const q = (u.searchParams.get('q') || '').trim().slice(0, 100);
  const filter = u.searchParams.get('filter');
  let where = 'WHERE 1=1'; const args = [];
  if (filter === 'unread') where += ' AND is_read = 0';
  if (filter === 'read') where += ' AND is_read = 1';
  if (q) { where += " AND (name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\' OR subject LIKE ? ESCAPE '\\' OR message LIKE ? ESCAPE '\\')"; const l = likeTerm(q); args.push(l, l, l, l); }
  const total = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM contact_messages ${where}`).bind(...args).first()).n;
  const { results } = await env.DB.prepare(`SELECT id, name, email, subject, message, is_read, created_at FROM contact_messages ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`).bind(...args, limit, (page - 1) * limit).all();
  const unread = (await env.DB.prepare('SELECT COUNT(*) AS n FROM contact_messages WHERE is_read = 0').first()).n;
  return ok({ messages: results.map((m) => ({ ...m, is_read: !!m.is_read })), unread, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
});
