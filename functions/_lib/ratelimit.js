// Simple D1-backed sliding-window rate limiter.
export async function rateLimit(env, bucket, key, { max, windowSec }) {
  const since = new Date(Date.now() - windowSec * 1000).toISOString();
  const row = await env.DB.prepare('SELECT COUNT(*) AS c FROM rate_limits WHERE bucket = ? AND key = ? AND created_at > ?').bind(bucket, key, since).first();
  return (row?.c ?? 0) < max;
}
export async function recordHit(env, bucket, key) {
  await env.DB.prepare('INSERT INTO rate_limits (bucket, key) VALUES (?, ?)').bind(bucket, key).run();
}
export async function clearHits(env, bucket, key) {
  await env.DB.prepare('DELETE FROM rate_limits WHERE bucket = ? AND key = ?').bind(bucket, key).run();
}
export async function cleanup(env) {
  const day = new Date(Date.now() - 86400000).toISOString();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM rate_limits WHERE created_at < ?').bind(day),
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(new Date().toISOString()),
  ]);
}
