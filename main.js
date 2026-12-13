'use strict';
/*
 * LastWave Desktop — Electron shell.
 * Starts the same local server used by the web build on 127.0.0.1 (ephemeral
 * port), then loads the renderer from it. Same-origin serving is what makes
 * the WebAudio EQ and Range streaming work. Adds desktop-native touches:
 * frameless window with custom controls, tray, global media keys, and a
 * native Save dialog (with .lrc sidecar) for downloads.
 */
const { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage, globalShortcut } = require('electron');
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');

// Point the resolver at the bundled yt-dlp binary when packaged.
if (process.resourcesPath) {
  const bundled = path.join(process.resourcesPath, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  if (fs.existsSync(bundled)) process.env.LASTWAVE_YTDLP = bundled;
}
const { createServer } = require('./src/server');
const resolver = require('./src/resolver');

let mainWindow = null;
let tray = null;
let httpServer = null;
let serverUrl = null;

const statePath = () => path.join(app.getPath('userData'), 'window-state.json');
function loadBounds() {
  try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return null; }
}
function saveBounds() {
  if (!mainWindow) return;
  try {
    const b = mainWindow.getBounds();
    fs.writeFileSync(statePath(), JSON.stringify({ ...b, maximized: mainWindow.isMaximized() }));
  } catch { /* ignore */ }
}

function sanitize(name) {
  return String(name || 'track').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'track';
}

async function startServer() {
  httpServer = createServer();
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address();
  serverUrl = `http://127.0.0.1:${port}`;
  console.log(`LastWave Desktop ready at ${serverUrl}`);
  return serverUrl;
}

function createTray() {
  const iconPath = path.join(__dirname, 'renderer', 'icon.png');
  if (!fs.existsSync(iconPath)) return;
  try {
    const img = nativeImage.createFromPath(iconPath).resize({ width: 20, height: 20 });
    tray = new Tray(img);
    tray.setToolTip('LastWave Desktop');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open LastWave', click: () => showWindow() },
      { label: 'Play / Pause', click: () => mainWindow?.webContents.send('media-key', 'play-pause') },
      { label: 'Next track', click: () => mainWindow?.webContents.send('media-key', 'next') },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]));
    tray.on('double-click', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible()) mainWindow.hide();
      else showWindow();
    });
  } catch (e) {
    console.warn('Tray unavailable:', e.message);
  }
}

function showWindow() {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function registerMediaKeys() {
  const send = (action) => () => mainWindow?.webContents.send('media-key', action);
  const map = {
    MediaPlayPause: 'play-pause',
    MediaNextTrack: 'next',
    MediaPreviousTrack: 'previous',
    MediaStop: 'stop',
  };
  for (const [key, action] of Object.entries(map)) {
    try { globalShortcut.register(key, send(action)); } catch { /* unsupported */ }
  }
}

function createWindow() {
  const saved = loadBounds();
  mainWindow = new BrowserWindow({
    x: saved?.x, y: saved?.y,
    // Desktop window presenting the app surface centred over a blurred-artwork
    // backdrop (the in-app layout itself is unchanged). Minimum keeps the
    // phone-exact view usable in a small window.
    width: saved?.width && saved.width >= 420 ? saved.width : 1360,
    height: saved?.height && saved.height >= 600 ? saved.height : 860,
    minWidth: 420, minHeight: 620,
    frame: true,
    backgroundColor: '#0c0c0e',
    title: 'LastWave Desktop',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (saved?.maximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', () => saveBounds());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http') && !url.startsWith(serverUrl)) {
      require('electron').shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });
  mainWindow.loadURL(serverUrl);
}

ipcMain.on('window:control', (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  if (action === 'min') win.minimize();
  else if (action === 'max') { win.isMaximized() ? win.unmaximize() : win.maximize(); }
  else if (action === 'close') win.close();
});

ipcMain.handle('download:track', async (_event, { videoId, title, artist, lyricsText }) => {
  const info = await resolver.downloadInfo(videoId);
  const base = sanitize(`${info.title || title || 'track'}${artist ? ` - ${artist}` : ''}`);
  const ext = info.ext || 'webm';
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save audio file',
    defaultPath: `${base}.${ext}`,
    filters: [{ name: 'Audio', extensions: [ext] }],
  });
  if (canceled || !filePath) return { canceled: true };
  const url = info.url || (await resolver.resolveStreamUrl(videoId, 'high'));
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`Download failed (upstream ${res.status})`);
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(filePath));
  let lrcPath = null;
  if (lyricsText) {
    lrcPath = filePath.replace(/\.[^.]+$/, '.lrc');
    await fs.promises.writeFile(lrcPath, lyricsText, 'utf8');
  }
  return { canceled: false, path: filePath, filename: path.basename(filePath), lrcPath };
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  app.whenReady().then(async () => {
    await startServer();
    createWindow();
    createTray();
    registerMediaKeys();
  }).catch((e) => {
    console.error('Failed to start:', e);
    dialog.showErrorBox('LastWave Desktop failed to start', String(e.message || e));
    app.quit();
  });
  app.on('activate', () => showWindow());
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('before-quit', () => {
    try { globalShortcut.unregisterAll(); } catch { /* ignore */ }
    try { httpServer?.close(); } catch { /* ignore */ }
  });
}
