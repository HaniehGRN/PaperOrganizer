import { BrowserWindow, dialog, session, shell } from 'electron';
import { authPath, desktopHost } from './runtime.mjs';

const zoteroOrigin = 'https://www.zotero.org';

export function createDesktopWindows(server) {
  let mainWindow;
  let zoteroWindow;
  const desktopSession = session.fromPartition('paper-organizer');
  desktopSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  desktopSession.setPermissionCheckHandler(() => false);
  desktopSession.webRequest.onBeforeSendHeaders({ urls: [`http://${desktopHost}/*`] }, (details, callback) => {
    // The local API secret must never travel to a different process listening on another port.
    const headers = new URL(details.url).origin === server.origin
      ? { ...details.requestHeaders, ...server.headers }
      : details.requestHeaders;
    callback({ requestHeaders: headers });
  });

  // Both windows share the session because the OAuth callback verifies a local state cookie.
  const preferences = { session: desktopSession, contextIsolation: true, sandbox: true, nodeIntegration: false };

  function openExternal(url) {
    if (['https:', 'http:'].includes(url.protocol) && url.origin !== server.origin) {
      void shell.openExternal(url.href).catch(console.error);
    }
  }

  function showAuthorization(url) {
    if (zoteroWindow) {
      zoteroWindow.focus();
      return;
    }
    const parent = mainWindow;
    const startingUrl = parent.webContents.getURL();
    const auth = new BrowserWindow({
      parent, title: 'Connect Zotero', width: 620, height: 710, webPreferences: preferences,
    });
    let completed = false;
    zoteroWindow = auth;
    auth.on('closed', () => {
      zoteroWindow = undefined;
      if (!completed && !parent.isDestroyed() && parent.webContents.getURL() === startingUrl) {
        const returnUrl = new URL(startingUrl);
        returnUrl.searchParams.set('connection', 'failed');
        void parent.loadURL(returnUrl.href).catch(console.error);
      }
    });
    function checkNavigation(event, url) {
      const target = new URL(event.url ?? url);
      if (target.origin === zoteroOrigin) return;
      if (target.origin === server.origin && target.pathname === authPath) return;
      event.preventDefault();
      if (target.origin === server.origin && ['/zotero', '/papers'].includes(target.pathname) &&
          ['success', 'failed'].includes(target.searchParams.get('connection'))) {
        completed = true;
        if (!parent.isDestroyed()) void parent.loadURL(target.href).catch(console.error);
        auth.close();
      }
    }
    auth.webContents.on('will-navigate', checkNavigation);
    auth.webContents.on('will-redirect', checkNavigation);
    auth.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    void auth.loadURL(url).catch(error => {
      if (auth.isDestroyed() || error.code === 'ERR_ABORTED') return;
      dialog.showErrorBox('Zotero connection', error.message);
      auth.close();
    });
  }

  async function show() {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      return mainWindow;
    }
    const window = new BrowserWindow({
      title: 'Paper Organizer', width: 1440, height: 900, minWidth: 360, minHeight: 540,
      show: false, backgroundColor: '#ffffff', webPreferences: preferences,
    });
    mainWindow = window;
    window.once('ready-to-show', () => window.show());
    window.on('closed', () => { mainWindow = undefined; });
    window.webContents.on('will-navigate', (event, url) => {
      const target = new URL(event.url ?? url);
      if (target.origin === server.origin) return;
      event.preventDefault();
      if (target.origin === zoteroOrigin && target.pathname === '/oauth/authorize') {
        showAuthorization(target.href);
      } else {
        openExternal(target);
      }
    });
    window.webContents.on('will-redirect', (event, url) => {
      if (new URL(event.url ?? url).origin !== server.origin) event.preventDefault();
    });
    window.webContents.setWindowOpenHandler(({ url }) => {
      openExternal(new URL(url));
      return { action: 'deny' };
    });
    await window.loadURL(`${server.origin}/papers`);
    return window;
  }

  return { show };
}
