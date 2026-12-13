'use strict';
/*
 * Local HTTP server shared by the web build (`npm run web`) and the Electron
 * build (main.js starts it on 127.0.0.1 with an ephemeral port).
 *
 * Routes:
 *   GET /                              renderer UI
 *   GET /api/health
 *   GET /api/search?q=&type=song|album|artist|playlist|video
 *   GET /api/suggest?q=
 *   GET /api/home | /api/explore
 *   GET /api/album/:id | /api/artist/:id | /api/playlist/:id
 *   GET /api/track/:videoId
 *   GET /api/upnext/:videoId?automix=1
 *   GET /api/lyrics?title=&artist=&duration=
 *   GET /api/download-info/:videoId
 *   GET /download/:videoId?artist=      (web download, proxied attachment)
 *   GET /stream/:videoId?quality=high  (audio proxy with Range passthrough)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const ytmusic = require('./ytmusic');
const resolver = require('./resolver');
const { parseLrc } = require('./lrc');

const RENDERER_DIR = path.join(__dirname, '..', 'renderer');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

function serveStatic(res, urlPath) {
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = path.join(RENDERER_DIR, rel);
  if (!filePath.startsWith(RENDERER_DIR)) { sendJson(res, 403, { error: 'forbidden' }); return; }
  fs.readFile(filePath, (err, data) => {
    if (err) { sendJson(res, 404, { error: 'not found' }); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
}

const lyricsCache = new Map();
async function fetchLyrics(title, artist, duration) {
  const key = `${(title || '').toLowerCase()}|${(artist || '').toLowerCase()}`;
  if (lyricsCache.has(key)) return lyricsCache.get(key);
  const headers = {
    'User-Agent': 'LastWaveDesktop/1.0.0 (educational recreation; lrclib client)',
    Accept: 'application/json',
  };
  let best = null;
  try {
    const params = new URLSearchParams({ track_name: title || '', artist_name: artist || '' });
    if (duration) params.set('duration', String(Math.round(duration)));
    const r = await fetch(`https://lrclib.net/api/get?${params}`, { headers });
    if (r.ok) best = await r.json();
  } catch { /* fall through to search */ }
  if (!best?.syncedLyrics && !best?.plainLyrics) {
    try {
      const q = encodeURIComponent(`${title || ''} ${artist || ''}`.trim());
      const r = await fetch(`https://lrclib.net/api/search?q=${q}`, { headers });
      if (r.ok) {
        const arr = await r.json();
        if (Array.isArray(arr) && arr.length) {
          best = arr.find((x) => x.syncedLyrics) || arr[0];
        }
      }
    } catch { /* ignore */ }
  }
  const result = {
    synced: !!best?.syncedLyrics,
    lines: parseLrc(best?.syncedLyrics || ''),
    plain: best?.plainLyrics || null,
    source: best ? 'lrclib' : null,
  };
  lyricsCache.set(key, result);
  return result;
}

function sanitizeFilename(name) {
  return name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'track';
}

async function handleStream(req, res, videoId, quality, fresh = false) {
  const doFetch = async (force) => {
    const url = await resolver.resolveStreamUrl(videoId, quality, force);
    const headers = {};
    if (req.headers.range) headers.Range = req.headers.range;
    headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
    return fetch(url, { headers, redirect: 'follow' });
  };
  let upstream = await doFetch(fresh);
  if (upstream.status === 403) {
    // Resolved URL likely expired/invalid for this IP handshake: resolve fresh once.
    try { upstream = await doFetch(true); } catch { /* keep original */ }
  }
  const headers = { 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  for (const h of ['content-type', 'content-length', 'content-range', 'last-modified']) {
    const v = upstream.headers.get(h);
    if (v) headers[h] = v;
  }
  res.writeHead(upstream.status, headers);
  if (req.method === 'HEAD' || !upstream.body) { res.end(); return; }
  const nodeStream = Readable.fromWeb(upstream.body);
  req.on('close', () => { try { nodeStream.destroy(); } catch { /* ignore */ } });
  nodeStream.pipe(res);
}

async function handleDownload(req, res, videoId, artist) {
  const info = await resolver.downloadInfo(videoId);
  const url = info.url || (await resolver.resolveStreamUrl(videoId, 'high'));
  const upstream = await fetch(url, { redirect: 'follow' });
  if (!upstream.ok || !upstream.body) throw new Error(`upstream download failed: ${upstream.status}`);
  const filename = sanitizeFilename(`${info.title}${artist ? ` - ${artist}` : ''}.${info.ext || 'webm'}`);
  res.writeHead(200, {
    'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${filename.replace(/"/g, '')}"`,
    'Cache-Control': 'no-store',
  });
  Readable.fromWeb(upstream.body).pipe(res);
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const p = url.pathname;
    try {
      if (p === '/api/health') return sendJson(res, 200, { ok: true, app: 'lastwave-desktop' });
      if (p === '/api/home') return sendJson(res, 200, await ytmusic.home(url.searchParams.get('chip') || undefined));
      if (p === '/api/explore') return sendJson(res, 200, await ytmusic.explore());
      if (p === '/api/search') {
        const q = url.searchParams.get('q') || '';
        const type = url.searchParams.get('type') || 'song';
        if (!q.trim()) return sendJson(res, 400, { error: 'q is required' });
        return sendJson(res, 200, await ytmusic.search(q, type));
      }
      if (p === '/api/suggest') {
        const q = url.searchParams.get('q') || '';
        return sendJson(res, 200, { suggestions: q.trim() ? await ytmusic.suggestions(q) : [] });
      }
      if (p === '/api/lyrics') {
        const title = url.searchParams.get('title') || '';
        const artist = url.searchParams.get('artist') || '';
        const duration = parseFloat(url.searchParams.get('duration') || '');
        return sendJson(res, 200, await fetchLyrics(title, artist, Number.isFinite(duration) ? duration : null));
      }
      let m;
      if ((m = p.match(/^\/api\/album\/([^/]+)$/))) return sendJson(res, 200, await ytmusic.album(decodeURIComponent(m[1])));
      if ((m = p.match(/^\/api\/artist\/([^/]+)$/))) return sendJson(res, 200, await ytmusic.artist(decodeURIComponent(m[1])));
      if ((m = p.match(/^\/api\/playlist\/([^/]+)$/))) return sendJson(res, 200, await ytmusic.playlist(decodeURIComponent(m[1])));
      if ((m = p.match(/^\/api\/track\/([^/]+)$/))) return sendJson(res, 200, await ytmusic.trackInfo(m[1]));
      if ((m = p.match(/^\/api\/upnext\/([^/]+)$/))) {
        const automix = url.searchParams.get('automix') === '1';
        return sendJson(res, 200, { tracks: await ytmusic.upNext(m[1], automix) });
      }
      if ((m = p.match(/^\/api\/download-info\/([^/]+)$/))) return sendJson(res, 200, await resolver.downloadInfo(m[1]));
      if ((m = p.match(/^\/stream\/([^/]+)$/))) {
        return await handleStream(req, res, m[1], url.searchParams.get('quality') || 'high', url.searchParams.get('fresh') === '1');
      }
      if ((m = p.match(/^\/download\/([^/]+)$/))) {
        return await handleDownload(req, res, m[1], url.searchParams.get('artist') || '');
      }
      if (p.startsWith('/api/')) return sendJson(res, 404, { error: 'unknown api route' });
      return serveStatic(res, p);
    } catch (e) {
      console.error('[server]', e.message);
      if (!res.headersSent) sendJson(res, 502, { error: String(e.message || e).slice(0, 500) });
      else res.end();
    }
  });
}

if (require.main === module) {
  const port = parseInt(process.env.PORT || '5173', 10);
  createServer().listen(port, '127.0.0.1', () => {
    console.log(`LastWave Desktop (web) running at http://127.0.0.1:${port}`);
  });
}

module.exports = { createServer, fetchLyrics };
