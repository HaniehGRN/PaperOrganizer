import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { asyncRoute } from '../async.js';
import { AppError } from '../errors.js';
import { saveOAuthAccount } from '../services/zotero/account.js';
import { exchangeToken, oauthConfig } from '../services/zotero/oauth.js';
import { requireZoteroOrigin } from './zoteroOrigin.js';

export const zoteroOAuthRouter = Router();

const cookiePath = '/api/zotero/callback';
const pending = new Map<string, { token: string; secret: string; expires: number; returnTo: string }>();

zoteroOAuthRouter.post('/connect', asyncRoute(async (req, res) => {
  requireZoteroOrigin(req);
  const config = oauthConfig();
  if (!config) throw new AppError(503, 'Zotero OAuth client credentials are missing.');
  const now = Date.now();
  for (const [id, request] of pending) if (request.expires <= now) pending.delete(id);
  const grant = await exchangeToken('request', config, { oauth_callback: config.callback });
  const token = grant.get('oauth_token');
  const secret = grant.get('oauth_token_secret');
  if (!token || !secret || grant.get('oauth_callback_confirmed') !== 'true') {
    throw new AppError(502, 'Zotero did not confirm the OAuth callback.');
  }
  const state = randomBytes(32).toString('hex');
  pending.set(state, { token, secret, expires: Date.now() + 600_000, returnTo: req.query.returnTo === 'papers' ? '/papers' : '/zotero' });
  res.cookie('zotero_state', state, {
    path: cookiePath, httpOnly: true, sameSite: 'lax',
    secure: config.callback.startsWith('https:'), maxAge: 600_000,
  });
  const url = new URL('https://www.zotero.org/oauth/authorize');
  url.search = new URLSearchParams({
    oauth_token: token, name: 'PaperOrganizer', library_access: '1',
    notes_access: '0', write_access: '0', all_groups: 'none',
  }).toString();
  res.set('Cache-Control', 'no-store').json({ success: true, data: { url: url.href } });
}));

zoteroOAuthRouter.get('/callback', asyncRoute(async (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  const config = oauthConfig();
  const state = req.get('Cookie')?.match(/(?:^|; *)zotero_state=([a-f0-9]{64})(?:;|$)/)?.[1];
  const request = state ? pending.get(state) : undefined;
  if (state) pending.delete(state);
  res.clearCookie('zotero_state', { path: cookiePath });
  const verifier = req.query.oauth_verifier;
  const returnTo = request?.returnTo ?? '/zotero';
  if (!config || !request || request.expires <= Date.now() || req.query.oauth_token !== request.token ||
      typeof verifier !== 'string' || !verifier) {
    return res.redirect(`${returnTo}?connection=failed`);
  }
  try {
    const grant = await exchangeToken('access', config, {
      oauth_token: request.token, oauth_verifier: verifier,
    }, request.secret);
    const userId = grant.get('userID');
    const key = grant.get('oauth_token_secret');
    if (!userId || !/^\d+$/.test(userId) || !key) return res.redirect(`${returnTo}?connection=failed`);
    await saveOAuthAccount({ userId, key });
    res.redirect(`${returnTo}?connection=success`);
  } catch {
    res.redirect(`${returnTo}?connection=failed`);
  }
}));
