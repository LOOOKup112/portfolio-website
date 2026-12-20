import { handle, ok } from '../_lib/http.js';
import { getSettings } from '../_lib/settings.js';

export const onRequestGet = handle(async ({ env }) => ok({ settings: await getSettings(env) }));
