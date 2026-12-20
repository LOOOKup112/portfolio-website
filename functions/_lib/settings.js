export async function getSettings(env) {
  const { results } = await env.DB.prepare('SELECT key, value FROM website_settings').all();
  const out = {};
  for (const r of results) out[r.key] = r.value;
  return out;
}

// key -> [type, maxLength]
export const SETTING_RULES = {
  site_name: ['text', 80], site_tagline: ['text', 140], owner_name: ['text', 80], owner_title: ['text', 100],
  logo_url: ['url', 500], favicon_url: ['url', 500], profile_photo: ['url', 500], og_image: ['url', 500],
  accent_color: ['color'], accent_color_dark: ['color'],
  meta_description: ['text', 300], allow_indexing: ['bool'], email: ['email'],
  social_github: ['url', 300], social_linkedin: ['url', 300], social_twitter: ['url', 300],
  social_instagram: ['url', 300], social_youtube: ['url', 300], social_facebook: ['url', 300],
  footer_text: ['text', 200], turnstile_site_key: ['text', 100],
};
