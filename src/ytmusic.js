'use strict';
/*
 * YouTube Music metadata layer (search / home / albums / artists / playlists / automix).
 * Uses youtubei.js for metadata (stream URLs are resolved in resolver.js,
 * which also uses youtubei's decipher as its fast path).
 * All functions return plain JSON-safe objects for the renderer.
 */
// youtubei.js v18 is ESM-only: Electron 33's Node 20 cannot require() it
// (ERR_REQUIRE_ESM killed the packaged app at startup). Load lazily via
// dynamic import() instead — the first API call pays the module load.
let ytPromise = null;
function getYt() {
  if (!ytPromise) {
    ytPromise = (async () => {
      const { Innertube, UniversalCache } = await import('youtubei.js');
      return Innertube.create({
        cache: new UniversalCache(false),
        generate_session_locally: true,
        retrieve_player: false,
      });
    })().catch((e) => { ytPromise = null; throw e; });
  }
  return ytPromise;
}

/** Extract plain text from youtubei Text objects / strings / run arrays. */
function textOf(x) {
  if (x == null) return '';
  if (typeof x === 'string') return x;
  if (typeof x.text === 'string') return x.text;
  if (Array.isArray(x.runs)) return x.runs.map((r) => r.text || '').join('');
  if (x.title != null && x.title !== x) return textOf(x.title);
  return '';
}

/** Pick the largest thumbnail URL from the many shapes youtubei uses. */
function thumbOf(t) {
  if (!t) return '';
  if (typeof t === 'string') return t;
  const list = Array.isArray(t) ? t : (Array.isArray(t.contents) ? t.contents : (Array.isArray(t.thumbnails) ? t.thumbnails : null));
  if (list && list.length) {
    let best = list[0];
    for (const it of list) {
      if (it && (it.width || 0) > (best.width || 0)) best = it;
    }
    return best?.url || '';
  }
  return t.url || '';
}

/** "3:34" / "1:02:03" -> seconds. Returns null when unparseable. */
function parseDurationLabel(label) {
  if (!label || typeof label !== 'string') return null;
  const parts = label.trim().split(':');
  if (!parts.length || parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + parseInt(p, 10), 0);
}

function durationSecOf(item) {
  const d = item?.duration;
  if (d == null) return null;
  if (typeof d === 'number') return d;
  if (typeof d.seconds === 'number') return d.seconds;
  if (typeof d.duration === 'number') return d.duration;
  return parseDurationLabel(d.text || d.label || '');
}

function artistsOf(item) {
  const raw = item?.artists || (item?.author ? [item.author] : []);
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a) => {
      if (!a) return null;
      if (typeof a === 'string') return { id: null, name: a };
      return {
        id: a.channel_id || a.id || a.endpoint?.payload?.browseId || null,
        name: a.name || textOf(a) || '',
      };
    })
    .filter((a) => a && a.name);
}

function albumRefOf(item) {
  const a = item?.album;
  if (!a) return null;
  if (typeof a === 'string') return { id: null, name: a };
  const name = a.name || textOf(a);
  if (!name) return null;
  return { id: a.id || a.endpoint?.payload?.browseId || null, name };
}

function flexText(item, idx) {
  const col = item?.flex_columns?.[idx];
  return col ? textOf(col.title) : '';
}

function endpointPayload(item) {
  const ep = item?.endpoint;
  if (!ep) return {};
  return ep.payload || {};
}

/** Normalize a playable track from any item shape. ctx fills gaps (album pages). */
function trackFromItem(item, ctx = {}) {
  const payload = endpointPayload(item);
  const id =
    item.video_id ||
    item.id ||
    payload.videoId ||
    item.flex_columns?.[0]?.title?.runs?.[0]?.endpoint?.payload?.videoId ||
    null;
  if (!id || typeof id !== 'string') return null;
  // Browse ids (UC…, MPRE…, VL…) are not playable directly.
  if (/^(UC|MPRE|OLAK|VL|PL|RD)/.test(id) && !item.video_id) return null;

  const title =
    (typeof item.title === 'string' ? item.title : textOf(item.title)) ||
    flexText(item, 0) ||
    ctx.title ||
    'Unknown title';
  const artists = artistsOf(item).length
    ? artistsOf(item)
    : (ctx.artistText ? [{ id: ctx.artistId || null, name: ctx.artistText }] : []);
  const artistText =
    artists.map((a) => a.name).join(', ') ||
    (typeof item.author === 'string' ? item.author : '') ||
    ctx.artistText ||
    '';
  const album = albumRefOf(item) || (ctx.albumName ? { id: ctx.albumId || null, name: ctx.albumName } : null);
  const isVideo = item.item_type === 'video' || !!ctx.isVideo;
  return {
    kind: isVideo ? 'video' : 'track',
    id,
    title,
    artists,
    artistText,
    album,
    durationSec: durationSecOf(item) ?? ctx.durationSec ?? null,
    thumbnail: thumbOf(item.thumbnail) || thumbOf(item.thumbnails) || ctx.thumbnail || '',
  };
}

function kindFromItem(item, payload) {
  const pageType = payload?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
  if (pageType.includes('ALBUM')) return 'album';
  if (pageType.includes('ARTIST') || pageType.includes('USER_CHANNEL')) return 'artist';
  if (pageType.includes('PLAYLIST')) return 'playlist';
  if (item.item_type) return item.item_type;
  const id = payload?.browseId || item.id || '';
  if (/^UC/.test(id)) return 'artist';
  if (/^(MPRE|OLAK)/.test(id)) return 'album';
  if (/^(VL|PL|RD)/.test(id)) return 'playlist';
  return 'playlist';
}

/** Normalize a browse card (album/artist/playlist) or a standalone song/video card. */
function cardFromItem(item) {
  const payload = endpointPayload(item);
  const browseId = payload.browseId || null;
  const videoId = payload.videoId || null;
  const rawId = (typeof item.id === 'string' ? item.id : '') || browseId || videoId || '';
  if (!rawId) return null;
  const title =
    (typeof item.title === 'string' ? item.title : textOf(item.title)) ||
    flexText(item, 0) ||
    textOf(item.subtitle) ||
    'Untitled';
  const kind = kindFromItem(item, payload);
  let subtitle = textOf(item.subtitle) || flexText(item, 1);
  if (!subtitle) {
    const parts = [];
    const auth = artistsOf(item).map((a) => a.name).join(', ');
    if (auth) parts.push(auth);
    if (item.year) parts.push(String(item.year));
    subtitle = parts.join(' • ');
  }
  const year =
    typeof item.year === 'number' ? item.year : (subtitle.match(/\b(19|20)\d{2}\b/) || [])[0] ? parseInt(subtitle.match(/\b(19|20)\d{2}\b/)[0], 10) : null;
  return {
    kind: ['album', 'artist', 'playlist', 'song', 'video'].includes(kind) ? kind : 'playlist',
    id: browseId || rawId,
    videoId: videoId || (kind === 'song' || kind === 'video' ? rawId : null),
    title,
    subtitle,
    year,
    itemCount: typeof item.item_count === 'number' ? item.item_count : null,
    thumbnail: thumbOf(item.thumbnail) || thumbOf(item.thumbnails) || '',
  };
}

function normalizeItem(item, ctx) {
  if (!item) return null;
  const ctor = item.constructor?.name || '';
  if (ctor === 'PlaylistPanelVideo' || item.video_id) return trackFromItem(item, ctx);
  // Podcast episodes (Explore "Popular episodes", MusicMultiRowListItem):
  // playable via on_tap watch endpoint; show name trails the title after "|".
  if (ctor === 'MusicMultiRowListItem' || item.on_tap?.payload?.videoId) {
    const vid = item.on_tap?.payload?.videoId || item.on_tap?.endpoint?.payload?.videoId || item.id;
    const title = textOf(item.title) || flexText(item, 0);
    if (!vid || !title) return null;
    const subtitle = textOf(item.subtitle) || flexText(item, 1);
    const second = textOf(item.second_title);
    const show = second && !/^\d+:\d{2}/.test(second) ? second : (title.includes('|') ? title.split('|').pop().trim() : '');
    const dur = parseDurationLabel(second) ?? durationSecOf(item);
    return {
      kind: 'track', podcast: true,
      id: vid, title,
      artists: show ? [{ id: null, name: show }] : [],
      artistText: show || subtitle.split('•')[0].trim(),
      album: null,
      durationSec: dur,
      thumbnail: thumbOf(item.thumbnail) || thumbOf(item.thumbnails) || '',
    };
  }
  const payload = endpointPayload(item);
  if (payload.videoId && (item.item_type === 'song' || item.item_type === 'video')) {
    return trackFromItem(item, ctx);
  }
  if (item.item_type === 'song' || item.item_type === 'video') {
    return trackFromItem(item, ctx) || cardFromItem(item);
  }
  if (item.duration && (typeof item.title === 'string' || ctor === 'MusicResponsiveListItem')) {
    const t = trackFromItem(item, ctx);
    if (t) return t;
  }
  return cardFromItem(item);
}

/** Flatten a search/shelf result into normalized items. */
function normalizeList(rawItems, ctx = {}) {
  if (!Array.isArray(rawItems)) return [];
  const out = [];
  for (const it of rawItems) {
    if (it && Array.isArray(it.contents) && (it.type || '').includes('Shelf')) {
      out.push(...normalizeList(it.contents, ctx));
      continue;
    }
    const n = normalizeItem(it, ctx);
    if (n) out.push(n);
  }
  return out;
}

function shelfTitle(shelf) {
  return textOf(shelf?.title) || textOf(shelf?.header?.title) || '';
}

function normalizeSections(sections) {
  if (!Array.isArray(sections)) return [];
  return sections
    .map((s) => ({
      title: shelfTitle(s),
      items: normalizeList(s.contents || []),
    }))
    .filter((s) => s.items.length > 0);
}

// ---------------------------------------------------------------- API

// Search/suggestion caches — mirrors SearchRepository's 80-entry LRU search cache.
const searchCache = new Map(); // key -> { at, value }
const SEARCH_CACHE_TTL = 10 * 60 * 1000;
function cacheGet(map, key, ttl) {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > ttl) { map.delete(key); return null; }
  map.delete(key); map.set(key, hit); // LRU touch
  return hit.value;
}
function cacheSet(map, key, value, cap = 80) {
  map.delete(key);
  map.set(key, { at: Date.now(), value });
  while (map.size > cap) map.delete(map.keys().next().value);
}

async function search(query, type = 'song') {
  const allowed = ['song', 'video', 'album', 'artist', 'playlist', 'podcast'];
  const t = allowed.includes(type) ? type : 'song';
  if (t === 'podcast') {
    // youtubei's podcast filter returns a Message in some regions; episode
    // search via the video tab filtered to long-form results is the reliable
    // equivalent (upstream searchPodcastEpisodes with its episodes filter).
    const cacheKey = `podcast:${query.trim().toLowerCase()}`;
    const cached = cacheGet(searchCache, cacheKey, SEARCH_CACHE_TTL);
    if (cached) return cached;
    const yt = await getYt();
    const result = await yt.music.search(query, { type: 'video' });
    const getterShelf = result.videos;
    const items = normalizeList(getterShelf?.contents?.length ? getterShelf.contents : (result.contents || []))
      .filter((i) => i.kind === 'track' || i.kind === 'video')
      .map((i) => ({ ...i, kind: 'track', podcast: true }))
      .filter((i) => (i.durationSec || 0) >= 300 || /podcast|episode/i.test(i.title || ''));
    const out = { query, type: 'podcast', items };
    cacheSet(searchCache, cacheKey, out);
    return out;
  }
  const cacheKey = `${t}:${query.trim().toLowerCase()}`;
  const cached = cacheGet(searchCache, cacheKey, SEARCH_CACHE_TTL);
  if (cached) return cached;
  const yt = await getYt();
  const result = await yt.music.search(query, { type: t });
  let items = [];
  // Typed searches return contents=[MusicShelf{title, contents:[...]}]
  // and also expose a getter shelf (result.songs, result.albums, ...).
  const getterShelf = result[t === 'video' ? 'videos' : `${t}s`];
  if (getterShelf?.contents?.length) items = normalizeList(getterShelf.contents);
  else items = normalizeList(result.contents || []);
  const out = { query, type: t, items };
  cacheSet(searchCache, cacheKey, out);
  return out;
}

async function suggestions(query) {
  const q = query.trim();
  if (!q) return [];
  const cacheKey = q.toLowerCase();
  const cached = cacheGet(searchCache, `sugg:${cacheKey}`, SEARCH_CACHE_TTL);
  if (cached) return cached;
  // Fast path, mirroring SearchRepository.getSuggestions(): the lightweight
  // suggestqueries endpoint (firefox client, ds=yt), two hosts tried in order.
  const hosts = [
    'https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q=',
    'https://suggestqueries-clients6.youtube.com/complete/search?client=firefox&ds=yt&q=',
  ];
  for (const base of hosts) {
    try {
      const res = await fetch(base + encodeURIComponent(q), {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36' },
      });
      if (!res.ok) continue;
      const j = await res.json();
      const arr = Array.isArray(j?.[1]) ? j[1].filter((x) => typeof x === 'string') : [];
      if (arr.length) {
        const out = arr.slice(0, 10);
        cacheSet(searchCache, `sugg:${cacheKey}`, out);
        return out;
      }
    } catch { /* try next host */ }
  }
  // Fallback: InnerTube suggestions.
  try {
    const yt = await getYt();
    const result = await yt.music.getSearchSuggestions(query);
    const out = [];
    const walk = (node) => {
      if (!node) return;
      if (typeof node === 'string') { out.push(node); return; }
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (typeof node === 'object') {
        const txt = textOf(node) || node.text;
        if (txt && node.type === 'SearchSuggestion') out.push(txt);
        Object.values(node).forEach(walk);
      }
    };
    walk(result);
    const deduped = [...new Set(out)].slice(0, 10);
    cacheSet(searchCache, `sugg:${cacheKey}`, deduped);
    return deduped;
  } catch { return []; }
}

let cachedHomeFeed = null;
async function home(chipTitle) {
  const yt = await getYt();
  if (!cachedHomeFeed) cachedHomeFeed = await yt.music.getHomeFeed();
  const filters = cachedHomeFeed.filters || [];
  let feed = cachedHomeFeed;
  if (chipTitle) {
    const match = filters.find((f) => String(f).toLowerCase() === String(chipTitle).toLowerCase());
    if (match) {
      try { feed = await cachedHomeFeed.applyFilter(match); }
      catch { feed = cachedHomeFeed; }
    }
  }
  return { sections: normalizeSections(feed.sections || []), filters };
}

async function explore() {
  const yt = await getYt();
  const data = await yt.music.getExplore();
  return { sections: normalizeSections(data.sections || data.contents || []) };
}

/** Popular podcast episodes (Explore shelves) — mirrors fetchPodcastHome's episodes. */
async function podcastsPopular() {
  const yt = await getYt();
  const data = await yt.music.getExplore();
  const sections = normalizeSections(data.sections || data.contents || []);
  const episodes = [];
  for (const s of sections) {
    if (/episode|podcast/i.test(s.title || '')) {
      for (const it of s.items) if (it.kind === 'track' || it.kind === 'video') episodes.push({ ...it, podcast: true });
    }
  }
  return { episodes, sections };
}

function headerInfo(obj) {
  const h = obj?.header || {};
  return {
    title: textOf(h.title) || '',
    subtitle: textOf(h.subtitle) || '',
    strapline: textOf(h.strapline_text_one) || '',
    description: textOf(h.description) || (typeof h.description === 'string' ? h.description : ''),
    thumbnail: thumbOf(h.thumbnail) || '',
  };
}

async function album(id) {
  const yt = await getYt();
  const data = await yt.music.getAlbum(id);
  const head = headerInfo(data);
  const yearMatch = head.subtitle.match(/\b(19|20)\d{2}\b/);
  const ctx = {
    artistText: head.strapline || undefined,
    albumName: head.title || undefined,
    albumId: id,
    thumbnail: head.thumbnail || undefined,
  };
  const tracks = normalizeList(data.contents || [], ctx).filter((x) => x.kind === 'track' || x.kind === 'video');
  return {
    id,
    title: head.title,
    subtitle: head.subtitle,
    artistText: head.strapline || '',
    artistId: null,
    year: yearMatch ? parseInt(yearMatch[0], 10) : null,
    description: head.description,
    thumbnail: head.thumbnail,
    url: data.url || `https://music.youtube.com/playlist?list=${id}`,
    tracks,
    sections: normalizeSections(data.sections || []),
  };
}

async function artist(id) {
  const yt = await getYt();
  const data = await yt.music.getArtist(id);
  const head = headerInfo(data);
  const sections = normalizeSections(data.sections || []);
  const topSongs = sections.find((s) => /top songs/i.test(s.title));
  return {
    id,
    name: textOf(data.header?.title) || head.title,
    description: head.description,
    thumbnail: head.thumbnail,
    topSongs: topSongs ? topSongs.items.filter((x) => x.kind === 'track' || x.kind === 'video') : [],
    sections,
  };
}

async function playlist(id) {
  const yt = await getYt();
  const data = await yt.music.getPlaylist(id);
  const head = headerInfo(data);
  const tracks = normalizeList(data.contents || []).filter((x) => x.kind === 'track' || x.kind === 'video');
  return {
    id,
    title: head.title,
    subtitle: head.subtitle,
    description: head.description,
    thumbnail: head.thumbnail,
    tracks,
    sections: normalizeSections(data.sections || []),
  };
}

/** Automix / radio: the "up next" panel for a video, optionally automix-flavoured. */
async function upNext(videoId, automix = false) {
  const yt = await getYt();
  const panel = await yt.music.getUpNext(videoId, automix);
  return normalizeList(panel?.contents || []).filter((x) => x.kind === 'track' || x.kind === 'video');
}

/** Full metadata for a single video (used when playing a bare video id). */
async function trackInfo(videoId) {
  const yt = await getYt();
  const info = await yt.music.getInfo(videoId);
  const bi = info.basic_info || {};
  const thumbs = bi.thumbnail?.contents || bi.thumbnails || [];
  let best = '';
  let bestW = -1;
  for (const t of Array.isArray(thumbs) ? thumbs : []) {
    if ((t.width || 0) > bestW) { bestW = t.width || 0; best = t.url; }
  }
  return {
    kind: 'track',
    id: videoId,
    title: bi.title || 'Unknown title',
    artists: bi.author ? [{ id: bi.channel_id || null, name: bi.author }] : [],
    artistText: bi.author || '',
    album: null,
    durationSec: typeof bi.duration === 'number' ? bi.duration : null,
    thumbnail: best || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

module.exports = {
  getYt,
  textOf,
  thumbOf,
  parseDurationLabel,
  durationSecOf,
  trackFromItem,
  cardFromItem,
  normalizeItem,
  normalizeList,
  normalizeSections,
  search,
  suggestions,
  home,
  explore,
  podcastsPopular,
  album,
  artist,
  playlist,
  upNext,
  trackInfo,
};
