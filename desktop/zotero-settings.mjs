import { existsSync } from 'node:fs';
import { join } from 'node:path';
import dotenv from 'dotenv';
import { authPath, desktopHost } from './runtime.mjs';

export function loadZoteroSettings(dataPath) {
  const file = join(dataPath, 'zotero.env');
  const settings = existsSync(file) ? dotenv.config({ path: file, processEnv: {}, quiet: true }).parsed : {};
  for (const key of ['ZOTERO_USER_ID', 'ZOTERO_API_KEY', 'ZOTERO_CLIENT_KEY', 'ZOTERO_CLIENT_SECRET', 'ZOTERO_CALLBACK_URL']) {
    if (settings?.[key] && process.env[key] === undefined) process.env[key] = settings[key];
  }
  if (!process.env.ZOTERO_CLIENT_KEY || !process.env.ZOTERO_CLIENT_SECRET) return 0;
  const callback = new URL(process.env.ZOTERO_CALLBACK_URL || `http://${desktopHost}:3001${authPath}`);
  if (callback.protocol !== 'http:' || callback.hostname !== desktopHost || !callback.port ||
      callback.pathname !== authPath || callback.username || callback.password || callback.search || callback.hash) {
    throw new Error(`The desktop Zotero callback must be http://${desktopHost}:PORT${authPath}.`);
  }
  process.env.ZOTERO_CALLBACK_URL = callback.href;
  return Number(callback.port);
}

