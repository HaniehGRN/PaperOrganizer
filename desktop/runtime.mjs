import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { migrateLibrary } from './migrations.mjs';

export const desktopHost = '127.0.0.1';
export const authPath = '/api/zotero/callback';

export async function startDesktopServer({ appPath, dataPath, port = 0 }) {
  await mkdir(dataPath, { recursive: true });
  const database = join(dataPath, 'library.db');
  migrateLibrary(database, join(appPath, 'prisma', 'migrations'));
  process.env.DATABASE_URL = `file:${database.split(sep).join('/')}`;
  process.env.NODE_ENV = 'production';
  process.env.PAPER_ORGANIZER_PDF_BACKEND = 'pdfjs';

  const { createApp } = await import('../dist/server/server/app.js');
  const { prisma } = await import('../dist/server/server/db.js');
  const desktopToken = randomBytes(32).toString('hex');
  const server = createApp({ webRoot: join(appPath, 'dist', 'client'), desktopToken }).listen(port, desktopHost);
  try {
    await once(server, 'listening');
    await prisma.$connect();
  } catch (error) {
    server.close();
    await prisma.$disconnect();
    throw error;
  }

  return {
    origin: `http://${desktopHost}:${server.address().port}`,
    headers: { 'X-Paper-Organizer-Desktop': desktopToken },
    async close() {
      server.close();
      server.closeAllConnections();
      await prisma.$disconnect();
    },
  };
}
