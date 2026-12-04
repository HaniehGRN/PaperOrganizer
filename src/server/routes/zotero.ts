import { Router, json, type RequestHandler } from 'express';
import { z } from 'zod';
import { zoteroItemKey } from '../../shared/zotero.js';
import { asyncRoute } from '../async.js';
import { AppError } from '../errors.js';
import { connectWithApiKey, zoteroCredentials } from '../services/zotero/account.js';
import { openZoteroPaper, readZoteroLibrary, readZoteroPaper, syncZoteroLibrary } from '../services/zotero/library.js';
import { zoteroOAuthRouter } from './zoteroOAuth.js';
import { requireZoteroOrigin } from './zoteroOrigin.js';

export const zoteroRouter = Router();
zoteroRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
zoteroRouter.use(zoteroOAuthRouter);

zoteroRouter.get('/', asyncRoute(async (req, res) => {
  const account = await zoteroCredentials();
  const data = await readZoteroLibrary(account, req.query.view !== 'collections');
  res.json({ success: true, data });
}));

const parseConnection = json({ limit: '2kb' });
const readConnectionRequest: RequestHandler = (req, res, next) => {
  requireZoteroOrigin(req);
  // Body-parser errors may include the request body and must stay out of logs.
  parseConnection(req, res, error => next(error
    ? new AppError(400, 'Enter a valid Zotero API key.')
    : undefined));
};

zoteroRouter.put('/connection', readConnectionRequest, asyncRoute(async (req, res) => {
  const { key } = z.object({ key: z.string().trim().min(1).max(256).regex(/^[A-Za-z0-9_-]+$/) }).parse(req.body);
  const account = await connectWithApiKey(key);
  res.json({ success: true, data: await readZoteroLibrary(account, true) });
}));

zoteroRouter.get('/items/:key', asyncRoute(async (req, res) => {
  const key = zoteroItemKey.parse(req.params.key);
  const account = await zoteroCredentials();
  const paper = account ? await readZoteroPaper(account, key) : undefined;
  if (!paper || !account) throw new AppError(404, 'Zotero paper not found in the synced library.');
  res.json({ success: true, data: { paper, userId: account.userId } });
}));

zoteroRouter.post('/items/:key/open', asyncRoute(async (req, res) => {
  requireZoteroOrigin(req);
  const key = zoteroItemKey.parse(req.params.key);
  const account = await zoteroCredentials();
  if (!account) throw new AppError(400, 'Connect Zotero first.');
  res.json({ success: true, data: { id: await openZoteroPaper(account, key) } });
}));

zoteroRouter.post('/sync', asyncRoute(async (req, res) => {
  requireZoteroOrigin(req);
  res.json({ success: true, data: await syncZoteroLibrary() });
}));
