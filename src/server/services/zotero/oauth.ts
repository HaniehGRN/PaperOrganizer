import { createHmac, randomBytes } from 'node:crypto';
import { AppError } from '../../errors.js';

const encode = (value: string) => encodeURIComponent(value)
  .replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());

type OAuthConfig = { clientKey: string; clientSecret: string; callback: string };

export function zoteroCallbackUrl() {
  return process.env.ZOTERO_CALLBACK_URL?.trim() || 'http://localhost:3001/api/zotero/callback';
}

export function oauthConfig(): OAuthConfig | null {
  const clientKey = process.env.ZOTERO_CLIENT_KEY?.trim();
  const clientSecret = process.env.ZOTERO_CLIENT_SECRET?.trim();
  return clientKey && clientSecret ? { clientKey, clientSecret, callback: zoteroCallbackUrl() } : null;
}

export async function exchangeToken(
  endpoint: 'request' | 'access',
  config: OAuthConfig,
  extra: Record<string, string>,
  tokenSecret = '',
) {
  const url = `https://www.zotero.org/oauth/${endpoint}`;
  const parameters = {
    oauth_consumer_key: config.clientKey,
    oauth_nonce: randomBytes(24).toString('hex'),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_version: '1.0',
    ...extra,
  };
  const normalized = Object.entries(parameters).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${encode(key)}=${encode(value)}`).join('&');
  const signature = createHmac('sha1', `${encode(config.clientSecret)}&${encode(tokenSecret)}`)
    .update(['POST', url, normalized].map(encode).join('&')).digest('base64');
  const response = await fetch(url, {
    method: 'POST',
    body: new URLSearchParams({ ...parameters, oauth_signature: signature }),
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  }).catch(() => { throw new AppError(502, 'Could not reach Zotero authorization.'); });
  if (!response.ok) throw new AppError(502, 'Zotero declined authorization. Check the registered app settings and try again.');
  return new URLSearchParams(await response.text());
}
