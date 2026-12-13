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

function run(cmd, args, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd.file, [...cmd.prefix, ...args], { windowsHide: true });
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
      if (!settled) { settled = true; clearTimeout(timer); reject(e); }
    });
    child.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (code === 0 && out.trim()) resolve(out);
        else reject(new Error(`yt-dlp (${cmd.label}) exited ${code}: ${(err || out).split('\n').slice(-3).join(' ').slice(0, 400)}`));
      }
    });
  });
}

async function withYtDlp(args, timeoutMs) {
  let lastErr = null;
  for (const cmd of candidateCommands()) {
    try {
      return await run(cmd, args, timeoutMs);
    } catch (e) {
      lastErr = e;
      if (!/ENOENT|not found/i.test(e.message) && cmd.label !== 'path') {
        // Real extraction failure on a working binary: don't spam fallbacks.
        if (!/ENOENT/.test(e.message)) throw e;
      }
    }
  }
  throw lastErr || new Error('yt-dlp not found. Run scripts/fetch-ytdlp.ps1 or pip install yt-dlp.');
}

const urlCache = new Map(); // `${id}|${quality}` -> { url, expiresAt }
const inFlight = new Map(); // same key -> Promise<url> (dedupe hover-warm + click)
const CACHE_TTL_MS = 25 * 60 * 1000;

async function resolveStreamUrl(videoId, quality = 'high', force = false) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || '')) throw new Error(`Invalid video id: ${videoId}`);
  const fmt = QUALITY_FORMATS[quality] || QUALITY_FORMATS.high;
  const key = `${videoId}|${quality}`;
  const hit = urlCache.get(key);
  if (!force && hit && hit.expiresAt > Date.now()) return hit.url;
  if (!force && inFlight.has(key)) return inFlight.get(key);
  const promise = (async () => {
    const runResolve = (url) => withYtDlp([
      '-g', '--no-warnings', '--no-playlist', '--no-check-certificates',
      '-f', fmt,
      url,
    ]);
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

module.exports = { resolveStreamUrl, downloadInfo, candidateCommands, clearCache, QUALITY_FORMATS };
