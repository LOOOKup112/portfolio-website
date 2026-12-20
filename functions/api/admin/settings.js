import { handle, ok, readJson, HttpError } from '../../_lib/http.js';
import { str, url, isEmail } from '../../_lib/validate.js';
import { getSettings, SETTING_RULES } from '../../_lib/settings.js';

export const onRequestPut = handle(async ({ request, env }) => {
  const body = await readJson(request, 50_000);
  const stmts = []; const now = new Date().toISOString();
  for (const [key, raw] of Object.entries(body)) {
    const rule = SETTING_RULES[key];
    if (!rule) continue;
    let value;
    switch (rule[0]) {
      case 'text': value = str(raw ?? '', key, { max: rule[1] }); break;
      case 'url': value = url(raw ?? '', key, { max: rule[1] }); break;
      case 'email': value = str(raw ?? '', key, { max: 254 }); if (value && !isEmail(value)) throw new HttpError(422, 'Please enter a valid email address.', { [key]: 'invalid' }); break;
      case 'color': value = String(raw ?? ''); if (!/^#[0-9a-fA-F]{6}$/.test(value)) throw new HttpError(422, `${key} must be a hex colour like #0f766e.`, { [key]: 'invalid' }); break;
      case 'bool': value = raw === true || raw === '1' || raw === 1 ? '1' : '0'; break;
    }
    stmts.push(env.DB.prepare('INSERT INTO website_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').bind(key, value, now));
  }
  if (stmts.length) await env.DB.batch(stmts);
  return ok({ settings: await getSettings(env) });
});
