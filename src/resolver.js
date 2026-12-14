'use strict';
/*
 * Stream resolver: turns a YouTube Music video id into a direct audio URL
 * by shelling out to yt-dlp (bundled vendor binary preferred, then PATH,
 * then `python -m yt_dlp`). The renderer never touches these URLs directly;
 * the local server proxies them (same-origin playback + working EQ).
 */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const QUALITY_FORMATS = {
  high: 'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best',
  medium: 'bestaudio[abr<=128]/bestaudio/best[height<=480]',
  low: 'bestaudio[abr<=64]/worstaudio/worst',
};

function candidateCommands() {
  const cmds = [];
  const envPath = process.env.LASTWAVE_YTDLP;
  if (envPath) cmds.push({ file: envPath, prefix: [], label: 'env' });
  const vendor = path.join(__dirname, '..', 'vendor', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  if (fs.existsSync(vendor)) cmds.push({ file: vendor, prefix: [], label: 'vendor' });
  if (process.resourcesPath) {
    const res = path.join(process.resourcesPath, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
    if (res !== vendor && fs.existsSync(res)) cmds.push({ file: res, prefix: [], label: 'resources' });
  }
  cmds.push({ file: 'yt-dlp', prefix: [], label: 'path' });
  cmds.push({ file: process.platform === 'win32' ? 'python' : 'python3', prefix: ['-m', 'yt_dlp'], label: 'python' });
  return cmds;
}

const activeChildren = new Set(); // { child, priority }
function killBackgroundChildren() {
  for (const entry of [...activeChildren]) {
    if (entry.priority === 'low') {
      try { entry.child.kill('SIGKILL'); } catch { /* already gone */ }
    }
  }
}

function run(cmd, args, timeoutMs = 60000, priority = 'fg') {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd.file, [...cmd.prefix, ...args], { windowsHide: true });
    const entry = { child, priority };
    activeChildren.add(entry);
    let out = '';
    let err = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { child.kill('SIGKILL'); } catch { /* ignore */ }
        reject(new Error(`yt-dlp (${cmd.label}) timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);
    child.stdout.on('data', (d) => { out += d.toString(); });
    child.stderr.on('data', (d) => { err += d.toString(); });
    child.on('error', (e) => {
      activeChildren.delete(entry);
      if (!settled) { settled = true; clearTimeout(timer); reject(e); }
    });
    child.on('close', (code) => {
      activeChildren.delete(entry);
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (code === 0 && out.trim()) resolve(out);
        else reject(new Error(`yt-dlp (${cmd.label}) exited ${code}: ${(err || out).split('\n').slice(-3).join(' ').slice(0, 400)}`));
      }
    });
  });
}

// Cap concurrent yt-dlp extractions: uncapped spawns (play + hover-warms +
// rapid next clicks) compete and stretch every resolve to 30-60s. Foreground
// (actual playback) requests jump ahead of background warm-up probes.
const MAX_CONCURRENT_RESOLVES = 2;
let activeResolves = 0;
const fgQueue = [];
const bgQueue = [];
function acquireResolveSlot(priority = 'fg') {
  const fgWaiting = fgQueue.length > 0;
  if (activeResolves < MAX_CONCURRENT_RESOLVES && (priority === 'fg' || !fgWaiting)) {
    activeResolves++;
    return Promise.resolve();
  }
  if (priority === 'fg') {
    // Foreground playback preempts background warm-up extractions: kill them
    // so their slots free immediately instead of queueing the play request.
    killBackgroundChildren();
  }
  return new Promise((resolve) => {
    (priority === 'fg' ? fgQueue : bgQueue).push(resolve);
  });
}
function releaseResolveSlot() {
  const next = fgQueue.shift() || bgQueue.shift();
  if (next) next();
  else activeResolves--;
}

function buildResolveArgs(fmt, url) {
  return [
    '-g', '--no-warnings', '--no-playlist', '--no-check-certificates',
    '--socket-timeout', '10', '--retries', '1', '--extractor-retries', '1',
    '-f', fmt,
    url,
  ];
}

async function withYtDlp(args, timeoutMs, priority = 'fg') {
  await acquireResolveSlot(priority);
  try {
    let lastErr = null;
    for (const cmd of candidateCommands()) {
      try {
        return await run(cmd, args, timeoutMs, priority);
      } catch (e) {
        lastErr = e;
        if (!/ENOENT|not found/i.test(e.message) && cmd.label !== 'path') {
          // Real extraction failure on a working binary: don't spam fallbacks.
          if (!/ENOENT/.test(e.message)) throw e;
        }
      }
    }
    throw lastErr || new Error('yt-dlp not found. Run scripts/fetch-ytdlp.ps1 or pip install yt-dlp.');
  } finally {
    releaseResolveSlot();
  }
}

const urlCache = new Map(); // `${id}|${quality}` -> { url, expiresAt }
const inFlight = new Map(); // same key -> Promise<url> (dedupe hover-warm + click)
const CACHE_TTL_MS = 25 * 60 * 1000;

/*
 * Fast path: youtubei.js v18 deciphering (~1s) instead of a full yt-dlp
 * extraction (~12-20s). Requires a JS evaluator shim (the guide's snippet).
 * Every fast URL is validated with a 1-byte range fetch before use; on any
 * failure (403 n-challenge, extraction error, timeout) we fall back to the
 * yt-dlp path below, which remains authoritative on `force` retries.
 */
let fastYt = null;
let fastYtPromise = null;
async function getFastYt() {
  if (fastYt) return fastYt;
  if (!fastYtPromise) {
    fastYtPromise = (async () => {
      const { Innertube, UniversalCache, Platform } = await import('youtubei.js');
      if (Platform?.shim) {
        Platform.shim.eval = async (data) => new Function(data.output)();
      }
      const yt = await Innertube.create({
        cache: new UniversalCache(true),
        generate_session_locally: true,
        retrieve_player: true,
      });
      fastYt = yt;
      return yt;
    })().catch((e) => { fastYtPromise = null; throw e; });
  }
  return fastYtPromise;
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function fastResolve(videoId, quality) {
  const yt = await getFastYt();
  const info = await yt.music.getInfo(videoId);
  const fmt = info.chooseFormat({ type: 'audio', quality: quality === 'low' ? 'worst' : 'best' });
  if (!fmt) throw new Error('no audio format from fast path');
  const url = await fmt.decipher(yt.session.player);
  if (!url || !String(url).startsWith('http')) throw new Error('decipher returned no URL');
  // Validate: a deciphered URL whose n-challenge wasn't solved 403s here.
  const res = await fetch(url, {
    headers: {
      Range: 'bytes=0-0',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
    },
    signal: AbortSignal.timeout(8000),
  });
  // Drain so the connection can be reused.
  try { await res.body?.cancel(); } catch { /* ignore */ }
  if (res.status !== 206 && res.status !== 200) throw new Error(`fast URL validation failed: HTTP ${res.status}`);
  return url;
}

async function resolveStreamUrl(videoId, quality = 'high', force = false, opts = {}) {
  const priority = opts.priority === 'low' ? 'low' : 'fg';
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || '')) throw new Error(`Invalid video id: ${videoId}`);
  const fmt = QUALITY_FORMATS[quality] || QUALITY_FORMATS.high;
  const key = `${videoId}|${quality}`;
  const hit = urlCache.get(key);
  if (!force && hit && hit.expiresAt > Date.now()) return hit.url;
  if (!force && inFlight.has(key)) return inFlight.get(key);
  const promise = (async () => {
    if (!force) {
      try {
        const fastUrl = await withTimeout(fastResolve(videoId, quality), 10000, 'fast resolve');
        urlCache.set(key, { url: fastUrl, expiresAt: Date.now() + CACHE_TTL_MS });
        return fastUrl;
      } catch { /* fall through to yt-dlp */ }
    }
    const runResolve = (url) => withYtDlp(buildResolveArgs(fmt, url), 30000, priority);
    let out;
    try {
      out = await runResolve(`https://music.youtube.com/watch?v=${videoId}`);
    } catch (e) {
      // Some videos (e.g. podcast episodes) extract reliably only via the
      // main YouTube watch page — retry once there before giving up.
      try { out = await runResolve(`https://www.youtube.com/watch?v=${videoId}`); }
      catch { throw e; }
    }
    const url = out.trim().split(/\r?\n/).filter(Boolean)[0];
    if (!url || !url.startsWith('http')) throw new Error('yt-dlp returned no stream URL');
    urlCache.set(key, { url, expiresAt: Date.now() + CACHE_TTL_MS });
    return url;
  })();
  if (!force) inFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    if (inFlight.get(key) === promise) inFlight.delete(key);
  }
}

async function downloadInfo(videoId) {
  const out = await withYtDlp([
    '-j', '--no-warnings', '--no-playlist',
    '-f', QUALITY_FORMATS.high,
    `https://music.youtube.com/watch?v=${videoId}`,
  ], 90000);
  const j = JSON.parse(out);
  return {
    title: j.title || 'Unknown title',
    ext: j.ext || 'webm',
    duration: typeof j.duration === 'number' ? j.duration : null,
    url: j.url || null,
    filesize: j.filesize || j.filesize_approx || null,
  };
}

function clearCache() { urlCache.clear(); }

/** Pre-create the fast-decipher session (player JS extraction ~2-9s once). */
function warmFastSession() {
  getFastYt().catch(() => { /* yt-dlp path remains available */ });
}

module.exports = { resolveStreamUrl, downloadInfo, candidateCommands, clearCache, QUALITY_FORMATS, buildResolveArgs, warmFastSession };
