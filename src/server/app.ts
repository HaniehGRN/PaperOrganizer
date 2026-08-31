import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fieldsRouter } from './routes/fields.js';
import { articlesRouter } from './routes/articles.js';
import { directoryRouter } from './routes/directory.js';
import { backupRouter } from './routes/backup.js';
import { errorHandler, notFound } from './errors.js';

export function createApp() {
  const app = express(); app.disable('x-powered-by'); app.use(cors()); app.use(express.json({ limit: '10mb' }));
  app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
  app.use('/api/fields', fieldsRouter); app.use('/api/articles', articlesRouter); app.use('/api', directoryRouter); app.use('/api/backup', backupRouter);
  if (process.env.NODE_ENV === 'production') { const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist/client'); app.use(express.static(dir)); app.use((_req, res) => res.sendFile(path.join(dir, 'index.html'))); }
  app.use(notFound); app.use(errorHandler); return app;
}
