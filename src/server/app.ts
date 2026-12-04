import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { fieldsRouter } from './routes/fields.js';
import { articlesRouter } from './routes/articles.js';
import { directoryRouter } from './routes/directory.js';
import { backupRouter } from './routes/backup.js';
import { zoteroRouter } from './routes/zotero.js';
import { libraryMindMapRouter } from './routes/libraryMindMap.js';
import { errorHandler, notFound } from './errors.js';

export function createApp({ webRoot, desktopToken }: { webRoot?: string; desktopToken?: string } = {}) {
  const app = express(); app.disable('x-powered-by');
  if (desktopToken) {
    const expected = Buffer.from(desktopToken);
    app.use((req, res, next) => {
      const received = Buffer.from(req.get('X-Paper-Organizer-Desktop') ?? '');
      if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
        res.sendStatus(403);
        return;
      }
      res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-src 'none'; base-uri 'none'");
      next();
    });
  }
  app.use('/api/zotero', zoteroRouter);
  if (!desktopToken) app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
  app.use('/api/library-mind-map', libraryMindMapRouter);
  app.use('/api/fields', fieldsRouter); app.use('/api/articles', articlesRouter); app.use('/api', directoryRouter); app.use('/api/backup', backupRouter);
  if (desktopToken) app.use('/api', notFound);
  const dir = webRoot ?? (process.env.NODE_ENV === 'production'
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist/client') : undefined);
  if (dir) { app.use(express.static(dir)); app.get('/{*page}', (_req, res) => res.sendFile(path.join(dir, 'index.html'))); }
  app.use(notFound); app.use(errorHandler); return app;
}
