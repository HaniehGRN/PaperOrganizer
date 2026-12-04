import { app, dialog } from 'electron';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startDesktopServer } from './runtime.mjs';
import { createDesktopWindows } from './windows.mjs';
import { loadZoteroSettings } from './zotero-settings.mjs';

const smoke = process.argv.includes('--desktop-smoke');
app.setName('Paper Organizer');
const ciSmokePath = smoke ? process.env.PAPER_ORGANIZER_SMOKE_PROFILE : undefined;
const smokePath = smoke ? ciSmokePath || mkdtempSync(join(tmpdir(), 'paper-organizer-smoke-')) : null;
if (smoke && process.platform === 'linux') app.disableHardwareAcceleration();
if (smokePath) app.setPath('userData', smokePath);

let server;
let windows;
let quitting = false;

async function start() {
  const dataPath = app.getPath('userData');
  const port = smoke ? 0 : loadZoteroSettings(dataPath);
  server = await startDesktopServer({ appPath: app.getAppPath(), dataPath, port });
  windows = createDesktopWindows(server);
  const window = await windows.show();

  if (smoke) {
    await window.webContents.executeJavaScript(`
      (async () => {
        const response = await fetch('/api/articles/catalog');
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.data)) throw new Error('The library did not start.');
      })()
    `);
    console.log('Paper Organizer desktop smoke passed.');
    app.quit();
  }
}

async function stop() {
  await server?.close().catch(console.error);
  if (smokePath && !ciSmokePath) rmSync(smokePath, { recursive: true, force: true });
}

if (!smoke && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  const show = () => { void windows?.show().catch(console.error); };
  app.on('second-instance', show);
  app.on('activate', show);
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', (event) => {
    if (quitting || (!server && !smokePath)) return;
    quitting = true;
    event.preventDefault();
    void stop().finally(() => app.quit());
  });
  void app.whenReady().then(start).catch(async error => {
    if (smoke) console.error(error);
    else dialog.showErrorBox('Paper Organizer could not start', error.message);
    await stop();
    app.exit(1);
  });
}
