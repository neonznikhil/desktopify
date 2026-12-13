'use strict';
/*
 * LRC parser: "[mm:ss.xx] lyric line" -> [{ time, text }]
 * Lines without timestamps are kept with time=null (plain lyrics).
 */

const TIME_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

function parseLrc(text) {
  if (!text || typeof text !== 'string') return [];
  const out = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    // Strip metadata tags like [ti:Title] [ar:Artist] [offset:+200]
    if (/^\[(ti|ar|al|by|re|ve|offset|length):/i.test(line)) continue;
    let lastIndex = 0;
    let found = false;
    const times = [];
    TIME_TAG.lastIndex = 0;
    let m;
    while ((m = TIME_TAG.exec(line)) !== null) {
      found = true;
      lastIndex = TIME_TAG.lastIndex;
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      let frac = 0;
      if (m[3]) {
        const digits = m[3];
        frac = parseInt(digits, 10) / Math.pow(10, digits.length);
      }
      times.push(mins * 60 + secs + frac);
    }
    void lastIndex;
    const lyricText = line.replace(TIME_TAG, '').trim();
    if (found) {
      for (const t of times) out.push({ time: t, text: lyricText });
    } else if (lyricText) {
      out.push({ time: null, text: lyricText });
    }
  }
  out.sort((a, b) => {
    if (a.time == null && b.time == null) return 0;
    if (a.time == null) return 1;
    if (b.time == null) return -1;
    return a.time - b.time;
  });
  return out;
}

/** Index of the active line at time t (last line with time <= t), or -1. */
function activeLineIndex(lines, t) {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time != null && lines[i].time <= t) idx = i;
    else if (lines[i].time != null && lines[i].time > t) break;
  }
  return idx;
}

module.exports = { parseLrc, activeLineIndex };
