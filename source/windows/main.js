'use strict';

const { app, BrowserWindow, ipcMain, shell } = require('electron');
const http = require('http');
const https = require('https');
const path = require('path');

// ---------------------------------------------------------------------------
// ubus-request bridge: the page (index.html) calls
//   window.electronAPI.request(url, bodyString) -> Promise<{status, body}>
// which lands here via IPC. We perform the HTTP(S) POST from the main process
// (no CORS restrictions apply here) and resolve with the raw response.
// On any transport error we resolve {status: 0, body: String(err)} — the page
// treats status 0 as "unreachable", exactly like a failed fetch.
// ---------------------------------------------------------------------------
function ubusRequest(urlStr, body) {
  return new Promise((resolve) => {
    let url;
    try {
      url = new URL(urlStr);
    } catch (err) {
      resolve({ status: 0, body: String(err) });
      return;
    }
    const isHttps = url.protocol === 'https:';
    const lib = isHttps ? https : http;
    const payload = body == null ? '' : String(body);
    let req;
    try {
      req = lib.request(
        {
          method: 'POST',
          hostname: url.hostname,
          port: url.port || (isHttps ? 443 : 80),
          path: url.pathname + url.search,
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () =>
            resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') })
          );
        }
      );
    } catch (err) {
      resolve({ status: 0, body: String(err) });
      return;
    }
    req.setTimeout(15000, () => {
      req.destroy(new Error('Request timed out after 15s'));
    });
    req.on('error', (err) => resolve({ status: 0, body: String(err) }));
    if (payload) req.write(payload);
    req.end();
  });
}

ipcMain.handle('ubus-request', (event, url, body) => ubusRequest(url, body));

// ---------------------------------------------------------------------------
// Window
// ---------------------------------------------------------------------------
function isExternalHttp(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 430,
    height: 920,
    minWidth: 360,
    minHeight: 600,
    title: 'WESAM Router Control',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // INTENTIONAL: the page must be able to reach the user's own LAN router
      // (http://<router-ip>/ubus) whose ubus HTTP service sends no CORS
      // headers. ubus traffic normally goes through the electronAPI bridge
      // above; webSecurity:false additionally lets any direct fetch from the
      // page reach the LAN router. Only the local index.html is ever loaded
      // in-window (see navigation guards below), so no third-party page ever
      // runs with this setting.
      webSecurity: false,
    },
  });

  // window.open(...) / target=_blank links -> system browser, never in-window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalHttp(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Any attempt to navigate the window itself to http(s) (e.g. the update
  // download link in the app's Updates section) -> system browser.
  win.webContents.on('will-navigate', (event, url) => {
    if (isExternalHttp(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
