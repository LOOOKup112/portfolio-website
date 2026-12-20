import { handle, ok } from '../../_lib/http.js';

export const onRequestGet = handle(async ({ env }) => {
  const now = new Date().toISOString();
  const q = (sql, ...b) => env.DB.prepare(sql).bind(...b);
  const r = await env.DB.batch([
    q("SELECT COUNT(*) AS n FROM blog_posts WHERE status IN ('published','scheduled') AND published_at <= ?", now),
    q("SELECT COUNT(*) AS n FROM blog_posts WHERE status = 'draft'"),
    q("SELECT COUNT(*) AS n FROM blog_posts WHERE status = 'scheduled' AND published_at > ?", now),
    q('SELECT COUNT(*) AS n FROM portfolio_projects'),
    q('SELECT COUNT(*) AS n FROM portfolio_projects WHERE is_published = 1'),
    q('SELECT COUNT(*) AS n FROM contact_messages'),
    q('SELECT COUNT(*) AS n FROM contact_messages WHERE is_read = 0'),
    q('SELECT COUNT(*) AS n FROM blog_categories'),
    q('SELECT COUNT(*) AS n FROM blog_tags'),
    q('SELECT COUNT(*) AS n FROM pages WHERE kind = \'custom\''),
    q('SELECT id, title, status, updated_at FROM blog_posts ORDER BY updated_at DESC LIMIT 5'),
    q('SELECT id, name, email, subject, is_read, created_at FROM contact_messages ORDER BY created_at DESC LIMIT 5'),
  ]);
  const n = (i) => r[i].results[0].n;
  return ok({
    counts: { published_posts: n(0), draft_posts: n(1), scheduled_posts: n(2), projects: n(3), published_projects: n(4), messages: n(5), unread_messages: n(6), categories: n(7), tags: n(8), custom_pages: n(9) },
    recent_posts: r[10].results,
    recent_messages: r[11].results.map((m) => ({ ...m, is_read: !!m.is_read })),
  });
});
