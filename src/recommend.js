'use strict';
/*
 * Music recommendation — a faithful port of LastWave's local taste logic:
 *   data/generate/LocalTasteSuggestionEngine.kt (scoreStats weights, seed
 *   selection, junk-title filter, ≤3-per-artist cap, related-song seeding,
 *   liked fill) + TasteProfile.kt (affinity sets for the profile snapshot).
 * Pure functions only (no I/O) so they are unit-testable; the server route in
 * server.js does the fetching (ytmusic search / up-next) around them.
 */
const PLAY_WEIGHT = 2.0;
const SKIP_PENALTY = 3.0;
const LIKED_BONUS = 5.0;
const RECENCY_BONUS = 1.5;
const TIME_OF_DAY_BONUS = 1.3;
const MAX_SUGGESTIONS = 50;
const DAY_MS = 86400000;

const JUNK_KEYWORDS = [
  'mashup', 'mash up', 'mash-up', 'jukebox', 'mega mix', 'megamix',
  'non stop', 'nonstop', 'audio jukebox', 'full album', 'full songs', 'compilation',
  'slowed + reverb', 'slowed reverb', 'slowed & reverb', 'bass boosted', '8d audio',
  'karaoke', 'ringtone', 'instrumental', '1 hour', '10 hour', 'clean version', 'sped up',
];

function isJunkTitle(title) {
  const t = String(title || '').toLowerCase();
  return JUNK_KEYWORDS.some((k) => t.includes(k));
}

function timeOfDayForHour(hour) {
  if (hour >= 6 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 17) return 'afternoon';
  if (hour >= 18 && hour <= 21) return 'evening';
  return 'night';
}

const PLAYLIST_BONUS = 2.0;

/** Mirror of LocalTasteSuggestionEngine.scoreStats() (+ playlist-membership signal). */
function scoreStats(stats, likedKeys, recentKeys, timeOfDay, playlistKeys = new Set()) {
  const isLiked = likedKeys.has(stats.id);
  const isRecent = recentKeys.has(stats.id);
  let score = (stats.playMs || 0) * PLAY_WEIGHT;
  score -= (stats.skips || 0) * SKIP_PENALTY;
  if (isLiked) score += LIKED_BONUS;
  if (isRecent) score += RECENCY_BONUS;
  if (playlistKeys.has(stats.id)) score += PLAYLIST_BONUS;
  let hourBonus = 1.0;
  if (timeOfDay === 'morning' && isRecent) hourBonus = TIME_OF_DAY_BONUS;
  else if (timeOfDay === 'night' && isLiked) hourBonus = TIME_OF_DAY_BONUS;
  score *= hourBonus;
  return Math.max(0, score);
}

const primaryArtist = (track) =>
  (track.artists?.[0]?.name || track.artistText || '').trim();

/**
 * Build the TasteProfile snapshot from client-sent play stats + liked tracks.
 * stats entries: { id, track:{id,title,artistText,artists,album,thumbnail,durationSec},
 *                  playMs, plays, skips, lastAt }
 */
function buildProfile(stats, likedTracks, nowOrOpts = Date.now()) {
  const opts = typeof nowOrOpts === 'number' ? { now: nowOrOpts } : (nowOrOpts || {});
  const now = opts.now || Date.now();
  const blacklist = opts.blacklist instanceof Set ? opts.blacklist : new Set(opts.blacklist || []);
  const playlistKeys = opts.playlistIds instanceof Set ? opts.playlistIds : new Set(opts.playlistIds || []);
  const likedKeys = new Set((likedTracks || []).map((t) => t.id));
  const sortedByRecency = [...stats].sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  const recentKeys = new Set(sortedByRecency.slice(0, 20).map((s) => s.id));
  const timeOfDay = timeOfDayForHour(new Date(now).getHours());

  const scored = stats
    .filter((s) => s.track && s.id && !blacklist.has(s.id) && !isJunkTitle(s.track.title) &&
      ((s.skips || 0) < 2 || (s.playMs || 0) > 45000))
    .map((s) => ({ ...s, score: scoreStats(s, likedKeys, recentKeys, timeOfDay, playlistKeys) }))
    .sort((a, b) => b.score - a.score);

  const recentCutoff = now - 14 * DAY_MS;
  const recentArtists = new Set(
    stats.filter((s) => (s.lastAt || 0) >= recentCutoff)
      .map((s) => primaryArtist(s.track)).filter(Boolean)
  );

  // Artist affinity: summed per-track scores, normalised 0..1 by the max.
  const affinityRaw = new Map();
  for (const s of scored) {
    const a = primaryArtist(s.track);
    if (!a) continue;
    affinityRaw.set(a, (affinityRaw.get(a) || 0) + s.score);
  }
  const maxAff = Math.max(0, ...affinityRaw.values());
  const artistAffinity = {};
  for (const [a, v] of affinityRaw) artistAffinity[a] = maxAff > 0 ? v / maxAff : 0;
  const topArtistsRaw = [...affinityRaw.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);

  // Up to 5 unique seeds from the top scored (upstream takes 8, caps at 5),
  // then Home-feed-pick seeds (ytMusicFeedRaw analog) up to 7 total.
  const seeds = [];
  for (const s of scored.slice(0, 8)) {
    if (!seeds.some((x) => x.id === s.id)) seeds.push({ id: s.id, title: s.track.title, artist: primaryArtist(s.track) });
    if (seeds.length >= 5) break;
  }
  for (const s of scored.filter((x) => x.source === 'Home')) {
    if (seeds.length >= 7) break;
    if (!seeds.some((x) => x.id === s.id)) seeds.push({ id: s.id, title: s.track.title, artist: primaryArtist(s.track), feed: true });
  }
  if (!seeds.length && likedTracks?.length) {
    for (const t of likedTracks) {
      if (!seeds.some((x) => x.id === t.id)) seeds.push({ id: t.id, title: t.title, artist: primaryArtist(t) });
      if (seeds.length >= 5) break;
    }
  }

  return {
    scored,
    seeds,
    topTrackKeys: new Set(scored.slice(0, 20).map((s) => s.id)),
    recentTrackKeys: recentKeys,
    topArtistNames: new Set(topArtistsRaw),
    recentArtists,
    topArtistsRaw,
    artistAffinity,
    blacklistIds: blacklist,
    hasPersonalSignals: stats.length > 0 || (likedTracks?.length || 0) > 0,
    timeOfDay,
  };
}

/** Mirror of the per-seed related filter: blacklist, dedupe, artist cap < 3, junk titles. */
function filterRelated(tracks, { seen = new Set(), artistCounts = new Map(), blacklist = new Set(), cap = 3 } = {}) {
  const out = [];
  for (const t of tracks) {
    if (!t?.id || blacklist.has(t.id) || seen.has(t.id) || isJunkTitle(t.title)) continue;
    const a = primaryArtist(t).toLowerCase();
    if ((artistCounts.get(a) || 0) >= cap) continue;
    artistCounts.set(a, (artistCounts.get(a) || 0) + 1);
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

function shuffled(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Assemble the suggestion list from per-seed related tracks, mirroring
 * LocalTasteSuggestionEngine.run(): per seed take up to 10 shuffled filtered,
 * then fill from liked-seed related if still short.
 * relatedBySeedId: Map<seedId, track[]> (already fetched by the caller).
 */
function assembleSuggestions(profile, relatedBySeedId, likedTracks = [], { total = MAX_SUGGESTIONS, rng = Math.random } = {}) {
  const suggestions = [];
  const seen = new Set();
  const artistCounts = new Map();
  const take = (tracks, limit) => {
    const filtered = shuffled(filterRelated(tracks, { seen, artistCounts, blacklist: profile.blacklistIds || new Set() }), rng).slice(0, limit);
    for (const t of filtered) {
      suggestions.push(t);
      seen.add(t.id);
    }
  };
  for (const seed of profile.seeds) {
    if (suggestions.length >= total) break;
    take(relatedBySeedId.get(seed.id) || [], 10);
  }
  if (suggestions.length < total && likedTracks?.length) {
    for (const liked of likedTracks) {
      if (suggestions.length >= total) break;
      if (profile.seeds.some((s) => s.id === liked.id)) continue;
      take(relatedBySeedId.get(liked.id) || [], total - suggestions.length);
    }
  }
  return suggestions.slice(0, total);
}

/** Group plays into listening sessions (gaps > 30 min) — "Preview Queues" source. */
function sessionize(stats, gapMs = 30 * 60 * 1000) {
  const sorted = [...stats].sort((a, b) => (a.lastAt || 0) - (b.lastAt || 0));
  const sessions = [];
  let cur = null;
  for (const s of sorted) {
    if (!cur || (s.lastAt || 0) - cur.lastAt > gapMs) {
      cur = { id: `session_${sessions.length}`, startedAt: s.lastAt || 0, lastAt: s.lastAt || 0, tracks: [] };
      sessions.push(cur);
    }
    cur.lastAt = s.lastAt || cur.lastAt;
    cur.tracks.push(s.track);
  }
  return sessions.filter((s) => s.tracks.length >= 2);
}

module.exports = {
  PLAY_WEIGHT, SKIP_PENALTY, LIKED_BONUS, RECENCY_BONUS, TIME_OF_DAY_BONUS, PLAYLIST_BONUS,
  MAX_SUGGESTIONS, JUNK_KEYWORDS, isJunkTitle, timeOfDayForHour, scoreStats,
  buildProfile, filterRelated, shuffled, assembleSuggestions, sessionize, primaryArtist,
};
