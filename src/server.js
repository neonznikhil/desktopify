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
const recommend = require('./recommend');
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

const BOUNDED_RANGE_BYTES = 512 * 1024;
/** Cap open-ended Range requests at 512KB chunks — upstream guidance (and
 *  googlevideo throttles/403s open-ended streams mid-song). */
function boundedRange(rangeHeader) {
  if (!rangeHeader) return null;
  const m = rangeHeader.match(/bytes=(\d+)-(\d*)/);
  if (!m) return rangeHeader;
  const start = parseInt(m[1], 10);
  if (m[2]) {
    const end = parseInt(m[2], 10);
    return end - start + 1 <= 8 * BOUNDED_RANGE_BYTES ? rangeHeader : `bytes=${start}-${start + BOUNDED_RANGE_BYTES - 1}`;
  }
  return `bytes=${start}-${start + BOUNDED_RANGE_BYTES - 1}`;
}

async function handleStream(req, res, videoId, quality, fresh = false, warm = false) {
  const doFetch = async (force) => {
    const url = await resolver.resolveStreamUrl(videoId, quality, force, { priority: warm ? 'low' : 'fg' });
    const headers = {};
    const range = boundedRange(req.headers.range);
    if (range) headers.Range = range;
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

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 1024 * 1024) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(new Error('invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

const recommendCache = new Map();
async function handleRecommend(req, res) {
  const body = await readJsonBody(req);
  const stats = Array.isArray(body.stats) ? body.stats : [];
  const liked = Array.isArray(body.liked) ? body.liked : [];
  const exclusions = Array.isArray(body.exclusions) ? body.exclusions : [];
  const recentSearches = Array.isArray(body.recentSearches) ? body.recentSearches : [];
  const playlistIds = Array.isArray(body.playlistIds) ? body.playlistIds : [];
  const cacheKey = JSON.stringify([
    stats.map((s) => [s.id, s.plays || 0, s.skips || 0, Math.floor((s.playMs || 0) / 10000)]),
    liked.map((t) => t.id), exclusions, playlistIds,
  ]);
  const hit = recommendCache.get(cacheKey);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return sendJson(res, 200, hit.value);

  const profile = recommend.buildProfile(stats, liked, {
    blacklist: new Set(exclusions),
    playlistIds: new Set(playlistIds),
  });
  const relatedBySeed = new Map();
  const seedIds = [...profile.seeds];
  // Exploration seeds when personal seeds are thin (upstream blends chart/trending seeds).
  const explorationSeedIds = [];
  if (seedIds.length < 4) {
    try {
      const trending = await ytmusic.search('top songs today', 'song');
      for (const t of (trending.items || []).filter((i) => i.kind === 'track').slice(0, 3)) {
        if (!seedIds.some((s) => s.id === t.id)) {
          seedIds.push({ id: t.id, title: t.title, artist: recommend.primaryArtist(t) });
          explorationSeedIds.push(t.id);
        }
        if (seedIds.length >= 4) break;
      }
    } catch { /* keep personal seeds only */ }
  }
  // Liked-fill seeds (upstream fallback when scored suggestions run short).
  for (const t of liked) {
    if (seedIds.length >= 9) break;
    if (!seedIds.some((s) => s.id === t.id)) seedIds.push({ id: t.id, title: t.title, artist: recommend.primaryArtist(t) });
  }
  // Search-history exploration seeds (recent queries the user actually searched).
  if (seedIds.length < 7) {
    for (const q of recentSearches.slice(0, 2)) {
      if (seedIds.length >= 7) break;
      try {
        const d = await ytmusic.search(String(q), 'song');
        const t = (d.items || []).find((i) => i.kind === 'track');
        if (t && !seedIds.some((s) => s.id === t.id)) {
          seedIds.push({ id: t.id, title: t.title, artist: recommend.primaryArtist(t) });
          explorationSeedIds.push(t.id);
        }
      } catch { /* keep existing seeds */ }
    }
  }
  await Promise.all(seedIds.map(async (seed) => {
    try { relatedBySeed.set(seed.id, await ytmusic.upNext(seed.id, true)); }
    catch { relatedBySeed.set(seed.id, []); }
  }));

  let suggestions = recommend.assembleSuggestions(profile, relatedBySeed, liked);
  if (!suggestions.length) {
    // Cold start / no personal signals: trending songs, like the new-install fallback.
    try {
      const d = await ytmusic.search('top songs today', 'song');
      suggestions = (d.items || []).filter((i) => i.kind === 'track').slice(0, 20);
    } catch { suggestions = []; }
  }
  const quickPicks = suggestions.slice(0, 12);
  // Discover has its own pool (upstream discoveryTracks is a separate source):
  // related tracks from the exploration/chart seeds, excluding quick picks.
  let discover = [];
  {
    const seen = new Set(quickPicks.map((t) => t.id));
    const counts = new Map();
    const pool = explorationSeedIds.flatMap((id) => relatedBySeed.get(id) || []);
    discover = recommend.shuffled(recommend.filterRelated(pool, { seen, artistCounts: counts, cap: 3 })).slice(0, 10);
    if (discover.length < 4) discover = suggestions.slice(12, 24);
  }
  let becauseYouListenTo = null;
  const topArtist = profile.topArtistsRaw[0];
  if (topArtist && profile.seeds[0]) {
    const raw = relatedBySeed.get(profile.seeds[0].id) || [];
    const items = recommend.filterRelated(raw, { cap: 5 }).slice(0, 10);
    if (items.length >= 3) becauseYouListenTo = { title: `Because you listen to ${topArtist}`, items };
  }
  const tasteTags = [...profile.topArtistsRaw.slice(0, 8)];
  for (const mood of ['Pop', 'Lo-fi', 'Workout', 'Relax']) {
    if (tasteTags.length >= 8) break;
    if (!tasteTags.includes(mood)) tasteTags.push(mood);
  }
  const value = {
    quickPicks, discover, becauseYouListenTo, tasteTags,
    hasPersonalSignals: profile.hasPersonalSignals,
    seeds: profile.seeds.map((s) => s.id),
  };
  recommendCache.set(cacheKey, { at: Date.now(), value });
  if (recommendCache.size > 20) recommendCache.delete(recommendCache.keys().next().value);
  return sendJson(res, 200, value);
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const p = url.pathname;
    try {
      if (p === '/api/recommend' && req.method === 'POST') return await handleRecommend(req, res);
      if (p === '/api/health') return sendJson(res, 200, { ok: true, app: 'desktopify' });
      if (p === '/api/home') return sendJson(res, 200, await ytmusic.home(url.searchParams.get('chip') || undefined));
      if (p === '/api/explore') return sendJson(res, 200, await ytmusic.explore());
      if (p === '/api/podcasts/popular') {
        const { episodes } = await ytmusic.podcastsPopular();
        return sendJson(res, 200, { episodes });
      }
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
        return await handleStream(req, res, m[1], url.searchParams.get('quality') || 'high', url.searchParams.get('fresh') === '1', url.searchParams.get('warm') === '1');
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
    console.log(`Desktopify (web) running at http://127.0.0.1:${port}`);
    resolver.warmFastSession();
    ytmusic.getYt().catch(() => {});
  });
}

module.exports = { createServer, fetchLyrics, boundedRange, BOUNDED_RANGE_BYTES };
