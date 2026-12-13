/* LastWave Desktop renderer — desktop-first recreation of the LastWave Android app.
   Layout adaptations for desktop: left sidebar instead of bottom nav, wide track
   tables, queue drawer, side-by-side lyrics in the expanded player, keyboard
   shortcuts, local-file playback, and a 10-band EQ (WebAudio). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function fmtTime(sec) {
  if (sec == null || !Number.isFinite(sec)) return '--:--';
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/* ───────────────────────── icons ───────────────────────── */
const I = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  heart: '<path d="M12 20.3 4.8 13.6C3 11.9 2 10.2 2 8.3 2 5.4 4.2 3.5 6.9 3.5c2 0 3.9 1.1 5.1 2.8 1.2-1.7 3.1-2.8 5.1-2.8 2.7 0 4.9 1.9 4.9 4.8 0 1.9-1 3.6-2.8 5.3z"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6L3.5 8.5"/><path d="M3.5 3.5v5h5"/><path d="M12 7.5V12l3 2"/>',
  download: '<path d="M12 3v11.5"/><path d="m7 10.5 5 5 5-5"/><path d="M4 20.5h16"/>',
  sliders: '<path d="M4 7h9M17.5 7H20M4 12h3M11.5 12H20M4 17h12M20.5 17H23" transform="translate(-1 0)"/><circle cx="15" cy="7" r="2.2"/><circle cx="9.5" cy="12" r="2.2"/><circle cx="18" cy="17" r="2.2"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14.5h10"/>',
  play: '<path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10-6.8c.6-.4.6-1.4 0-1.8l-10-6.8c-.7-.4-1.6.1-1.6.9z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  next: '<path d="M6 5.5v13l8.5-6.5z" fill="currentColor" stroke="none"/><rect x="16.5" y="5" width="2.6" height="14" rx="1" fill="currentColor" stroke="none"/>',
  prev: '<path d="M18 5.5v13L9.5 12z" fill="currentColor" stroke="none"/><rect x="4.9" y="5" width="2.6" height="14" rx="1" fill="currentColor" stroke="none"/>',
  shuffle: '<path d="M16 3.5h4.5V8"/><path d="M4 20 20.5 3.5"/><path d="M20.5 16v4.5H16"/><path d="m14.5 14.5 6 6"/><path d="m4 4 4.5 4.5"/>',
  repeat: '<path d="m17 2.5 4 4-4 4"/><path d="M3 11V9.2A3.7 3.7 0 0 1 6.7 5.5H21"/><path d="m7 21.5-4-4 4-4"/><path d="M21 13v1.8a3.7 3.7 0 0 1-3.7 3.7H3"/>',
  volume: '<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15.3 8.7a4.6 4.6 0 0 1 0 6.6"/><path d="M18.2 5.8a8.6 8.6 0 0 1 0 12.4"/>',
  volumeX: '<path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  lyrics: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 10.5v1.7a6.5 6.5 0 0 0 13 0v-1.7"/><path d="M12 18.7V22"/>',
  moon: '<path d="M20.5 13.2A8.6 8.6 0 1 1 10.8 3.5a7 7 0 0 0 9.7 9.7z"/>',
  expand: '<path d="M14.5 3.5h6v6"/><path d="M9.5 20.5h-6v-6"/><path d="M20.5 3.5 13 11"/><path d="M3.5 20.5 11 13"/>',
  chevD: '<path d="m6 9.5 6 6 6-6"/>',
  chevL: '<path d="m14.5 6-6 6 6 6"/>',
  chevR: '<path d="m9.5 6 6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6.2 7 7 20.5h10L17.8 7"/><path d="M9.3 7V3.8h5.4V7"/>',
  more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  radio: '<circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none"/><path d="M8.6 15.4a5 5 0 0 1 0-6.8M15.4 8.6a5 5 0 0 1 0 6.8"/><path d="M5.9 18.1a9.6 9.6 0 0 1 0-12.2M18.1 5.9a9.6 9.6 0 0 1 0 12.2"/>',
  music: '<path d="M9.5 18.2V6.3L21 4v11.6"/><circle cx="6.8" cy="18.2" r="2.8"/><circle cx="18.3" cy="15.6" r="2.8"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7.5V12l3 2"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M19.5 13.5V20H4V4.5h6.5"/>',
  panel: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>',
  minus: '<path d="M5 12h14"/>',
  square: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8.2" cy="9.2" r="1.1" fill="currentColor" stroke="none"/><circle cx="12.2" cy="7.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.8" cy="10" r="1.1" fill="currentColor" stroke="none"/><path d="M12 21c4.5 0 9-2.6 9-6.5 0-1.4-1-2.3-2.4-2.3H15c-1.2 0-2-.9-2-2 0-.7.3-1.3.3-2C13.3 6.4 11 4.5 8.6 4.5 5 4.5 3 7.6 3 11.2 3 16.6 6.8 21 12 21z"/>',
  link: '<path d="M10 14a4.2 4.2 0 0 0 6 0l3-3a4.2 4.2 0 1 0-6-6l-1.5 1.5"/><path d="M14 10a4.2 4.2 0 0 0-6 0l-3 3a4.2 4.2 0 1 0 6 6l1.5-1.5"/>',
};
const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ''}</svg>`;
const setIcon = (el, name, size = 20) => { if (el) el.innerHTML = icon(name, size); };

/* ───────────────────────── themes ───────────────────────── */
const THEMES = {
  'glass-dark': { name: 'Liquid Glass', sw: ['#8b7cf6', '#14141f'], vars: { '--bg': '#0b0b12', '--bg2': '#171726', '--panel': 'rgba(255,255,255,.06)', '--panel2': 'rgba(255,255,255,.11)', '--panel-solid': '#171724', '--text': '#f4f4f8', '--text2': '#a7a7b8', '--accent': '#8b7cf6', '--accent2': '#c084fc', '--border': 'rgba(255,255,255,.09)' } },
  'pure-black': { name: 'Pure Black', sw: ['#000000', '#8b7cf6'], vars: { '--bg': '#000000', '--bg2': '#060607', '--panel': 'rgba(255,255,255,.05)', '--panel2': 'rgba(255,255,255,.09)', '--panel-solid': '#0b0b0d', '--text': '#f2f2f5', '--text2': '#9a9aa8', '--accent': '#9d8cff', '--accent2': '#c4b5fd', '--border': 'rgba(255,255,255,.08)' } },
  ocean: { name: 'Ocean', sw: ['#0284c7', '#22d3ee'], vars: { '--bg': '#04121e', '--bg2': '#072032', '--panel': 'rgba(125,211,252,.07)', '--panel2': 'rgba(125,211,252,.13)', '--panel-solid': '#0a2338', '--text': '#ecf7ff', '--text2': '#94b8cc', '--accent': '#38bdf8', '--accent2': '#22d3ee', '--border': 'rgba(125,211,252,.14)' } },
  sunset: { name: 'Sunset', sw: ['#e11d48', '#f59e0b'], vars: { '--bg': '#1a0b12', '--bg2': '#2a1018', '--panel': 'rgba(251,113,133,.07)', '--panel2': 'rgba(251,113,133,.13)', '--panel-solid': '#2b121e', '--text': '#fff1f3', '--text2': '#c69aa6', '--accent': '#fb7185', '--accent2': '#fbbf24', '--border': 'rgba(251,113,133,.16)' } },
  forest: { name: 'Forest', sw: ['#059669', '#a3e635'], vars: { '--bg': '#06120d', '--bg2': '#0a1f16', '--panel': 'rgba(52,211,153,.07)', '--panel2': 'rgba(52,211,153,.13)', '--panel-solid': '#0c2318', '--text': '#eefcf5', '--text2': '#93b8a6', '--accent': '#34d399', '--accent2': '#a3e635', '--border': 'rgba(52,211,153,.15)' } },
  light: { name: 'Light', sw: ['#f4f2fa', '#8b7cf6'], vars: { '--bg': '#f4f2fa', '--bg2': '#ece9f7', '--panel': 'rgba(40,30,80,.05)', '--panel2': 'rgba(40,30,80,.09)', '--panel-solid': '#ffffff', '--text': '#1b1626', '--text2': '#6f6a86', '--accent': '#7c3aed', '--accent2': '#c084fc', '--border': 'rgba(40,30,80,.12)' } },
};

/* ───────────────────────── state ───────────────────────── */
const LS_KEY = 'lastwave-desktop-v1';
const defaultSettings = () => ({
  theme: 'glass-dark',
  quality: 'high',
  crossfade: 0,
  automix: false,
  dynamicColor: true,
  eqOn: false,
  eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  eqPreset: 'Flat',
  rate: 1,
  pitchBend: false,
  volume: 0.8,
  lyricOffset: 0,
  downloadLyrics: true,
});
const state = {
  settings: defaultSettings(),
  liked: {},            // id -> track
  likedOrder: [],       // ids, most recent first
  playlists: [],        // {id,name,tracks:[]}
  history: [],          // tracks, most recent first (deduped)
  downloads: [],        // {id,title,artist,filename,path,at}
  queue: [],
  queueIndex: -1,
  queueLabel: '',
  current: null,
  shuffle: false,
  repeat: 'off',        // off | all | one
  viewTracks: [],
  upNextTracks: [],
  search: { q: '', type: 'song' },
  view: { name: 'home', param: null },
  navStack: [],
  navIndex: -1,
  lyrics: { trackId: null, lines: [], plain: null, synced: false },
  sleep: { timeoutId: null, atEnd: false, minutes: 0 },
  fading: false,
  lastErrorAt: 0,
};
try {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) {
    const saved = JSON.parse(raw);
    state.settings = { ...defaultSettings(), ...(saved.settings || {}) };
    state.liked = saved.liked || {};
    state.likedOrder = saved.likedOrder || [];
    state.playlists = saved.playlists || [];
    state.history = saved.history || [];
    state.downloads = saved.downloads || [];
    state.shuffle = !!saved.shuffle;
    state.repeat = saved.repeat || 'off';
    if (Array.isArray(saved.queue) && saved.queue.length) {
      state.queue = saved.queue.filter((t) => t && t.id && !String(t.id).startsWith('local:')).slice(0, 200);
      state.queueIndex = clamp(saved.queueIndex ?? -1, -1, state.queue.length - 1);
      if (state.queueIndex >= 0) state.current = state.queue[state.queueIndex];
      state.restorePos = saved.queuePos || 0;
      state.queueLabel = saved.queueLabel || 'Restored queue';
    }
  }
} catch { /* corrupted storage: start fresh */ }

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        settings: state.settings,
        liked: state.liked, likedOrder: state.likedOrder,
        playlists: state.playlists, history: state.history.slice(0, 100),
        downloads: state.downloads.slice(0, 100),
        shuffle: state.shuffle, repeat: state.repeat,
        queue: state.queue.map(({ localUrl, ...t }) => t),
        queueIndex: state.queueIndex,
        queuePos: Math.floor(audio.currentTime || 0),
        queueLabel: state.queueLabel,
      }));
    } catch { /* storage full/unavailable */ }
  }, 250);
}

/* ───────────────────────── dom refs ───────────────────────── */
const audio = $('#audio');
const viewEl = $('#view');
const player$ = {
  art: $('#pbArt'), title: $('#pbTitle'), artist: $('#pbArtist'), like: $('#pbLike'),
  play: $('#pbPlay'), next: $('#pbNext'), prev: $('#pbPrev'),
  shuffle: $('#pbShuffle'), repeat: $('#pbRepeat'), seek: $('#pbSeek'),
  cur: $('#pbCur'), dur: $('#pbDur'), volume: $('#pbVolume'), mute: $('#pbMute'),
  queue: $('#pbQueue'), lyrics: $('#pbLyrics'), sleep: $('#pbSleep'), expand: $('#pbExpand'),
};
const np$ = {
  root: $('#nowPlaying'), art: $('#npArt'), title: $('#npTitle'), artist: $('#npArtist'),
  album: $('#npAlbum'), bg: $('#npBg'), play: $('#npPlay'), next: $('#npNext'), prev: $('#npPrev'),
  shuffle: $('#npShuffle'), repeat: $('#npRepeat'), seek: $('#npSeek'), cur: $('#npCur'), dur: $('#npDur'),
  like: $('#npLike'), lyrics: $('#npLyrics'), upNext: $('#npUpNext'), speed: $('#npSpeedBtn'), sleep: $('#npSleepBtn'),
  download: $('#npDownload'), radio: $('#npRadio'), queueBtn: $('#npQueueBtn'),
};

async function api(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

/* ───────────────────────── toasts / modals ───────────────────────── */
function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  $('#toastRoot').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 3400);
}
function openModal(html) {
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  back.id = 'modalBackdrop';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  back.addEventListener('click', (e) => { if (e.target === back) closeModal(); });
  $('#modalRoot').appendChild(back);
  const input = back.querySelector('input[type=text]');
  if (input) { input.focus(); input.select(); }
  return back;
}
function closeModal() { $('#modalBackdrop')?.remove(); }
function promptModal({ title, label, placeholder = '', value = '', confirmLabel = 'Create' }) {
  return new Promise((resolve) => {
    const back = openModal(`
      <h2>${esc(title)}</h2><div class="desc">${esc(label)}</div>
      <input type="text" id="promptInput" placeholder="${esc(placeholder)}" value="${esc(value)}">
      <div class="modal-actions">
        <button class="btn ghost" id="promptCancel">Cancel</button>
        <button class="btn" id="promptOk">${esc(confirmLabel)}</button>
      </div>`);
    const done = (v) => { closeModal(); resolve(v); };
    back.querySelector('#promptCancel').onclick = () => done(null);
    back.querySelector('#promptOk').onclick = () => done(back.querySelector('#promptInput').value.trim() || null);
    back.querySelector('#promptInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.dispatchEvent(new Event('change')); });
  });
}
function confirmModal({ title, body, confirmLabel = 'Delete' }) {
  return new Promise((resolve) => {
    const back = openModal(`
      <h2>${esc(title)}</h2><div class="desc">${esc(body)}</div>
      <div class="modal-actions">
        <button class="btn ghost" id="cfCancel">Cancel</button>
        <button class="btn" id="cfOk" style="background:var(--danger)">${esc(confirmLabel)}</button>
      </div>`);
    back.querySelector('#cfCancel').onclick = () => { closeModal(); resolve(false); };
    back.querySelector('#cfOk').onclick = () => { closeModal(); resolve(true); };
  });
}

/* ───────────────────────── themes & dynamic colour ───────────────────────── */
function applyTheme(id) {
  const t = THEMES[id] || THEMES['glass-dark'];
  const root = document.documentElement;
  root.dataset.theme = id === 'pure-black' ? 'pure-black' : (id === 'light' ? 'light' : 'glass-dark');
  for (const [k, v] of Object.entries(t.vars)) root.style.setProperty(k, v);
  state.settings.theme = id;
  save();
}
const accentCache = new Map();
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => clamp(Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt)), 0, 255);
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
function sampleAccent(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 28;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 28, 28);
        const d = ctx.getImageData(0, 0, 28, 28).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 16) {
          const R = d[i], G = d[i + 1], B = d[i + 2];
          const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          if (mx < 40 || mx > 235 || mx - mn < 18) continue; // skip near-black/white/grey
          r += R; g += G; b += B; n++;
        }
        if (!n) return resolve(null);
        const hex = `#${(((r / n) | 0) << 16 | ((g / n) | 0) << 8 | ((b / n) | 0)).toString(16).padStart(6, '0')}`;
        resolve(hex);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
async function applyDynamicColor(track) {
  const t = THEMES[state.settings.theme] || THEMES['glass-dark'];
  if (!state.settings.dynamicColor || !track?.thumbnail) {
    document.documentElement.style.setProperty('--accent', t.vars['--accent']);
    document.documentElement.style.setProperty('--accent2', t.vars['--accent2']);
    return;
  }
  const key = track.id;
  if (!accentCache.has(key)) accentCache.set(key, await sampleAccent(track.thumbnail));
  const hex = accentCache.get(key);
  if (hex && state.current?.id === key) {
    document.documentElement.style.setProperty('--accent', hex);
    document.documentElement.style.setProperty('--accent2', shade(hex, 0.28));
  }
}

/* ───────────────────────── range inputs ───────────────────────── */
function rangeFill(el) {
  if (!el) return;
  const min = parseFloat(el.min || 0), max = parseFloat(el.max || 100), v = parseFloat(el.value || 0);
  el.style.setProperty('--fill', `${clamp(((v - min) / (max - min)) * 100, 0, 100)}%`);
}
function refreshRanges(root = document) { $$('input[type=range]', root).forEach(rangeFill); }

/* ───────────────────────── library helpers ───────────────────────── */
const isLiked = (id) => !!state.liked[id];
function toggleLike(track) {
  if (!track?.id) return;
  if (state.liked[track.id]) {
    delete state.liked[track.id];
    state.likedOrder = state.likedOrder.filter((x) => x !== track.id);
    toast('Removed from Liked songs');
  } else {
    const { localUrl, ...copy } = track;
    state.liked[track.id] = copy;
    state.likedOrder = [track.id, ...state.likedOrder.filter((x) => x !== track.id)];
    toast(`Liked “${track.title}”`);
  }
  save();
  updateLikedCount();
  $$(`[data-like="${track.id}"]`).forEach((b) => b.classList.toggle('liked', isLiked(track.id)));
  if (state.current?.id === track.id) syncLikeButtons();
  if (state.view.name === 'liked') renderLiked();
}
function updateLikedCount() { $('#likedCount').textContent = state.likedOrder.length || ''; }
function addHistory(track) {
  if (!track?.id || String(track.id).startsWith('local:')) return;
  state.history = [track, ...state.history.filter((x) => x.id !== track.id)].slice(0, 100);
  save();
}
function getPlaylist(id) { return state.playlists.find((p) => p.id === id) || null; }
function renderPlaylistList() {
  const box = $('#playlistList');
  box.innerHTML = state.playlists.map((p) => `
    <button class="playlist-item ${state.view.name === 'local-playlist' && state.view.param === p.id ? 'active' : ''}" data-action="open-local-playlist" data-id="${esc(p.id)}">
      ${icon('list', 17)}<span class="pl-name">${esc(p.name)}</span><span class="pl-count">${p.tracks.length}</span>
    </button>`).join('') || '<div style="padding:4px 10px;color:var(--text2);font-size:12.5px">No playlists yet.<br>Create one with + above.</div>';
}
async function createPlaylistFlow() {
  const name = await promptModal({ title: 'New playlist', label: 'Give your playlist a name. It lives only on this device.', placeholder: 'My playlist', confirmLabel: 'Create' });
  if (!name) return;
  const pl = { id: `pl_${Date.now()}`, name, tracks: [] };
  state.playlists.unshift(pl);
  save(); renderPlaylistList();
  toast(`Playlist “${name}” created`);
  setView('local-playlist', pl.id);
}
function playlistPicker(track) {
  const items = state.playlists.map((p) => `
    <button class="modal-list-item" data-pick-playlist="${esc(p.id)}">${icon('list', 18)}<span style="flex:1">${esc(p.name)}</span><span style="color:var(--text2)">${p.tracks.length} songs</span></button>`).join('');
  const back = openModal(`
    <h2>Add to playlist</h2><div class="desc">“${esc(track.title)}” — ${esc(track.artistText || '')}</div>
    ${items || '<div class="desc">No playlists yet — create your first one:</div>'}
    <button class="modal-list-item" id="pickNewPlaylist">${icon('plus', 18)}<span>Create new playlist</span></button>
    <div class="modal-actions"><button class="btn ghost" id="pickCancel">Cancel</button></div>`);
  back.querySelector('#pickCancel').onclick = closeModal;
  $$('[data-pick-playlist]', back).forEach((b) => b.onclick = () => {
    const pl = getPlaylist(b.dataset.pickPlaylist);
    if (!pl.tracks.some((t) => t.id === track.id)) pl.tracks.push(track);
    save(); renderPlaylistList(); closeModal();
    toast(`Added to “${pl.name}”`);
    if (state.view.name === 'local-playlist' && state.view.param === pl.id) renderLocalPlaylist(pl.id);
  });
  back.querySelector('#pickNewPlaylist').onclick = async () => {
    closeModal();
    await createPlaylistFlow();
    const pl = state.playlists[0];
    if (pl && !pl.tracks.some((t) => t.id === track.id)) { pl.tracks.push(track); save(); renderPlaylistList(); }
  };
}

/* ───────────────────────── EQ (WebAudio) ───────────────────────── */
const EQ_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  Vocal: [-2, -1, 1, 3, 4, 3, 1, 0, -1, -2],
  'Treble boost': [0, 0, 0, 0, 0, -1, 1, 3, 5, 6],
  Dance: [4, 3, 1, 2, 3, 2, 1, 2, 3, 4],
  Soft: [-3, -2, -1, 0, 1, 0, -1, -2, -3, -3],
};
let actx = null, eqNodes = [];
function ensureEqGraph() {
  if (actx) { if (actx.state === 'suspended') actx.resume().catch(() => {}); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const src = actx.createMediaElementSource(audio);
    let node = src;
    eqNodes = EQ_FREQS.map((freq, i) => {
      const f = actx.createBiquadFilter();
      f.type = i === 0 ? 'lowshelf' : (i === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking');
      f.frequency.value = freq;
      f.Q.value = 1.1;
      f.gain.value = 0;
      node.connect(f);
      node = f;
      return f;
    });
    node.connect(actx.destination);
    applyEq();
  } catch (e) {
    console.warn('EQ graph unavailable:', e);
    toast('Equalizer could not start in this browser/engine', 'error');
  }
}
function applyEq() {
  if (!actx) return;
  const on = state.settings.eqOn;
  eqNodes.forEach((n, i) => n.gain.setTargetAtTime(on ? (state.settings.eqBands[i] || 0) : 0, actx.currentTime, 0.03));
}

/* ───────────────────────── playback engine ───────────────────────── */
function streamSrc(track, fresh = false) {
  if (track.localUrl) return track.localUrl;
  if (!track.id) return '';
  return `/stream/${track.id}?quality=${encodeURIComponent(state.settings.quality)}${fresh ? '&fresh=1' : ''}`;
}
/* Cold yt-dlp extraction can take several seconds; warm the server-side
   resolver cache ahead of the click (hover, next-in-queue, first result). */
const warmCache = new Set();
function warmStream(track) {
  if (!track?.id || String(track.id).startsWith('local:')) return;
  const key = `${track.id}|${state.settings.quality}`;
  if (warmCache.has(key)) return;
  warmCache.add(key);
  fetch(`/stream/${track.id}?quality=${encodeURIComponent(state.settings.quality)}`, { headers: { Range: 'bytes=0-0' } })
    .then((r) => r.body?.cancel())
    .catch(() => { warmCache.delete(key); });
}
let hoverWarmTimer = null;
document.addEventListener('mouseover', (e) => {
  const row = e.target.closest('.track-row[data-list]');
  if (!row) return;
  const track = listFor(row.dataset.list)[Number(row.dataset.idx)];
  if (!track) return;
  clearTimeout(hoverWarmTimer);
  hoverWarmTimer = setTimeout(() => warmStream(track), 350);
});
async function enrichTrack(track) {
  if (!track?.id) return track;
  const needs = !track.title || track.durationSec == null || track.artistText === undefined;
  if (!needs || String(track.id).startsWith('local:')) return track;
  try {
    const full = await api(`/api/track/${track.id}`);
    return { ...full, ...Object.fromEntries(Object.entries(track).filter(([, v]) => v != null && v !== '')) , title: full.title || track.title, artistText: full.artistText || track.artistText, durationSec: full.durationSec ?? track.durationSec, thumbnail: full.thumbnail || track.thumbnail };
  } catch { return track; }
}
function hasNextNormal() {
  if (state.queueIndex < state.queue.length - 1) return true;
  return state.repeat === 'all' && state.queue.length > 1;
}
async function refillAutomix() {
  const cur = state.queue[state.queueIndex];
  if (!cur?.id || String(cur.id).startsWith('local:')) return null;
  try {
    const { tracks } = await api(`/api/upnext/${cur.id}?automix=1`);
    const seen = new Set(state.queue.map((t) => t.id));
    const fresh = tracks.filter((t) => !seen.has(t.id));
    if (fresh.length) { state.queue.push(...fresh); save(); renderQueue(); }
    return fresh.length ? fresh : tracks;
  } catch { return null; }
}
async function playQueueAt(list, idx, label = '') {
  state.queue = [...list];
  state.queueIndex = idx;
  state.queueLabel = label;
  state.playingFromList = true;
  await loadCurrent(true);
}
async function loadCurrent(autoplay) {
  let track = state.queue[state.queueIndex];
  if (!track) return;
  track = await enrichTrack(track);
  state.queue[state.queueIndex] = track;
  state.current = track;
  state.retried = false;
  audio.src = streamSrc(track);
  audio.playbackRate = state.settings.rate;
  try { audio.preservesPitch = !state.settings.pitchBend; } catch { /* older engines */ }
  if (state.settings.eqOn) ensureEqGraph();
  updatePlayerUI();
  // Warm the resolver cache for the next track so skipping feels instant.
  warmStream(state.queue[state.queueIndex + 1]);
  loadLyrics(track);
  applyDynamicColor(track);
  addHistory(track);
  save(); renderQueue(); markPlayingRows();
  if (state.restorePos && autoplay === false) {
    // restored paused session handles its own seek (see init)
  } else if (autoplay) {
    try { await audio.play(); }
    catch (e) { handlePlayError(e, track); }
  }
}
function handlePlayError(e, track) {
  if (e?.name === 'NotAllowedError') { toast('Playback was blocked — press play to start.'); return; }
  toast(`Couldn’t play “${track?.title || 'track'}”: ${e?.message || 'unknown error'}`, 'error');
}
async function togglePlay() {
  if (!state.current) {
    if (state.queue.length) { await loadCurrent(true); return; }
    if (state.history.length) { await playQueueAt(state.history, 0, 'Recently played'); return; }
    toast('Pick a song first — try Home or Search.');
    return;
  }
  if (audio.paused) {
    if (state.settings.eqOn) ensureEqGraph();
    try { await audio.play(); } catch (e) { handlePlayError(e, state.current); }
  } else audio.pause();
}
async function nextTrack(manual = true) {
  if (!state.queue.length) return;
  state.fading = false;
  if (!manual && state.repeat === 'one') { audio.currentTime = 0; await audio.play().catch(() => {}); return; }
  const atEnd = state.queueIndex >= state.queue.length - 1;
  if (state.shuffle && state.queue.length > 1) {
    let n;
    do { n = Math.floor(Math.random() * state.queue.length); } while (n === state.queueIndex);
    state.queueIndex = n;
  } else if (!atEnd) {
    state.queueIndex++;
  } else if (state.repeat === 'all' && state.queue.length > 1) {
    state.queueIndex = 0;
  } else if (!manual && state.settings.automix) {
    const fresh = await refillAutomix();
    if (fresh?.length) state.queueIndex++;
    else { audio.pause(); return; }
  } else if (manual) {
    state.queueIndex = 0;
    if (state.queue.length === 1) { audio.currentTime = 0; }
  } else { audio.pause(); return; }
  await loadCurrent(true);
}
async function prevTrack() {
  if (!state.queue.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  if (state.queueIndex > 0) state.queueIndex--;
  else if (state.repeat === 'all') state.queueIndex = state.queue.length - 1;
  await loadCurrent(true);
}
function cycleRepeat() {
  state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
  save(); syncTransportButtons();
  toast(`Repeat: ${state.repeat === 'off' ? 'off' : state.repeat === 'all' ? 'all' : 'one song'}`);
}
function toggleShuffle() {
  state.shuffle = !state.shuffle;
  save(); syncTransportButtons();
  toast(state.shuffle ? 'Shuffle on' : 'Shuffle off');
}

/* sleep timer */
function setSleep(minutes) {
  clearTimeout(state.sleep.timeoutId);
  state.sleep = { timeoutId: null, atEnd: minutes === 'end', minutes: minutes === 'end' ? 0 : minutes };
  if (typeof minutes === 'number' && minutes > 0) {
    state.sleep.timeoutId = setTimeout(() => {
      audio.pause();
      toast('Sleep timer finished — playback paused');
      state.sleep = { timeoutId: null, atEnd: false, minutes: 0 };
      syncSleepButtons();
    }, minutes * 60 * 1000);
    toast(`Sleep timer: ${minutes} minute${minutes === 1 ? '' : 's'}`);
  } else if (minutes === 'end') {
    toast('Sleep timer: end of this song');
  } else {
    toast('Sleep timer off');
  }
  syncSleepButtons();
}
function syncSleepButtons() {
  const active = state.sleep.minutes > 0 || state.sleep.atEnd;
  player$.sleep.classList.toggle('active', active);
  np$.sleep.textContent = state.sleep.atEnd ? 'End of song' : state.sleep.minutes ? `${state.sleep.minutes} min` : 'Timer';
  np$.sleep.classList.toggle('active', false);
}

/* ───────────────────────── player UI sync ───────────────────────── */
function syncLikeButtons() {
  const liked = state.current ? isLiked(state.current.id) : false;
  player$.like.classList.toggle('liked', liked);
  np$.like.classList.toggle('liked', liked);
  player$.like.style.color = liked ? 'var(--accent)' : '';
}
function syncTransportButtons() {
  const playing = !audio.paused;
  $$('.play-btn').forEach((b) => { b.innerHTML = icon(playing ? 'pause' : 'play', b.classList.contains('xl') ? 28 : 20); });
  document.body.classList.toggle('paused', !playing);
  player$.shuffle.classList.toggle('active', state.shuffle);
  np$.shuffle.classList.toggle('active', state.shuffle);
  const rep = state.repeat !== 'off';
  player$.repeat.classList.toggle('active', rep);
  np$.repeat.classList.toggle('active', rep);
  player$.repeat.title = `Repeat: ${state.repeat} (R)`;
  np$.repeat.title = `Repeat: ${state.repeat} (R)`;
  syncSleepButtons();
}
function updatePlayerUI() {
  const t = state.current;
  const art = t?.thumbnail || 'icon.svg';
  player$.art.src = art;
  player$.title.textContent = t?.title || 'Nothing playing';
  player$.artist.textContent = t?.artistText || (t ? '' : 'Pick a song to get started');
  np$.art.src = art;
  np$.title.textContent = t?.title || 'Nothing playing';
  np$.artist.textContent = t?.artistText || '';
  np$.album.textContent = t?.album?.name || '';
  np$.bg.style.backgroundImage = t?.thumbnail ? `url("${t.thumbnail}")` : '';
  player$.dur.textContent = fmtTime(t?.durationSec ?? audio.duration);
  np$.dur.textContent = player$.dur.textContent;
  if (t) {
    document.title = `${t.title}${t.artistText ? ' · ' + t.artistText : ''} — LastWave Desktop`;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        artist: t.artistText || 'Unknown artist',
        album: t.album?.name || '',
        artwork: t.thumbnail ? [{ src: t.thumbnail, sizes: '512x512', type: 'image/jpeg' }] : [],
      });
    }
  }
  syncLikeButtons();
  syncTransportButtons();
}
function markPlayingRows() {
  const id = state.current?.id;
  $$('.track-row').forEach((r) => {
    const track = listFor(r.dataset.list)[Number(r.dataset.idx)];
    const isCur = track && id && track.id === id;
    r.classList.toggle('playing', !!isCur);
    const idxCell = r.querySelector('.tr-idx');
    if (idxCell && isCur) idxCell.innerHTML = '<span class="eq-bars"><i></i><i></i><i></i></span>';
    else if (idxCell && idxCell.querySelector('.eq-bars')) idxCell.innerHTML = `<span class="idx-num">${Number(r.dataset.idx) + 1}</span><span class="idx-play">${icon('play', 13)}</span>`;
  });
}
function listFor(name) {
  if (name === 'queue') return state.queue;
  if (name === 'upnext') return state.upNextTracks;
  if (name === 'localpl') return getPlaylist(state.view.param)?.tracks || [];
  return state.viewTracks;
}

/* ───────────────────────── lyrics ───────────────────────── */
const lyricsCache = new Map();
async function loadLyrics(track) {
  const token = (state.lyricsToken = (state.lyricsToken || 0) + 1);
  state.lyrics = { trackId: track?.id, lines: [], plain: null, synced: false };
  renderLyrics();
  if (!track || String(track.id).startsWith('local:')) {
    if (track) np$.lyrics.innerHTML = '<div class="lyric-plain">Lyrics aren’t available for local files.</div>';
    return;
  }
  const key = track.id;
  let data = lyricsCache.get(key);
  if (!data) {
    np$.lyrics.innerHTML = '<div class="lyric-plain">Finding lyrics…</div>';
    try {
      const params = new URLSearchParams({ title: track.title || '', artist: track.artistText || '' });
      if (track.durationSec) params.set('duration', String(track.durationSec));
      data = await api(`/api/lyrics?${params}`);
      lyricsCache.set(key, data);
    } catch {
      data = { lines: [], plain: null, synced: false };
    }
  }
  if (token !== state.lyricsToken) return;
  state.lyrics = { trackId: track.id, lines: data.lines || [], plain: data.plain, synced: !!data.synced };
  renderLyrics();
}
function renderLyrics() {
  const { lines, plain, synced } = state.lyrics;
  $('#lyricOffsetVal').textContent = `${(state.settings.lyricOffset || 0).toFixed(1)}s`;
  if (state.current && state.lyrics.trackId !== state.current.id) return;
  if (lines.length && synced) {
    np$.lyrics.innerHTML = lines.map((l, i) =>
      `<div class="lyric-line" data-action="lyric-seek" data-time="${l.time}" data-idx="${i}">${esc(l.text || '♪')}</div>`).join('');
  } else if (plain) {
    np$.lyrics.innerHTML = `<div class="lyric-plain">${esc(plain)}</div>`;
  } else if (state.current) {
    np$.lyrics.innerHTML = '<div class="lyric-plain">No lyrics found for this song yet.\n\nLyrics come from LRCLIB — try again for popular tracks.</div>';
  }
  updateLyrics(true);
}
function updateLyrics(force = false) {
  if (np$.root.hidden) return;
  const { lines, synced } = state.lyrics;
  if (!lines.length || !synced) return;
  const t = (audio.currentTime || 0) + (state.settings.lyricOffset || 0);
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time != null && lines[i].time <= t) idx = i;
    else break;
  }
  const prev = np$.lyrics.querySelector('.lyric-line.active');
  const prevIdx = prev ? Number(prev.dataset.idx) : -999;
  if (!force && idx === prevIdx) return;
  $$('.lyric-line', np$.lyrics).forEach((el, i) => {
    el.classList.toggle('active', i === idx);
    el.classList.toggle('past', i < idx);
  });
  const active = np$.lyrics.querySelector('.lyric-line.active');
  if (active) active.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function lyricsToLrc(lines) {
  const pad = (v, n) => String(v).padStart(n, '0');
  return lines.filter((l) => l.time != null).map((l) => {
    const m = Math.floor(l.time / 60), s = l.time - m * 60;
    return `[${pad(m, 2)}:${pad(Math.floor(s), 2)}.${pad(Math.floor((s % 1) * 100), 2)}]${l.text}`;
  }).join('\n');
}

/* ───────────────────────── queue drawer ───────────────────────── */
function renderQueue() {
  const list = $('#queueList');
  const sub = $('#queueSub');
  sub.textContent = state.queue.length
    ? `${state.queue.length} song${state.queue.length === 1 ? '' : 's'}${state.queueLabel ? ' · ' + state.queueLabel : ''}`
    : 'Nothing playing yet';
  if (!state.queue.length) {
    list.innerHTML = '<div class="empty" style="padding:36px 16px"><h3>Queue is empty</h3><p>Play any song and it will show up here.<br>Press Q anywhere to toggle this panel.</p></div>';
    return;
  }
  list.innerHTML = state.queue.map((t, i) => `
    <div class="queue-item ${i === state.queueIndex ? 'current' : ''}" draggable="true" data-list="queue" data-idx="${i}" data-action="queue-jump" data-qidx="${i}" title="${esc(t.title)}">
      <img src="${esc(t.thumbnail || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
      <div class="q-texts">
        <div class="q-title">${i === state.queueIndex && !audio.paused ? '<span class="eq-bars"><i></i><i></i><i></i></span> ' : ''}${esc(t.title)}</div>
        <div class="q-artist">${esc(t.artistText || '')}</div>
      </div>
      <button class="icon-btn small q-remove" data-action="queue-remove" data-qidx="${i}" title="Remove" aria-label="Remove from queue">${icon('x', 15)}</button>
    </div>`).join('');
  $('#automixToggle').checked = !!state.settings.automix;
}

/* ───────────────────────── downloads ───────────────────────── */
async function downloadTrack(track) {
  if (!track?.id || String(track.id).startsWith('local:')) { toast('Only online tracks can be downloaded', 'error'); return; }
  toast(`Downloading “${track.title}”…`);
  let lyricsText = null;
  if (state.settings.downloadLyrics) {
    try {
      const d = lyricsCache.get(track.id) || await api(`/api/lyrics?${new URLSearchParams({ title: track.title || '', artist: track.artistText || '', duration: track.durationSec ? String(track.durationSec) : '' })}`);
      if (d?.lines?.length) lyricsText = lyricsToLrc(d.lines);
    } catch { /* lyrics optional */ }
  }
  try {
    if (window.lastwave?.downloadTrack) {
      const res = await window.lastwave.downloadTrack({ videoId: track.id, title: track.title, artist: track.artistText || '', lyricsText });
      if (res?.canceled) return;
      state.downloads.unshift({ id: track.id, title: track.title, artist: track.artistText || '', filename: res?.filename || track.title, path: res?.path || '', at: Date.now() });
      toast(`Saved to ${res?.path || 'your folder'}`);
    } else {
      const a = document.createElement('a');
      a.href = `/download/${track.id}?artist=${encodeURIComponent(track.artistText || '')}`;
      a.download = '';
      document.body.appendChild(a); a.click(); a.remove();
      state.downloads.unshift({ id: track.id, title: track.title, artist: track.artistText || '', filename: `${track.title}${lyricsText ? ' (+ .lrc below)' : ''}`, path: 'Browser downloads folder', at: Date.now() });
      if (lyricsText) {
        const blob = new Blob([lyricsText], { type: 'text/plain' });
        const l = document.createElement('a');
        l.href = URL.createObjectURL(blob);
        l.download = `${track.title} - ${track.artistText || 'Unknown'}.lrc`;
        document.body.appendChild(l); l.click(); l.remove();
        setTimeout(() => URL.revokeObjectURL(l.href), 4000);
      }
      toast('Download started — check your browser downloads');
    }
    save();
    if (state.view.name === 'downloads') renderDownloads();
  } catch (e) {
    toast(`Download failed: ${e.message}`, 'error');
  }
}

/* ───────────────────────── context menu ───────────────────────── */
let ctxTrack = null, ctxList = null, ctxIdx = -1;
function showContextMenu(x, y, track, list, idx) {
  ctxTrack = track; ctxList = list; ctxIdx = idx;
  const menu = $('#ctxMenu');
  const liked = isLiked(track.id);
  const item = (action, ic, label, extra = '') =>
    `<button class="ctx-item" data-action="${action}" ${extra}>${icon(ic, 17)}<span>${label}</span></button>`;
  menu.innerHTML = `
    <div class="ctx-head">${esc(track.title)}${track.artistText ? ' · ' + esc(track.artistText) : ''}</div>
    ${item('ctx-play', 'play', 'Play')}
    ${item('ctx-play-next', 'list', 'Play next')}
    ${item('ctx-add-queue', 'plus', 'Add to queue')}
    ${item('ctx-like', 'heart', liked ? 'Unlike' : 'Like')}
    <div class="ctx-sep"></div>
    ${item('ctx-to-playlist', 'list', 'Add to playlist…')}
    ${item('ctx-radio', 'radio', 'Start radio')}
    ${item('ctx-download', 'download', 'Download')}
    <div class="ctx-sep"></div>
    ${track.artists?.[0]?.id ? item('ctx-open-artist', 'external', 'Go to artist') : ''}
    ${track.album?.id ? item('ctx-open-album', 'external', 'Go to album') : ''}
    ${item('ctx-copy-link', 'link', 'Copy YouTube link')}
    ${list === 'queue' ? item('ctx-remove', 'trash', 'Remove from queue') : ''}
    ${list === 'localpl' ? item('ctx-remove', 'trash', 'Remove from playlist') : ''}
  `;
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = `${clamp(x, 8, innerWidth - r.width - 8)}px`;
  menu.style.top = `${clamp(y, 8, innerHeight - r.height - 8)}px`;
}
function hideContextMenu() { $('#ctxMenu').hidden = true; }

/* ───────────────────────── row / card HTML ───────────────────────── */
function artistLinks(track) {
  if (track.artists?.length) {
    return track.artists.map((a) => a.id
      ? `<button data-action="open-artist" data-id="${esc(a.id)}">${esc(a.name)}</button>`
      : esc(a.name)).join(', ');
  }
  return esc(track.artistText || '');
}
function trackRowHTML(track, idx, list = 'view', { showAlbum = true, draggable = false } = {}) {
  const isCur = state.current && track.id === state.current.id;
  const idxCell = isCur
    ? '<span class="eq-bars"><i></i><i></i><i></i></span>'
    : `<span class="idx-num">${idx + 1}</span><span class="idx-play">${icon('play', 13)}</span>`;
  return `
  <div class="track-row ${isCur ? 'playing' : ''}" data-action="play-row" data-list="${list}" data-idx="${idx}" ${draggable ? 'draggable="true"' : ''} title="${esc(track.title)}">
    <div class="tr-idx">${idxCell}</div>
    <div class="tr-main">
      <img class="tr-thumb" src="${esc(track.thumbnail || 'icon.svg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icon.svg'">
      <div class="tr-texts">
        <div class="tr-title">${esc(track.title)}${track.kind === 'video' ? '<span class="badge video">VIDEO</span>' : ''}</div>
        <div class="tr-artist">${artistLinks(track)}</div>
      </div>
    </div>
    <div class="tr-album tr-album-cell">${showAlbum && track.album?.id ? `<button data-action="open-album" data-id="${esc(track.album.id)}">${esc(track.album.name)}</button>` : (showAlbum ? esc(track.album?.name || '') : '')}</div>
    <div class="tr-dur">${fmtTime(track.durationSec)}</div>
    <button class="like-btn ${isLiked(track.id) ? 'liked' : ''}" data-action="like-row" data-list="${list}" data-idx="${idx}" data-like="${esc(track.id)}" title="Like" aria-label="Like">${icon('heart', 17)}</button>
    <button class="icon-btn small" data-action="track-menu" data-list="${list}" data-idx="${idx}" title="More actions" aria-label="More actions">${icon('more', 18)}</button>
  </div>`;
}
function trackHeadHTML(showAlbum = true) {
  return `<div class="track-head"><div style="text-align:center">#</div><div>Title</div><div class="th-album">${showAlbum ? 'Album' : 'Artist'}</div><div style="text-align:right">Time</div><div></div><div></div></div>`;
}
function cardHTML(item) {
  const kind = item.kind;
  const isArtist = kind === 'artist';
  const openable = ['album', 'playlist', 'artist'].includes(kind);
  return `
  <div class="card" data-action="open-card" data-kind="${esc(kind)}" data-id="${esc(item.id || '')}" data-videoid="${esc(item.videoId || '')}" title="${esc(item.title)}">
    <div class="card-art ${isArtist ? 'round' : ''}">
      <img src="${esc(item.thumbnail || 'icon.svg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icon.svg'">
      <button class="card-play" data-action="card-play" data-kind="${esc(kind)}" data-id="${esc(item.id || '')}" data-videoid="${esc(item.videoId || '')}" data-title="${esc(item.title)}" data-subtitle="${esc(item.subtitle || '')}" data-thumb="${esc(item.thumbnail || '')}" aria-label="Play">${icon('play', 18)}</button>
    </div>
    <div class="card-title">${esc(item.title)}</div>
    <div class="card-sub">${esc(item.subtitle || kind)}</div>
  </div>`;
}
function shelfHTML(section) {
  return `
  <section class="shelf">
    <div class="shelf-head">
      <div class="shelf-title">${esc(section.title || '')}</div>
      <button class="icon-btn small" data-action="shelf-prev" title="Scroll left" aria-label="Scroll left">${icon('chevL', 17)}</button>
      <button class="icon-btn small" data-action="shelf-next" title="Scroll right" aria-label="Scroll right">${icon('chevR', 17)}</button>
    </div>
    <div class="shelf-row">${section.items.map(cardHTML).join('')}</div>
  </section>`;
}
function skeletonRows(n = 6) {
  return Array.from({ length: n }, () => '<div class="skel" style="height:54px;margin:8px 0"></div>').join('');
}
function errorBoxHTML(err, retryAction) {
  return `<div class="error-box"><h3>Couldn’t load this</h3><p>${esc(err?.message || err)}</p>
    <button class="btn ghost small" data-action="${retryAction}">Try again</button></div>`;
}
function emptyHTML(title, body, ic = 'music') {
  return `<div class="empty"><div class="empty-icon">${icon(ic, 44)}</div><h3>${esc(title)}</h3><p>${body}</p></div>`;
}

/* ───────────────────────── views ───────────────────────── */
function setActiveNav() {
  const name = state.view.name;
  $$('#sideNav .nav-item[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === name));
  $$('#playlistList .playlist-item').forEach((b) => b.classList.toggle('active', name === 'local-playlist' && b.dataset.id === state.view.param));
}
function navigate(entry, { push = true } = {}) {
  if (push) {
    state.navStack = state.navStack.slice(0, state.navIndex + 1);
    const cur = state.navStack[state.navIndex];
    if (cur) cur.scrollTop = viewEl.scrollTop;
    const last = state.navStack[state.navIndex];
    if (!last || last.name !== entry.name || last.param !== entry.param) {
      state.navStack.push({ ...entry, scrollTop: 0 });
      state.navIndex = state.navStack.length - 1;
    }
  }
  state.view = entry;
  setActiveNav();
  renderPlaylistList();
  const renderers = {
    home: renderHome, explore: renderExplore, search: renderSearch,
    album: () => renderAlbum(entry.param), artist: () => renderArtist(entry.param),
    playlist: () => renderPlaylist(entry.param), liked: renderLiked,
    history: renderHistory, downloads: renderDownloads,
    eq: renderEQ, settings: renderSettings,
    'local-playlist': () => renderLocalPlaylist(entry.param),
  };
  (renderers[entry.name] || renderHome)();
  requestAnimationFrame(() => { viewEl.scrollTop = entry.scrollTop || 0; syncNavButtons(); });
}
function setView(name, param = null) { navigate({ name, param, scrollTop: 0 }); }
function syncNavButtons() {
  $('#backBtn').style.opacity = state.navIndex > 0 ? '' : '.35';
  $('#fwdBtn').style.opacity = state.navIndex < state.navStack.length - 1 ? '' : '.35';
}
function goBack() {
  if (state.navIndex <= 0) return;
  state.navStack[state.navIndex].scrollTop = viewEl.scrollTop;
  state.navIndex--;
  navigate(state.navStack[state.navIndex], { push: false });
}
function goForward() {
  if (state.navIndex >= state.navStack.length - 1) return;
  state.navStack[state.navIndex].scrollTop = viewEl.scrollTop;
  state.navIndex++;
  navigate(state.navStack[state.navIndex], { push: false });
}

async function renderHome() {
  const h = new Date().getHours();
  const greet = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  viewEl.innerHTML = `
    <div class="hero">
      <h1>${greet}</h1>
      <p>LastWave, rebuilt for the desktop: a sidebar library, wide shelves, a queue panel (Q),
      synced lyrics beside the artwork, EQ, and full keyboard control. Same music, comfortable window.</p>
      <div class="chip-row" style="margin-top:16px">
        <button class="btn" data-action="hero-explore">${icon('compass', 16)} Explore charts</button>
        <button class="btn ghost" data-action="hero-search">${icon('search', 16)} Search anything</button>
        ${state.history.length ? `<button class="btn ghost" data-action="hero-resume">${icon('play', 16)} Resume listening</button>` : ''}
      </div>
    </div>
    <div id="homeRecent"></div>
    <div id="homeBody">${skeletonRows(5)}</div>`;
  // Recently played (instant, from local history)
  if (state.history.length) {
    state.viewTracks = state.history.slice(0, 8);
    $('#homeRecent').innerHTML = `
      <div class="section-title">Jump back in</div>
      ${trackHeadHTML(false)}
      ${state.viewTracks.map((t, i) => trackRowHTML(t, i, 'view', { showAlbum: false })).join('')}`;
  }
  try {
    const data = await api('/api/home');
    if (state.view.name !== 'home') return;
    $('#homeBody').innerHTML = data.sections?.length
      ? data.sections.map(shelfHTML).join('')
      : emptyHTML('Nothing here yet', 'YouTube Music returned an empty home feed. Try Explore instead.', 'compass');
    if (!state.history.length) state.viewTracks = [];
    markPlayingRows();
  } catch (e) {
    if (state.view.name === 'home') $('#homeBody').innerHTML = errorBoxHTML(e, 'retry-home');
  }
}

async function renderExplore() {
  viewEl.innerHTML = `<div class="page-title">Explore</div><div class="page-sub">Charts, new releases and moods from YouTube Music.</div>${skeletonRows(6)}`;
  try {
    const data = await api('/api/explore');
    if (state.view.name !== 'explore') return;
    viewEl.innerHTML = `<div class="page-title">Explore</div><div class="page-sub">Charts, new releases and moods from YouTube Music.</div>` +
      (data.sections?.length ? data.sections.map(shelfHTML).join('') : emptyHTML('Nothing here yet', 'Explore came back empty. Try Home or Search.', 'compass'));
  } catch (e) {
    if (state.view.name === 'explore') viewEl.innerHTML = `<div class="page-title">Explore</div>` + errorBoxHTML(e, 'retry-explore');
  }
}

async function renderSearch() {
  const { q, type } = state.search;
  if (!q) {
    viewEl.innerHTML = `<div class="page-title">Search</div><div class="page-sub">Use the search box above — or press <kbd>Ctrl</kbd> <kbd>K</kbd>.</div>
      ${state.history.length ? '<div class="section-title">Recent plays</div>' + state.history.slice(0, 6).map((t, i) => trackRowHTML(t, i, 'view')).join('') : emptyHTML('Search YouTube Music', 'Songs, albums, artists, playlists and videos — no account or API key needed.', 'search')}`;
    if (state.history.length) state.viewTracks = state.history.slice(0, 6);
    return;
  }
  const tabs = [['song', 'Songs'], ['album', 'Albums'], ['artist', 'Artists'], ['playlist', 'Playlists'], ['video', 'Videos']];
  const head = `
    <div class="page-title" style="font-size:24px">Results for “${esc(q)}”</div>
    <div class="chip-row">${tabs.map(([t, label]) => `<button class="chip ${t === type ? 'active' : ''}" data-action="search-tab" data-type="${t}">${label}</button>`).join('')}</div>
    <div id="searchBody" style="margin-top:14px">${skeletonRows(7)}</div>`;
  viewEl.innerHTML = head;
  try {
    const data = await api(`/api/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`);
    if (state.view.name !== 'search' || state.search.q !== q) return;
    const body = $('#searchBody');
    if (!body) return;
    if (!data.items?.length) {
      body.innerHTML = emptyHTML('No results', `Nothing found for “${esc(q)}” in ${esc(type)}s. Try different words.`, 'search');
      state.viewTracks = [];
      return;
    }
    if (type === 'song' || type === 'video') {
      state.viewTracks = data.items.filter((i) => i.kind === 'track' || i.kind === 'video');
      body.innerHTML = `
        <div style="display:flex;gap:10px;margin-bottom:12px">
          <button class="btn" data-action="play-view">${icon('play', 16)} Play all</button>
          <button class="btn ghost" data-action="shuffle-view">${icon('shuffle', 16)} Shuffle</button>
        </div>
        ${trackHeadHTML(true)}
        ${state.viewTracks.map((t, i) => trackRowHTML(t, i, 'view')).join('')}`;
      warmStream(state.viewTracks[0]);
    } else {
      state.viewTracks = [];
      body.innerHTML = `<div class="card-grid">${data.items.map(cardHTML).join('')}</div>`;
    }
    markPlayingRows();
  } catch (e) {
    const body = $('#searchBody');
    if (body) body.innerHTML = errorBoxHTML(e, 'retry-search');
  }
}

function detailHeadHTML({ art, kindLabel, title, subHTML, desc, round = false, banner = false }) {
  return `
  <div class="detail-head">
    ${art ? `<img class="detail-art ${round ? 'round' : ''} ${banner ? 'banner' : ''}" src="${esc(art)}" alt="">` : ''}
    <div style="flex:1;min-width:260px">
      <div class="detail-kind">${esc(kindLabel)}</div>
      <div class="detail-title">${esc(title)}</div>
      <div class="detail-sub">${subHTML || ''}</div>
      ${desc ? `<div class="detail-sub" style="margin-top:8px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(desc)}</div>` : ''}
    </div>
  </div>`;
}

async function renderAlbum(id) {
  viewEl.innerHTML = skeletonRows(8);
  try {
    const a = await api(`/api/album/${encodeURIComponent(id)}`);
    if (state.view.name !== 'album') return;
    state.viewTracks = a.tracks;
    const total = a.tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
    viewEl.innerHTML = `
      ${detailHeadHTML({
        art: a.thumbnail, kindLabel: `Album${a.year ? ' · ' + a.year : ''}`, title: a.title,
        subHTML: `${esc(a.artistText || '')}${a.tracks.length ? ` · ${a.tracks.length} songs, ${fmtTime(total)}` : ''}`,
        desc: a.description }) }
      <div class="detail-actions">
        <button class="big-play" data-action="play-view" title="Play" aria-label="Play album">${icon('play', 24)}</button>
        <button class="btn ghost" data-action="shuffle-view">${icon('shuffle', 16)} Shuffle</button>
        <button class="btn ghost" data-action="album-radio">${icon('radio', 16)} Radio</button>
        <a class="btn ghost" href="${esc(a.url || '')}" target="_blank" rel="noreferrer">${icon('external', 15)} YouTube Music</a>
      </div>
      ${trackHeadHTML(false)}
      ${a.tracks.map((t, i) => trackRowHTML(t, i, 'view', { showAlbum: false })).join('')}
      ${(a.sections || []).map(shelfHTML).join('')}`;
    markPlayingRows();
  } catch (e) {
    if (state.view.name === 'album') viewEl.innerHTML = errorBoxHTML(e, 'retry-view');
  }
}

async function renderArtist(id) {
  viewEl.innerHTML = skeletonRows(8);
  try {
    const a = await api(`/api/artist/${encodeURIComponent(id)}`);
    if (state.view.name !== 'artist') return;
    state.viewTracks = a.topSongs || [];
    viewEl.innerHTML = `
      ${detailHeadHTML({
        art: a.thumbnail, kindLabel: 'Artist', title: a.name, desc: a.description, banner: !!(a.thumbnail && a.thumbnail.includes('w1080')) })}
      <div class="detail-actions">
        <button class="big-play" data-action="play-view" title="Play top songs" aria-label="Play">${icon('play', 24)}</button>
        <button class="btn ghost" data-action="artist-radio">${icon('radio', 16)} Artist radio</button>
      </div>
      ${a.topSongs?.length ? '<div class="section-title">Top songs</div>' + trackHeadHTML(true) + a.topSongs.map((t, i) => trackRowHTML(t, i, 'view')).join('') : ''}
      ${(a.sections || []).filter((s) => !/top songs/i.test(s.title)).map(shelfHTML).join('')}`;
    markPlayingRows();
  } catch (e) {
    if (state.view.name === 'artist') viewEl.innerHTML = errorBoxHTML(e, 'retry-view');
  }
}

async function renderPlaylist(id) {
  viewEl.innerHTML = skeletonRows(8);
  try {
    const p = await api(`/api/playlist/${encodeURIComponent(id)}`);
    if (state.view.name !== 'playlist') return;
    state.viewTracks = p.tracks;
    const total = p.tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
    viewEl.innerHTML = `
      ${detailHeadHTML({
        art: p.thumbnail, kindLabel: p.subtitle || 'Playlist', title: p.title,
        subHTML: `${p.tracks.length} songs · ${fmtTime(total)}`, desc: p.description })}
      <div class="detail-actions">
        <button class="big-play" data-action="play-view" title="Play playlist" aria-label="Play playlist">${icon('play', 24)}</button>
        <button class="btn ghost" data-action="shuffle-view">${icon('shuffle', 16)} Shuffle</button>
      </div>
      ${trackHeadHTML(true)}
      ${p.tracks.map((t, i) => trackRowHTML(t, i, 'view')).join('')}
      ${(p.sections || []).map(shelfHTML).join('')}`;
    markPlayingRows();
  } catch (e) {
    if (state.view.name === 'playlist') viewEl.innerHTML = errorBoxHTML(e, 'retry-view');
  }
}

function renderLiked() {
  const tracks = state.likedOrder.map((id) => state.liked[id]).filter(Boolean);
  state.viewTracks = tracks;
  viewEl.innerHTML = `
    <div class="page-title">Liked songs</div>
    <div class="page-sub">${tracks.length} song${tracks.length === 1 ? '' : 's'} · saved on this device</div>
    ${tracks.length ? `
      <div class="detail-actions">
        <button class="big-play" data-action="play-view" title="Play all" aria-label="Play all">${icon('play', 24)}</button>
        <button class="btn ghost" data-action="shuffle-view">${icon('shuffle', 16)} Shuffle</button>
      </div>
      ${trackHeadHTML(true)}
      ${tracks.map((t, i) => trackRowHTML(t, i, 'view')).join('')}`
    : emptyHTML('No liked songs yet', 'Tap the heart on any song and it will live here — even offline in your history.', 'heart')}`;
  markPlayingRows();
}

async function renderLocalPlaylist(id) {
  const pl = getPlaylist(id);
  if (!pl) { setView('home'); return; }
  state.viewTracks = pl.tracks;
  const total = pl.tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
  viewEl.innerHTML = `
    <div class="detail-head">
      <div class="detail-art" style="display:grid;place-items:center;background:linear-gradient(140deg,var(--accent),var(--accent2));color:#fff">${icon('list', 64)}</div>
      <div style="flex:1;min-width:240px">
        <div class="detail-kind">Playlist</div>
        <div class="detail-title">${esc(pl.name)}</div>
        <div class="detail-sub">${pl.tracks.length} songs${pl.tracks.length ? ' · ' + fmtTime(total) : ''}</div>
        <div class="detail-actions">
          <button class="big-play" data-action="play-view" title="Play" aria-label="Play playlist">${icon('play', 24)}</button>
          <button class="btn ghost" data-action="shuffle-view">${icon('shuffle', 16)} Shuffle</button>
          <button class="btn ghost" data-action="rename-playlist" data-id="${esc(pl.id)}">Rename</button>
          <button class="btn ghost danger-text" data-action="delete-playlist" data-id="${esc(pl.id)}">Delete</button>
        </div>
      </div>
    </div>
    ${pl.tracks.length ? trackHeadHTML(true) + pl.tracks.map((t, i) => trackRowHTML(t, i, 'localpl', { draggable: true })).join('') + '<p style="color:var(--text2);margin-top:10px">Drag rows to reorder. Right-click a song to remove it.</p>'
      : emptyHTML('This playlist is empty', 'Right-click any song anywhere and choose “Add to playlist…”.', 'list')}`;
  markPlayingRows();
}

function renderHistory() {
  state.viewTracks = state.history;
  viewEl.innerHTML = `
    <div class="page-title">History</div>
    <div class="page-sub">Everything you’ve played in this app, most recent first.</div>
    ${state.history.length ? `
      <div class="detail-actions">
        <button class="big-play" data-action="play-view" title="Play" aria-label="Play">${icon('play', 24)}</button>
        <button class="btn ghost danger-text" data-action="clear-history">Clear history</button>
      </div>
      ${trackHeadHTML(true)}
      ${state.history.map((t, i) => trackRowHTML(t, i, 'view')).join('')}`
    : emptyHTML('No history yet', 'Songs you play will appear here.', 'history')}`;
  markPlayingRows();
}

function renderDownloads() {
  viewEl.innerHTML = `
    <div class="page-title">Downloads</div>
    <div class="page-sub">Tracks you saved from this app. Files land in the folder you chose${window.lastwave ? '' : ' (your browser’s downloads folder in web mode)'}.</div>
    ${state.downloads.length ? state.downloads.map((d) => `
      <div class="track-row" style="cursor:default">
        <div class="tr-idx">${icon('download', 16)}</div>
        <div class="tr-main"><div class="tr-texts">
          <div class="tr-title">${esc(d.title)}</div>
          <div class="tr-artist">${esc(d.artist || '')} · ${esc(d.filename || '')}</div>
        </div></div>
        <div class="tr-album" title="${esc(d.path || '')}">${esc(d.path || '')}</div>
        <div class="tr-dur">${new Date(d.at).toLocaleDateString()}</div>
        <div></div>
        <button class="icon-btn small" data-action="play-download" data-id="${esc(d.id)}" title="Stream again" aria-label="Stream again">${icon('play', 15)}</button>
      </div>`).join('') + `<div style="margin-top:14px"><button class="btn ghost small danger-text" data-action="clear-downloads">Clear download list</button></div>`
    : emptyHTML('No downloads yet', 'Right-click any song → Download. A synced <b>.lrc</b> lyrics file is saved alongside when available.', 'download')}`;
}

function freqLabel(f) { return f >= 1000 ? `${f / 1000}K` : `${f}`; }

function renderEQ() {
  const s = state.settings;
  viewEl.innerHTML = `
    <div class="page-title">EQ &amp; Audio</div>
    <div class="page-sub">A 10-band equalizer (the Android app ships 15-band parametric + AutoEQ), crossfade, Automix and tempo — tuned for a desktop setup.</div>
    <div class="settings-grid" style="grid-template-columns:1fr">
      <div class="panel-card">
        <h3>Equalizer</h3>
        <div class="desc">${s.eqOn ? 'On — shaping live audio.' : 'Off — flat. Enable it and the curve applies instantly to whatever is playing.'}</div>
        <div class="field-row">
          <span><span class="flabel">Enable EQ</span><br><span class="fsub">WebAudio · works because streams are proxied locally (same-origin)</span></span>
          <label class="switch"><input type="checkbox" id="eqEnable" ${s.eqOn ? 'checked' : ''}><span class="track"></span></label>
        </div>
        <div class="chip-row" id="eqPresets">
          ${Object.keys(EQ_PRESETS).map((p) => `<button class="chip ${s.eqPreset === p ? 'active' : ''}" data-action="eq-preset" data-preset="${esc(p)}">${esc(p)}</button>`).join('')}
        </div>
        <div class="eq-bands" id="eqBands">
          ${EQ_FREQS.map((f, i) => `
            <div class="eq-band">
              <span class="freq">${freqLabel(f)} Hz</span>
              <input type="range" min="-12" max="12" step="0.5" value="${s.eqBands[i]}" data-eq-band="${i}" ${s.eqOn ? '' : 'disabled'} aria-label="${freqLabel(f)} hertz band">
              <span class="db" data-eq-val="${i}">${(s.eqBands[i] > 0 ? '+' : '') + Number(s.eqBands[i]).toFixed(1)} dB</span>
            </div>`).join('')}
        </div>
        <p class="desc" style="margin-top:12px">Tip: move any slider and the preset becomes “Custom”. Headphone profiles from AutoEQ aren’t bundled in this recreation — presets cover the common shapes.</p>
      </div>
      <div class="panel-card">
        <h3>Playback</h3>
        <div class="field-row">
          <span><span class="flabel">Crossfade</span><br><span class="fsub">Fade the ending of a song into the next</span></span>
          <span style="display:flex;align-items:center;gap:10px">
            <input type="range" id="crossfadeRange" min="0" max="12" step="1" value="${s.crossfade}" style="width:130px" aria-label="Crossfade seconds">
            <b id="crossfadeVal">${s.crossfade}s</b>
          </span>
        </div>
        <div class="field-row">
          <span><span class="flabel">Automix</span><br><span class="fsub">When the queue ends, keep playing similar songs</span></span>
          <label class="switch"><input type="checkbox" id="automixSetting" ${s.automix ? 'checked' : ''}><span class="track"></span></label>
        </div>
        <div class="field-row">
          <span><span class="flabel">Tempo</span><br><span class="fsub">Playback speed (pitch follows by default; toggle below to keep pitch)</span></span>
          <span style="display:flex;align-items:center;gap:10px">
            <input type="range" id="rateRange" min="0.5" max="2" step="0.05" value="${s.rate}" style="width:130px" aria-label="Playback speed">
            <b id="rateVal">${Number(s.rate).toFixed(2).replace(/0$/, '')}×</b>
          </span>
        </div>
        <div class="field-row">
          <span><span class="flabel">Preserve pitch at other speeds</span></span>
          <label class="switch"><input type="checkbox" id="pitchSetting" ${s.pitchBend ? 'checked' : ''}><span class="track"></span></label>
        </div>
        <div class="field-row">
          <span><span class="flabel">Sleep timer</span><br><span class="fsub" id="sleepState">${state.sleep.minutes ? state.sleep.minutes + ' minutes set' : state.sleep.atEnd ? 'End of song' : 'Off'}</span></span>
          <button class="btn ghost small" data-action="open-sleep">${icon('moon', 15)} Set timer</button>
        </div>
      </div>
    </div>`;
  refreshRanges(viewEl);
  $('#eqEnable').addEventListener('change', (e) => {
    state.settings.eqOn = e.target.checked;
    save();
    if (state.settings.eqOn) ensureEqGraph();
    applyEq();
    renderEQ();
    toast(state.settings.eqOn ? 'EQ on' : 'EQ off (flat)');
  });
  $$('#eqBands input[type=range]').forEach((input) => {
    input.addEventListener('input', () => {
      const i = Number(input.dataset.eqBand);
      state.settings.eqBands[i] = parseFloat(input.value);
      state.settings.eqPreset = 'Custom';
      const val = $(`[data-eq-val="${i}"]`);
      if (val) val.textContent = `${input.value > 0 ? '+' : ''}${parseFloat(input.value).toFixed(1)} dB`;
      $$('#eqPresets .chip').forEach((c) => c.classList.remove('active'));
      rangeFill(input);
      applyEq();
      save();
    });
  });
  $('#crossfadeRange').addEventListener('input', (e) => {
    state.settings.crossfade = parseInt(e.target.value, 10);
    $('#crossfadeVal').textContent = `${state.settings.crossfade}s`;
    rangeFill(e.target); save();
  });
  $('#automixSetting').addEventListener('change', (e) => {
    state.settings.automix = e.target.checked;
    $('#automixToggle').checked = e.target.checked;
    save();
    toast(e.target.checked ? 'Automix on — queue will refill with similar songs' : 'Automix off');
  });
  $('#rateRange').addEventListener('input', (e) => {
    state.settings.rate = parseFloat(e.target.value);
    audio.playbackRate = state.settings.rate;
    $('#rateVal').textContent = `${state.settings.rate.toFixed(2).replace(/0$/, '')}×`;
    np$.speed.textContent = `${state.settings.rate.toFixed(2).replace(/0$/, '')}×`;
    rangeFill(e.target); save();
  });
  $('#pitchSetting').addEventListener('change', (e) => {
    state.settings.pitchBend = e.target.checked;
    try { audio.preservesPitch = !state.settings.pitchBend; } catch { /* noop */ }
    save();
  });
}

function renderSettings() {
  const s = state.settings;
  const themeList = Object.entries(THEMES).map(([id, t]) => `
    <button class="swatch ${s.theme === id ? 'active' : ''}" data-action="set-theme" data-theme="${id}">
      <span class="sw" style="display:block;background:linear-gradient(135deg,${t.sw[0]},${t.sw[1]})"></span><span>${esc(t.name)}</span>
    </button>`).join('');
  viewEl.innerHTML = `
    <div class="page-title">Settings</div>
    <div class="page-sub">Everything is stored locally on this device — no account, no tracking.</div>
    <div class="settings-grid">
      <div class="panel-card">
        <h3>Appearance</h3>
        <div class="desc">Material-you palettes from the Android app, plus dynamic colour from the artwork.</div>
        <div class="theme-swatches">${themeList}</div>
        <div class="field-row" style="margin-top:10px">
          <span><span class="flabel">Dynamic colour from artwork</span><br><span class="fsub">Accent follows the current song’s cover</span></span>
          <label class="switch"><input type="checkbox" id="dynColorSetting" ${s.dynamicColor ? 'checked' : ''}><span class="track"></span></label>
        </div>
      </div>
      <div class="panel-card">
        <h3>Streaming &amp; downloads</h3>
        <div class="desc">Audio is resolved locally with yt-dlp and proxied through the app.</div>
        <div class="field-row">
          <span><span class="flabel">Audio quality</span><br><span class="fsub">Higher = larger downloads</span></span>
          <select class="select" id="qualitySetting">
            <option value="high" ${s.quality === 'high' ? 'selected' : ''}>Best available</option>
            <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Balanced (~128 kbps)</option>
            <option value="low" ${s.quality === 'low' ? 'selected' : ''}>Data saver (~64 kbps)</option>
          </select>
        </div>
        <div class="field-row">
          <span><span class="flabel">Save synced lyrics (.lrc)</span><br><span class="fsub">Alongside every download, from LRCLIB</span></span>
          <label class="switch"><input type="checkbox" id="dlLyricsSetting" ${s.downloadLyrics ? 'checked' : ''}><span class="track"></span></label>
        </div>
        <div class="field-row">
          <span><span class="flabel">Keyboard shortcuts</span></span>
          <button class="btn ghost small" data-action="open-shortcuts">${icon('keyboard', 15)} View all</button>
        </div>
      </div>
      <div class="panel-card">
        <h3>Your data</h3>
        <div class="desc">Liked songs, playlists, history and the queue live in this browser/app profile.</div>
        <div class="field-row"><span class="flabel">Clear listening history</span><button class="btn ghost small" data-action="clear-history">Clear</button></div>
        <div class="field-row"><span class="flabel">Clear download records</span><button class="btn ghost small" data-action="clear-downloads">Clear</button></div>
        <div class="field-row"><span class="flabel">Reset all settings</span><button class="btn ghost small danger-text" data-action="reset-settings">Reset</button></div>
      </div>
      <div class="panel-card">
        <h3>About this recreation</h3>
        <div class="desc" style="line-height:1.65">
          An independent desktop recreation of <b>LastWave</b> (Android) by Clash-Projects —
          written from scratch for a comfortable desktop window. Not affiliated with Google,
          YouTube, Spotify or the LastWave team. Metadata via the public YouTube Music
          InnerTube API (youtubei.js), streams via yt-dlp, lyrics via LRCLIB.
          Android-only features (USB bit-perfect DAC, Android Auto, widgets, Spotify/Canvas
          sync accounts) don’t apply on desktop and aren’t included; an official Tauri
          desktop build also exists upstream.
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn ghost small" href="https://github.com/Clash-Projects/LastWave-Native" target="_blank" rel="noreferrer">${icon('external', 14)} Android app</a>
          <a class="btn ghost small" href="https://github.com/Clash-Projects/LastWave-Desktop" target="_blank" rel="noreferrer">${icon('external', 14)} Official desktop</a>
        </div>
      </div>
    </div>`;
  $('#dynColorSetting').addEventListener('change', (e) => {
    state.settings.dynamicColor = e.target.checked;
    save(); applyDynamicColor(state.current);
  });
  $('#qualitySetting').addEventListener('change', (e) => {
    state.settings.quality = e.target.value;
    save();
    toast('Quality applies to the next song you play');
    if (state.current && !String(state.current.id).startsWith('local:')) {
      const pos = audio.currentTime;
      audio.src = streamSrc(state.current, true);
      audio.currentTime = pos;
      if (!audio.paused) audio.play().catch(() => {});
    }
  });
  $('#dlLyricsSetting').addEventListener('change', (e) => { state.settings.downloadLyrics = e.target.checked; save(); });
}

/* ───────────────────────── now-playing overlay ───────────────────────── */
function toggleNowPlaying(force) {
  const show = force !== undefined ? force : np$.root.hidden;
  np$.root.hidden = !show;
  if (show) { updateLyrics(true); renderUpNext(); }
  else viewEl.focus({ preventScroll: true });
}
function renderUpNext() {
  const upcoming = state.queue.slice(state.queueIndex + 1);
  state.upNextTracks = upcoming;
  np$.upNext.innerHTML = upcoming.length
    ? upcoming.map((t, i) => trackRowHTML(t, i, 'upnext', { showAlbum: false })).join('')
    : '<div class="empty" style="padding:30px 10px"><h3>Nothing up next</h3><p>Play a playlist or start a radio and songs queue up here.</p></div>';
  if (!state.settings.automix) {
    np$.upNext.innerHTML += `<div style="padding:12px 16px"><button class="btn ghost small" data-action="radio-current">${icon('radio', 15)} Start radio from this song</button></div>`;
  }
  markPlayingRows();
}

/* ───────────────────────── sleep & speed menus ───────────────────────── */
function sleepModal() {
  const opts = [[0, 'Off'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], ['end', 'End of this song']];
  const back = openModal(`
    <h2>Sleep timer</h2><div class="desc">Pause playback automatically. Handy for falling asleep to a playlist.</div>
    ${opts.map(([v, label]) => `
      <button class="modal-list-item" data-sleep="${v}">
        ${icon('moon', 17)}<span style="flex:1">${label}</span>
        ${((v === 'end' && state.sleep.atEnd) || (typeof v === 'number' && state.sleep.minutes === v)) ? icon('check', 17) : ''}
      </button>`).join('')}
    <div class="modal-actions"><button class="btn ghost" id="sleepCancel">Cancel</button></div>`);
  back.querySelector('#sleepCancel').onclick = closeModal;
  $$('[data-sleep]', back).forEach((b) => b.onclick = () => {
    const v = b.dataset.sleep === 'end' ? 'end' : parseInt(b.dataset.sleep, 10);
    setSleep(v);
    closeModal();
    if (state.view.name === 'eq') renderEQ();
  });
}
function speedModal() {
  const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const back = openModal(`
    <h2>Playback speed</h2><div class="desc">Tempo applies instantly. Pitch bends with tempo unless you turn on “preserve pitch” in EQ &amp; Audio.</div>
    <div class="speed-pop">
      ${speeds.map((v) => `<button class="chip ${state.settings.rate === v ? 'active' : ''}" data-speed="${v}">${v}×</button>`).join('')}
    </div>
    <div class="modal-actions"><button class="btn ghost" id="speedCancel">Close</button></div>`);
  back.querySelector('#speedCancel').onclick = closeModal;
  $$('[data-speed]', back).forEach((b) => b.onclick = () => {
    state.settings.rate = parseFloat(b.dataset.speed);
    audio.playbackRate = state.settings.rate;
    np$.speed.textContent = `${state.settings.rate}×`;
    save(); closeModal();
    if (state.view.name === 'eq') renderEQ();
  });
}
function shortcutsModal() {
  const rows = [
    ['Space / K', 'Play or pause'], ['N / P', 'Next / previous song'],
    ['← / →', 'Seek −10s / +10s'], ['↑ / ↓', 'Volume up / down'],
    ['M', 'Mute'], ['S', 'Shuffle'], ['R', 'Repeat (off → all → one)'],
    ['Ctrl+K or /', 'Focus search'], ['Q', 'Toggle queue panel'],
    ['L', 'Lyrics / now playing'], ['F', 'Expanded player'],
    ['Esc', 'Close panels and menus'],
  ];
  openModal(`
    <h2>Keyboard shortcuts</h2><div class="desc">Full control without touching the mouse. Media keys on your keyboard also work.</div>
    <div class="kbd-grid">${rows.map(([k, d]) => `<span class="kdesc">${d}</span><span><kbd>${esc(k)}</kbd></span>`).join('')}</div>
    <div class="modal-actions"><button class="btn" id="scOk">Done</button></div>`);
  $('#scOk').onclick = closeModal;
}

/* ───────────────────────── actions (delegation) ───────────────────────── */
async function startRadioFrom(track) {
  if (!track?.id) return;
  state.queue = [track];
  state.queueIndex = 0;
  state.queueLabel = 'Radio';
  await loadCurrent(true);
  const fresh = await refillAutomix();
  toast(fresh ? `Radio started — ${state.queue.length} songs queued` : 'Radio started for this song');
  renderQueue();
}
async function playCard(item, { shuffle = false } = {}) {
  const kind = item.kind;
  if (kind === 'song' || kind === 'video') {
    const vid = item.videoId || item.id;
    const track = { kind: kind === 'video' ? 'video' : 'track', id: vid, title: item.title, artistText: item.subtitle || '', artists: [], album: null, durationSec: null, thumbnail: item.thumbnail || '' };
    await playQueueAt([track], 0, 'Single');
    // Build a radio around it in the background when Automix is on.
    if (state.settings.automix) refillAutomix();
    return;
  }
  if (kind === 'album') {
    const a = await api(`/api/album/${encodeURIComponent(item.id)}`);
    if (!a.tracks.length) throw new Error('This album has no playable tracks');
    await playQueueAt(a.tracks, shuffle ? Math.floor(Math.random() * a.tracks.length) : 0, a.title);
    return;
  }
  if (kind === 'playlist') {
    const p = await api(`/api/playlist/${encodeURIComponent(item.id)}`);
    if (!p.tracks.length) throw new Error('This playlist has no playable tracks');
    await playQueueAt(p.tracks, shuffle ? Math.floor(Math.random() * p.tracks.length) : 0, p.title);
    return;
  }
  if (kind === 'artist') {
    const a = await api(`/api/artist/${encodeURIComponent(item.id)}`);
    if (!a.topSongs?.length) throw new Error('No top songs found for this artist');
    await playQueueAt(a.topSongs, 0, `${a.name} — Top songs`);
  }
}

document.addEventListener('click', async (e) => {
  const ctxBtn = e.target.closest('#ctxMenu [data-action]');
  if (!e.target.closest('#ctxMenu')) hideContextMenu();
  const el = e.target.closest('[data-action]');
  const suggestItem = e.target.closest('.suggest-item');
  if (suggestItem) {
    doSearch(suggestItem.dataset.q);
    return;
  }
  if (!el) return;
  const action = el.dataset.action;
  const list = listFor(el.dataset.list || 'view');
  const idx = Number(el.dataset.idx ?? -1);
  const rowTrack = idx >= 0 ? list[idx] : null;
  try {
    switch (action) {
      case 'play-row': {
        if (e.target.closest('button')) return; // like/menu buttons have own actions
        const l = listFor(el.dataset.list || 'view');
        const t = l[idx];
        if (!t) return;
        if (el.dataset.list === 'queue') { state.queueIndex = idx; await loadCurrent(true); }
        else if (el.dataset.list === 'upnext') { state.queueIndex = state.queueIndex + 1 + idx; await loadCurrent(true); }
        else if (el.dataset.list === 'localpl') {
          const pl = getPlaylist(state.view.param);
          await playQueueAt(pl.tracks, idx, pl.name);
        } else await playQueueAt(l, idx, state.view.name === 'search' ? `Search: ${state.search.q}` : '');
        break;
      }
      case 'queue-jump':
        if (e.target.closest('button')) return;
        state.queueIndex = Number(el.dataset.qidx);
        await loadCurrent(true);
        break;
      case 'queue-remove': {
        const qi = Number(el.dataset.qidx);
        const [removed] = state.queue.splice(qi, 1);
        if (qi < state.queueIndex) state.queueIndex--;
        else if (qi === state.queueIndex) {
          if (state.queue.length) { state.queueIndex = clamp(state.queueIndex, 0, state.queue.length - 1); await loadCurrent(true); }
          else { audio.pause(); audio.src = ''; state.current = null; state.queueIndex = -1; updatePlayerUI(); }
        }
        void removed;
        save(); renderQueue();
        break;
      }
      case 'like-row': {
        const t = listFor(el.dataset.list || 'view')[idx];
        if (t) toggleLike(t);
        break;
      }
      case 'track-menu': {
        const t = listFor(el.dataset.list || 'view')[idx];
        if (t) showContextMenu(e.clientX, e.clientY, t, el.dataset.list || 'view', idx);
        break;
      }
      case 'open-artist': setView('artist', el.dataset.id); break;
      case 'open-album': setView('album', el.dataset.id); break;
      case 'open-card': {
        if (e.target.closest('.card-play')) return;
        const kind = el.dataset.kind;
        if (kind === 'album') setView('album', el.dataset.id);
        else if (kind === 'artist') setView('artist', el.dataset.id);
        else if (kind === 'playlist') setView('playlist', el.dataset.id);
        else if (kind === 'song' || kind === 'video') {
          await playCard({ kind, id: el.dataset.id, videoId: el.dataset.videoid });
        }
        break;
      }
      case 'card-play': {
        e.stopPropagation();
        await playCard({ kind: el.dataset.kind, id: el.dataset.id, videoId: el.dataset.videoid, title: el.dataset.title, subtitle: el.dataset.subtitle, thumbnail: el.dataset.thumb });
        break;
      }
      case 'shelf-prev': case 'shelf-next': {
        const row = el.closest('.shelf')?.querySelector('.shelf-row');
        if (row) row.scrollBy({ left: (action === 'shelf-next' ? 1 : -1) * row.clientWidth * 0.85, behavior: 'smooth' });
        break;
      }
      case 'play-view':
        if (state.viewTracks.length) await playQueueAt(state.viewTracks, 0, state.view.name === 'search' ? `Search: ${state.search.q}` : '');
        break;
      case 'shuffle-view':
        if (state.viewTracks.length) {
          state.shuffle = true; syncTransportButtons();
          await playQueueAt(state.viewTracks, Math.floor(Math.random() * state.viewTracks.length), 'Shuffle');
        }
        break;
      case 'album-radio': case 'artist-radio':
        if (state.viewTracks[0]) await startRadioFrom(state.viewTracks[0]);
        break;
      case 'radio-current':
        if (state.current) await startRadioFrom(state.current);
        break;
      case 'search-tab':
        state.search.type = el.dataset.type;
        renderSearch();
        break;
      case 'hero-explore': setView('explore'); break;
      case 'hero-search': focusSearch(); break;
      case 'hero-resume':
        if (state.history.length) await playQueueAt(state.history, 0, 'Recently played');
        break;
      case 'retry-home': renderHome(); break;
      case 'retry-explore': renderExplore(); break;
      case 'retry-search': renderSearch(); break;
      case 'retry-view': navigate(state.view, { push: false }); break;
      case 'open-local-playlist': setView('local-playlist', el.dataset.id); break;
      case 'rename-playlist': {
        const pl = getPlaylist(el.dataset.id);
        const name = await promptModal({ title: 'Rename playlist', label: 'New name for this playlist.', value: pl.name, confirmLabel: 'Rename' });
        if (name) { pl.name = name; save(); renderPlaylistList(); renderLocalPlaylist(pl.id); }
        break;
      }
      case 'delete-playlist': {
        const pl = getPlaylist(el.dataset.id);
        if (await confirmModal({ title: 'Delete playlist?', body: `“${pl.name}” and its ${pl.tracks.length} saved songs will be removed from this device.`, confirmLabel: 'Delete' })) {
          state.playlists = state.playlists.filter((p) => p.id !== pl.id);
          save(); renderPlaylistList(); setView('home');
          toast('Playlist deleted');
        }
        break;
      }
      case 'clear-history':
        if (await confirmModal({ title: 'Clear history?', body: 'Your listening history on this device will be erased.', confirmLabel: 'Clear' })) {
          state.history = []; save();
          if (state.view.name === 'history') renderHistory();
          toast('History cleared');
        }
        break;
      case 'clear-downloads':
        state.downloads = []; save();
        if (state.view.name === 'downloads') renderDownloads();
        toast('Download list cleared');
        break;
      case 'reset-settings':
        if (await confirmModal({ title: 'Reset settings?', body: 'Theme, quality, EQ and playback settings return to defaults. Your library stays.', confirmLabel: 'Reset' })) {
          state.settings = defaultSettings();
          applyTheme(state.settings.theme);
          audio.playbackRate = 1;
          save();
          renderSettings();
          toast('Settings reset');
        }
        break;
      case 'play-download': {
        const t = state.liked[el.dataset.id] || state.history.find((x) => x.id === el.dataset.id) || { id: el.dataset.id, title: 'Track', artistText: '', artists: [], album: null, durationSec: null, thumbnail: '' };
        await playQueueAt([t], 0, 'Downloads');
        break;
      }
      case 'set-theme':
        applyTheme(el.dataset.theme);
        renderSettings();
        applyDynamicColor(state.current);
        break;
      case 'eq-preset': {
        const p = el.dataset.preset;
        state.settings.eqPreset = p;
        if (EQ_PRESETS[p]) state.settings.eqBands = [...EQ_PRESETS[p]];
        save(); applyEq(); renderEQ();
        break;
      }
      case 'open-sleep': sleepModal(); break;
      case 'open-shortcuts': shortcutsModal(); break;
      case 'lyric-seek': {
        const t = parseFloat(el.dataset.time);
        if (Number.isFinite(t)) audio.currentTime = Math.max(0, t - (state.settings.lyricOffset || 0));
        break;
      }
      /* context menu actions */
      case 'ctx-play': hideContextMenu(); if (ctxList === 'queue') { state.queueIndex = ctxIdx; await loadCurrent(true); } else await playQueueAt([ctxTrack], 0, ''); break;
      case 'ctx-play-next':
        hideContextMenu();
        state.queue.splice(state.queueIndex + 1, 0, ctxTrack);
        save(); renderQueue(); toast('Will play next');
        break;
      case 'ctx-add-queue':
        hideContextMenu();
        state.queue.push(ctxTrack);
        save(); renderQueue(); toast('Added to queue');
        break;
      case 'ctx-like': hideContextMenu(); toggleLike(ctxTrack); break;
      case 'ctx-to-playlist': hideContextMenu(); playlistPicker(ctxTrack); break;
      case 'ctx-radio': hideContextMenu(); await startRadioFrom(ctxTrack); break;
      case 'ctx-download': hideContextMenu(); await downloadTrack(ctxTrack); break;
      case 'ctx-open-artist': hideContextMenu(); setView('artist', ctxTrack.artists?.[0]?.id); break;
      case 'ctx-open-album': hideContextMenu(); setView('album', ctxTrack.album?.id); break;
      case 'ctx-copy-link':
        hideContextMenu();
        try { await navigator.clipboard.writeText(`https://music.youtube.com/watch?v=${ctxTrack.id}`); toast('Link copied'); }
        catch { toast(`https://music.youtube.com/watch?v=${ctxTrack.id}`); }
        break;
      case 'ctx-remove': {
        hideContextMenu();
        if (ctxList === 'queue') {
          state.queue.splice(ctxIdx, 1);
          if (ctxIdx < state.queueIndex) state.queueIndex--;
          save(); renderQueue();
        } else if (ctxList === 'localpl') {
          const pl = getPlaylist(state.view.param);
          pl.tracks.splice(ctxIdx, 1);
          save(); renderLocalPlaylist(pl.id);
          toast('Removed from playlist');
        }
        break;
      }
      default: break;
    }
  } catch (e) {
    toast(e.message || 'Something went wrong', 'error');
  }
  void ctxBtn; void rowTrack;
});

document.addEventListener('contextmenu', (e) => {
  const row = e.target.closest('.track-row[data-list], .queue-item[data-list]');
  if (!row) return;
  e.preventDefault();
  const listName = row.dataset.list;
  const idx = Number(row.dataset.idx);
  const track = listFor(listName)[idx] || state.queue[idx];
  if (track) showContextMenu(e.clientX, e.clientY, track, listName, idx);
});

/* drag-to-reorder (queue + local playlists) */
let dragInfo = null;
document.addEventListener('dragstart', (e) => {
  const row = e.target.closest('.queue-item[data-list="queue"], .track-row[data-list="localpl"]');
  if (!row) return;
  dragInfo = { list: row.dataset.list, idx: Number(row.dataset.idx) };
  row.classList.add('dragging');
  try { e.dataTransfer.setData('text/plain', `${dragInfo.list}:${dragInfo.idx}`); e.dataTransfer.effectAllowed = 'move'; } catch { /* noop */ }
});
document.addEventListener('dragend', () => {
  dragInfo = null;
  $$('.drag-over,.dragging').forEach((el) => el.classList.remove('drag-over', 'dragging'));
});
document.addEventListener('dragover', (e) => {
  if (!dragInfo) return;
  const row = e.target.closest('.queue-item[data-idx], .track-row[data-list="localpl"]');
  if (!row || row.dataset.list !== dragInfo.list) return;
  e.preventDefault();
  $$('.drag-over').forEach((el) => { if (el !== row) el.classList.remove('drag-over'); });
  row.classList.add('drag-over');
});
document.addEventListener('drop', (e) => {
  if (!dragInfo) return;
  const row = e.target.closest('.queue-item[data-idx], .track-row[data-list="localpl"]');
  if (!row || row.dataset.list !== dragInfo.list) return;
  e.preventDefault();
  const from = dragInfo.idx;
  const to = Number(row.dataset.idx);
  dragInfo = null;
  if (from === to) return;
  if (row.dataset.list === 'queue') {
    const [moved] = state.queue.splice(from, 1);
    state.queue.splice(to, 0, moved);
    if (from < state.queueIndex && to >= state.queueIndex) state.queueIndex--;
    else if (from > state.queueIndex && to <= state.queueIndex) state.queueIndex++;
    save(); renderQueue();
  } else {
    const pl = getPlaylist(state.view.param);
    if (!pl) return;
    const [moved] = pl.tracks.splice(from, 1);
    pl.tracks.splice(to, 0, moved);
    save(); renderLocalPlaylist(pl.id);
  }
});

/* local files via drag & drop / picker */
function playLocalFiles(fileList) {
  const files = [...(fileList || [])].filter((f) => f.type.startsWith('audio') || /\.(mp3|flac|ogg|opus|m4a|wav|webm)$/i.test(f.name));
  if (!files.length) { toast('No audio files in that drop', 'error'); return; }
  const tracks = files.map((f) => ({
    kind: 'track',
    id: `local:${f.name}:${f.size}`,
    title: f.name.replace(/\.[^.]+$/, ''),
    artists: [], artistText: 'Local file',
    album: null, durationSec: null, thumbnail: '',
    localUrl: URL.createObjectURL(f),
  }));
  state.viewTracks = tracks;
  playQueueAt(tracks, 0, 'Local files').then(() => {
    toast(`Playing ${tracks.length} local file${tracks.length === 1 ? '' : 's'}`);
  });
}

/* ───────────────────────── search box ───────────────────────── */
const searchInput = $('#searchInput');
const suggestBox = $('#suggestBox');
let suggestTimer = null, suggestSel = -1;
function focusSearch() {
  searchInput.focus();
  searchInput.select();
}
function hideSuggest() { suggestBox.hidden = true; suggestSel = -1; }
function doSearch(q) {
  q = (q ?? searchInput.value).trim();
  if (!q) return;
  searchInput.value = q;
  state.search = { q, type: 'song' };
  hideSuggest();
  setView('search', q);
}
searchInput.addEventListener('input', () => {
  clearTimeout(suggestTimer);
  const q = searchInput.value.trim();
  if (q.length < 2) { hideSuggest(); return; }
  suggestTimer = setTimeout(async () => {
    try {
      const { suggestions } = await api(`/api/suggest?q=${encodeURIComponent(q)}`);
      if (!suggestions.length || searchInput.value.trim() !== q) return;
      suggestSel = -1;
      suggestBox.innerHTML = suggestions.map((s) => `<div class="suggest-item" data-q="${esc(s)}">${icon('search', 16)}<span>${esc(s)}</span></div>`).join('');
      suggestBox.hidden = false;
    } catch { hideSuggest(); }
  }, 190);
});
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { doSearch(); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const items = $$('.suggest-item', suggestBox);
    if (!items.length) return;
    e.preventDefault();
    suggestSel = clamp(suggestSel + (e.key === 'ArrowDown' ? 1 : -1), -1, items.length - 1);
    items.forEach((el, i) => el.classList.toggle('sel', i === suggestSel));
    if (suggestSel >= 0) searchInput.value = items[suggestSel].dataset.q;
  } else if (e.key === 'Escape') { hideSuggest(); searchInput.blur(); }
});
searchInput.addEventListener('focus', () => { if (searchInput.value.trim().length >= 2) searchInput.dispatchEvent(new Event('input')); });
document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) hideSuggest(); });

/* ───────────────────────── transport wiring ───────────────────────── */
function bindTransport() {
  const play = () => togglePlay();
  player$.play.onclick = play; np$.play.onclick = play;
  player$.next.onclick = () => nextTrack(true); np$.next.onclick = () => nextTrack(true);
  player$.prev.onclick = () => prevTrack(); np$.prev.onclick = () => prevTrack();
  player$.shuffle.onclick = () => toggleShuffle(); np$.shuffle.onclick = () => toggleShuffle();
  player$.repeat.onclick = () => cycleRepeat(); np$.repeat.onclick = () => cycleRepeat();
  player$.like.onclick = () => state.current && toggleLike(state.current);
  np$.like.onclick = () => state.current && toggleLike(state.current);
  player$.expand.onclick = () => toggleNowPlaying(true);
  player$.art.onclick = () => toggleNowPlaying(true);
  np$.art.onclick = () => togglePlay();
  player$.queue.onclick = () => toggleQueue();
  player$.lyrics.onclick = () => toggleNowPlaying(true);
  $('#queueToggleTop').onclick = () => toggleQueue();
  $('#queueClose').onclick = () => toggleQueue(false);
  player$.sleep.onclick = () => sleepModal();
  np$.sleep.onclick = () => sleepModal();
  np$.speed.onclick = () => speedModal();
  np$.download.onclick = () => state.current && downloadTrack(state.current);
  np$.radio.onclick = () => state.current && startRadioFrom(state.current);
  np$.queueBtn.onclick = () => { toggleQueue(true); };
  $('#npClose').onclick = () => toggleNowPlaying(false);
  $$('[data-np-tab]').forEach((b) => b.onclick = () => {
    $$('[data-np-tab]').forEach((x) => x.classList.toggle('active', x === b));
    const isLyrics = b.dataset.npTab === 'lyrics';
    np$.lyrics.hidden = !isLyrics;
    np$.upNext.hidden = isLyrics;
    if (!isLyrics) renderUpNext(); else updateLyrics(true);
  });
  $('#lyricOffsetMinus').onclick = () => { state.settings.lyricOffset = Math.round(((state.settings.lyricOffset || 0) - 0.5) * 10) / 10; save(); renderLyrics(); };
  $('#lyricOffsetPlus').onclick = () => { state.settings.lyricOffset = Math.round(((state.settings.lyricOffset || 0) + 0.5) * 10) / 10; save(); renderLyrics(); };
  // seek bars
  const bindSeek = (input, label) => {
    let scrubbing = false;
    input.addEventListener('pointerdown', () => { scrubbing = true; });
    input.addEventListener('input', () => {
      rangeFill(input);
      const d = audio.duration || state.current?.durationSec || 0;
      if (d) label.textContent = fmtTime((parseFloat(input.value) / 1000) * d);
    });
    input.addEventListener('change', () => {
      const d = audio.duration || 0;
      if (d) audio.currentTime = (parseFloat(input.value) / 1000) * d;
      scrubbing = false;
    });
    input.addEventListener('pointerup', () => { scrubbing = false; });
    return () => scrubbing;
  };
  const scrub1 = bindSeek(player$.seek, player$.cur);
  const scrub2 = bindSeek(np$.seek, np$.cur);
  state.isScrubbing = () => scrub1() || scrub2();
  // volume
  player$.volume.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value) / 100;
    state.settings.volume = v;
    audio.volume = v; audio.muted = v === 0;
    rangeFill(e.target); syncMuteIcon(); save();
  });
  player$.mute.onclick = () => {
    audio.muted = !audio.muted;
    if (!audio.muted && audio.volume === 0) { audio.volume = state.settings.volume || 0.8; player$.volume.value = audio.volume * 100; rangeFill(player$.volume); }
    syncMuteIcon();
  };
  function syncMuteIcon() {
    setIcon(player$.mute, audio.muted || audio.volume === 0 ? 'volumeX' : 'volume', 19);
  }
  state.syncMuteIcon = syncMuteIcon;
  // queue drawer tools
  $('#automixToggle').addEventListener('change', (e) => {
    state.settings.automix = e.target.checked; save();
    toast(e.target.checked ? 'Automix on' : 'Automix off');
  });
  $('#radioBtn').onclick = () => state.current && startRadioFrom(state.current);
  $('#clearQueueBtn').onclick = async () => {
    if (!state.queue.length) return;
    if (await confirmModal({ title: 'Clear queue?', body: 'All songs will be removed from the queue. Playback stops.', confirmLabel: 'Clear queue' })) {
      state.queue = []; state.queueIndex = -1; state.current = null;
      audio.pause(); audio.src = '';
      save(); renderQueue(); updatePlayerUI(); markPlayingRows();
    }
  };
}
function toggleQueue(force) {
  const drawer = $('#queueDrawer');
  const show = force !== undefined ? force : drawer.hidden;
  drawer.hidden = !show;
  if (show) renderQueue();
}

/* audio element events */
let lastSavePos = 0;
audio.addEventListener('timeupdate', () => {
  const d = audio.duration || state.current?.durationSec || 0;
  if (d && !state.isScrubbing?.()) {
    const pct = Math.round((audio.currentTime / d) * 1000);
    player$.seek.value = pct; np$.seek.value = pct;
    rangeFill(player$.seek); rangeFill(np$.seek);
  }
  player$.cur.textContent = fmtTime(audio.currentTime);
  np$.cur.textContent = fmtTime(audio.currentTime);
  updateLyrics();
  save();
  // crossfade into next track
  const cf = state.settings.crossfade || 0;
  if (cf > 0 && d && !audio.paused && state.queueIndex < state.queue.length - 1) {
    const remaining = d - audio.currentTime;
    if (remaining <= cf && remaining > 0) {
      state.fading = true;
      const base = audio.muted ? 0 : (state.settings.volume ?? 0.8);
      audio.volume = base * clamp(remaining / cf, 0, 1);
    } else if (state.fading) {
      state.fading = false;
      audio.volume = audio.muted ? 0 : (state.settings.volume ?? 0.8);
    }
  }
  void lastSavePos;
});
audio.addEventListener('loadedmetadata', () => {
  player$.dur.textContent = fmtTime(audio.duration || state.current?.durationSec);
  np$.dur.textContent = player$.dur.textContent;
  if (state.seekOnLoad != null) {
    if (audio.duration && state.seekOnLoad < audio.duration) audio.currentTime = state.seekOnLoad;
    state.seekOnLoad = null;
  }
});
audio.addEventListener('play', () => { syncTransportButtons(); renderQueue(); });
audio.addEventListener('pause', () => { syncTransportButtons(); renderQueue(); save(); });
audio.addEventListener('ended', async () => {
  if (state.fading) {
    state.fading = false;
    audio.volume = audio.muted ? 0 : (state.settings.volume ?? 0.8);
  }
  if (state.sleep.atEnd) {
    state.sleep.atEnd = false;
    syncSleepButtons();
    toast('Sleep timer: end of song — paused');
    return;
  }
  await nextTrack(false);
});
audio.addEventListener('error', async () => {
  const t = state.current;
  if (!t || !audio.src) return;
  const now = Date.now();
  if (!state.retried && now - (state.lastErrorAt || 0) > 1500) {
    state.retried = true;
    state.lastErrorAt = now;
    console.warn('Audio error, retrying with a fresh stream URL…');
    audio.src = streamSrc(t, true);
    try { await audio.play(); return; } catch { /* fall through */ }
  }
  toast(`Couldn’t play “${t.title}” — stream failed. Skipping…`, 'error');
  setTimeout(() => nextTrack(false), 600);
});

/* ───────────────────────── keyboard & media keys ───────────────────────── */
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault(); focusSearch(); return;
  }
  if (typing) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  if (e.key === 'Escape') {
    hideContextMenu(); closeModal(); hideSuggest();
    if (!np$.root.hidden) toggleNowPlaying(false);
    else if (!$('#queueDrawer').hidden) toggleQueue(false);
    return;
  }
  switch (e.code) {
    case 'Space': case 'KeyK':
      if (e.code === 'KeyK' && e.ctrlKey) return;
      e.preventDefault();
      if (e.code === 'Space') togglePlay();
      else toggleNowPlaying();
      break;
    case 'KeyN': nextTrack(true); break;
    case 'KeyP': prevTrack(); break;
    case 'KeyS': toggleShuffle(); break;
    case 'KeyR': cycleRepeat(); break;
    case 'KeyQ': toggleQueue(); break;
    case 'KeyL': toggleNowPlaying(true); break;
    case 'KeyF': toggleNowPlaying(); break;
    case 'KeyM':
      audio.muted = !audio.muted;
      state.syncMuteIcon?.();
      break;
    case 'Slash':
      if (!e.shiftKey) { e.preventDefault(); focusSearch(); }
      break;
    case 'ArrowRight': e.preventDefault(); audio.currentTime = clamp(audio.currentTime + 10, 0, audio.duration || 0); break;
    case 'ArrowLeft': e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 10); break;
    case 'ArrowUp': {
      e.preventDefault();
      const v = clamp((audio.volume || 0) + 0.05, 0, 1);
      audio.volume = v; audio.muted = false;
      state.settings.volume = v; player$.volume.value = v * 100; rangeFill(player$.volume); state.syncMuteIcon?.(); save();
      break;
    }
    case 'ArrowDown': {
      e.preventDefault();
      const v = clamp((audio.volume || 0) - 0.05, 0, 1);
      audio.volume = v; audio.muted = v === 0;
      state.settings.volume = v; player$.volume.value = v * 100; rangeFill(player$.volume); state.syncMuteIcon?.(); save();
      break;
    }
    default: break;
  }
});
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => togglePlay());
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
  navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(true));
  navigator.mediaSession.setActionHandler('seekto', (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime; });
  navigator.mediaSession.setActionHandler('stop', () => audio.pause());
}

/* ───────────────────────── shell wiring & init ───────────────────────── */
function initStaticIcons() {
  $$('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, 20)));
  setIcon($('#sidebarCollapse'), 'panel', 18);
  setIcon($('#newPlaylistBtn'), 'plus', 16);
  setIcon($('#searchIcon'), 'search', 17);
  setIcon($('#backBtn'), 'chevL', 19);
  setIcon($('#fwdBtn'), 'chevR', 19);
  setIcon($('#queueToggleTop'), 'list', 19);
  setIcon($('#themeQuickBtn'), 'palette', 19);
  $$('.win-btn[data-win="min"]').forEach((b) => setIcon(b, 'minus', 13));
  $$('.win-btn[data-win="max"]').forEach((b) => setIcon(b, 'square', 12));
  $$('.win-btn[data-win="close"]').forEach((b) => setIcon(b, 'x', 14));
  setIcon(player$.like, 'heart', 19);
  setIcon(player$.expand, 'expand', 18);
  setIcon(player$.shuffle, 'shuffle', 18);
  setIcon(player$.prev, 'prev', 21);
  setIcon(player$.next, 'next', 21);
  setIcon(player$.repeat, 'repeat', 18);
  setIcon(player$.lyrics, 'lyrics', 19);
  setIcon(player$.sleep, 'moon', 18);
  setIcon(player$.queue, 'list', 19);
  setIcon(np$.like, 'heart', 20);
  setIcon($('#npDownload'), 'download', 19);
  setIcon($('#npRadio'), 'radio', 19);
  setIcon($('#npQueueBtn'), 'list', 19);
  setIcon($('#npClose'), 'chevD', 20);
  setIcon(np$.shuffle, 'shuffle', 19);
  setIcon(np$.prev, 'prev', 23);
  setIcon(np$.next, 'next', 23);
  setIcon(np$.repeat, 'repeat', 19);
  setIcon($('#queueClose'), 'x', 18);
  syncTransportButtons();
}
function initShell() {
  $('#sidebarCollapse').onclick = () => $('#app').classList.toggle('sidebar-collapsed');
  $$('#sideNav .nav-item[data-nav]').forEach((b) => b.onclick = () => setView(b.dataset.nav));
  $('#shortcutsNav').onclick = () => shortcutsModal();
  $('#newPlaylistBtn').onclick = () => createPlaylistFlow();
  $('#backBtn').onclick = () => goBack();
  $('#fwdBtn').onclick = () => goForward();
  $('#themeQuickBtn').onclick = () => {
    const ids = Object.keys(THEMES);
    const next = ids[(ids.indexOf(state.settings.theme) + 1) % ids.length];
    applyTheme(next);
    applyDynamicColor(state.current);
    toast(`Theme: ${THEMES[next].name}`);
  };
  $$('.win-btn[data-win]').forEach((b) => b.onclick = () => window.lastwave?.windowControl?.(b.dataset.win));
  /* file drag & drop */
  let dragDepth = 0;
  const overlay = $('#dropOverlay');
  window.addEventListener('dragenter', (e) => {
    if (e.dataTransfer?.types?.includes('Files')) { dragDepth++; overlay.hidden = false; }
  });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) overlay.hidden = true; });
  window.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    if (e.dataTransfer?.files?.length) {
      e.preventDefault();
      dragDepth = 0; overlay.hidden = true;
      playLocalFiles(e.dataTransfer.files);
    }
  });
  $('#localDropHint').addEventListener('click', () => $('#localFileInput').click());
  $('#localFileInput').addEventListener('change', (e) => { playLocalFiles(e.target.files); e.target.value = ''; });
  if (window.lastwave?.onMediaKey) {
    window.lastwave.onMediaKey((action) => {
      if (action === 'play-pause') togglePlay();
      else if (action === 'next') nextTrack(true);
      else if (action === 'previous') prevTrack();
      else if (action === 'stop') audio.pause();
    });
  }
}

function init() {
  document.body.classList.toggle('electron', !!window.lastwave);
  initStaticIcons();
  bindTransport();
  initShell();
  applyTheme(state.settings.theme);
  audio.volume = state.settings.volume ?? 0.8;
  audio.playbackRate = state.settings.rate || 1;
  player$.volume.value = Math.round((state.settings.volume ?? 0.8) * 100);
  rangeFill(player$.volume);
  state.syncMuteIcon?.();
  updateLikedCount();
  renderPlaylistList();
  renderQueue();
  if (state.current && state.queueIndex >= 0) {
    // Restore the paused session (position applied on loadedmetadata).
    state.seekOnLoad = state.restorePos || 0;
    audio.src = streamSrc(state.current);
    updatePlayerUI();
    loadLyrics(state.current);
    applyDynamicColor(state.current);
  } else {
    updatePlayerUI();
  }
  navigate({ name: 'home', param: null, scrollTop: 0 }, { push: true });
  refreshRanges();
}

init();
