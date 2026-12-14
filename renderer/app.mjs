import { shuffledIndices, nextIndexInOrder, prevIndexInOrder, insertAfterCurrent, appendToOrder, rebuildOrder } from './shuffle.mjs';
/* Desktopify — desktop recreation of the LastWave Android app.
   Layout, labels, spacing and components follow the Compose source in
   Clash-Projects/LastWave-Native (ui/feed, ui/home, ui/player, ui/shell,
   ui/theme) as checked out for reference. Colours come from an MD3 scheme
   builder seeded like ui/theme/Md3SchemeBuilder.kt (default seed #006B58,
   Signature palette #C9FB00/#012226). Type is the app's own Google Sans Flex. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function fmtTime(sec) {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return '0:00';
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
function fmtListenTime(totalSeconds) {
  const t = Math.floor(totalSeconds || 0);
  if (t <= 0) return '--';
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}
function formatCount(n) {
  n = Math.round(n || 0);
  return n.toLocaleString('en-US');
}
function greetingForHour(h) {
  if (h >= 5 && h <= 11) return 'Good morning';
  if (h >= 12 && h <= 16) return 'Good afternoon';
  if (h >= 17 && h <= 21) return 'Good evening';
  return 'Good night';
}
function dateLabel(d = new Date()) {
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/* ─────────────────────────── icons (Material rounded set) ─────────────────────────── */
const I = {
  home: '<path d="M12 3.2 3.4 10.6h2.3V20a1 1 0 0 0 1 1h4.6v-5.6h1.4V21h4.6a1 1 0 0 0 1-1v-9.4h2.3z" fill="currentColor" stroke="none"/>',
  leaderboard: '<rect x="4.5" y="12.5" width="3.6" height="7.5" rx="1.2" fill="currentColor" stroke="none"/><rect x="10.2" y="6" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="15.9" y="9.5" width="3.6" height="10.5" rx="1.2" fill="currentColor" stroke="none"/>',
  queueMusic: '<path d="M4 6.2h10.4M4 12h10.4M4 17.8h6.2" stroke-width="2.1"/><path d="M20.9 16.4a2.4 2.4 0 1 1-2-2.1V6.6L21.5 6v10.4" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="6.5" stroke-width="2.1"/><path d="m20 20-4.2-4.2" stroke-width="2.1"/>',
  download: '<path d="M12 3.5v10.2m0 0 4-4m-4 4-4-4" stroke-width="2"/><path d="M4.5 17.5v2A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-2" stroke-width="2"/>',
  person: '<circle cx="12" cy="8.2" r="3.6" fill="currentColor" stroke="none"/><path d="M4.8 20.2c.8-3.8 3.7-5.7 7.2-5.7s6.4 1.9 7.2 5.7" fill="currentColor" stroke="none"/>',
  arrowBack: '<path d="M20 11.2H7.9l4.9-4.9a1 1 0 0 0-1.4-1.4L4.6 11.7a1 1 0 0 0 0 1.4l6.8 6.8a1 1 0 0 0 1.4-1.4l-4.9-4.9H20a1 1 0 0 0 0-2z" fill="currentColor" stroke="none"/>',
  arrowForward: '<path d="M4 11.4h12.2l-4.9-4.9a.9.9 0 0 1 1.3-1.3l6.7 6.7a.9.9 0 0 1 0 1.3l-6.7 6.7a.9.9 0 0 1-1.3-1.3l4.9-4.9H4a1 1 0 0 1 0-2z" fill="currentColor" stroke="none"/>',
  chevD: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5" stroke-width="2.2"/>',
  chevR: '<path d="m9.5 6.5 5.5 5.5-5.5 5.5" stroke-width="2.2"/>',
  chevL: '<path d="m14.5 6.5-5.5 5.5 5.5 5.5" stroke-width="2.2"/>',
  moreVert: '<circle cx="12" cy="5.2" r="1.9" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none"/><circle cx="12" cy="18.8" r="1.9" fill="currentColor" stroke="none"/>',
  moreHoriz: '<circle cx="5.2" cy="12" r="1.9" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none"/><circle cx="18.8" cy="12" r="1.9" fill="currentColor" stroke="none"/>',
  play: '<path d="M8.2 5.4v13.2c0 .8.9 1.3 1.6.9l9.7-6.6c.6-.4.6-1.4 0-1.8L9.8 4.5c-.7-.4-1.6.1-1.6.9z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.4" y="5" width="3.8" height="14" rx="1.3" fill="currentColor" stroke="none"/><rect x="13.8" y="5" width="3.8" height="14" rx="1.3" fill="currentColor" stroke="none"/>',
  skipNext: '<path d="M6 5.8v12.4c0 .7.8 1.2 1.4.8l8-6.2c.5-.4.5-1.2 0-1.6l-8-6.2c-.6-.4-1.4.1-1.4.8z" fill="currentColor" stroke="none"/><rect x="16.6" y="5" width="2.6" height="14" rx="1.1" fill="currentColor" stroke="none"/>',
  skipPrev: '<path d="M18 5.8v12.4c0 .7-.8 1.2-1.4.8l-8-6.2a1 1 0 0 1 0-1.6l8-6.2c.6-.4 1.4.1 1.4.8z" fill="currentColor" stroke="none"/><rect x="4.8" y="5" width="2.6" height="14" rx="1.1" fill="currentColor" stroke="none"/>',
  shuffle: '<path d="M16 3.5h4.3V7.8M20.3 3.5 4 19.8M9.2 5.6l4.5 4.5M4 4.2l3.4 3.4M20.3 16.2v4.3H16M14.8 14.9l3.8 3.8" stroke-width="1.9"/>',
  repeat: '<path d="m17.2 2.8 3.6 3.6-3.6 3.6M3.6 10.8V9.1A3.7 3.7 0 0 1 7.3 5.4h13.5M6.8 21.2l-3.6-3.6 3.6-3.6M20.4 13.2v1.7a3.7 3.7 0 0 1-3.7 3.7H3.2" stroke-width="1.9"/>',
  heart: '<path d="M12 20.4 4.9 13.9C3.1 12.2 2.2 10.5 2.2 8.7c0-3 2.2-5 4.9-5 2 0 3.8 1.1 4.9 2.8 1.1-1.7 2.9-2.8 4.9-2.8 2.7 0 4.9 2 4.9 5 0 1.8-.9 3.5-2.7 5.2z" fill="currentColor" stroke="none"/>',
  heartOutline: '<path d="M12 20.4 4.9 13.9C3.1 12.2 2.2 10.5 2.2 8.7c0-3 2.2-5 4.9-5 2 0 3.8 1.1 4.9 2.8 1.1-1.7 2.9-2.8 4.9-2.8 2.7 0 4.9 2 4.9 5 0 1.8-.9 3.5-2.7 5.2z" stroke-width="1.9"/>',
  thumbUp: '<path d="M7.2 11.2v9.3H4.4a.8.8 0 0 1-.8-.8v-7.7c0-.4.3-.8.8-.8zM7.2 20.5h7.6c.9 0 1.7-.6 1.9-1.5l1.1-5.1c.2-1.2-.8-2.3-2-2.3h-3.7l1-3.8c.3-1.2-.7-2.3-1.9-2.2L7.2 11z" fill="currentColor" stroke="none"/>',
  explore: '<circle cx="12" cy="12" r="8.6" stroke-width="1.9"/><path d="m15.8 8.2-2 5.4-5.4 2 2-5.4z" fill="currentColor" stroke="none"/>',
  autoAwesome: '<path d="M12 3.4c.5 3.6 1.2 5.8 2 7.1.8 1.3 3.4 2 7 2.5-3.6.5-6.2 1.2-7 2.5-.8 1.3-1.5 3.5-2 7.1-.5-3.6-1.2-5.8-2-7.1-.8-1.3-3.4-2-7-2.5 3.6-.5 6.2-1.2 7-2.5.8-1.3 1.5-3.5 2-7.1z" fill="currentColor" stroke="none"/><path d="M18.6 3.8c.2 1.2.5 2 1 2.5-.5.3-1.3.6-2.5 1 1.2.4 2 .7 2.5 1-.5.5-.8 1.3-1 2.5-.4-1.2-.7-2-1-2.5-.5-.3-1.3-.6-2.5-1 1.2-.4 2-.7 2.5-1 .3-.5.6-1.3 1-2.5z" fill="currentColor" stroke="none"/>',
  allInclusive: '<path d="M12 12c-1.9-2.4-3.9-3.9-6.3-3.9C3.2 8.1 1.7 9.9 1.7 12s1.5 3.9 4 3.9c2.4 0 4.4-1.5 6.3-3.9zm0 0c1.9 2.4 3.9 3.9 6.3 3.9 2.5 0 4-1.8 4-3.9s-1.5-3.9-4-3.9c-2.4 0-4.4 1.5-6.3 3.9z" stroke-width="1.9"/>',
  musicNote: '<path d="M9.3 18.3a2.6 2.6 0 1 1-2.3-2.5c.4-.1.8-.1 1.2 0V5.2L19.4 3v12.3a2.6 2.6 0 1 1-2.3-2.5c.4-.1.8-.1 1.2 0V6.2l-9 1.8z" fill="currentColor" stroke="none"/>',
  headset: '<path d="M4.5 16.5v-3a7.5 7.5 0 0 1 15 0v3" stroke-width="1.9"/><rect x="3.4" y="14.6" width="3.8" height="6" rx="1.8" fill="currentColor" stroke="none"/><rect x="16.8" y="14.6" width="3.8" height="6" rx="1.8" fill="currentColor" stroke="none"/><path d="M19 20.6c-.6 1-1.9 1.6-3.8 1.6h-2" stroke-width="1.9"/>',
  headphones: '<path d="M4.5 16.5v-3a7.5 7.5 0 0 1 15 0v3" stroke-width="1.9"/><rect x="3.4" y="14.6" width="3.8" height="6" rx="1.8" fill="currentColor" stroke="none"/><rect x="16.8" y="14.6" width="3.8" height="6" rx="1.8" fill="currentColor" stroke="none"/>',
  arrowUp: '<path d="M12 19.5v-14m0 0-5.5 5.5m5.5-5.5 5.5 5.5" stroke-width="2"/>',
  lock: '<rect x="5" y="10.8" width="14" height="9.4" rx="2" fill="currentColor" stroke="none"/><path d="M8.2 10.8V7.4a3.8 3.8 0 0 1 7.6 0v3.4" stroke-width="2"/>',
  target: '<circle cx="12" cy="12" r="7.2" stroke-width="1.9"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4" stroke-width="1.9"/>',
  quote: '<path d="M7.6 5.9C5.1 5.9 3.2 8 3.2 10.6c0 2.4 1.8 4.3 4.1 4.3.4 0 .8-.1 1.1-.2-.3 1.3-1.3 2.3-2.7 2.8l.8 1.8c3.1-1.1 5.1-3.8 5.1-7.4 0-3.4-1.8-6-4-6zm9 0c-2.5 0-4.4 2.1-4.4 4.7 0 2.4 1.8 4.3 4.1 4.3.4 0 .8-.1 1.1-.2-.3 1.3-1.3 2.3-2.7 2.8l.8 1.8c3.1-1.1 5.1-3.8 5.1-7.4 0-3.4-1.8-6-4-6z" fill="currentColor" stroke="none"/>',
  volume: '<path d="M11 5 6.6 9.2H3.4c-.5 0-.9.4-.9.9v3.8c0 .5.4.9.9.9h3.2L11 19z" fill="currentColor" stroke="none"/><path d="M15.2 9.2a4.2 4.2 0 0 1 0 5.6M17.9 6.4a8 8 0 0 1 0 11.2" stroke-width="1.9"/>',
  volumeOff: '<path d="M11 5 6.6 9.2H3.4c-.5 0-.9.4-.9.9v3.8c0 .5.4.9.9.9h3.2L11 19z" fill="currentColor" stroke="none"/><path d="m16 9.5 4.8 4.8m0-4.8L16 14.3" stroke-width="1.9"/>',
  mic: '<rect x="9.2" y="2.8" width="5.6" height="11" rx="2.8" fill="currentColor" stroke="none"/><path d="M5.8 11v1.2a6.2 6.2 0 0 0 12.4 0V11M12 18.4V21" stroke-width="1.9"/>',
  graphicEq: '<rect x="4" y="10" width="3" height="9" rx="1.2" fill="currentColor" stroke="none"/><rect x="9" y="4.6" width="3" height="14.4" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="13" width="3" height="6" rx="1.2" fill="currentColor" stroke="none"/><rect x="19" y="7.4" width="3" height="11.6" rx="1.2" fill="currentColor" stroke="none"/>',
  tune: '<path d="M4 7h9.5M17.5 7H20M4 12h3.5M11.5 12H20M4 17h11.5M19.5 17H20" stroke-width="1.9"/><circle cx="15" cy="7" r="2.2" fill="currentColor" stroke="none"/><circle cx="9.5" cy="12" r="2.2" fill="currentColor" stroke="none"/><circle cx="17" cy="17" r="2.2" fill="currentColor" stroke="none"/>',
  gear: '<circle cx="12" cy="12" r="3.1" stroke-width="1.9"/><path d="M12 3v2.8M12 18.2V21M3 12h2.8M18.2 12H21M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2" stroke-width="1.9"/>',
  history: '<path d="M3.8 12a8.2 8.2 0 1 0 2.5-5.9L3.6 8.8" stroke-width="1.9"/><path d="M3.6 3.8v5h5" stroke-width="1.9"/><path d="M12 7.4V12l3 2" stroke-width="1.9"/>',
  check: '<path d="m4.5 12.6 4.8 4.8L19.5 7" stroke-width="2.1"/>',
  close: '<path d="M6 6l12 12M18 6 6 18" stroke-width="2"/>',
  radio: '<circle cx="12" cy="12" r="1.9" fill="currentColor" stroke="none"/><path d="M8.7 15.3a4.6 4.6 0 0 1 0-6.6M15.3 8.7a4.6 4.6 0 0 1 0 6.6" stroke-width="1.9"/><path d="M6 18a8.8 8.8 0 0 1 0-12M18 6a8.8 8.8 0 0 1 0 12" stroke-width="1.9"/>',
  video: '<rect x="3" y="5.5" width="18" height="13" rx="3" stroke-width="1.9"/><path d="M10.2 9.6v4.8l4.3-2.4z" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke-width="2"/>',
  trash: '<path d="M4.2 7h15.6M10 10.8v5.6M14 10.8v5.6M6.4 7 7.2 20a1.5 1.5 0 0 0 1.5 1.4h6.6A1.5 1.5 0 0 0 16.8 20L17.6 7M9.4 7V4.4h5.2V7" stroke-width="1.9"/>',
  clock: '<circle cx="12" cy="12" r="8.4" stroke-width="1.9"/><path d="M12 7.6V12l3 1.9" stroke-width="1.9"/>',
  moon: '<path d="M20.2 13.4A8.3 8.3 0 1 1 10.6 3.8a6.8 6.8 0 0 0 9.6 9.6z" stroke-width="1.9"/>',
  sun: '<circle cx="12" cy="12" r="4" stroke-width="1.9"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12h2.2M19 12h2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M19.1 4.9l-1.6 1.6M6.5 17.5l-1.6 1.6" stroke-width="1.9"/>',
  contrast: '<circle cx="12" cy="12" r="8.4" stroke-width="1.9"/><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8z" fill="currentColor" stroke="none"/>',
  palette: '<circle cx="12" cy="12" r="8.6" stroke-width="1.9"/><circle cx="8.4" cy="10" r="1.2" fill="currentColor" stroke="none"/><circle cx="12.4" cy="7.8" r="1.2" fill="currentColor" stroke="none"/><circle cx="16" cy="10.4" r="1.2" fill="currentColor" stroke="none"/><path d="M12 20.6c3.4 0 6.4-2 6.4-4.9 0-1.2-.9-2-2.1-2h-2.6c-1 0-1.8-.8-1.8-1.8 0-.6.3-1.1.3-1.7 0-1.6-1.8-3.1-3.9-3.1-2.9 0-4.9 2.6-4.9 5.9 0 4.4 3.3 7.6 8.6 7.6z" stroke-width="1.7"/>',
  info: '<circle cx="12" cy="12" r="8.6" stroke-width="1.9"/><path d="M12 11v5" stroke-width="2"/><circle cx="12" cy="7.8" r="1.3" fill="currentColor" stroke="none"/>',
  queuePlus: '<path d="M9 6h10M9 12h10M9 18h6" stroke-width="1.9"/><path d="M19 15v6M16 18h6" stroke-width="1.9"/>',
  link: '<path d="M10.2 13.8a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 1 0-5.7-5.7l-1.4 1.4" stroke-width="1.9"/><path d="M13.8 10.2a4 4 0 0 0-5.7 0L5.3 13a4 4 0 1 0 5.7 5.7l1.4-1.4" stroke-width="1.9"/>',
  keyboard: '<rect x="2.6" y="6" width="18.8" height="12" rx="2.4" stroke-width="1.9"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14.6h10" stroke-width="2.2"/>',
  arrowUpRight: '<path d="M7 17 17 7M9 7h8v8" stroke-width="2"/>',
  ext: '<path d="M14 4h6v6M20 4 10.5 13.5M19.5 13.8V20H4V4.5h6.2" stroke-width="1.9"/>',
  pencil: '<path d="M4 20h4.2L19.4 8.8a2.1 2.1 0 0 0-3-3L5.2 17z" stroke-width="1.9"/><path d="m14.2 7.8 3 3" stroke-width="1.9"/>',
  speed: '<circle cx="12" cy="13.5" r="7.5" stroke-width="1.9"/><path d="m12 13.5 3.8-3.8M9.5 2.8h5" stroke-width="1.9"/>',
  panel: '<rect x="3" y="4.5" width="18" height="15" rx="2.5" stroke-width="1.9"/><path d="M9.5 4.5v15" stroke-width="1.9"/>',
  eyeOff: '<path d="M4.5 4.5l15 15" stroke-width="1.9"/><path d="M9.9 5.6A9.6 9.6 0 0 1 12 5.2c5 0 8.7 4.6 9.8 6.8a12.6 12.6 0 0 1-2.6 3.4M6.1 7.5A12.2 12.2 0 0 0 2.2 12c1.1 2.2 4.8 6.8 9.8 6.8 1.5 0 2.9-.4 4.1-1" stroke-width="1.9"/><path d="M9.9 9.9a2.2 2.2 0 0 0 3.1 3.1" stroke-width="1.9"/>',
  expand: '<path d="M14.5 3.5h6v6M9.5 20.5h-6v-6M20.5 3.5 13 11M3.5 20.5 11 13" stroke-width="1.9"/>',
};
const icon = (name, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || I.musicNote}</svg>`;
/* LastWave brand mark: four equaliser bars (res/drawable/ic_launcher_logo.xml geometry), tinted like the app. */
const logoSvg = (size = 36, color = 'currentColor') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 108 108" fill="${color}" aria-hidden="true"><rect x="12.92" y="36.47" width="11.97" height="41.92" rx="5.99"/><rect x="36.86" y="16.58" width="12.29" height="76" rx="6.14"/><rect x="60.54" y="23.12" width="12.5" height="61.7" rx="6.25"/><rect x="81.21" y="33.72" width="12.5" height="40.45" rx="6.25"/></svg>`;

/* ─────────────────────────── MD3 scheme builder ─────────────────────────── */
function hexToHsl(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0; const d = mx - mn;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [h, clamp(s, 0, 1), l];
}
function hslToHex(h, s, l) {
  s = clamp(s, 0, 1); l = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const p = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${p(r)}${p(g)}${p(b)}`;
}
function tone(h, s, toneVal) {
  let ss = s;
  if (toneVal >= 95) ss *= 0.45;
  else if (toneVal <= 5) ss *= 0.5;
  return hslToHex(h, ss, toneVal / 100);
}
function lerpHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(s);
  return `#${[16, 8, 0].map((sh) => ch(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * t).toString(16).padStart(2, '0')).join('')}`;
}
const SIGNATURE_DARK = {
  '--primary': '#C9FB00', '--on-primary': '#012226', '--primary-container': '#063E45', '--on-primary-container': '#D6FF38',
  '--secondary': '#38E5B7', '--on-secondary': '#012226', '--secondary-container': '#06474F', '--on-secondary-container': '#67F8D8',
  '--tertiary': '#A6FF38', '--on-tertiary': '#1B3800', '--tertiary-container': '#0C464C', '--on-tertiary-container': '#C9FB00',
  '--error': '#FFB4AB', '--error-container': '#93000A', '--on-error-container': '#FFDAD6',
  '--background': '#01181B', '--on-background': '#E4F8F8', '--surface': '#012226', '--on-surface': '#E4F8F8',
  '--surface-container': '#02272C', '--surface-container-high': '#04333A', '--surface-container-highest': '#073F47',
  '--surface-container-low': '#011E22', '--surface-container-lowest': '#001214', '--surface-variant': '#063B42',
  '--on-surface-variant': '#A1CACE', '--outline': '#23656E', '--outline-variant': '#0A444C',
  '--inverse-surface': '#E4F8F8', '--inverse-on-surface': '#012226', '--inverse-primary': '#486300',
};
const SIGNATURE_LIGHT = {
  '--primary': '#486300', '--on-primary': '#FFFFFF', '--primary-container': '#E0FE5B', '--on-primary-container': '#012226',
  '--secondary': '#014D56', '--on-secondary': '#FFFFFF', '--secondary-container': '#9FF2E2', '--on-secondary-container': '#012226',
  '--tertiary': '#2C6855', '--on-tertiary': '#FFFFFF', '--tertiary-container': '#B8F9A5', '--on-tertiary-container': '#0E3800',
  '--error': '#BA1A1A', '--error-container': '#FFDAD6', '--on-error-container': '#410002',
  '--background': '#F2FBF7', '--on-background': '#012226', '--surface': '#F2FBF7', '--on-surface': '#012226',
  '--surface-container': '#E0F1EC', '--surface-container-high': '#D6EAE5', '--surface-container-highest': '#CCE4DE',
  '--surface-container-low': '#EAF6F2', '--surface-container-lowest': '#FFFFFF', '--surface-variant': '#D6ECE8',
  '--on-surface-variant': '#1E464B', '--outline': '#5A8E89', '--outline-variant': '#B0D5D0',
  '--inverse-surface': '#012226', '--inverse-on-surface': '#E4F8F8', '--inverse-primary': '#C9FB00',
};
function buildScheme(seedHex, dark, { signature = false, amoled = false } = {}) {
  if (signature) {
    const base = { ...(dark ? SIGNATURE_DARK : SIGNATURE_LIGHT) };
    if (dark && amoled) {
      base['--background'] = '#000000'; base['--surface'] = '#000000';
      base['--surface-container-lowest'] = '#000000';
      base['--surface-container-low'] = lerpHex(base['--surface-container-low'], '#000000', 0.72);
      base['--surface-container'] = lerpHex(base['--surface-container'], '#000000', 0.56);
      base['--surface-container-high'] = lerpHex(base['--surface-container-high'], '#000000', 0.40);
      base['--surface-container-highest'] = lerpHex(base['--surface-container-highest'], '#000000', 0.25);
      base['--surface-variant'] = lerpHex(base['--surface-variant'], '#000000', 0.50);
    }
    return base;
  }
  const [h, s0] = hexToHsl(seedHex || '#006B58');
  const priS = s0 < 0.05 ? 0.04 : clamp(s0, 0.32, 0.85);
  const secS = priS * 0.35, terS = priS * 0.55, terH = (h + 60) % 360;
  const neuS = priS * 0.10, neuVarS = priS * 0.18;
  const T = (pal, t) => tone(pal[0], pal[1], t);
  const pri = [h, priS], sec = [h, secS], ter = [terH, terS], neu = [h, neuS], neuV = [h, neuVarS];
  if (!dark) {
    return {
      '--primary': T(pri, 40), '--on-primary': T(pri, 100), '--primary-container': T(pri, 90), '--on-primary-container': T(pri, 10),
      '--secondary': T(sec, 40), '--on-secondary': T(sec, 100), '--secondary-container': T(sec, 90), '--on-secondary-container': T(sec, 10),
      '--tertiary': T(ter, 40), '--on-tertiary': T(ter, 100), '--tertiary-container': T(ter, 90), '--on-tertiary-container': T(ter, 10),
      '--error': '#BA1A1A', '--error-container': '#FFDAD6', '--on-error-container': '#410002',
      '--background': T(neu, 99), '--on-background': T(neu, 10), '--surface': T(neu, 99), '--on-surface': T(neu, 10),
      '--surface-container-lowest': '#FFFFFF', '--surface-container-low': T(neu, 96), '--surface-container': T(neu, 94),
      '--surface-container-high': T(neu, 92), '--surface-container-highest': T(neu, 90), '--surface-variant': T(neuV, 90),
      '--on-surface-variant': T(neuV, 30), '--outline': T(neuV, 50), '--outline-variant': T(neuV, 80),
      '--inverse-surface': T(neu, 20), '--inverse-on-surface': T(neu, 95), '--inverse-primary': T(pri, 80),
    };
  }
  const surfaces = amoled
    ? { '--background': '#000000', '--surface': '#000000', '--surface-container-lowest': '#000000', '--surface-container-low': '#070707', '--surface-container': '#0D0D0D', '--surface-container-high': '#141414', '--surface-container-highest': '#1A1A1A', '--surface-variant': '#141414' }
    : { '--background': '#0C0C0E', '--surface': '#0C0C0E', '--surface-container-lowest': '#070709', '--surface-container-low': '#111113', '--surface-container': '#161619', '--surface-container-high': '#1C1C20', '--surface-container-highest': '#232328', '--surface-variant': '#1E1E23' };
  return {
    '--primary': T(pri, 80), '--on-primary': T(pri, 20), '--primary-container': T(pri, 30), '--on-primary-container': T(pri, 90),
    '--secondary': T(sec, 80), '--on-secondary': T(sec, 20), '--secondary-container': T(sec, 30), '--on-secondary-container': T(sec, 90),
    '--tertiary': T(ter, 80), '--on-tertiary': T(ter, 20), '--tertiary-container': T(ter, 30), '--on-tertiary-container': T(ter, 90),
    '--error': '#FFB4AB', '--error-container': '#93000A', '--on-error-container': '#FFDAD6',
    ...surfaces,
    '--on-background': T(neu, 90), '--on-surface': T(neu, 90), '--on-surface-variant': T(neuV, 80),
    '--outline': T(neuV, 60), '--outline-variant': T(neuV, 30),
    '--inverse-surface': T(neu, 90), '--inverse-on-surface': T(neu, 20), '--inverse-primary': T(pri, 50),
  };
}
function applyVars(vars, el = document.documentElement) {
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
}

/* ─────────────────────────── state ─────────────────────────── */
const LS_KEY = 'lastwave-desktop-v2';
const EQ_FREQS = [25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 16000];
const EQ_FREQ_LABELS = ['25', '40', '63', '100', '160', '250', '400', '630', '1K', '1.6K', '2.5K', '4K', '6.3K', '10K', '16K'];
const DEFAULT_SETTINGS = () => ({
  themeMode: 'system', seed: '#006B58', signature: false, amoled: false, dynamicArtwork: true,
  quality: 'high', crossfade: 0, automix: false,
  eqOn: false, eqBands: Array(15).fill(0), eqPreset: 'Flat', eqHeadphones: '', eqBass: 0, eqTilt: 0,
  rate: 1, pitchBend: false, volume: 0.8, lyricOffset: 0, downloadLyrics: true,
});
const state = {
  settings: DEFAULT_SETTINGS(),
  liked: {}, likedOrder: [],
  playlists: [],
  history: [], // {track, plays, lastAt}
  downloads: [],
  playCounts: {}, listenSeconds: 0, playStats: {}, shuffleOrder: null,
  exclusions: {}, hiddenSections: [], episodeProgress: {},
  reco: null, fwdStack: [],
  recentSearches: [],
  queue: [], queueIndex: -1, queueLabel: '', current: null, currentSource: '',
  shuffle: false, repeat: 'off',
  tab: 'feed',
  screen: { name: 'feed', param: null },
  screenStack: [],
  feedChip: null, feedData: null, quickPicks: null,
  search: { q: '', tab: 'Tracks', results: null, topResult: null },
  statsSort: 'Recent',
  playerOpen: false, playerTab: 'lyrics', // lyrics | queue (right panel tabs)
  lyrics: { trackId: null, lines: [], plain: null, synced: false },
  sleep: { timeoutId: null, atEnd: false, minutes: 0 },
  fading: false, retried: false, lastErrorAt: 0,
  artworkScheme: null, artworkSeed: null,
  restorePos: 0, seekOnLoad: null,
  scrollPos: {},
};
try {
  const v2 = localStorage.getItem(LS_KEY);
  const v1raw = localStorage.getItem('lastwave-desktop-v1');
  const saved = v2 ? JSON.parse(v2) : (v1raw ? JSON.parse(v1raw) : null);
  if (saved) {
    state.settings = { ...DEFAULT_SETTINGS(), ...(saved.settings || {}) };
    if (v1raw && !v2 && saved.settings?.eqBands?.length === 10) {
      // migrate 10-band gains onto the nearest 15-band frequencies
      const oldFreqs = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
      state.settings.eqBands = EQ_FREQS.map((f) => {
        let best = 0, bd = 1e9;
        oldFreqs.forEach((of, i) => { const d = Math.abs(Math.log2(of / f)); if (d < bd) { bd = d; best = saved.settings.eqBands[i] || 0; } });
        return best;
      });
      delete state.settings.theme; delete state.settings.dynamicColor;
    }
    state.liked = saved.liked || {};
    state.likedOrder = saved.likedOrder || [];
    state.playlists = saved.playlists || [];
    state.downloads = saved.downloads || [];
    state.shuffle = !!saved.shuffle;
    state.repeat = saved.repeat || 'off';
    state.recentSearches = saved.recentSearches || [];
    if (Array.isArray(saved.history)) {
      state.history = saved.history.map((h) => h && h.track ? h : { track: h, plays: 1, lastAt: 0 }).filter((h) => h.track?.id);
    }
    state.playCounts = saved.playCounts || {};
    state.listenSeconds = saved.listenSeconds || 0;
    state.exclusions = saved.exclusions || {};
    state.hiddenSections = saved.hiddenSections || [];
    state.episodeProgress = saved.episodeProgress || {};
    state.playStats = saved.playStats || {};
    if (!Object.keys(state.playStats).length && state.history.length) {
      // Migrate pre-stats history: assume ~1 min listened per recorded play.
      for (const h of state.history) {
        const plays = h.plays || state.playCounts[h.track.id] || 1;
        state.playStats[h.track.id] = { id: h.track.id, track: h.track, playMs: plays * 60000, plays, skips: 0, lastAt: h.lastAt || 0 };
      }
    }
    if (Array.isArray(saved.queue) && saved.queue.length) {
      state.queue = saved.queue.filter((t) => t?.id && !String(t.id).startsWith('local:')).slice(0, 300);
      state.queueIndex = clamp(saved.queueIndex ?? -1, -1, state.queue.length - 1);
      if (state.queueIndex >= 0) state.current = state.queue[state.queueIndex];
      state.restorePos = saved.queuePos || 0;
      state.queueLabel = saved.queueLabel || '';
      state.currentSource = saved.currentSource || '';
    }
  }
} catch { /* corrupted storage — start fresh */ }
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        settings: state.settings, liked: state.liked, likedOrder: state.likedOrder,
        playlists: state.playlists, history: state.history.slice(0, 150),
        downloads: state.downloads.slice(0, 100), playCounts: state.playCounts,
        playStats: Object.fromEntries(Object.entries(state.playStats).sort((a, b) => (b[1].lastAt || 0) - (a[1].lastAt || 0)).slice(0, 300)),
        exclusions: state.exclusions, hiddenSections: state.hiddenSections, episodeProgress: state.episodeProgress,
        listenSeconds: Math.floor(state.listenSeconds), recentSearches: state.recentSearches.slice(0, 20),
        shuffle: state.shuffle, repeat: state.repeat,
        queue: state.queue.map(({ localUrl, ...t }) => t), queueIndex: state.queueIndex,
        queuePos: Math.floor(audio.currentTime || 0), queueLabel: state.queueLabel, currentSource: state.currentSource,
      }));
    } catch { /* storage unavailable */ }
  }, 250);
}

/* ─────────────────────────── dom + api ─────────────────────────── */
const audio = $('#audio');
const screenHost = $('#screenHost');
const playerBarEl = $('#playerBar');
const playerEl = $('#fullPlayer');
/* liquid-glass-react mounts (renderer/glass-bundle.js): renders real
   LiquidGlass surfaces into [data-lg] placeholders. No-op if bundle absent. */
function mountGlass(root = document) {
  try { window.LwGlass?.mountAll(root); } catch { /* CSS glass fallback remains */ }
}
const LG = (radius, disp = 48, extra = '') => `<span class="lg-mount" data-lg data-lg-radius="${radius}" data-lg-disp="${disp}" ${extra}></span>`;
async function api(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = 'toast' + (type ? ' ' + type : '');
  el.textContent = msg;
  $('#toastRoot').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 3200);
}

/* ─────────────────────────── theme application ─────────────────────────── */
const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches;
function isDarkMode() {
  const m = state.settings.themeMode;
  return m === 'dark' || (m === 'system' && systemDark());
}
let currentScheme = null;
function applyTheme() {
  const dark = isDarkMode();
  currentScheme = buildScheme(state.settings.seed, dark, { signature: state.settings.signature, amoled: state.settings.amoled });
  applyVars(currentScheme);
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  save();
}
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (state.settings.themeMode === 'system') applyTheme();
});

/* artwork colour (for the player's artwork scheme, like buildArtworkSchemes) */
const accentCache = new Map();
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
          if (mx < 40 || mx > 238 || mx - mn < 16) continue;
          r += R; g += G; b += B; n++;
        }
        if (!n) return resolve(null);
        resolve(`#${(((r / n) | 0) << 16 | ((g / n) | 0) << 8 | ((b / n) | 0)).toString(16).padStart(6, '0')}`);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
async function applyArtworkScheme(track) {
  if (!track) return;
  if (!state.settings.dynamicArtwork || !track.thumbnail) { state.artworkScheme = null; return; }
  if (!accentCache.has(track.id)) accentCache.set(track.id, await sampleAccent(track.thumbnail));
  const seed = accentCache.get(track.id);
  state.artworkSeed = seed;
  state.artworkScheme = seed ? buildScheme(seed, true, { signature: false, amoled: state.settings.amoled }) : null;
  if (playerEl && !playerEl.hidden) paintPlayerScheme();
  if (track.thumbnail) $('#stageBg').style.backgroundImage = `linear-gradient(rgba(8,8,12,.52),rgba(8,8,12,.72)), url("${hiResThumb(track.thumbnail)}")`;
}
function paintPlayerScheme() {
  const scheme = state.artworkScheme || currentScheme;
  if (!scheme) return;
  playerEl.style.setProperty('--fp-primary', scheme['--primary']);
  playerEl.style.setProperty('--fp-on-primary', scheme['--on-primary']);
  waveState.primary = scheme['--primary'];
  drawWave(true);
}

/* ─────────────────────────── library helpers ─────────────────────────── */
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
    toast(`Liked "${track.title}"`);
  }
  save();
  syncLikeButtons();
  if (isLiked(track.id)) {
    $$(`[data-like="${track.id}"]`).forEach((b) => b.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }],
      { duration: 300, easing: 'cubic-bezier(.34,1.56,.64,1)' }
    ));
  }
  if (state.screen.name === 'liked') renderScreen(false);
}
function recordPlay(track) {
  if (!track?.id || String(track.id).startsWith('local:')) return;
  state.playCounts[track.id] = (state.playCounts[track.id] || 0) + 1;
  const prev = state.history.filter((h) => h.track.id !== track.id);
  state.history = [{ track, plays: state.playCounts[track.id], lastAt: Date.now() }, ...prev].slice(0, 150);
  const st = state.playStats[track.id] || { id: track.id, track, playMs: 0, plays: 0, skips: 0, lastAt: 0 };
  st.track = track;
  st.plays = state.playCounts[track.id];
  st.lastAt = Date.now();
  if (state.currentSource) st.source = state.currentSource;
  state.playStats[track.id] = st;
  save();
}
function markSkipIfEarly() {
  const t = state.current;
  if (!t?.id || String(t.id).startsWith('local:')) return;
  const st = state.playStats[t.id];
  if (st && (audio.currentTime || 0) < 10) st.skips = (st.skips || 0) + 1;
}
function ensureShuffleOrder() {
  if (state.shuffle && state.queue.length > 1 && !state.shuffleOrder?.length) {
    state.shuffleOrder = shuffledIndices(state.queue.length, state.queueIndex);
  }
}
function appendTracksToQueue(tracks) {
  const base = state.queue.length;
  state.queue.push(...tracks);
  if (state.shuffleOrder) tracks.forEach((_, i) => { state.shuffleOrder = appendToOrder(state.shuffleOrder, base + i); });
}
function rebuildShuffleAfterEdit() {
  state.shuffleOrder = state.shuffle && state.queue.length > 1
    ? rebuildOrder(state.queue.length, state.queueIndex)
    : null;
}
const getPlaylist = (id) => state.playlists.find((p) => p.id === id) || null;

/* ─────────────────────────── EQ (15-band WebAudio) ─────────────────────────── */
const EQ_PRESETS = {
  Flat: Array(15).fill(0),
  'Bass boost': [6, 6, 5.5, 5, 4, 3, 1.8, 0.8, 0, 0, 0, 0, 0, 0, 0],
  Vocal: [-2, -1.5, -1, 0.5, 2, 3.5, 4.5, 5, 4.5, 3.5, 2, 1, 0, -1, -2],
  'Treble boost': [0, 0, 0, 0, -0.5, -1, -0.5, 0.5, 1.5, 3, 4.5, 5.5, 6, 6, 6],
  Dance: [4.5, 4, 3, 2, 1.5, 2.5, 3.5, 3.5, 3, 2.5, 2.5, 3.5, 4, 4.5, 4],
  Soft: [-3, -2.5, -2, -1.5, -0.5, 0, 0.5, 1, 0.5, 0, -0.5, -1.5, -2.5, -3, -3],
};
const HEADPHONE_PRESETS = [
  { name: 'CMF by Nothing Buds Pro 2', meta: 'Rtings • Bruel & Kjaer 5128', bands: [2, 3.5, 5, 4.5, 3, 1, -1, -2.5, -3.5, -2, 0.5, 2.5, 3.5, 2, -1] },
  { name: 'Generic earbuds', meta: 'Diffusely tuned • Lab target', bands: [3, 4, 4.5, 3.5, 2, 0.5, -1, -2, -2.5, -1, 1, 2.5, 3, 2, 0] },
  { name: 'Over-ear studio', meta: 'Harman over-ear 2018', bands: [4, 5, 5.5, 4.5, 3, 1.5, 0, -1, -2, -1.5, 0.5, 2, 3.5, 3.5, 1.5] },
  { name: 'In-ear monitors', meta: 'Harman in-ear 2019', bands: [1.5, 2.5, 3.5, 3, 2, 0.5, -0.5, -1.5, -3, -2, 0, 2, 3, 2.5, 0.5] },
  { name: 'Bluetooth speaker', meta: 'Nearfield • Diffuse-field', bands: [5, 5.5, 5, 4, 2.5, 1, -0.5, -1.5, -2, -1, 0.5, 1.5, 2.5, 3, 2] },
];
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
      node.connect(f); node = f;
      return f;
    });
    node.connect(actx.destination);
    applyEq();
  } catch (e) {
    console.warn('EQ unavailable', e);
    toast('Equalizer could not start in this engine', 'error');
  }
}
function effectiveBands() {
  const b = [...state.settings.eqBands];
  b[0] += state.settings.eqBass || 0;
  b[1] += (state.settings.eqBass || 0) * 0.5;
  b[14] += state.settings.eqTilt || 0;
  b[13] += (state.settings.eqTilt || 0) * 0.6;
  return b;
}
function applyEq() {
  if (!actx) return;
  const on = state.settings.eqOn;
  const bands = effectiveBands();
  eqNodes.forEach((n, i) => n.gain.setTargetAtTime(on ? clamp(bands[i] || 0, -14, 14) : 0, actx.currentTime, 0.03));
}

/* ─────────────────────────── playback engine ─────────────────────────── */
function streamSrc(track, fresh = false) {
  if (track.localUrl) return track.localUrl;
  if (!track.id) return '';
  return `/stream/${track.id}?quality=${encodeURIComponent(state.settings.quality)}${fresh ? '&fresh=1' : ''}`;
}
const warmCache = new Set();
function warmStream(track) {
  if (!track?.id || String(track.id).startsWith('local:')) return;
  const key = `${track.id}|${state.settings.quality}`;
  if (warmCache.has(key)) return;
  warmCache.add(key);
  fetch(`/stream/${track.id}?quality=${encodeURIComponent(state.settings.quality)}&warm=1`, { headers: { Range: 'bytes=0-0' } })
    .then((r) => r.body?.cancel())
    .catch(() => warmCache.delete(key));
}
let hoverTimer = null;
document.addEventListener('mouseover', (e) => {
  const row = e.target.closest('[data-warm-id]');
  if (!row) return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => warmStream({ id: row.dataset.warmId }), 350);
});
async function enrichTrack(track) {
  if (!track?.id || String(track.id).startsWith('local:')) return track;
  const needs = !track.title || track.durationSec == null || track.artistText === undefined;
  if (!needs) return track;
  try {
    const full = await api(`/api/track/${track.id}`);
    return {
      ...full, ...track,
      title: track.title && track.title !== 'Unknown title' ? track.title : full.title,
      artistText: track.artistText || full.artistText,
      artists: track.artists?.length ? track.artists : full.artists,
      album: track.album || full.album,
      durationSec: track.durationSec ?? full.durationSec,
      thumbnail: track.thumbnail || full.thumbnail,
    };
  } catch { return track; }
}
function hasNextNormal() {
  return state.queueIndex < state.queue.length - 1 || (state.repeat === 'all' && state.queue.length > 1);
}
const JUNK_RE = /mashup|mash up|jukebox|megamix|non.?stop|full album|full songs|compilation|slowed|bass boosted|8d audio|karaoke|ringtone|instrumental|sped up/i;
async function refillAutomix() {
  const cur = state.queue[state.queueIndex];
  if (!cur?.id || String(cur.id).startsWith('local:')) return null;
  try {
    const { tracks } = await api(`/api/upnext/${cur.id}?automix=1`);
    const seen = new Set(state.queue.map((t) => t.id));
    const artistCounts = new Map();
    for (const t of state.queue.slice(-12)) {
      const a = (t.artists?.[0]?.name || t.artistText || '').toLowerCase();
      if (a) artistCounts.set(a, (artistCounts.get(a) || 0) + 1);
    }
    const fresh = [];
    for (const t of tracks) {
      if (!t?.id || seen.has(t.id) || JUNK_RE.test(t.title || '')) continue;
      const a = (t.artists?.[0]?.name || t.artistText || '').toLowerCase();
      if (a && (artistCounts.get(a) || 0) >= 3) continue;
      if (a) artistCounts.set(a, (artistCounts.get(a) || 0) + 1);
      seen.add(t.id);
      fresh.push(t);
      if (fresh.length >= 25) break;
    }
    if (fresh.length) {
      const baseIdx = state.queue.length;
      state.queue.push(...fresh);
      if (state.shuffleOrder) fresh.forEach((_, i) => { state.shuffleOrder = appendToOrder(state.shuffleOrder, baseIdx + i); });
      save();
      renderQueuePane();
      if (state.queue[state.queueIndex + 1]) warmStream(state.queue[state.queueIndex + 1]);
    }
    return fresh.length ? fresh : tracks;
  } catch { return null; }
}
async function playQueueAt(list, idx, label = '', source = '') {
  state.queue = [...list];
  state.queueIndex = idx;
  state.queueLabel = label;
  state.currentSource = source || label;
  state.shuffleOrder = state.shuffle && state.queue.length > 1 ? shuffledIndices(state.queue.length, idx) : null;
  await loadCurrent(true);
}
let loadToken = 0;
async function loadCurrent(autoplay) {
  const token = ++loadToken;
  let track = state.queue[state.queueIndex];
  if (!track) return;
  track = await enrichTrack(track);
  if (token !== loadToken) return; // superseded by a newer load (rapid next clicks)
  state.queue[state.queueIndex] = track;
  state.current = track;
  state.retried = false;
  state.errorRetries = 0;
  state.lyrics = { trackId: track.id, lines: [], plain: null, synced: false };
  audio.src = streamSrc(track);
  if (track.podcast && state.episodeProgress[track.id] > 10) state.seekOnLoad = state.episodeProgress[track.id];
  audio.playbackRate = state.settings.rate;
  try { audio.preservesPitch = !state.settings.pitchBend; } catch { /* noop */ }
  if (state.settings.eqOn) ensureEqGraph();
  recordPlay(track);
  updateMediaSession();
  warmStream(state.queue[state.queueIndex + 1]);
  warmStream(state.queue[state.queueIndex + 2]);
  syncChrome();
  syncPlayerInfo();
  loadLyrics(track);
  applyArtworkScheme(track);
  save();
  if (autoplay) {
    state.pendingPlay = true;
    try { await audio.play(); }
    catch (e) {
      if (e?.name === 'AbortError') {
        // Superseded by a newer load or src change mid-play: the canplay
        // handler retries once data for the current track arrives.
        if (token !== loadToken) state.pendingPlay = false;
      } else if (e?.name === 'NotAllowedError') {
        state.pendingPlay = false;
      } else {
        state.pendingPlay = false;
        toast(`Couldn't play "${track.title}"`, 'error');
      }
    }
    // Watchdog: a cold resolve can leave the element waiting forever with no
    // error event. Reload the stream fresh if nothing arrives.
    const armWatchdog = (delayMs) => setTimeout(() => {
      if (token !== loadToken || !state.pendingPlay) return;
      if (audio.readyState === 0 || (audio.currentTime || 0) < 1) {
        console.warn(`[playback-watchdog] reloading stream for ${track.id}`);
        // Non-fresh reload: re-requests /stream which joins the deduped
        // in-flight resolve instead of spawning a competing extraction.
        audio.src = streamSrc(track);
        audio.play().catch(() => { /* canplay retry still armed */ });
        armWatchdog(55000);
      }
    }, delayMs);
    armWatchdog(45000);
  } else {
    state.pendingPlay = false;
  }
}
async function togglePlay() {
  if (!state.current) {
    if (state.queue.length) { await loadCurrent(true); return; }
    if (state.history.length) { await playQueueAt(state.history.map((h) => h.track), 0, 'Recently played', 'History'); return; }
    toast('Pick a song first');
    return;
  }
  if (audio.paused) {
    if (state.settings.eqOn) ensureEqGraph();
    try { await audio.play(); } catch { /* surfaced by error handler */ }
  } else audio.pause();
}
async function nextTrack(manual = true) {
  if (!state.queue.length) return;
  state.fading = false;
  if (!manual && state.repeat === 'one') { audio.currentTime = 0; await audio.play().catch(() => {}); return; }
  if (manual) markSkipIfEarly();
  ensureShuffleOrder();
  if (state.shuffleOrder) {
    const n = nextIndexInOrder(state.shuffleOrder, state.queueIndex, { repeatAll: state.repeat === 'all' });
    if (n >= 0) { state.queueIndex = n; await loadCurrent(true); return; }
    if (!manual && state.settings.automix) {
      const fresh = await refillAutomix();
      if (fresh?.length) { state.queueIndex = nextIndexInOrder(state.shuffleOrder, state.queueIndex); await loadCurrent(true); return; }
    }
    if (manual) {
      // manual next at the end of the permutation wraps to its start (ExoPlayer behaviour)
      state.queueIndex = state.shuffleOrder[0];
      await loadCurrent(true);
      return;
    }
    audio.pause();
    return;
  }
  const atEnd = state.queueIndex >= state.queue.length - 1;
  if (!atEnd) state.queueIndex++;
  else if (state.repeat === 'all' && state.queue.length > 1) state.queueIndex = 0;
  else if (!manual && state.settings.automix) {
    const fresh = await refillAutomix();
    if (fresh?.length) state.queueIndex++; else { audio.pause(); return; }
  } else if (manual) {
    state.queueIndex = 0;
    if (state.queue.length === 1) audio.currentTime = 0;
  } else { audio.pause(); return; }
  await loadCurrent(true);
}
async function prevTrack() {
  if (!state.queue.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  markSkipIfEarly();
  ensureShuffleOrder();
  if (state.shuffleOrder) {
    const p = prevIndexInOrder(state.shuffleOrder, state.queueIndex);
    if (p >= 0) state.queueIndex = p;
  } else if (state.queueIndex > 0) state.queueIndex--;
  await loadCurrent(true);
}
function cycleRepeat() {
  state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
  save(); syncTransportButtons();
  toast(`Repeat: ${state.repeat === 'off' ? 'off' : state.repeat === 'all' ? 'all' : 'one'}`);
}
function toggleShuffle() {
  state.shuffle = !state.shuffle;
  state.shuffleOrder = state.shuffle && state.queue.length > 1
    ? shuffledIndices(state.queue.length, state.queueIndex)
    : null;
  save(); syncTransportButtons();
  toast(state.shuffle ? 'Shuffle on' : 'Shuffle off');
}
async function startRadioFrom(track) {
  if (!track?.id) return;
  state.queue = [track];
  state.queueIndex = 0;
  state.queueLabel = 'Radio';
  state.currentSource = 'Radio';
  await loadCurrent(true);
  await refillAutomix();
  toast(`Radio started — ${state.queue.length} songs queued`);
}

/* sleep timer */
function setSleep(minutes) {
  clearTimeout(state.sleep.timeoutId);
  state.sleep = { timeoutId: null, atEnd: minutes === 'end', minutes: minutes === 'end' ? 0 : minutes };
  if (typeof minutes === 'number' && minutes > 0) {
    state.sleep.timeoutId = setTimeout(() => {
      audio.pause();
      toast('Sleep timer finished');
      state.sleep = { timeoutId: null, atEnd: false, minutes: 0 };
      syncTransportButtons();
    }, minutes * 60 * 1000);
    toast(`Sleep timer: ${minutes} min`);
  } else if (minutes === 'end') toast('Sleep timer: end of song');
  else toast('Sleep timer off');
  syncTransportButtons();
}

/* ─────────────────────────── lyrics ─────────────────────────── */
const lyricsCache = new Map();
async function loadLyrics(track) {
  const token = (state.lyricsToken = (state.lyricsToken || 0) + 1);
  if (!track || String(track.id).startsWith('local:')) { renderLyrics(); return; }
  let data = lyricsCache.get(track.id);
  if (!data) {
    try {
      const params = new URLSearchParams({ title: track.title || '', artist: track.artistText || '' });
      if (track.durationSec) params.set('duration', String(track.durationSec));
      data = await api(`/api/lyrics?${params}`);
      lyricsCache.set(track.id, data);
    } catch { data = { lines: [], plain: null, synced: false }; }
  }
  if (token !== state.lyricsToken) return;
  state.lyrics = { trackId: track.id, lines: data.lines || [], plain: data.plain, synced: !!data.synced };
  renderLyrics();
  updateLyrics(true);
}
function renderLyrics() {
  const box = $('#lyricsScroll');
  if (!box) return;
  const { lines, plain, synced } = state.lyrics;
  if (lines.length && synced) {
    box.innerHTML = lines.map((l, i) =>
      `<div class="lyric-line" data-action="lyric-seek" data-time="${l.time}" data-idx="${i}">${String(l.text || '♪').split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' ')}</div>`).join('');
  } else if (plain) {
    box.innerHTML = `<div class="lyrics-plain">${esc(plain)}</div>`;
  } else if (state.current) {
    box.innerHTML = '<div class="lyrics-plain">No lyrics found for this song yet.\n\nLyrics come from LRCLIB — popular tracks usually have synced lyrics.</div>';
  } else {
    box.innerHTML = '<div class="lyrics-plain">Play a song to see its lyrics.</div>';
  }
  updateLyrics(true);
}
let lastLyricIdx = -999;
function updateLyrics(force = false) {
  if (playerEl.hidden || state.playerTab !== 'lyrics') return;
  const { lines, synced } = state.lyrics;
  if (!lines.length || !synced) return;
  const t = (audio.currentTime || 0) + (state.settings.lyricOffset || 0);
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time != null && lines[i].time <= t) idx = i; else break;
  }
  // word-level progress within the active line (BetterLyrics-style fill)
  const active = idx >= 0 ? lines[idx] : null;
  const next = idx + 1 < lines.length ? lines[idx + 1] : null;
  let frac = 1;
  if (active && next && next.time > active.time) frac = clamp((t - active.time) / (next.time - active.time), 0, 1);
  if (!force && idx === lastLyricIdx && !state.lyricsWordTick) return;
  const rows = $$('#lyricsScroll .lyric-line');
  rows.forEach((el, i) => {
    el.classList.toggle('active', i === idx);
    el.classList.toggle('past', i < idx && idx >= 0);
    if (i === idx) {
      const words = el.querySelectorAll('.w');
      const sung = Math.floor(words.length * frac);
      words.forEach((w, wi) => w.classList.toggle('sung', wi < sung));
    }
  });
  if (idx !== lastLyricIdx) {
    const el = rows[idx];
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  lastLyricIdx = idx;
}
function lyricsToLrc(lines) {
  const pad = (v, n) => String(v).padStart(n, '0');
  return lines.filter((l) => l.time != null).map((l) => {
    const m = Math.floor(l.time / 60), s = l.time - m * 60;
    return `[${pad(m, 2)}:${pad(Math.floor(s), 2)}.${pad(Math.floor((s % 1) * 100), 2)}]${l.text}`;
  }).join('\n');
}

/* ─────────────────────────── downloads ───────────────────────── */
async function downloadTrack(track) {
  if (!track?.id || String(track.id).startsWith('local:')) { toast('Only online tracks can be downloaded', 'error'); return; }
  toast(`Downloading "${track.title}"…`);
  let lyricsText = null;
  if (state.settings.downloadLyrics) {
    try {
      const d = lyricsCache.get(track.id) || await api(`/api/lyrics?${new URLSearchParams({ title: track.title || '', artist: track.artistText || '', duration: track.durationSec ? String(track.durationSec) : '' })}`);
      if (d?.lines?.length) lyricsText = lyricsToLrc(d.lines);
    } catch { /* optional */ }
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
      document.body.appendChild(a); a.click(); a.remove();
      state.downloads.unshift({ id: track.id, title: track.title, artist: track.artistText || '', filename: track.title, path: 'Browser downloads folder', at: Date.now() });
      if (lyricsText) {
        const blob = new Blob([lyricsText], { type: 'text/plain' });
        const l = document.createElement('a');
        l.href = URL.createObjectURL(blob);
        l.download = `${track.title}.lrc`;
        document.body.appendChild(l); l.click(); l.remove();
        setTimeout(() => URL.revokeObjectURL(l.href), 4000);
      }
      toast('Download started');
    }
    save();
    if (state.screen.name === 'downloads') renderScreen(false);
  } catch (e) {
    toast(`Download failed: ${e.message}`, 'error');
  }
}

/* ─────────────────────────── chrome: sidebar + player bar ─────────────────────────── */
const TAB_SCREENS = ['feed', 'stats', 'library'];
function syncChrome() {
  document.body.classList.toggle('is-paused', audio.paused);
  syncSidebar();
  renderPlayerBar();
  mountGlass(document);
}
function syncSidebar() {
  const active = TAB_SCREENS.includes(state.screen.name) ? state.screen.name : state.screen.name;
  $$('#sideNav [data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === active || (active === 'liked' && b.dataset.nav === 'library') || (active === 'localplaylist' && b.dataset.nav === 'library')));
  const lc = $('#likedCount');
  if (lc) lc.textContent = state.likedOrder.length || '';
  const list = $('#sidebarPlaylists');
  if (list) {
    list.innerHTML = state.playlists.length
      ? state.playlists.map((p) => `<button class="side-playlist-item ${state.screen.name === 'localplaylist' && state.screen.param === p.id ? 'active' : ''}" data-action="open-local-playlist" data-id="${esc(p.id)}">${icon('queueMusic', 17)}<span class="pl-name">${esc(p.name)}</span><span class="pl-count">${p.tracks.length}</span></button>`).join('')
      : '<div style="padding:2px 12px 6px;color:var(--on-surface-variant);font-size:12px">No playlists yet.</div>';
  }
  const back = $('#backBtn'), fwd = $('#fwdBtn');
  if (back) back.style.opacity = (state.screenStack.length || !TAB_SCREENS.includes(state.screen.name)) && state.screen.name !== 'feed' ? '' : '.35';
  if (fwd) fwd.style.opacity = state.fwdStack.length ? '' : '.35';
}
function renderPlayerBar() {
  const t = state.current;
  const art = $('#pbArt'), title = $('#pbTitle'), artist = $('#pbArtist');
  if (!art) return;
  art.src = t?.thumbnail ? hiResThumb(t.thumbnail) : 'icon.svg';
  title.textContent = t?.title || 'Nothing playing';
  artist.textContent = t?.artistText || (t ? '' : 'Pick a song to get started');
  const dur = audio.duration || t?.durationSec || 0;
  const durEl = $('#pbDur');
  if (durEl) durEl.textContent = fmtTime(dur);
  const like = $('#pbLike');
  if (like) like.classList.toggle('liked', !!t && isLiked(t.id));
  const mute = $('#pbMute');
  if (mute) mute.innerHTML = icon(audio.muted || audio.volume === 0 ? 'volumeOff' : 'volume', 20);
}
function syncLikeButtons() {
  const liked = state.current ? isLiked(state.current.id) : false;
  $$('[data-like-current]').forEach((b) => b.classList.toggle('liked', liked));
}
function syncTransportButtons() {
  const playing = !audio.paused;
  $$('.play-toggle-icon').forEach((el) => { el.innerHTML = icon(playing ? 'pause' : 'play', Number(el.dataset.iconSize || 24)); });
  $$('.play-pill-label').forEach((el) => { el.textContent = playing ? 'Pause' : 'Play'; });
  $$('.shuffle-btn').forEach((b) => b.classList.toggle('active', state.shuffle));
  $$('.repeat-btn').forEach((b) => b.classList.toggle('active', state.repeat !== 'off'));
  document.body.classList.toggle('is-paused', !playing);
  renderPlayerBar();
  markPlayingRows();
}

/* ─────────────────────────── shared components ─────────────────────────── */
const avatarHTML = () => `<span class="avatar"><span class="avatar-inner">${icon('person', 20)}</span></span>`;
function headerHTML({ title, brand = false, back = false, actions = '' }) {
  return `<div class="app-header">${LG(24, 36)}<div class="header-row">
    ${back ? `<button class="icon-btn back-btn" data-action="back" aria-label="Back">${icon('arrowBack', 20)}</button>` : ''}
    <div class="header-title">${brand ? `${logoSvg(36)}<span class="brand-title">Desktopify</span>` : `<span class="screen-title">${esc(title)}</span>`}</div>
    <div class="header-actions">${actions}</div>
  </div></div>`;
}
const searchActionBtn = `<button class="icon-btn" data-action="open-search" aria-label="Search">${icon('search', 23)}</button>`;
const avatarActionBtn = `<button class="icon-btn" style="width:44px;height:44px" data-action="open-settings" aria-label="Settings">${avatarHTML()}</button>`;
function artistLinksHTML(track) {
  if (track.artists?.length) {
    return track.artists.map((a) => a.id
      ? `<button data-action="open-artist" data-id="${esc(a.id)}">${esc(a.name)}</button>`
      : esc(a.name)).join(', ');
  }
  return esc(track.artistText || '');
}
function trackRowHTML(track, idx, list = 'view', { grouped = true, showDuration = false } = {}) {
  const isCur = state.current && track.id === state.current.id;
  return `<div class="trow ${grouped ? 'grouped' : ''} ${isCur ? 'playing' : ''}" data-action="play-row" data-list="${list}" data-idx="${idx}" data-warm-id="${esc(track.id || '')}" title="${esc(track.title)}">
    <img class="art" src="${esc(track.thumbnail || 'icon.svg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icon.svg'">
    <div class="texts">
      <div class="tt">${isCur && !audio.paused ? '<span class="eq-bars"><i></i><i></i><i></i></span>' : ''}${esc(track.title)}</div>
      <div class="ts">${artistLinksHTML(track)}${track.album?.name ? ` • ${esc(track.album.name)}` : ''}</div>
    </div>
    ${showDuration && track.durationSec != null ? `<span class="dur">${fmtTime(track.durationSec)}</span>` : ''}
    <button class="icon-btn more" data-action="track-menu" data-list="${list}" data-idx="${idx}" aria-label="More options">${icon('moreVert', 20)}</button>
  </div>`;
}
function markPlayingRows() {
  $$('.trow').forEach((r) => {
    const track = listFor(r.dataset.list)[Number(r.dataset.idx)];
    const isCur = track && state.current && track.id === state.current.id;
    r.classList.toggle('playing', !!isCur);
    const tt = r.querySelector('.tt');
    if (tt && isCur) {
      if (!tt.querySelector('.eq-bars')) tt.insertAdjacentHTML('afterbegin', !audio.paused ? '<span class="eq-bars"><i></i><i></i><i></i></span>' : '');
    }
  });
}
function listFor(name) {
  if (name === 'because') return state.becauseTracks || [];
  if (String(name).startsWith('shelf-')) return state.shelfTracks?.[name] || [];
  if (name === 'queue') return state.queue;
  if (name === 'upnext') return state.queue.slice(state.queueIndex + 1);
  if (name === 'localpl') return getPlaylist(state.screen.param)?.tracks || [];
  if (name === 'liked') return state.likedOrder.map((id) => state.liked[id]).filter(Boolean);
  return state.viewTracks || [];
}
function sectionHeadHTML(title, { subtitle = null, addQueue = false, shuffle = false, seeAll = false } = {}) {
  return `<div class="section-head"><div class="titles">
    <div class="section-title">${esc(title)}</div>
    ${subtitle ? `<div class="section-sub">${esc(subtitle)}</div>` : ''}
  </div>
  ${addQueue ? `<button class="section-action plain" data-action="section-add-queue" title="Add to queue" aria-label="Add to queue">${icon('queuePlus', 19)}</button>` : ''}
  ${shuffle ? `<button class="section-action plain" data-action="section-shuffle" title="Shuffle" aria-label="Shuffle">${icon('shuffle', 18)}</button>` : ''}
  ${seeAll ? `<button class="section-action see-all" data-action="section-see-all" aria-label="See all">${icon('chevR', 17)}</button>` : ''}
  </div>`;
}
function cardHTML(item) {
  const round = item.kind === 'artist';
  const isWide = item.kind === 'video';
  if (isWide) {
    return `<button class="wide-card" data-action="open-card" data-kind="${esc(item.kind)}" data-id="${esc(item.id || '')}" data-videoid="${esc(item.videoId || '')}">
      <div class="wide-art"><img src="${esc(item.thumbnail || 'icon.svg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icon.svg'"></div>
      <div class="sq-title">${esc(item.title)}</div><div class="sq-sub">${esc(item.subtitle || '')}</div></button>`;
  }
  return `<button class="sq-card" data-action="open-card" data-kind="${esc(item.kind)}" data-id="${esc(item.id || '')}" data-videoid="${esc(item.videoId || '')}">
    <div class="sq-art ${round ? 'round' : ''}">${item.badge ? `<span class="card-badge">${esc(item.badge)}</span>` : ''}<img src="${esc(item.thumbnail || 'icon.svg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icon.svg'"></div>
    <div class="sq-title">${esc(item.title)}</div><div class="sq-sub">${esc(item.subtitle || '')}</div></button>`;
}
function skeletonRows(n = 5) {
  return Array.from({ length: n }, () => `<div class="skel" style="height:66px;margin:0 14px 8px"></div>`).join('');
}
function errorBoxHTML(err, action) {
  return `<div class="error-state"><h3>Couldn't load this</h3><p>${esc(err?.message || err)}</p><button class="btn-tonal" data-action="${action}">Retry</button></div>`;
}
function emptyStateHTML(ic, title, body, btn = '') {
  return `<div class="empty-state"><div class="ic">${icon(ic, 52)}</div><h3>${esc(title)}</h3><p>${body}</p>${btn}</div>`;
}

/* ─────────────────────────── navigation ─────────────────────────── */
function setScroll(key) {
  const el = $('#currentScreen');
  if (el) state.scrollPos[key] = el.scrollTop;
}
function showScreen(name, param = null, { push = true, tabSync = true } = {}) {
  setScroll(`${state.screen.name}:${state.screen.param || ''}`);
  if (push) { state.screenStack.push({ name: state.screen.name, param: state.screen.param }); state.fwdStack = []; }
  else state.screenStack = [];
  if (tabSync && TAB_SCREENS.includes(name)) state.tab = name;
  state.screen = { name, param };
  renderScreen(true);
}
function goBack() {
  const prev = state.screenStack.pop();
  if (prev) {
    state.fwdStack.push({ name: state.screen.name, param: state.screen.param });
    state.screen = prev;
    if (TAB_SCREENS.includes(prev.name)) state.tab = prev.name;
    renderScreen(true);
  } else if (!TAB_SCREENS.includes(state.screen.name)) {
    state.tab = 'feed';
    state.screen = { name: 'feed', param: null };
    renderScreen(true);
  }
}
function goForward() {
  const next = state.fwdStack.pop();
  if (!next) return;
  state.screenStack.push({ name: state.screen.name, param: state.screen.param });
  state.screen = next;
  if (TAB_SCREENS.includes(next.name)) state.tab = next.name;
  renderScreen(true);
}
function openTab(tab) {
  state.screenStack = [];
  state.fwdStack = [];
  state.tab = tab;
  state.screen = { name: tab, param: null };
  renderScreen(true);
}
function renderScreen(restoreScroll = false) {
  closeSheet();
  const renderers = {
    feed: renderFeed, stats: renderStats, library: renderLibrary,
    search: renderSearch, album: () => renderAlbum(state.screen.param),
    artist: () => renderArtist(state.screen.param), playlist: () => renderPlaylist(state.screen.param),
    liked: renderLiked, localplaylist: () => renderLocalPlaylist(state.screen.param),
    history: renderHistory, downloads: renderDownloads,
    settings: renderSettings, appearance: renderAppearance, audio: renderAudioSettings,
    autoeq: renderAutoEQ,
    genres: renderGenres, genre: () => renderGenreDetail(state.screen.param),
    newreleases: renderNewReleases, podcasts: renderPodcasts,
    statsdetail: renderStatsDetail, homesections: renderHomeSections,
    excluded: renderExcluded, storage: renderStorage,
  };
  (renderers[state.screen.name] || renderFeed)();
  syncChrome();
  mountGlass(document);
  if (restoreScroll) {
    requestAnimationFrame(() => {
      const el = $('#currentScreen');
      if (el) el.scrollTop = state.scrollPos[`${state.screen.name}:${state.screen.param || ''}`] || 0;
    });
  }
  screenHost.scrollTop = 0;
}
function mountScreen(html, id = 'currentScreen') {
  const cls = TAB_SCREENS.includes(state.screen.name) ? ' tab-screen' : '';
  screenHost.innerHTML = `<div class="screen${cls}" id="${id}"><div class="screen-content">${html}</div></div>`;
  return $(`#${id}`);
}

/* ─────────────────────────── Feed ─────────────────────────── */
const TASTE_TAGS = ['Pop', 'Rock', 'Hip-Hop', 'EDM', 'Jazz', 'Classical', 'Lo-fi', 'R&B', 'Indie', 'Metal', 'Soul', 'Blues'];
async function loadQuickPicks() {
  if (state.quickPicks) return state.quickPicks;
  try {
    const d = await api(`/api/search?q=${encodeURIComponent('top songs today')}&type=song`);
    state.quickPicks = (d.items || []).filter((i) => i.kind === 'track').slice(0, 12);
  } catch { state.quickPicks = []; }
  return state.quickPicks;
}
async function loadFeed(chip) {
  const qs = chip ? `?chip=${encodeURIComponent(chip)}` : '';
  const data = await api(`/api/home${qs}`);
  state.feedData = data;
  return data;
}
async function loadRecommendations() {
  try {
    const stats = Object.values(state.playStats).filter((s) => s.track).map((s) => ({
      id: s.id, track: s.track, playMs: s.playMs || 0, plays: s.plays || 0, skips: s.skips || 0, lastAt: s.lastAt || 0, source: s.source || '',
    }));
    const liked = state.likedOrder.map((id) => state.liked[id]).filter(Boolean);
    const playlistIds = [...new Set(state.playlists.flatMap((p) => p.tracks.map((t) => t.id)))];
    const res = await fetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stats, liked, exclusions: Object.keys(state.exclusions), recentSearches: state.recentSearches, playlistIds }),
    });
    if (!res.ok) throw new Error('recommend failed');
    const data = await res.json();
    state.reco = data;
    if (data.quickPicks?.length) state.quickPicks = data.quickPicks;
    return data;
  } catch { return null; }
}
async function renderFeed() {
  mountScreen(`
    ${headerHTML({ brand: true, actions: searchActionBtn + avatarActionBtn })}
    <div id="feedChips"></div>
    <div id="feedBody">${skeletonRows(6)}</div>`);
  let data; let reco = null;
  try {
    [data, reco] = await Promise.all([loadFeed(state.feedChip), loadRecommendations()]);
  } catch (e) {
    $('#feedBody').innerHTML = errorBoxHTML(e, 'retry-feed');
    renderChipsBar([]);
    return;
  }
  if (state.screen.name !== 'feed') return;
  renderChipsBar(data.filters || []);
  const quickPicks = reco?.quickPicks?.length ? reco.quickPicks : await loadQuickPicks();
  const tasteTags = reco?.tasteTags?.length ? reco.tasteTags : TASTE_TAGS;
  if (reco?.becauseYouListenTo) state.becauseTracks = reco.becauseYouListenTo.items || [];
  if (state.screen.name !== 'feed') return;
  const body = $('#feedBody');
  if (!body) return;
  const sections = data.sections || [];
  const visibleSections = sections.filter((s) => !shelfHiddenByTitle(s.title));
  if (state.feedChip) {
    body.innerHTML = sections.length
      ? sections.map((s, i) => shelfSectionHTML(s, quickPicks, i, sections.length)).join('')
      : emptyStateHTML('search', 'Nothing here yet', `No ${esc(state.feedChip)} results right now. Try another chip.`);
    finishFeedRender(quickPicks);
    return;
  }
  const firstTracks = quickPicks.slice(0, 6);
  const heroArt = quickPicks.find((t) => t.thumbnail)?.thumbnail || sections.flatMap((s) => s.items).find((i) => i.thumbnail)?.thumbnail || '';
  const tiles = [
    { key: 'liked', title: 'Liked Songs', sub: 'Your collection', icon: 'heart', grad: 'linear-gradient(135deg,var(--primary-container),var(--primary))', fg: 'var(--on-primary-container)', bg: 'var(--primary-container)' },
    { key: 'discover', title: 'Discover', sub: 'Made for you', icon: 'explore', grad: 'linear-gradient(135deg,var(--tertiary-container),var(--tertiary))', fg: 'var(--on-tertiary-container)', bg: 'var(--tertiary-container)' },
    { key: 'mix', title: 'Discover Mix', sub: 'New discoveries', icon: 'autoAwesome', grad: 'linear-gradient(135deg,var(--secondary-container),var(--secondary))', fg: 'var(--on-secondary-container)', bg: 'var(--secondary-container)' },
    { key: 'infinite', title: 'Infinite Radio', sub: 'Endless station', icon: 'allInclusive', grad: 'linear-gradient(135deg,var(--surface-variant),var(--on-surface-variant))', fg: 'var(--surface)', bg: 'var(--surface-variant)' },
  ];
  body.innerHTML = `
    ${state.hiddenSections.includes('hero_greeting') ? '' : `<div class="greeting"><h1>${esc(greetingForHour(new Date().getHours()))}</h1><div class="date">${esc(dateLabel())}</div></div>`}
    ${state.hiddenSections.includes('infinite_radio') ? '' : `<section class="radio-hero">`}
      ${heroArt ? `<img class="hero-art" src="${esc(hiResThumb(heroArt))}" alt="" onerror="this.remove()">` : ''}
      <div class="hero-grad"></div>
      <div class="hero-body">
        <span class="hero-pill">${icon('autoAwesome', 12)} MADE FOR YOU</span>
        <div class="hero-title">Infinite Radio</div>
        <div class="hero-sub">An endless station shaped by your listening</div>
        <button class="btn-primary" data-action="play-infinite" ${quickPicks.length ? '' : 'disabled'}>${icon('play', 18)} Play</button>
      </div>
    </section>
    <section class="feed-section">
      ${sectionHeadHTML('Quick access')}
      <div class="tiles-row">${tiles.map((t) => `
        <button class="q-tile" style="background:${t.bg}" data-action="quick-tile" data-tile="${t.key}">${LG(18, 30)}
          <span class="q-tile-icon" style="background:${t.grad};color:${t.fg}">${icon(t.icon, 36)}</span>
          <span class="q-tile-title">${esc(t.title)}</span><br><span class="q-tile-sub">${esc(t.sub)}</span>
        </button>`).join('')}</div>
    </section>
    <section class="feed-section">
      ${sectionHeadHTML('My genres', { subtitle: 'Tap a vibe to start instant radio' })}
      <div class="tag-row">${tasteTags.map((t) => `<button class="tag-pill" data-action="taste-tag" data-tag="${esc(t)}"><span class="dot"></span>${esc(t)}</button>`).join('')}</div>
    </section>
    ${quickPicks.length ? `
    <section class="feed-section">
      ${sectionHeadHTML('Quick picks', { subtitle: 'Trending songs worth playing now', addQueue: true })}
      <div class="qp-columns">${chunkInto(quickPicks.slice(0, 9), 3).map((col) => `
        <div class="qp-col">${col.map((t) => `
          <div class="qp-row ${state.current?.id === t.id ? 'current' : ''}" data-action="play-queue-track" data-queue-track="${esc(t.id)}" data-warm-id="${esc(t.id)}">
            <img src="${esc(t.thumbnail || 'icon.svg')}" alt="" loading="lazy" onerror="this.onerror=null;this.src='icon.svg'">
            <div style="flex:1;min-width:0"><div class="tt">${esc(t.title)}</div><div class="ts">${esc(t.artistText || '')}</div></div>
            <button class="icon-btn small qp-menu" data-action="qp-menu" data-id="${esc(t.id)}" aria-label="More options">${icon('moreVert', 18)}</button>
          </div>`).join('')}</div>`).join('')}</div>
    </section>` : ''}
    ${reco?.becauseYouListenTo?.items?.length ? `
    <section class="feed-section">
      ${sectionHeadHTML(reco.becauseYouListenTo.title, { subtitle: 'From your top artist radio' })}
      <div>${reco.becauseYouListenTo.items.slice(0, 6).map((t, i) => trackRowHTML(t, i, 'because')).join('')}</div>
    </section>` : ''}
    ${reco?.discover?.length ? `
    <section class="feed-section">
      ${sectionHeadHTML('Discover New Music', { subtitle: 'Handpicked tracks matched to your taste' })}
      <div class="shelf-row">${reco.discover.map((t) => cardHTML({ kind: 'song', id: t.id, videoId: t.id, title: t.title, subtitle: t.artistText || '', thumbnail: t.thumbnail, badge: 'DISCOVER' })).join('')}</div>
    </section>` : ''}
    ${visibleSections.map((s, i) => shelfSectionHTML(s, quickPicks, i, visibleSections.length)).join('')}
    <div style="text-align:center;padding:18px;color:var(--on-surface-variant);font-size:12px">Desktopify</div>`;
  // Home-sections visibility (Settings → Home sections), applied post-render.
  const secByTitle = (t) => [...document.querySelectorAll('#feedBody .section-title')].find((e) => e.textContent.trim() === t || e.textContent.trim().startsWith(t))?.closest('.feed-section');
  if (state.hiddenSections.includes('quick_tiles')) secByTitle('Quick access')?.remove();
  if (state.hiddenSections.includes('taste_strip')) secByTitle('My genres')?.remove();
  if (state.hiddenSections.includes('quick_picks')) secByTitle('Quick picks')?.remove();
  if (state.hiddenSections.includes('discover_new_music')) secByTitle('Discover New Music')?.remove();
  if (state.hiddenSections.includes('because_you_listen_to')) secByTitle('Because you listen to')?.remove();
  finishFeedRender(quickPicks);
}
function chunkInto(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
function finishFeedRender(quickPicks) {
  state.viewTracks = quickPicks;
  markPlayingRows();
}
function renderChipsBar(filters) {
  const host = $('#feedChips');
  if (!host) return;
  if (!filters?.length) { host.innerHTML = ''; return; }
  host.innerHTML = `<div class="chips-strip"><div class="chips-bar">${LG(20, 36)}
    <button class="chip ${!state.feedChip ? 'selected' : ''}" data-action="feed-chip" data-chip="">All</button>
    ${filters.map((f) => `<button class="chip ${state.feedChip === f ? 'selected' : ''}" data-action="feed-chip" data-chip="${esc(f)}">${esc(f)}</button>`).join('')}
  </div></div>`;
  requestAnimationFrame(() => {
    const bar = host.querySelector('.chips-bar');
    const sel = host.querySelector('.chip.selected');
    if (bar && sel) bar.scrollTo({ left: Math.max(0, sel.offsetLeft - 24), behavior: 'smooth' });
  });
}
function shelfSectionHTML(section, quickPicks, idx, total) {
  const cls = ['feed-section', idx === 0 ? 'first' : '', idx === total - 1 ? 'last' : ''].join(' ');
  const tracks = section.items.filter((i) => i.kind === 'track' || i.kind === 'video');
  const cards = section.items.filter((i) => !tracks.includes(i));
  // register tracks of this section for row clicks via viewTracks side-channel
  const sectionTracks = tracks;
  const key = `shelf-${idx}`;
  if (!state.shelfTracks) state.shelfTracks = {};
  state.shelfTracks[key] = sectionTracks;
  let inner = sectionHeadHTML(section.title || '', { shuffle: sectionTracks.length > 0, addQueue: sectionTracks.length > 0 && !cards.length });
  if (cards.length) inner += `<div class="shelf-row">${cards.map(cardHTML).join('')}</div>`;
  if (sectionTracks.length) {
    inner += sectionTracks.slice(0, 8).map((t, i) => trackRowHTML(t, i, key)).join('');
    if (cards.length && sectionTracks.length <= 2) {
      // mixed shelf: remaining tracks as rows too (already capped)
    }
  }
  inner = inner.replace('data-action="section-shuffle"', `data-action="section-shuffle" data-shelf="${key}"`);
  inner = inner.replace('data-action="section-add-queue"', `data-action="section-add-queue" data-shelf="${key}"`);
  return `<section class="${cls}">${inner}</section>`;
}

async function openDiscoverScreen() {
  state.screenStack.push({ name: state.screen.name, param: state.screen.param });
  state.screen = { name: 'discover', param: null };
  mountScreen(`${headerHTML({ title: 'Discover', back: true })}
    <div style="display:flex;gap:10px;padding:10px 20px 4px;flex-wrap:wrap">
      <button class="btn-tonal" data-action="open-genres">${icon('musicNote', 17)} Genres</button>
      <button class="btn-tonal" data-action="open-newreleases">${icon('autoAwesome', 17)} New releases</button>
      <button class="btn-tonal" data-action="open-podcasts">${icon('mic', 17)} Podcasts</button>
    </div>
    <div id="discoverBody">${skeletonRows(6)}</div>`);
  syncChrome();
  try {
    const d = await api('/api/explore');
    const b = $('#discoverBody');
    if (b && state.screen.name === 'discover') b.innerHTML = (d.sections || []).map((s, i, arr) => shelfSectionHTML(s, null, i, arr.length)).join('') || emptyStateHTML('explore', 'Nothing here yet', 'Discover came back empty.');
  } catch (err) { const b = $('#discoverBody'); if (b) b.innerHTML = errorBoxHTML(err, 'retry-screen'); }
}

/* ─────────────────────────── Stats (HomeScreen) ─────────────────────────── */
function statsAggregates() {
  const plays = state.history.reduce((a, h) => a + (h.plays || 1), 0);
  const tracks = new Set(state.history.map((h) => h.track.id)).size;
  const artists = new Set(state.history.map((h) => (h.track.artists?.[0]?.name || h.track.artistText || '').trim()).filter(Boolean)).size;
  const albums = new Set(state.history.map((h) => h.track.album?.name).filter(Boolean)).size;
  return { plays, tracks, artists, albums };
}
function renderStats() {
  const agg = statsAggregates();
  mountScreen(`
    ${headerHTML({ title: 'Stats', actions: searchActionBtn + avatarActionBtn })}
    <div class="stats-head-row">
      <span class="user-pill">On this device</span>
      <span class="timer-pill ${!audio.paused && state.current ? 'playing' : ''}" id="listenTimer">${icon('headset', 18)} ${esc(fmtListenTime(state.listenSeconds))}</span>
    </div>
    <div class="stats-card">${LG(32, 28)}
      <div class="stats-inner">
        <div class="mid"><div class="stats-num" id="statsPlaysNum">0</div><div class="stats-label">Plays</div></div>
        <button class="stats-arrow" data-action="open-genres" aria-label="Genres">${icon('arrowForward', 22)}</button>
      </div>
      <div class="stat-pills">
        <div class="stat-pill"><div class="v">${formatCount(agg.tracks)}</div><div class="l">Tracks</div></div>
        <div class="stat-pill"><div class="v">${formatCount(agg.artists)}</div><div class="l">Artists</div></div>
        <div class="stat-pill"><div class="v">${formatCount(agg.albums)}</div><div class="l">Albums</div></div>
      </div>
    </div>
    <div style="padding:14px 16px 0"><button class="btn-tonal" data-action="open-statsdetail">${icon('leaderboard', 17)} Listening stats</button></div>
    <div class="mix-card">
      <div class="mix-head"><span class="mt">List</span>
        <button class="sort-pill" data-action="stats-sort">${esc(state.statsSort)} ${icon('chevD', 16)}</button>
      </div>
      <div id="statsList">${statsListHTML()}</div>
    </div>`);
  // animated count-up for the headline number (rememberAnimatedCount in the original)
  const el = $('#statsPlaysNum');
  if (el) {
    const target = agg.plays;
    const t0 = performance.now();
    const tick = (now) => {
      const p = clamp((now - t0) / 900, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = formatCount(target * eased);
      if (p < 1 && state.screen.name === 'stats') requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  state.viewTracks = state.history.map((h) => h.track);
  markPlayingRows();
}
function statsListHTML() {
  const sort = state.statsSort;
  if (!state.history.length) {
    return emptyStateHTML('history', 'No plays yet', 'Songs you play will appear here with your listening stats.');
  }
  if (sort === 'Top Albums' || sort === 'Top Artists') {
    const byKey = new Map();
    for (const h of state.history) {
      const key = sort === 'Top Albums' ? (h.track.album?.name || '') : (h.track.artists?.[0]?.name || h.track.artistText || '');
      if (!key) continue;
      const cur = byKey.get(key) || { name: key, count: 0, track: h.track };
      cur.count += h.plays || 1;
      byKey.set(key, cur);
    }
    const rows = [...byKey.values()].sort((a, b) => b.count - a.count).slice(0, 50);
    return rows.map((r, i) => `
      <div class="trow grouped" data-action="stats-agg" data-kind="${sort === 'Top Albums' ? 'album' : 'artist'}" data-name="${esc(r.name)}">
        <img class="art" src="${esc(r.track.thumbnail || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
        <div class="texts"><div class="tt">${esc(r.name)}</div><div class="ts">${formatCount(r.count)} plays</div></div>
        <span class="dur">#${i + 1}</span>
      </div>`).join('');
  }
  let entries = [...state.history];
  if (sort === 'Most Played') {
    const seen = new Map();
    for (const h of entries) seen.set(h.track.id, h);
    entries = [...seen.values()].sort((a, b) => (b.plays || 0) - (a.plays || 0));
  }
  const rows = [];
  if (state.current) {
    const ci = entries.findIndex((h) => h.track.id === state.current.id);
    if (ci >= 0) {
      const [pinned] = entries.splice(ci, 1);
      rows.push(`<div class="date-head">Now Playing</div>`);
      rows.push(trackRowHTML(pinned.track, 0, 'view').replace('class="trow grouped', 'class="trow grouped now-playing-row'));
    }
  }
  let lastDay = '';
  entries.forEach((h, i) => {
    const day = h.lastAt ? dateDayLabel(h.lastAt) : '';
    if (day && day !== lastDay) { rows.push(`<div class="date-head">${esc(day)}</div>`); lastDay = day; }
    rows.push(trackRowHTML(h.track, 0, 'view'));
  });
  // fix indices for click handling: rebuild with proper indices over flat track list
  const flat = [];
  if (state.current) {
    const ch = entries.find((h) => h.track.id === state.current.id);
    if (ch) flat.push(ch.track);
  }
  for (const h of entries) if (!flat.some((t) => t.id === h.track.id && state.current && h.track.id === state.current.id)) flat.push(h.track);
  state.viewTracks = sort === 'Most Played' ? [...new Map(entries.map((h) => [h.track.id, h.track])).values()] : state.history.map((h) => h.track);
  // re-render rows with correct indices
  const out = [];
  let vi = 0;
  const pushRow = (h, cls = '') => {
    const idx = state.viewTracks.findIndex((t) => t.id === h.track.id);
    out.push(trackRowHTML(h.track, idx >= 0 ? idx : vi++, 'view').replace('class="trow grouped', `class="trow grouped ${cls}`));
  };
  if (state.current) {
    const ch = state.history.find((h) => h.track.id === state.current.id);
    if (ch) { out.push('<div class="date-head">Now Playing</div>'); pushRow(ch, 'now-playing-row'); }
  }
  lastDay = '';
  for (const h of entries) {
    if (state.current && h.track.id === state.current.id && out.length && sort !== 'Most Played') continue;
    const day = h.lastAt ? dateDayLabel(h.lastAt) : '';
    if (day && day !== lastDay) { out.push(`<div class="date-head">${esc(day)}</div>`); lastDay = day; }
    pushRow(h);
  }
  void rows;
  return out.join('');
}
function dateDayLabel(ts) {
  const d = new Date(ts), now = new Date();
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/* ─────────────────────────── Library (PlaylistScreen) ─────────────────────────── */
function playlistThumbHTML(pl) {
  const arts = pl.tracks.map((t) => t.thumbnail).filter(Boolean).slice(0, 4);
  if (!arts.length) return `<span class="thumb" style="background:var(--surface-container-highest);color:var(--on-surface-variant)">${icon('queueMusic', 26)}</span>`;
  if (arts.length === 1) return `<span class="thumb"><img src="${esc(arts[0])}" alt="" onerror="this.onerror=null;this.src='icon.svg'"></span>`;
  return `<span class="thumb" style="display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:1px;background:var(--surface-container-highest)">${arts.map((a) => `<img src="${esc(a)}" alt="" style="width:100%;height:100%;object-fit:cover" onerror="this.onerror=null;this.src='icon.svg'">`).join('')}</span>`;
}
function renderLibrary() {
  const likedCount = state.likedOrder.length;
  mountScreen(`
    ${headerHTML({ title: 'Library', actions: searchActionBtn + `<button class="icon-btn" data-action="new-playlist" aria-label="New playlist">${icon('plus', 23)}</button>` })}
    <div style="height:14px"></div>
    <button class="lib-row" data-action="open-liked">
      <span class="thumb" style="background:linear-gradient(135deg,var(--primary-container),var(--primary));color:var(--on-primary-container)">${icon('heart', 26)}</span>
      <span style="flex:1;min-width:0"><span class="tt" style="display:block">Liked Songs</span><span class="ts">${likedCount} songs</span></span>
      ${icon('chevR', 20)}
    </button>
    <button class="lib-row" data-action="open-history">
      <span class="thumb" style="background:var(--secondary-container);color:var(--on-secondary-container)">${icon('history', 26)}</span>
      <span style="flex:1;min-width:0"><span class="tt" style="display:block">History</span><span class="ts">${state.history.length} songs</span></span>
      ${icon('chevR', 20)}
    </button>
    <button class="lib-row" data-action="open-downloads">
      <span class="thumb" style="background:var(--tertiary-container);color:var(--on-tertiary-container)">${icon('download', 26)}</span>
      <span style="flex:1;min-width:0"><span class="tt" style="display:block">Downloads</span><span class="ts">${state.downloads.length} songs</span></span>
      ${icon('chevR', 20)}
    </button>
    <div class="section-head" style="margin-top:14px"><div class="titles"><div class="section-title" style="font-size:17px">Your playlists</div></div></div>
    ${state.playlists.length ? state.playlists.map((pl) => `
      <div class="lib-row" data-action="open-local-playlist" data-id="${esc(pl.id)}" style="cursor:pointer">
        ${playlistThumbHTML(pl)}
        <span style="flex:1;min-width:0"><span class="tt" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(pl.name)}</span><span class="ts">${pl.tracks.length} songs</span></span>
        <button class="icon-btn" data-action="local-playlist-menu" data-id="${esc(pl.id)}" aria-label="Playlist options">${icon('moreVert', 20)}</button>
      </div>`).join('')
      : `<div style="padding:6px 22px;color:var(--on-surface-variant);font-size:13.5px">No playlists yet — tap + to create one.</div>`}
    <button class="fab" data-action="new-playlist" aria-label="New playlist">${icon('plus', 26)}</button>`);
}

/* ─────────────────────────── Search ─────────────────────────── */
const SEARCH_TABS = ['Tracks', 'Local', 'Podcasts', 'Artists', 'Albums', 'Playlists'];
let suggestTimer = null;
function renderSearch() {
  const q = state.search.q;
  mountScreen(`
    ${headerHTML({ title: '', back: true, actions: `<button class="icon-btn" data-action="open-settings" aria-label="Settings">${avatarHTML()}</button>` }).replace('<div class="header-row">', '<div class="header-row" style="display:none">')}
    <div class="app-header" style="padding-top:14px"><div class="header-row">
      <button class="icon-btn back-btn" data-action="back" aria-label="Back">${icon('arrowBack', 20)}</button>
      <div class="search-field" style="flex:1">
        ${icon('search', 20)}
        <input id="searchField" type="search" placeholder="Search YouTube Music." value="${esc(q)}" autocomplete="off" spellcheck="false">
        <button class="icon-btn" data-action="search-clear" style="width:38px;height:38px" aria-label="Clear">${icon('close', 18)}</button>
      </div>
    </div></div>
    <div class="search-tabs">${SEARCH_TABS.map((t) => `<button class="chip ${state.search.tab === t ? 'selected' : ''}" style="background:${state.search.tab === t ? 'var(--primary-container)' : 'var(--surface-container-high)'};color:${state.search.tab === t ? 'var(--on-primary-container)' : 'var(--on-surface-variant)'}" data-action="search-tab" data-tab="${t}">${t}</button>`).join('')}</div>
    <div id="searchBody"></div>`);
  const input = $('#searchField');
  input.focus();
  if (q) input.setSelectionRange(input.value.length, input.value.length);
  input.addEventListener('input', () => {
    state.search.q = input.value;
    clearTimeout(suggestTimer);
    const query = input.value.trim();
    if (!query) { renderSearchHome(); return; }
    suggestTimer = setTimeout(async () => {
      try {
        const { suggestions } = await api(`/api/suggest?q=${encodeURIComponent(query)}`);
        if (state.screen.name !== 'search') return;
        renderSuggestions(query, suggestions || []);
      } catch { /* ignore */ }
    }, 170);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') executeSearch(input.value.trim());
  });
  if (!q && state.search.tab === 'Podcasts') runSearchTab();
  else if (!q) renderSearchHome();
  else if (state.search.results) renderSearchResults();
  else executeSearch(q, false);
}
function renderSearchHome() {
  const body = $('#searchBody');
  if (!body) return;
  body.innerHTML = `
    ${state.recentSearches.length ? `<div class="section-head" style="margin-top:10px"><div class="titles"><div class="section-title" style="font-size:17px">Recent searches</div></div>
      <button class="text-btn" data-action="clear-recent">Clear all</button></div>
      ${state.recentSearches.map((r) => `<div class="sugg-row" data-action="suggest-pick" data-q="${esc(r)}"><span class="ic">${icon('history', 20)}</span><span class="txt">${esc(r)}</span><span class="insert">${icon('arrowUpRight', 18)}</span></div>`).join('')}` : ''}
    <div class="section-head" style="margin-top:16px"><div class="titles"><div class="section-title" style="font-size:17px">Trending</div></div></div>
    <div class="tag-row">${['Top hits 2026', 'Arijit Singh', 'Lo-fi beats', 'Workout', 'Party', 'Romance', '90s hits', 'Punjabi'].map((t) => `<button class="tag-pill" data-action="suggest-pick" data-q="${esc(t)}"><span class="dot"></span>${esc(t)}</button>`).join('')}</div>`;
}
function renderSuggestions(query, suggestions) {
  const body = $('#searchBody');
  if (!body) return;
  const lower = query.toLowerCase();
  const matchingRecent = state.recentSearches.filter((r) => r.toLowerCase().includes(lower)).slice(0, 3);
  const rest = suggestions.filter((s) => !matchingRecent.includes(s));
  body.innerHTML = `<div class="sugg-glass">${LG(22, 36)}
    ${matchingRecent.map((r) => `<div class="sugg-row" data-action="suggest-pick" data-q="${esc(r)}"><span class="ic">${icon('history', 20)}</span><span class="txt">${esc(r)}</span><span class="insert">${icon('arrowUpRight', 18)}</span></div>`).join('')}
    ${rest.map((s) => `<div class="sugg-row" data-action="suggest-pick" data-q="${esc(s)}"><span class="ic">${icon('search', 20)}</span><span class="txt">${esc(s)}</span></div>`).join('')}
    ${!matchingRecent.length && !rest.length ? `<div class="empty-state"><h3>No suggestions</h3><p>Press Enter to search for "${esc(query)}".</p></div>` : ''}</div>`;
  mountGlass(body);
}
async function executeSearch(q, record = true) {
  q = (q || '').trim();
  if (!q) { renderSearchHome(); return; }
  state.search.q = q;
  const input = $('#searchField');
  if (input && input.value !== q) input.value = q;
  if (record) {
    state.recentSearches = [q, ...state.recentSearches.filter((r) => r.toLowerCase() !== q.toLowerCase())].slice(0, 15);
    save();
  }
  const body = $('#searchBody');
  if (body) body.innerHTML = skeletonRows(6);
  await runSearchTab();
}
async function runSearchTab() {
  const { q, tab } = state.search;
  const body = $('#searchBody');
  try {
    if (tab === 'Podcasts') {
      const episodes = q
        ? (await api(`/api/search?q=${encodeURIComponent(q)}&type=podcast`)).items || []
        : (await api('/api/podcasts/popular')).episodes || [];
      state.search.results = episodes;
      state.search.topResult = null;
      if (state.screen.name === 'search') renderSearchResults();
      return;
    }
    if (!q) return;
    if (tab === 'Local') {
      const pool = [
        ...state.likedOrder.map((id) => state.liked[id]).filter(Boolean),
        ...state.history.map((h) => h.track),
      ];
      const seen = new Set();
      const items = pool.filter((t) => {
        if (seen.has(t.id)) return false;
        seen.add(t.id);
        return (`${t.title} ${t.artistText || ''} ${t.album?.name || ''}`).toLowerCase().includes(q.toLowerCase());
      });
      state.search.results = items;
      state.search.topResult = items[0] || null;
      renderSearchResults();
      return;
    }
    const typeMap = { Tracks: 'song', Albums: 'album', Artists: 'artist', Playlists: 'playlist' };
    const data = await api(`/api/search?q=${encodeURIComponent(q)}&type=${typeMap[tab] || 'song'}`);
    let items = data.items || [];
    if (tab === 'Tracks') items = items.filter((i) => i.kind === 'track' || i.kind === 'video');
    state.search.results = items;
    state.search.topResult = items[0] || null;
    if (state.screen.name === 'search' && state.search.q === q) renderSearchResults();
  } catch (e) {
    if (body) body.innerHTML = errorBoxHTML(e, 'retry-search');
  }
}
function renderSearchResults() {
  const body = $('#searchBody');
  if (!body) return;
  const { tab, results, topResult } = state.search;
  if (!results?.length) {
    body.innerHTML = emptyStateHTML('search', 'No results found', `Nothing found for your search. Check spelling or try different keywords.`, `<button class="btn-tonal" data-action="retry-search">Try again</button>`);
    state.viewTracks = [];
    return;
  }
  if (tab === 'Tracks' || tab === 'Local' || tab === 'Podcasts') {
    state.viewTracks = results;
    body.innerHTML = `
      ${topResult && tab !== 'Podcasts' ? `
      <div class="top-result" data-action="play-top-result">${LG(24, 36)}
        <img src="${esc(topResult.thumbnail || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
        <div style="flex:1;min-width:0"><div class="top-badge">Top result</div><div class="top-title">${esc(topResult.title)}</div><div class="top-sub">${esc(topResult.artistText || '')}</div></div>
        ${icon('chevR', 20)}
      </div>` : ''}
      <div class="section-head" style="margin-top:14px"><div class="titles"><div class="section-title" style="font-size:17px">${tab === 'Podcasts' ? 'Episodes' : 'Songs'}</div></div>
        <button class="section-action plain" data-action="search-shuffle" aria-label="Shuffle">${icon('shuffle', 18)}</button></div>
      <div style="padding-top:6px">${results.map((t, i) => trackRowHTML(t, i, 'view')).join('')}</div>`;
  } else {
    state.viewTracks = [];
    const label = tab.slice(0, -1);
    body.innerHTML = `<div style="padding-top:10px">${results.map((item) => `
      <button class="lib-row" data-action="open-card" data-kind="${esc(item.kind)}" data-id="${esc(item.id || '')}" data-videoid="${esc(item.videoId || '')}">
        <span class="thumb" style="border-radius:${item.kind === 'artist' ? '50%' : '12px'}"><img src="${esc(item.thumbnail || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'"></span>
        <span style="flex:1;min-width:0"><span class="tt" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.title)}</span><span class="ts">${esc(label)}${item.subtitle ? ' • ' + esc(item.subtitle) : ''}</span></span>
        ${icon('chevR', 20)}
      </button>`).join('')}</div>`;
  }
  markPlayingRows();
}

/* ─────────────────────────── detail screens ─────────────────────────── */
function detailHeroHTML({ art, banner = false, round = false, title, sub }) {
  return `<div class="detail-hero">
    ${art ? `<img class="detail-hero-img ${banner ? 'banner' : ''}" style="${round ? 'border-radius:0' : ''}" src="${esc(hiResThumb(art))}" alt="" onerror="this.remove()">` : `<div class="detail-hero-img" style="background:var(--surface-container-highest)"></div>`}
    <div class="detail-hero-grad"></div>
    <div class="detail-topbar">
      <button class="glass-btn" data-action="back" aria-label="Back">${icon('arrowBack', 21)}</button>
      <span class="sp"></span>
      <button class="glass-btn" data-action="open-search" aria-label="Search">${icon('search', 21)}</button>
      <button class="glass-btn" data-action="detail-more" aria-label="More options">${icon('moreVert', 21)}</button>
    </div>
    <div class="detail-titles"><div class="detail-title">${esc(title)}</div><div class="detail-sub">${sub || ''}</div></div>
  </div>`;
}
function detailActionsHTML(extra = '') {
  return `<div class="detail-actions">
    <button class="detail-circle" data-action="detail-shuffle" aria-label="Shuffle">${icon('shuffle', 22)}</button>
    <button class="detail-play" data-action="detail-play">${icon('play', 20)} Play</button>
    <button class="detail-circle tonal" data-action="detail-radio" aria-label="Radio">${icon('target', 22)}</button>
    <span style="flex:1"></span>${extra}
  </div>`;
}
async function renderAlbum(id) {
  mountScreen(skeletonRows(8));
  try {
    const a = await api(`/api/album/${encodeURIComponent(id)}`);
    if (state.screen.name !== 'album') return;
    state.viewTracks = a.tracks;
    const total = a.tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
    mountScreen(`
      ${detailHeroHTML({ art: a.thumbnail, title: a.title, sub: `${esc(a.artistText || '')}` })}
      ${detailActionsHTML()}
      <div class="detail-meta-row"><span>${a.tracks.length} songs • ${fmtTime(total)}</span><span>${a.year || ''}</span></div>
      <div class="tracks-wrap">${a.tracks.map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('')}</div>
      ${(a.sections || []).map((s, i) => shelfSectionHTML(s, null, i, a.sections.length)).join('')}`);
    markPlayingRows();
  } catch (e) {
    mountScreen(errorBoxHTML(e, 'retry-screen'));
  }
}
async function renderArtist(id) {
  mountScreen(skeletonRows(8));
  try {
    const a = await api(`/api/artist/${encodeURIComponent(id)}`);
    if (state.screen.name !== 'artist') return;
    state.viewTracks = a.topSongs || [];
    mountScreen(`
      ${detailHeroHTML({ art: a.thumbnail, banner: true, title: a.name, sub: 'Artist' })}
      ${a.description ? `<p style="padding:12px 20px 0;color:var(--on-surface-variant);font-size:13.5px;line-height:1.6;margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(a.description)}</p>` : ''}
      ${detailActionsHTML()}
      ${a.topSongs?.length ? `<div class="section-head" style="margin-top:16px"><div class="titles"><div class="section-title" style="font-size:17px">Top songs</div></div></div>
      <div class="tracks-wrap" style="padding-top:4px">${a.topSongs.map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('')}</div>` : ''}
      ${(a.sections || []).filter((s) => !/top songs/i.test(s.title)).map((s, i, arr) => shelfSectionHTML(s, null, i, arr.length)).join('')}`);
    markPlayingRows();
  } catch (e) {
    mountScreen(errorBoxHTML(e, 'retry-screen'));
  }
}
async function renderPlaylist(id) {
  mountScreen(skeletonRows(8));
  try {
    const p = await api(`/api/playlist/${encodeURIComponent(id)}`);
    if (state.screen.name !== 'playlist') return;
    state.viewTracks = p.tracks;
    const total = p.tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
    mountScreen(`
      ${detailHeroHTML({ art: p.thumbnail, title: p.title, sub: esc(p.subtitle || 'YouTube Music') })}
      ${detailActionsHTML()}
      <div class="detail-meta-row">
        <button class="sort-chip" data-action="sort-toggle">${icon('arrowUp', 15)} Date added</button>
        <span style="display:inline-flex;align-items:center;gap:6px">${p.tracks.length} tracks ${icon('lock', 15)}</span>
      </div>
      <div class="tracks-wrap" id="detailTracks">${p.tracks.map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('')}</div>
      ${(p.sections || []).map((s, i, arr) => shelfSectionHTML(s, null, i, arr.length)).join('')}`);
    markPlayingRows();
  } catch (e) {
    mountScreen(errorBoxHTML(e, 'retry-screen'));
  }
}
function renderLiked() {
  const tracks = state.likedOrder.map((id) => state.liked[id]).filter(Boolean);
  state.viewTracks = tracks;
  const total = tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
  mountScreen(`
    ${detailHeroHTML({ art: tracks.find((t) => t.thumbnail)?.thumbnail || '', title: 'Liked Songs', sub: 'Your collection' })}
    ${detailActionsHTML()}
    <div class="detail-meta-row"><span>${tracks.length} songs • ${fmtTime(total)}</span></div>
    <div class="tracks-wrap">${tracks.length ? tracks.map((t, i) => trackRowHTML(t, i, 'liked', { showDuration: true })).join('') : emptyStateHTML('heart', 'No liked songs yet', 'Tap the heart on any song and it will live here.')}</div>`);
  markPlayingRows();
}
function renderLocalPlaylist(id) {
  const pl = getPlaylist(id);
  if (!pl) { goBack(); return; }
  state.viewTracks = pl.tracks;
  const total = pl.tracks.reduce((x, t) => x + (t.durationSec || 0), 0);
  mountScreen(`
    ${detailHeroHTML({ art: pl.tracks.find((t) => t.thumbnail)?.thumbnail || '', title: pl.name, sub: 'Playlist' })}
    ${detailActionsHTML(`<button class="icon-btn" data-action="local-playlist-menu" data-id="${esc(pl.id)}" aria-label="Playlist options">${icon('moreVert', 21)}</button>`)}
    <div class="detail-meta-row"><span>${pl.tracks.length} songs • ${fmtTime(total)}</span>
      <button class="text-btn" data-action="rename-playlist" data-id="${esc(pl.id)}">Rename</button></div>
    <div class="tracks-wrap">${pl.tracks.length ? pl.tracks.map((t, i) => trackRowHTML(t, i, 'localpl', { showDuration: true })).join('') : emptyStateHTML('queueMusic', 'This playlist is empty', 'Add songs with the + queue button or the track menu.', `<button class="btn-tonal" data-action="open-search">Find songs</button>`)}
    </div>
    ${pl.tracks.length ? '<p style="padding:10px 20px;color:var(--on-surface-variant);font-size:12.5px">Drag rows to reorder. Right-click a song for options.</p>' : ''}`);
  markPlayingRows();
}
function renderHistory() {
  state.viewTracks = state.history.map((h) => h.track);
  mountScreen(`
    ${headerHTML({ title: 'History', back: true, actions: `<button class="icon-btn" data-action="clear-history" aria-label="Clear history">${icon('trash', 20)}</button>` })}
    <div style="height:12px"></div>
    ${state.history.length ? state.history.map((h, i) => trackRowHTML(h.track, i, 'view', { showDuration: true })).join('')
      : emptyStateHTML('history', 'No history yet', 'Songs you play will appear here.')}`);
  markPlayingRows();
}
function renderDownloads() {
  mountScreen(`
    ${headerHTML({ title: 'Downloads', back: true, actions: state.downloads.length ? `<button class="text-btn" data-action="clear-downloads">Clear</button>` : '' })}
    <div style="height:12px"></div>
    ${state.downloads.length ? state.downloads.map((d) => `
      <div class="trow grouped" data-action="play-download" data-id="${esc(d.id)}" style="cursor:pointer">
        <span class="art" style="display:grid;place-items:center;background:var(--primary-container);color:var(--on-primary-container)">${icon('download', 22)}</span>
        <div class="texts"><div class="tt">${esc(d.title)}</div><div class="ts">${esc(d.artist || '')} • ${esc(d.path || '')}</div></div>
        <span class="dur">${new Date(d.at).toLocaleDateString()}</span>
      </div>`).join('')
      : emptyStateHTML('download', 'No downloads yet', 'Download any song from its menu — a synced .lrc file is saved alongside when available.')}`);
}

/* ─────────────────────────── Genres / Podcasts / Stats detail / Home sections ─────────────────────────── */
const GENRES = [
  ['Pop', 199], ['Rock', 4], ['Hip-Hop', 268], ['R&B', 318], ['EDM', 186], ['Dance', 158],
  ['Jazz', 36], ['Classical', 48], ['Lo-fi', 96], ['Indie', 262], ['Metal', 0], ['Country', 32],
  ['Latin', 14], ['K-Pop', 322], ['Bollywood', 340], ['Punjabi', 24], ['Soul', 28], ['Funk', 44],
  ['Blues', 210], ['Ambient', 174], ['Chill', 160], ['Workout', 356], ['Party', 292], ['Romance', 330],
  ['Focus', 220], ['Sleep', 240],
];
const GENRE_KEYWORDS = {
  'Hip-Hop': ['hip hop', 'rap', 'trap'], 'EDM': ['electronic', 'edm', 'dj '], 'Lo-fi': ['lofi', 'lo-fi', 'chillhop'],
  'K-Pop': ['k-pop', 'kpop', 'bts', 'blackpink'], 'R&B': ['r&b', 'rnb'], 'Bollywood': ['bollywood', 'hindi', 'indian'],
  'Punjabi': ['punjabi'], 'Chill': ['chill', 'acoustic', 'mellow'], 'Workout': ['workout', 'gym'],
};
function genrePlays(genre) {
  const words = [genre.toLowerCase(), ...(GENRE_KEYWORDS[genre] || [])];
  let total = 0, matched = 0;
  for (const s of Object.values(state.playStats)) {
    const plays = s.plays || 0;
    total += plays;
    const hay = `${s.track?.title || ''} ${s.track?.artistText || ''} ${s.track?.album?.name || ''}`.toLowerCase();
    if (words.some((w) => hay.includes(w))) matched += plays;
  }
  if (!total) return 0;
  return Math.round((matched / total) * 100);
}
function renderGenres() {
  mountScreen(`
    ${headerHTML({ title: 'Genres', back: true })}
    <div style="height:8px"></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;padding:0 4px">
      ${GENRES.map(([g, hue]) => {
        const pct = genrePlays(g);
        return `<button class="q-tile" style="width:100%;text-align:left;background:linear-gradient(135deg,hsl(${hue} 55% 32%),hsl(${(hue + 40) % 360} 60% 22%))" data-action="open-genre" data-genre="${esc(g)}">
          <span style="display:block;font-size:19px;font-weight:800;color:#fff">${esc(g)}</span>
          <span style="display:block;font-size:12px;color:rgba(255,255,255,.75);margin-top:3px">${pct ? pct + '% of your plays' : 'Explore this genre'}</span>
        </button>`;
      }).join('')}
    </div>`);
}
async function renderGenreDetail(genre) {
  mountScreen(`
    ${headerHTML({ title: genre, back: true })}
    <div style="padding:4px 4px 14px">
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn-primary" data-action="genre-start-mix" data-genre="${esc(genre)}">${icon('play', 18)} Start Mix</button>
        <button class="btn-tonal" data-action="genre-discover" data-genre="${esc(genre)}">${icon('explore', 17)} Discover More</button>
      </div>
      <div id="genreBody" style="margin-top:16px">${skeletonRows(5)}</div>
    </div>`);
  try {
    const d = await api(`/api/search?q=${encodeURIComponent(genre + ' songs')}&type=song`);
    state.viewTracks = (d.items || []).filter((i) => i.kind === 'track').slice(0, 25);
    const b = $('#genreBody');
    if (b && state.screen.name === 'genre') {
      b.innerHTML = state.viewTracks.length
        ? state.viewTracks.map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('')
        : emptyStateHTML('musicNote', 'No tracks found', `Nothing found for ${esc(genre)} yet.`);
      markPlayingRows();
    }
  } catch (e) {
    const b = $('#genreBody');
    if (b) b.innerHTML = errorBoxHTML(e, 'retry-screen');
  }
}
async function renderNewReleases() {
  mountScreen(`${headerHTML({ title: 'New releases', back: true })}<div id="nrBody">${skeletonRows(6)}</div>`);
  try {
    const [ex, sr] = await Promise.all([
      api('/api/explore').catch(() => null),
      api(`/api/search?q=${encodeURIComponent('new releases')}&type=album`).catch(() => null),
    ]);
    const b = $('#nrBody');
    if (!b || state.screen.name !== 'newreleases') return;
    const fromExplore = (ex?.sections || []).find((s) => /new albums|new releases/i.test(s.title || ''));
    const cards = fromExplore?.items?.length ? fromExplore.items : (sr?.items || []);
    const tracks = (sr?.items || []).filter((i) => i.kind === 'track');
    b.innerHTML = `
      ${cards.length ? `<div class="section-head"><div class="titles"><div class="section-title" style="font-size:17px">Albums &amp; singles</div></div></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:14px;padding:0 4px">${cards.map(cardHTML).join('')}</div>` : ''}
      ${tracks.length ? `<div class="section-head" style="margin-top:18px"><div class="titles"><div class="section-title" style="font-size:17px">Fresh tracks</div></div></div>
      <div>${tracks.slice(0, 15).map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('')}</div>` : ''}
      ${!cards.length && !tracks.length ? emptyStateHTML('autoAwesome', 'Nothing new right now', 'Check back soon for fresh drops.') : ''}`;
    state.viewTracks = tracks;
    markPlayingRows();
  } catch (e) {
    const b = $('#nrBody');
    if (b) b.innerHTML = errorBoxHTML(e, 'retry-screen');
  }
}
async function renderPodcasts() {
  mountScreen(`
    ${headerHTML({ title: 'Podcasts', back: true })}
    <div class="search-field-wrap"><div class="search-field">
      ${icon('search', 20)}
      <input id="podcastSearch" type="search" placeholder="Search podcast episodes…" autocomplete="off">
    </div></div>
    <div id="podcastBody" style="padding-top:14px">${skeletonRows(6)}</div>`);
  const showEpisodes = async (q) => {
    const body = $('#podcastBody');
    if (!body) return;
    body.innerHTML = skeletonRows(6);
    try {
      let episodes = [];
      if (q) {
        const d = await api(`/api/search?q=${encodeURIComponent(q)}&type=podcast`);
        episodes = d.items || [];
      } else {
        const d = await api('/api/podcasts/popular');
        episodes = d.episodes || [];
      }
      state.viewTracks = episodes;
      if (state.screen.name !== 'podcasts') return;
      body.innerHTML = episodes.length
        ? `<div class="section-head"><div class="titles"><div class="section-title" style="font-size:17px">${q ? 'Episodes' : 'Popular episodes'}</div></div></div>
           <div>${episodes.map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('')}</div>`
        : emptyStateHTML('mic', 'No episodes found', q ? `Nothing found for "${esc(q)}". Try another search.` : 'Popular episodes are unavailable right now.');
      markPlayingRows();
    } catch (e) {
      if (body) body.innerHTML = errorBoxHTML(e, 'retry-screen');
    }
  };
  $('#podcastSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') showEpisodes(e.target.value.trim()); });
  showEpisodes('');
}
function renderStatsDetail() {
  const agg = statsAggregates();
  // last-14-days timeline from history lastAt, weighted by plays
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (13 - i)); d.setHours(0, 0, 0, 0);
    return { label: d.toLocaleDateString('en-US', { weekday: 'narrow' }), key: d.getTime(), plays: 0 };
  });
  for (const h of state.history) {
    if (!h.lastAt) continue;
    const day = new Date(h.lastAt); day.setHours(0, 0, 0, 0);
    const slot = days.find((d) => d.key === day.getTime());
    if (slot) slot.plays += h.plays || 1;
  }
  const maxDay = Math.max(1, ...days.map((d) => d.plays));
  const hourCounts = Array(24).fill(0);
  for (const h of state.history) if (h.lastAt) hourCounts[new Date(h.lastAt).getHours()] += h.plays || 1;
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
  const hourLabel = (h) => `${String(((h + 11) % 12) + 1)} ${h < 12 ? 'AM' : 'PM'}`;
  const topTracks = [...state.history].sort((a, b) => (b.plays || 0) - (a.plays || 0)).slice(0, 10);
  state.viewTracks = state.history.map((h) => h.track);
  mountScreen(`
    ${headerHTML({ title: 'Listening stats', back: true })}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;padding:8px 4px 4px">
      <div class="panel-card"><h3>Recorded time</h3><div class="stats-num" style="color:var(--on-surface)">${esc(fmtListenTime(state.listenSeconds))}</div><div class="desc">Time spent listening on this device</div></div>
      <div class="panel-card"><h3>Plays</h3><div class="stats-num" style="color:var(--on-surface)">${formatCount(agg.plays)}</div><div class="desc">${formatCount(agg.tracks)} tracks • ${formatCount(agg.artists)} artists</div></div>
      <div class="panel-card"><h3>Hourly rhythm</h3><div style="font-size:16px;font-weight:700;color:var(--on-surface)">Most listening around ${hourLabel(peakHour)}</div><div class="desc">Based on when you press play</div></div>
    </div>
    <div class="section-head" style="margin-top:18px"><div class="titles"><div class="section-title" style="font-size:17px">Timeline</div><div class="section-sub">Plays per day, last 14 days</div></div></div>
    <div style="display:flex;align-items:flex-end;gap:6px;height:120px;padding:10px 18px 0">
      ${days.map((d) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end">
        <span style="font-size:10px;color:var(--on-surface-variant)">${d.plays || ''}</span>
        <div style="width:100%;border-radius:8px 8px 4px 4px;background:var(--primary);height:${Math.max(3, (d.plays / maxDay) * 84)}px;opacity:${d.plays ? 1 : .25}"></div>
        <span style="font-size:10px;color:var(--on-surface-variant)">${d.label}</span></div>`).join('')}
    </div>
    <div class="section-head" style="margin-top:16px"><div class="titles"><div class="section-title" style="font-size:17px">Top tracks</div></div></div>
    <div>${topTracks.length ? topTracks.map((h, i) => trackRowHTML(h.track, state.viewTracks.findIndex((t) => t.id === h.track.id), 'view', { showDuration: true })).join('')
      : emptyStateHTML('leaderboard', 'No plays yet', 'Your top tracks will appear here after you listen.')}</div>`);
  markPlayingRows();
}
const HOME_SECTIONS = [
  ['hero_greeting', 'Greeting header', 'Daily greeting and current date'],
  ['infinite_radio', 'Infinite radio', 'Instant radio based on your taste'],
  ['quick_tiles', 'Quick access', 'Shortcut tiles'],
  ['taste_strip', 'My genres', 'Genre and mood quick radio'],
  ['discover_new_music', 'Discover new music', 'Rotates fresh songs on refresh'],
  ['quick_picks', 'Quick picks', 'Quick picks matched to your taste'],
  ['because_you_listen_to', 'Because you listen to', 'Dynamic recommendation shelf'],
  ['jump_back_in', 'Jump back in', 'Recently played — listen again'],
  ['mixed_for_you', 'Mixes to explore', 'Endless artist radio mixes'],
  ['albums_in_rotation', 'Albums for you', 'Album recommendations'],
  ['trending_charts', 'Trending now', 'Top charts'],
  ['new_releases', 'New releases', 'Fresh drops and albums'],
  ['podcast_shelf', 'Podcasts', 'Popular podcast shows'],
];
function shelfHiddenByTitle(title) {
  const t = (title || '').toLowerCase();
  const map = { mixed_for_you: 'mix', trending_charts: 'chart', new_releases: 'new release', podcast_shelf: 'podcast' };
  for (const [id, kw] of Object.entries(map)) {
    if (state.hiddenSections.includes(id) && t.includes(kw)) return true;
  }
  if (state.hiddenSections.includes('albums_in_rotation') && /album/.test(t)) return true;
  return false;
}
function renderHomeSections() {
  mountScreen(`
    ${headerHTML({ title: 'Home sections', back: true })}
    <p style="padding:4px 20px 8px;color:var(--on-surface-variant);font-size:13.5px;line-height:1.6">Choose what shows on your Feed. Changes apply immediately.</p>
    <div>${HOME_SECTIONS.map(([id, title, sub]) => `
      <div class="set-row" style="cursor:default"><span class="ic">${icon('panel', 20)}</span>
        <span class="texts"><span class="tt">${esc(title)}</span><br><span class="ts">${esc(sub)}</span></span>
        <span class="trail"><label class="switch"><input type="checkbox" data-home-section="${id}" ${state.hiddenSections.includes(id) ? '' : 'checked'}><span class="tr"></span></label></span></div>`).join('')}</div>`);
  $$('[data-home-section]').forEach((el) => el.addEventListener('change', () => {
    const id = el.dataset.homeSection;
    state.hiddenSections = el.checked
      ? state.hiddenSections.filter((x) => x !== id)
      : [...new Set([...state.hiddenSections, id])];
    save();
  }));
}
function renderExcluded() {
  const tracks = Object.values(state.exclusions);
  mountScreen(`
    ${headerHTML({ title: 'Excluded songs', back: true })}
    <p style="padding:4px 20px 8px;color:var(--on-surface-variant);font-size:13.5px;line-height:1.6">These tracks are left out of your recommendations. Remove one to bring it back.</p>
    <div>${tracks.length ? tracks.map((t) => `
      <div class="trow grouped">
        <img class="art" src="${esc(t.thumbnail || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
        <div class="texts"><div class="tt">${esc(t.title)}</div><div class="ts">${esc(t.artistText || '')}</div></div>
        <button class="btn-tonal small" data-action="unexclude" data-id="${esc(t.id)}">Remove</button>
      </div>`).join('')
      : emptyStateHTML('eyeOff', 'Nothing excluded', 'Exclude a song from its menu and it will be listed here.')}</div>`);
}
function renderStorage() {
  let lsSize = 0;
  try { lsSize = (localStorage.getItem(LS_KEY) || '').length; } catch { /* ignore */ }
  mountScreen(`
    ${headerHTML({ title: 'Storage', back: true })}
    <div style="height:10px"></div>
    ${setRowHTML('download', 'Downloads', `${state.downloads.length} songs saved`, `${icon('chevR', 18)}`, 'open-downloads')}
    ${setRowHTML('history', 'Listening history', `${state.history.length} tracks • ${formatCount(statsAggregates().plays)} plays`, `${icon('chevR', 18)}`, 'open-history')}
    ${setRowHTML('eyeOff', 'Excluded songs', `${Object.keys(state.exclusions).length} songs`, `${icon('chevR', 18)}`, 'open-excluded')}
    ${setRowHTML('info', 'App data on this device', `≈ ${Math.max(1, Math.round(lsSize / 1024))} KB (library, history, settings)`, '', 'noop')}
    ${setRowHTML('history', 'Clear listening history', 'Stats and recommendations will reset', '', 'clear-history')}
    <p style="padding:8px 20px;color:var(--on-surface-variant);font-size:12.5px;line-height:1.6">Stream URLs are resolved on demand and cached briefly; downloaded audio files live in the folder you chose when saving.</p>`);
}

/* ─────────────────────────── Settings + Audio ─────────────────────────── */
function setRowHTML(ic, title, sub, trail, action, extra = '') {
  return `<button class="set-row" data-action="${action}" ${extra}>
    <span class="ic">${icon(ic, 21)}</span>
    <span class="texts"><span class="tt">${esc(title)}</span>${sub ? `<br><span class="ts">${esc(sub)}</span>` : ''}</span>
    <span class="trail">${trail}</span></button>`;
}
function switchHTML(id, checked) {
  return `<label class="switch" data-switch="${id}"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}><span class="tr"></span></label>`;
}
function renderSettings() {
  const s = state.settings;
  mountScreen(`
    ${headerHTML({ title: 'Settings', back: true })}
    <div class="settings-group-label">Appearance</div>
    ${setRowHTML('contrast', 'Theme', 'Light, dark or system', `${esc(s.themeMode === 'system' ? 'System' : s.themeMode === 'dark' ? 'Dark' : 'Light')} ${icon('chevR', 18)}`, 'open-appearance')}
    ${setRowHTML('palette', 'Accent colour', s.signature ? 'LastWave Signature' : s.seed, `${icon('chevR', 18)}`, 'open-appearance')}
    <div class="set-row" style="cursor:default"><span class="ic">${icon('moon', 21)}</span>
      <span class="texts"><span class="tt">Pure black (AMOLED)</span><br><span class="ts">True-black surfaces</span></span>
      <span class="trail">${switchHTML('setAmoled', s.amoled)}</span></div>
    <div class="settings-group-label">Audio</div>
    ${setRowHTML('tune', 'AutoEQ & Equalizer', s.eqOn ? 'On • 15-band graphic' : 'Off', `${icon('chevR', 18)}`, 'open-autoeq')}
    ${setRowHTML('speed', 'Crossfade', s.crossfade ? `${s.crossfade}s` : 'Off', `${icon('chevR', 18)}`, 'open-crossfade')}
    <div class="set-row" style="cursor:default"><span class="ic">${icon('autoAwesome', 21)}</span>
      <span class="texts"><span class="tt">Automix</span><br><span class="ts">Keep playing similar songs</span></span>
      <span class="trail">${switchHTML('setAutomix', s.automix)}</span></div>
    ${setRowHTML('moon', 'Sleep timer', state.sleep.atEnd ? 'End of song' : state.sleep.minutes ? `${state.sleep.minutes} minutes` : 'Off', `${icon('chevR', 18)}`, 'open-sleep')}
    <div class="settings-group-label">Playback</div>
    ${setRowHTML('download', 'Download quality', { high: 'Best available', medium: 'Balanced (~128 kbps)', low: 'Data saver (~64 kbps)' }[s.quality], `${icon('chevR', 18)}`, 'open-quality')}
    <div class="set-row" style="cursor:default"><span class="ic">${icon('quote', 21)}</span>
      <span class="texts"><span class="tt">Save synced lyrics (.lrc)</span><br><span class="ts">Alongside every download</span></span>
      <span class="trail">${switchHTML('setDlLyrics', s.downloadLyrics)}</span></div>
    ${setRowHTML('keyboard', 'Keyboard shortcuts', 'Full control without the mouse', `${icon('chevR', 18)}`, 'open-shortcuts')}
    <div class="settings-group-label">Library &amp; content</div>
    ${setRowHTML('panel', 'Home sections', 'Choose what shows on your Feed', `${icon('chevR', 18)}`, 'open-homesections')}
    ${setRowHTML('eyeOff', 'Excluded songs', `${Object.keys(state.exclusions).length} songs`, `${icon('chevR', 18)}`, 'open-excluded')}
    ${setRowHTML('info', 'Storage', 'Downloads, history and app data', `${icon('chevR', 18)}`, 'open-storage')}
    ${setRowHTML('download', 'Downloads', `${state.downloads.length} songs`, `${icon('chevR', 18)}`, 'open-downloads')}
    ${setRowHTML('history', 'Clear history', 'Listening history on this device', '', 'clear-history')}
    <div class="settings-group-label">About</div>
    ${setRowHTML('info', 'Version', 'Desktopify 1.0.0', `${icon('chevR', 18)}`, 'open-about')}
    ${setRowHTML('ext', 'Android app', 'github.com/Clash-Projects/LastWave-Native', `${icon('arrowUpRight', 17)}`, 'open-android-repo')}
    ${setRowHTML('ext', 'Official desktop app', 'github.com/Clash-Projects/LastWave-Desktop', `${icon('arrowUpRight', 17)}`, 'open-desktop-repo')}`);
  bindSwitch('setAmoled', (v) => { state.settings.amoled = v; applyTheme(); save(); });
  bindSwitch('setAutomix', (v) => { state.settings.automix = v; save(); toast(v ? 'Automix on' : 'Automix off'); });
  bindSwitch('setDlLyrics', (v) => { state.settings.downloadLyrics = v; save(); });
}
function bindSwitch(id, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', (e) => fn(e.target.checked));
}
const SEED_PRESETS = [
  { name: 'Teal', hex: '#006B58' }, { name: 'Signature', hex: 'signature' },
  { name: 'Red', hex: '#E03030' }, { name: 'Blue', hex: '#1B5FBF' },
  { name: 'Purple', hex: '#6D4AC8' }, { name: 'Orange', hex: '#D96C00' },
  { name: 'Pink', hex: '#C2185B' }, { name: 'Mono', hex: '#777777' },
];
function renderAppearance() {
  const s = state.settings;
  mountScreen(`
    ${headerHTML({ title: 'Appearance', back: true })}
    <div style="height:14px"></div>
    <div class="seg">${['Light', 'Dark', 'System'].map((m) => `<button class="${s.themeMode.toLowerCase() === m.toLowerCase() ? 'active' : ''}" data-action="theme-mode" data-mode="${m.toLowerCase()}">${m === 'Light' ? icon('sun', 17) : m === 'Dark' ? icon('moon', 17) : icon('contrast', 17)} ${m}</button>`).join('')}</div>
    <div class="settings-group-label">Accent colour</div>
    <div class="swatches">${SEED_PRESETS.map((p) => {
      const active = p.hex === 'signature' ? s.signature : (!s.signature && s.seed.toLowerCase() === p.hex.toLowerCase());
      return `<button class="swatch ${active ? 'active' : ''}" data-action="seed-pick" data-seed="${esc(p.hex)}"><span class="c" style="background:${p.hex === 'signature' ? 'linear-gradient(135deg,#C9FB00 50%,#063E45 50%)' : p.hex}">${active ? icon('check', 20) : ''}</span><span>${esc(p.name)}</span></button>`;
    }).join('')}</div>
    <div class="settings-group-label">Player</div>
    <div class="set-row" style="cursor:default"><span class="ic">${icon('palette', 21)}</span>
      <span class="texts"><span class="tt">Artwork colours</span><br><span class="ts">Now Playing scheme follows the artwork</span></span>
      <span class="trail">${switchHTML('appDynArt', s.dynamicArtwork)}</span></div>
    <div class="set-row" style="cursor:default"><span class="ic">${icon('moon', 21)}</span>
      <span class="texts"><span class="tt">Pure black (AMOLED)</span><br><span class="ts">True-black surfaces in dark mode</span></span>
      <span class="trail">${switchHTML('appAmoled', s.amoled)}</span></div>`);
  bindSwitch('appDynArt', (v) => { state.settings.dynamicArtwork = v; save(); applyArtworkScheme(state.current); });
  bindSwitch('appAmoled', (v) => { state.settings.amoled = v; applyTheme(); save(); applyArtworkScheme(state.current); });
}
function renderAudioSettings() {
  const s = state.settings;
  mountScreen(`
    ${headerHTML({ title: 'Audio', back: true })}
    <div style="height:14px"></div>
    ${setRowHTML('tune', 'AutoEQ & Equalizer', s.eqOn ? 'On' : 'Off', `${icon('chevR', 18)}`, 'open-autoeq')}
    <div class="set-row" style="cursor:default"><span class="ic">${icon('autoAwesome', 21)}</span>
      <span class="texts"><span class="tt">Automix</span><br><span class="ts">Keep playing similar songs</span></span>
      <span class="trail">${switchHTML('audAutomix', s.automix)}</span></div>
    ${setRowHTML('speed', 'Crossfade', s.crossfade ? `${s.crossfade}s` : 'Off', `${icon('chevR', 18)}`, 'open-crossfade')}
    ${setRowHTML('moon', 'Sleep timer', state.sleep.atEnd ? 'End of song' : state.sleep.minutes ? `${state.sleep.minutes} minutes` : 'Off', `${icon('chevR', 18)}`, 'open-sleep')}`);
  bindSwitch('audAutomix', (v) => { state.settings.automix = v; save(); });
}
let eqTab = 'autoeq';
function eqCurvePoints(bands, w = 340, h = 110) {
  const max = 13;
  return bands.map((g, i) => {
    const x = (i / (bands.length - 1)) * (w - 16) + 8;
    const y = h / 2 - (clamp(g, -max, max) / max) * (h / 2 - 10);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}
function targetCurvePoints(w = 340, h = 110) {
  // smooth Harman-ish target: gentle bass shelf, presence bump, air roll-off
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * (w - 16) + 8;
    const t = i / 24;
    const g = 3 * Math.exp(-Math.pow((t - 0.05) / 0.22, 2)) + 2.2 * Math.exp(-Math.pow((t - 0.62) / 0.16, 2)) - 4.5 * Math.exp(-Math.pow((t - 1.0) / 0.10, 2));
    const y = h / 2 - (g / 13) * (h / 2 - 10);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}
function renderAutoEQ() {
  const s = state.settings;
  const bands = effectiveBands();
  const head = HEADPHONE_PRESETS.find((p) => p.name === s.eqHeadphones);
  mountScreen(`
    <div class="app-header"><div class="header-row">
      <button class="icon-btn back-btn" data-action="back" aria-label="Back">${icon('arrowBack', 20)}</button>
      <div class="header-title"><span class="screen-title">AutoEQ</span></div>
      <div class="header-actions"><label class="switch"><input type="checkbox" id="eqEnable" ${s.eqOn ? 'checked' : ''}><span class="tr"></span></label></div>
    </div></div>
    <div style="height:14px"></div>
    <div class="seg">
      <button class="${eqTab === 'autoeq' ? 'active' : ''}" data-action="eq-tab" data-tab="autoeq">${icon('headphones', 17)} AutoEQ / PEQ</button>
      <button class="${eqTab === 'graphic' ? 'active' : ''}" data-action="eq-tab" data-tab="graphic">${icon('graphicEq', 17)} 15-Band Graphic</button>
    </div>
    <div id="eqBody"></div>`);
  $('#eqEnable').addEventListener('change', (e) => {
    state.settings.eqOn = e.target.checked;
    save();
    if (state.settings.eqOn) ensureEqGraph();
    applyEq();
    renderAutoEQ();
    toast(state.settings.eqOn ? 'EQ on' : 'EQ off');
  });
  const body = $('#eqBody');
  if (eqTab === 'autoeq') {
    body.innerHTML = `
      <div class="eq-curve-card">
        <div style="display:flex;gap:12px;align-items:flex-start">
          <span style="color:var(--on-surface-variant);margin-top:2px">${icon('headphones', 26)}</span>
          <div style="flex:1;min-width:0">
            <div style="font-size:17px;font-weight:750;color:var(--on-surface)">${esc(head ? head.name : 'No headphones selected')}</div>
            <div style="font-size:13px;color:var(--on-surface-variant)">${esc(head ? head.meta : 'Choose a measurement to calibrate your EQ')}</div>
            <button class="btn-tonal" style="margin-top:12px" data-action="choose-headphones">${icon('search', 16)} Choose headphones</button>
          </div>
        </div>
      </div>
      <div class="eq-curve-card">
        <div style="font-size:16px;font-weight:700;color:var(--on-surface);margin-bottom:8px">Frequency response</div>
        <svg viewBox="0 0 340 110" style="width:100%;height:110px">
          <line x1="8" y1="55" x2="332" y2="55" stroke="var(--outline-variant)" stroke-width="1" stroke-dasharray="3 3"/>
          <polyline points="${targetCurvePoints()}" fill="none" stroke="#5b8c5a" stroke-width="2" opacity=".85"/>
          <polyline points="${eqCurvePoints(bands)}" fill="none" stroke="var(--primary)" stroke-width="2.5"/>
        </svg>
        <div style="display:flex;gap:16px;margin-top:8px;font-size:11.5px;color:var(--on-surface-variant)">
          <span style="display:inline-flex;align-items:center;gap:5px"><i style="width:9px;height:9px;border-radius:50%;background:var(--primary);display:inline-block"></i>EQ</span>
          <span style="display:inline-flex;align-items:center;gap:5px"><i style="width:9px;height:9px;border-radius:50%;background:#8a8f8a;display:inline-block"></i>Measured</span>
          <span style="display:inline-flex;align-items:center;gap:5px"><i style="width:9px;height:9px;border-radius:50%;background:#5b8c5a;display:inline-block"></i>Target</span>
          <span style="display:inline-flex;align-items:center;gap:5px"><i style="width:9px;height:9px;border-radius:50%;background:#7a6a4f;display:inline-block"></i>Corrected</span>
        </div>
      </div>
      <div class="eq-curve-card">
        <div style="font-size:16px;font-weight:700;color:var(--on-surface)">Target</div>
        <p style="margin:4px 0 12px;font-size:13px;line-height:1.55;color:var(--on-surface-variant)">Other targets are applied as a difference from the lab's Harman-style target, then refitted.</p>
        <button class="btn-ghost" style="width:100%;justify-content:space-between" data-action="eq-target">Lab target (AutoEQ default) ${icon('chevD', 18)}</button>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px">
          <span style="font-size:14.5px;color:var(--on-surface)">Bass</span><b style="color:var(--on-surface)">${s.eqBass > 0 ? '+' : ''}${Number(s.eqBass).toFixed(1)} dB</b>
        </div>
        <input type="range" id="eqBassRange" min="-6" max="6" step="0.5" value="${s.eqBass}" style="width:100%" aria-label="Bass">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px">
          <span style="font-size:14.5px;color:var(--on-surface)">Tilt</span><b style="color:var(--on-surface)">${s.eqTilt > 0 ? '+' : ''}${Number(s.eqTilt).toFixed(1)} dB/oct</b>
        </div>
        <input type="range" id="eqTiltRange" min="-3" max="3" step="0.25" value="${s.eqTilt}" style="width:100%" aria-label="Tilt">
        <p style="margin:14px 0 0;font-size:12px;color:var(--on-surface-variant)">Parametric EQ from the headphone measurement is approximated onto the 15 graphic bands plus bass/tilt shelves. Double-click a slider in the graphic tab to reset it.</p>
      </div>`;
    const bindRange = (id, key) => {
      const el = $(id);
      if (!el) return;
      const paint = () => {
        const min = parseFloat(el.min), max = parseFloat(el.max), v = parseFloat(el.value);
        el.style.setProperty('--fill', `${((v - min) / (max - min)) * 100}%`);
      };
      paint();
      el.addEventListener('input', () => {
        state.settings[key] = parseFloat(el.value);
        paint(); applyEq(); save();
        renderAutoEQSoft();
      });
    };
    bindRange('#eqBassRange', 'eqBass');
    bindRange('#eqTiltRange', 'eqTilt');
  } else {
    body.innerHTML = `
      <div class="eq-curve-card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:15px;font-weight:700;color:var(--on-surface)">${esc(s.eqPreset)} preset active</span>
          <span style="font-size:12px;color:var(--on-surface-variant)">15-Band EQ</span>
        </div>
        <svg viewBox="0 0 340 110" style="width:100%;height:110px;margin-top:10px">
          <line x1="8" y1="55" x2="332" y2="55" stroke="var(--outline-variant)" stroke-width="1" stroke-dasharray="3 3"/>
          <polyline points="${eqCurvePoints(bands)}" fill="none" stroke="var(--primary)" stroke-width="2.5"/>
        </svg>
        <div class="chip-row" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          ${Object.keys(EQ_PRESETS).map((p) => `<button class="chip ${s.eqPreset === p && s.eqOn ? 'selected' : ''}" style="background:${s.eqPreset === p && s.eqOn ? 'var(--primary-container)' : 'var(--surface-container-highest)'};color:${s.eqPreset === p && s.eqOn ? 'var(--on-primary-container)' : 'var(--on-surface-variant)'}" data-action="eq-preset" data-preset="${esc(p)}">${esc(p)}</button>`).join('')}
        </div>
      </div>
      <div class="eq-sliders" style="margin:0 6px">
        ${bands.map((g, i) => `
          <div class="vslider">
            <span class="val">${s.eqOn ? (g > 0 ? '+' : '') + g.toFixed(1) : '0.0'}</span>
            <div class="track" data-eq-slider="${i}" role="slider" aria-label="${EQ_FREQ_LABELS[i]} hertz" tabindex="0">
              <div class="fill" style="${g >= 0 ? `bottom:50%;height:${(g / 12) * 50}%` : `top:50%;height:${(-g / 12) * 50}%`}"></div>
              <div class="thumb" style="bottom:${((clamp(g, -12, 12) + 12) / 24) * 100}%"></div>
            </div>
            <span class="freq">${EQ_FREQ_LABELS[i]}</span>
          </div>`).join('')}
      </div>
      <p style="padding:4px 20px;color:var(--on-surface-variant);font-size:12px">Drag a slider to adjust. Double-click resets it to 0 dB. Flat (12.0 dB range) is straight up the middle.</p>`;
    bindVerticalSliders();
  }
}
function renderAutoEQSoft() {
  // re-render only the curve while dragging bass/tilt (avoid losing slider focus)
  const polys = $$('#eqBody polyline');
  if (polys.length) polys[polys.length - 1].setAttribute('points', eqCurvePoints(effectiveBands()));
}
function paintVSlider(track, val) {
  const fill = track.querySelector('.fill');
  const thumb = track.querySelector('.thumb');
  const wrap = track.closest('.vslider');
  const valEl = wrap?.querySelector('.val');
  const pct = ((clamp(val, -12, 12) + 12) / 24) * 100;
  if (thumb) thumb.style.bottom = `${pct}%`;
  if (fill) {
    fill.style.top = val >= 0 ? '50%' : '';
    fill.style.bottom = val >= 0 ? '' : '50%';
    fill.style.height = `${Math.abs(clamp(val, -12, 12)) / 12 * 50}%`;
  }
  if (valEl) valEl.textContent = state.settings.eqOn ? `${val > 0 ? '+' : ''}${val.toFixed(1)}` : '0.0';
}
function bindVerticalSliders() {
  $$('[data-eq-slider]').forEach((track) => {
    const idx = Number(track.dataset.eqSlider);
    const apply = (clientY) => {
      const r = track.getBoundingClientRect();
      const frac = clamp(1 - (clientY - r.top) / r.height, 0, 1);
      const val = Math.round((frac * 24 - 12) * 2) / 2;
      state.settings.eqBands[idx] = val;
      state.settings.eqPreset = 'Custom';
      paintVSlider(track, val);
      applyEq(); save();
      renderAutoEQSoft();
    };
    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      apply(e.clientY);
      const move = (ev) => apply(ev.clientY);
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        renderAutoEQ();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
    track.addEventListener('dblclick', () => {
      state.settings.eqBands[idx] = 0;
      state.settings.eqPreset = 'Custom';
      applyEq(); save(); renderAutoEQ();
    });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        state.settings.eqBands[idx] = clamp((state.settings.eqBands[idx] || 0) + (e.key === 'ArrowUp' ? 0.5 : -0.5), -12, 12);
        state.settings.eqPreset = 'Custom';
        applyEq(); save(); renderAutoEQ();
      }
    });
  });
}

/* ─────────────────────────── sheets & dialogs ─────────────────────────── */
function openSheet(html) {
  closeSheet();
  const root = $('#sheetRoot');
  root.innerHTML = `<div class="scrim" data-action="close-sheet"></div><div class="sheet" role="dialog">${LG(28, 42)}<div class="sheet-handle"></div>${html}</div>`;
  mountGlass(root);
  root.querySelector('.scrim').addEventListener('click', closeSheet);
  return root.querySelector('.sheet');
}
function closeSheet() {
  $('#sheetRoot').innerHTML = '';
}
function sheetRow(ic, label, action, extra = '', danger = false) {
  return `<button class="sheet-row ${danger ? 'danger' : ''}" data-action="${action}" ${extra}><span class="ic">${icon(ic, 22)}</span><span>${esc(label)}</span></button>`;
}
let ctxTrack = null, ctxList = 'view', ctxIdx = -1;
function openTrackMenu(track, list = 'view', idx = -1) {
  ctxTrack = track; ctxList = list; ctxIdx = idx;
  const liked = isLiked(track.id);
  openSheet(`
    <div style="display:flex;gap:14px;align-items:center;padding:2px 12px 12px">
      <img src="${esc(track.thumbnail || 'icon.svg')}" style="width:52px;height:52px;border-radius:12px;object-fit:cover;background:var(--surface-container-highest)" onerror="this.onerror=null;this.src='icon.svg'">
      <div style="min-width:0"><div style="font-size:16.5px;font-weight:700;color:var(--on-surface);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(track.title)}</div>
      <div style="font-size:13.5px;color:var(--on-surface-variant)">${esc(track.artistText || '')}</div></div>
    </div>
    ${sheetRow('play', 'Play', 'ctx-play')}
    ${sheetRow('queuePlus', 'Play next', 'ctx-play-next')}
    <button class="sheet-row" data-action="ctx-add-queue"><span class="ic">${icon('plus', 22)}</span><span>Add to queue</span></button>
    ${sheetRow('heartOutline', liked ? 'Unlike' : 'Like', 'ctx-like')}
    <div class="sheet-sep"></div>
    ${sheetRow('queueMusic', 'Add to playlist…', 'ctx-to-playlist')}
    ${sheetRow('radio', 'Start radio', 'ctx-radio')}
    ${sheetRow('download', 'Download', 'ctx-download')}
    ${track.artists?.[0]?.id ? sheetRow('person', 'Go to artist', 'ctx-open-artist') : ''}
    ${track.album?.id ? sheetRow('musicNote', 'Go to album', 'ctx-open-album') : ''}
    ${sheetRow('link', 'Copy YouTube link', 'ctx-copy-link')}
    ${sheetRow('eyeOff', 'Exclude from recommendations', 'ctx-exclude')}
    ${list === 'queue' ? sheetRow('trash', 'Remove from queue', 'ctx-remove', '', true) : ''}
    ${list === 'localpl' ? sheetRow('trash', 'Remove from playlist', 'ctx-remove', '', true) : ''}`);
}
function openDialog(html) {
  closeSheet();
  const root = $('#sheetRoot');
  root.innerHTML = `<div class="scrim"></div><div class="dialog-wrap"><div class="dialog" role="dialog">${LG(24, 42)}${html}</div></div>`;
  mountGlass(root);
  root.querySelector('.scrim').addEventListener('click', closeSheet);
  return root.querySelector('.dialog');
}
function promptDialog({ title, body = '', label = 'Name', value = '', confirmLabel = 'Create' }) {
  return new Promise((resolve) => {
    const dlg = openDialog(`
      <h3>${esc(title)}</h3>${body ? `<div class="dbody">${esc(body)}</div>` : ''}
      <input type="text" id="dlgInput" placeholder="${esc(label)}" value="${esc(value)}">
      <div class="dactions"><button class="text-btn" id="dlgCancel">Cancel</button><button class="text-btn" id="dlgOk">${esc(confirmLabel)}</button></div>`);
    const input = dlg.querySelector('#dlgInput');
    input.focus(); input.select();
    const done = (v) => { closeSheet(); resolve(v); };
    dlg.querySelector('#dlgCancel').onclick = () => done(null);
    dlg.querySelector('#dlgOk').onclick = () => done(input.value.trim() || null);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(input.value.trim() || null); });
  });
}
function confirmDialog({ title, body, confirmLabel = 'Delete' }) {
  return new Promise((resolve) => {
    const dlg = openDialog(`
      <h3>${esc(title)}</h3><div class="dbody">${esc(body)}</div>
      <div class="dactions"><button class="text-btn" id="dlgCancel">Cancel</button><button class="text-btn danger" id="dlgOk">${esc(confirmLabel)}</button></div>`);
    dlg.querySelector('#dlgCancel').onclick = () => { closeSheet(); resolve(false); };
    dlg.querySelector('#dlgOk').onclick = () => { closeSheet(); resolve(true); };
  });
}
function radioSheet({ title, options, current, action }) {
  openSheet(`
    <div class="sheet-title">${esc(title)}</div>
    ${options.map((o) => `<button class="sheet-row" data-action="${action}" data-value="${esc(String(o.value))}"><span class="ic">${icon('check', 20)}</span><span style="flex:1">${esc(o.label)}</span>${String(current) === String(o.value) ? icon('check', 20) : ''}</button>`).join('')}`);
}
function playlistPickerSheet(track) {
  openSheet(`
    <div class="sheet-title">Add to playlist</div>
    <div class="sheet-sub">${esc(track.title)} — ${esc(track.artistText || '')}</div>
    ${state.playlists.map((p) => `<button class="sheet-row" data-action="pick-playlist" data-id="${esc(p.id)}"><span class="ic">${icon('queueMusic', 22)}</span><span style="flex:1">${esc(p.name)}</span><span style="color:var(--on-surface-variant);font-size:13px">${p.tracks.length} songs</span></button>`).join('')}
    <button class="sheet-row" data-action="pick-new-playlist"><span class="ic">${icon('plus', 22)}</span><span>Create new playlist</span></button>`);
}
async function createPlaylistFlow() {
  const name = await promptDialog({ title: 'Create playlist', label: 'Name' });
  if (!name) return null;
  const pl = { id: `pl_${Date.now()}`, name, tracks: [] };
  state.playlists.unshift(pl);
  save();
  syncSidebar();
  toast(`Created "${name}"`);
  return pl;
}
function sleepSheet() {
  const opts = [[0, 'Off'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], ['end', 'End of this song']];
  openSheet(`<div class="sheet-title">Sleep timer</div><div class="sheet-sub">Pause playback automatically.</div>
    ${opts.map(([v, label]) => `<button class="sheet-row" data-action="sleep-set" data-value="${v}"><span class="ic">${icon('moon', 21)}</span><span style="flex:1">${label}</span>${((v === 'end' && state.sleep.atEnd) || (typeof v === 'number' && state.sleep.minutes === v)) ? icon('check', 20) : ''}</button>`).join('')}`);
}
function speedSheet() {
  const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  openSheet(`<div class="sheet-title">Playback speed</div><div class="sheet-sub">Pitch bends with tempo unless preserved in Audio settings.</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;padding:6px 12px 10px">
    ${speeds.map((v) => `<button class="chip ${state.settings.rate === v ? 'selected' : ''}" style="background:${state.settings.rate === v ? 'var(--primary-container)' : 'var(--surface-container-highest)'};color:${state.settings.rate === v ? 'var(--on-primary-container)' : 'var(--on-surface-variant)'}" data-action="speed-set" data-value="${v}">${v}×</button>`).join('')}
    </div>`);
}
function shortcutsSheet() {
  const rows = [
    ['Space', 'Play or pause'], ['N / P', 'Next / previous'], ['← / →', 'Seek −10s / +10s'],
    ['↑ / ↓', 'Volume up / down'], ['M', 'Mute'], ['S', 'Shuffle'], ['R', 'Repeat'],
    ['Ctrl+K', 'Search'], ['Q', 'Queue (in player)'], ['L', 'Lyrics (in player)'], ['F', 'Expanded player'], ['Esc', 'Close / back'],
  ];
  openSheet(`<div class="sheet-title">Keyboard shortcuts</div><div class="kbd-grid" style="padding:6px 12px 10px">${rows.map(([k, d]) => `<span class="kdesc">${d}</span><span><kbd>${esc(k)}</kbd></span>`).join('')}</div>`);
}
function signalSheet() {
  const t = state.current;
  const src = audio.src || '';
  const itag = (src.match(/itag%3D(\d+)|itag=(\d+)/) || [])[1] || (src.match(/\/stream\/[^?]+\?/) ? '—' : '—');
  const fmt = state.settings.quality === 'high' ? 'Best available' : state.settings.quality === 'medium' ? 'Balanced' : 'Data saver';
  openSheet(`
    <div class="sheet-title">Signal path</div>
    <div class="sheet-sub">${esc(t?.title || '')}</div>
    ${sheetRow('musicNote', `Source: YouTube Music`, 'noop')}
    ${sheetRow('graphicEq', `Stream format: audio (itag ${itag})`, 'noop')}
    ${sheetRow('download', `Quality: ${fmt} • resolved locally via yt-dlp`, 'noop')}
    ${sheetRow('tune', state.settings.eqOn ? 'Equalizer: 15-band graphic active' : 'Equalizer: bypassed (flat)', 'open-autoeq')}
    ${sheetRow('volume', `Output: device default • volume ${Math.round((audio.muted ? 0 : audio.volume) * 100)}%`, 'noop')}`);
}
function statsSortSheet() {
  const opts = ['Recent', 'Most Played', 'Top Albums', 'Top Artists'];
  openSheet(`<div class="sheet-title">Sort by</div>
    ${opts.map((o) => `<button class="sheet-row" data-action="stats-sort-set" data-value="${esc(o)}"><span class="ic">${icon('check', 20)}</span><span style="flex:1">${esc(o)}</span>${state.statsSort === o ? icon('check', 20) : ''}</button>`).join('')}`);
}
function crossfadeSheet() {
  openSheet(`<div class="sheet-title">Crossfade</div><div class="sheet-sub">Fade the ending of a song into the next one.</div>
    <div style="padding:8px 16px 4px;display:flex;align-items:center;gap:14px">
      <input type="range" id="cfRange" min="0" max="12" step="1" value="${state.settings.crossfade}" style="flex:1">
      <b id="cfVal" style="color:var(--on-surface)">${state.settings.crossfade}s</b>
    </div>
    <div class="sheet-row" style="cursor:default"><span class="ic">${icon('check', 20)}</span><span>Applies from the next track transition.</span></div>`);
  const r = $('#cfRange');
  const paint = () => r.style.setProperty('--fill', `${(r.value / 12) * 100}%`);
  paint();
  r.addEventListener('input', () => {
    state.settings.crossfade = parseInt(r.value, 10);
    $('#cfVal').textContent = `${r.value}s`;
    paint(); save();
  });
}

/* ─────────────────────────── full player ─────────────────────────── */
const waveState = { primary: '#ffffff', bars: [], trackId: null };
function seedBars(trackId) {
  let seed = 2166136261;
  for (const ch of String(trackId || 'x')) { seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619); }
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 1000) / 1000; };
  return Array.from({ length: 72 }, (_, i) => {
    const env = 0.45 + 0.55 * Math.sin((i / 72) * Math.PI);
    return 0.18 + env * (0.35 + rnd() * 0.65);
  });
}
function drawWave(force = false) {
  const canvas = $('#waveCanvas');
  if (!canvas || playerEl.hidden) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w) return;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const t = state.current;
  if (!t) return;
  if (waveState.trackId !== t.id) {
    waveState.trackId = t.id;
    waveState.bars = seedBars(t.id);
    waveState.phases = waveState.bars.slice(0, 6).map((v) => v * Math.PI * 2);
  }
  const dur = audio.duration || t.durationSec || 0;
  const prog = dur ? clamp((audio.currentTime || 0) / dur, 0, 1) : 0;
  const playedX = prog * w;
  const mid = h / 2;
  const phases = waveState.phases || [0, 1, 2, 3, 4, 5];
  const waveY = (x) => {
    const u = x / w;
    const env = 0.35 + 0.65 * Math.sin(Math.PI * clamp(u, 0, 1));
    const v =
      Math.sin(u * 22 + phases[0]) * 0.45 +
      Math.sin(u * 47 + phases[1]) * 0.28 +
      Math.sin(u * 91 + phases[2]) * 0.16 +
      Math.sin(u * 160 + phases[3]) * 0.08;
    return mid + v * env * (h / 2 - 6);
  };
  const strokeRange = (x0, x1, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 2) {
      const y = waveY(x);
      if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  strokeRange(0, w, 'rgba(255,255,255,0.38)', 2.2);
  if (playedX > 1) strokeRange(0, playedX, waveState.primary, 2.6);
  // knob
  ctx.fillStyle = waveState.primary;
  ctx.beginPath(); ctx.arc(playedX, mid, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.arc(playedX, mid, 3.2, 0, Math.PI * 2); ctx.fill();
  void force;
}
function hiResThumb(url) {
  if (!url) return url || '';
  return url.replace(/=w\d+-h\d+/, '=w544-h544');
}
function streamLabel() {
  const src = audio.src || '';
  const m = src.match(/itag[=%3D]+(\d+)/i);
  const itag = m ? m[1] : '';
  const fmt = state.settings.quality === 'high' ? 'Best' : state.settings.quality === 'medium' ? 'Balanced' : 'Saver';
  return `HD • ${fmt} audio${itag ? ` • itag ${itag}` : ''}`;
}
function openPlayer() {
  if (!state.current) { toast('Play a song first'); return; }
  state.playerOpen = true;
  state.playerTab = state.playerTab || 'now';
  renderFullPlayer();
  syncChrome();
}
function closePlayer() {
  state.playerOpen = false;
  playerEl.hidden = true;
  playerEl.style.background = '';
  syncChrome();
}
function renderFullPlayer() {
  const t = state.current;
  if (!t) return;
  playerEl.hidden = false;
  playerEl.dataset.tab = state.playerTab;
  playerEl.innerHTML = `
    <img class="fp-art-bg" id="fpArtBg" src="${esc(hiResThumb(t.thumbnail) || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
    <div class="fp-scrim"></div>
    <div class="fp-top">
        <button class="glass-btn" data-action="player-close" aria-label="Minimise player">${LG(999, 48)}${icon('chevD', 24)}</button>
        <div class="center"><div class="now-playing">Now Playing</div><div class="source">${esc(state.currentSource || 'Desktopify')}</div></div>
        <button class="glass-btn" data-action="player-more" aria-label="More options">${LG(999, 48)}${icon('moreVert', 22)}</button>
      </div>
    <div class="fp-grid">
    <div class="fp-left" id="paneNow">
      <img class="fp-art-main" id="fpArtMain" src="${esc(hiResThumb(t.thumbnail) || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
      <div class="fp-lower" style="padding:0;width:100%">
        <div class="fp-title-row">
          <div class="fp-title-wrap">
            <div class="fp-title">${esc(t.title)}</div>
            <div class="fp-artist">${artistLinksHTML(t)}</div>
          </div>
          <div class="fp-side-actions">
            <button class="glass-btn ${isLiked(t.id) ? 'liked' : ''}" data-action="player-like" data-like-current aria-label="Like">${LG(999, 48)}${icon(isLiked(t.id) ? 'heart' : 'heartOutline', 22)}</button>
            <button class="glass-btn ${state.playerTab === 'lyrics' ? 'active' : ''}" data-action="player-tab" data-ptab="lyrics" aria-label="Lyrics">${LG(999, 48)}${icon('quote', 21)}</button>
          </div>
        </div>
        <div class="wave-wrap">
          <canvas id="waveCanvas" aria-label="Seek"></canvas>
          <div class="wave-times">
            <span id="fpCur">0:00</span>
            <button class="mid" data-action="signal-path" style="color:#fff"><span class="hd-badge">HD</span> ${esc(streamLabel().replace('HD • ', ''))} ${icon('chevR', 14)}</button>
            <span id="fpRem">-0:00</span>
          </div>
        </div>
        <div class="fp-transport">
          <button class="glass-btn round" data-action="prev" aria-label="Previous">${LG(999, 56)}${icon('skipPrev', 26)}</button>
          <button class="fp-play-pill" data-action="toggle-play">${LG(999, 60)}<span class="play-toggle-icon" data-icon-size="24">${icon(audio.paused ? 'play' : 'pause', 24)}</span><span class="play-pill-label">${audio.paused ? 'Play' : 'Pause'}</span></button>
          <button class="glass-btn round" data-action="next" aria-label="Next">${LG(999, 56)}${icon('skipNext', 26)}</button>
        </div>
        <div class="vol-slider-row" id="volRow" hidden>
          <button class="glass-btn" data-action="mute" style="width:40px;height:40px" aria-label="Mute">${icon('volume', 20)}</button>
          <input type="range" id="fpVolume" min="0" max="100" value="${Math.round((audio.muted ? 0 : audio.volume) * 100)}" style="flex:1" aria-label="Volume">
        </div>
        <div class="fp-bottom-row">
          <button class="fp-pill shuffle-btn ${state.shuffle ? 'active' : ''}" data-action="shuffle" aria-label="Shuffle">${LG(999, 56)}${icon('shuffle', 21)}</button>
          <div class="fp-pill" style="gap:22px">${LG(999, 56)}
            <button data-action="toggle-volume" aria-label="Volume">${icon('volume', 21)}</button>
            <button data-action="player-canvas" aria-label="Canvas">${icon('video', 21)}</button>
          </div>
          <button class="fp-pill repeat-btn ${state.repeat !== 'off' ? 'active' : ''}" data-action="repeat" aria-label="Repeat">${LG(999, 56)}${icon('repeat', 21)}${state.repeat === 'one' ? '<span style="position:absolute;top:5px;right:38%;font-size:10px;font-weight:800">1</span>' : ''}</button>
        </div>
      </div>
    </div>
    <div class="fp-right">
      ${LG(28, 44)}
      <div class="fp-right-in">
        <div class="fp-tabs">
          <button class="fp-tab ${state.playerTab !== 'queue' ? 'active' : ''}" data-action="player-tab" data-ptab="lyrics">Lyrics</button>
          <button class="fp-tab ${state.playerTab === 'queue' ? 'active' : ''}" data-action="player-tab" data-ptab="queue">Queue</button>
          <span style="flex:1"></span>
          <span style="align-self:center;font-size:11px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.75)">WORD SYNC • LRCLIB</span>
        </div>
    <div class="fp-pane" id="paneLyrics">
      <div class="lyrics-scroll" id="lyricsScroll"></div>
      <div class="lyrics-foot">
        <div class="thin-seek" id="thinSeek"><div class="track"></div><div class="fill" id="thinFill"></div><div class="knob" id="thinKnob"></div></div>
        <div class="times"><span id="lyrCur">0:00</span><span id="lyrRem">-0:00</span></div>
        <div class="lyrics-transport">
          <button class="glass-btn" data-action="prev" aria-label="Previous">${LG(999, 52)}${icon('skipPrev', 24)}</button>
          <button class="glass-btn play" data-action="toggle-play" aria-label="Play or pause">${LG(999, 60)}<span class="play-toggle-icon" data-icon-size="28">${icon(audio.paused ? 'play' : 'pause', 28)}</span></button>
          <button class="glass-btn" data-action="next" aria-label="Next">${LG(999, 52)}${icon('skipNext', 24)}</button>
        </div>
      </div>
    </div>
    <div class="fp-pane" id="paneQueue" ${state.playerTab === 'queue' ? '' : 'hidden'}>
      <div class="queue-pane-head" style="padding-top:2px">
        <div style="flex:1;min-width:0"><div class="qt">Queue</div><div class="qs queue-sub-text"></div></div>
      </div>
      <div class="queue-list" id="queueList"></div>
    </div>
      </div>
    </div>
    </div>`;
  paintPlayerScheme();
  renderLyrics();
  renderQueuePane();
  bindWaveSeek();
  bindThinSeek();
  const vol = $('#fpVolume');
  if (vol) {
    const paint = () => vol.style.setProperty('--fill', `${vol.value}%`);
    paint();
    vol.addEventListener('input', () => {
      const v = parseFloat(vol.value) / 100;
      state.settings.volume = v; audio.volume = v; audio.muted = v === 0;
      paint(); save();
    });
  }
  syncTransportButtons();
  updatePlayerTimes();
  mountGlass(playerEl);
  requestAnimationFrame(() => { mountGlass(playerEl); drawWave(true); });
}
function updatePlayerTimes() {
  const dur = audio.duration || state.current?.durationSec || 0;
  const cur = audio.currentTime || 0;
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set('#fpCur', fmtTime(cur));
  set('#fpRem', `-${fmtTime(Math.max(0, dur - cur))}`);
  set('#lyrCur', fmtTime(cur));
  set('#lyrRem', `-${fmtTime(Math.max(0, dur - cur))}`);
  const pct = dur ? (cur / dur) * 100 : 0;
  const fill = $('#thinFill'), knob = $('#thinKnob');
  if (fill) fill.style.width = `${pct}%`;
  if (knob) knob.style.left = `${pct}%`;
}
function bindWaveSeek() {
  const canvas = $('#waveCanvas');
  if (!canvas) return;
  let scrubbing = false;
  const seekTo = (clientX) => {
    const r = canvas.getBoundingClientRect();
    const pct = clamp((clientX - r.left) / r.width, 0, 1);
    const dur = audio.duration || state.current?.durationSec || 0;
    if (dur) { audio.currentTime = pct * dur; updatePlayerTimes(); drawWave(); }
  };
  canvas.addEventListener('pointerdown', (e) => { scrubbing = true; canvas.setPointerCapture(e.pointerId); seekTo(e.clientX); });
  canvas.addEventListener('pointermove', (e) => { if (scrubbing) seekTo(e.clientX); });
  canvas.addEventListener('pointerup', () => { scrubbing = false; });
}
function bindThinSeek() {
  const el = $('#thinSeek');
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    const r = el.getBoundingClientRect();
    const pct = clamp((e.clientX - r.left) / r.width, 0, 1);
    const dur = audio.duration || state.current?.durationSec || 0;
    if (dur) audio.currentTime = pct * dur;
  });
}
function renderQueuePane() {
  const lists = $$('.queue-list');
  if (!lists.length) return;
  const subText = state.queue.length ? `${state.queue.length} songs${state.queueLabel ? ' • ' + state.queueLabel : ''}` : 'Nothing playing yet';
  $$('#queueSub, .queue-sub-text').forEach((s) => { s.textContent = subText; });
  const toggle = $('#automixToggle');
  if (toggle) toggle.checked = !!state.settings.automix;
  if (!state.queue.length) {
    lists.forEach((l) => { l.innerHTML = '<div class="queue-empty">Queue is empty.<br>Play a playlist, album or radio and songs queue up here.</div>'; });
    return;
  }
  const html = state.queue.map((t, i) => `
    <div class="trow" draggable="true" data-list="queue" data-idx="${i}" data-action="queue-jump" data-qidx="${i}" title="${esc(t.title)}">
      <img class="art" src="${esc(t.thumbnail || 'icon.svg')}" alt="" onerror="this.onerror=null;this.src='icon.svg'">
      <div class="texts"><div class="tt">${i === state.queueIndex && !audio.paused ? '<span class="eq-bars"><i></i><i></i><i></i></span>' : ''}${esc(t.title)}</div>
      <div class="ts">${esc(t.artistText || '')}</div></div>
      <span class="dur">${fmtTime(t.durationSec)}</span>
      <button class="icon-btn more" data-action="queue-remove" data-qidx="${i}" aria-label="Remove">${icon('close', 18)}</button>
    </div>`).join('');
  lists.forEach((l) => { l.innerHTML = html; });
}
function switchPlayerTab(tab) {
  const target = tab === 'queue' ? 'queue' : 'lyrics';
  state.playerTab = target;
  playerEl.dataset.tab = target;
  const l = $('#paneLyrics'), q = $('#paneQueue');
  if (l) l.hidden = target !== 'lyrics';
  if (q) q.hidden = target !== 'queue';
  $$('.fp-tab').forEach((b) => b.classList.toggle('active', b.dataset.ptab === target));
  const quoteBtn = $('[data-ptab="lyrics"].glass-btn');
  if (quoteBtn) quoteBtn.classList.toggle('active', target === 'lyrics');
  if (target === 'lyrics') { renderLyrics(); updateLyrics(true); }
  if (target === 'queue') renderQueuePane();
  mountGlass(playerEl);
  requestAnimationFrame(() => drawWave(true));
}
function syncPlayerInfo() {
  if (playerEl.hidden) return;
  renderFullPlayer();
}
function syncTransportButtonsInPlayer() {
  syncTransportButtons();
}

/* ─────────────────────────── actions ─────────────────────────── */
async function playCard(item, shuffle = false) {
  const kind = item.kind;
  if (kind === 'song' || kind === 'video') {
    const track = { kind: kind === 'video' ? 'video' : 'track', id: item.videoId || item.id, title: item.title, artistText: item.subtitle || '', artists: [], album: null, durationSec: null, thumbnail: item.thumbnail || '' };
    await playQueueAt([track], 0, '', kind === 'video' ? 'Video' : 'Search');
    if (state.settings.automix) refillAutomix();
    return;
  }
  if (kind === 'album') {
    const a = await api(`/api/album/${encodeURIComponent(item.id)}`);
    await playQueueAt(a.tracks, shuffle ? Math.floor(Math.random() * a.tracks.length) : 0, a.title, 'Album');
    return;
  }
  if (kind === 'playlist') {
    const p = await api(`/api/playlist/${encodeURIComponent(item.id)}`);
    await playQueueAt(p.tracks, shuffle ? Math.floor(Math.random() * p.tracks.length) : 0, p.title, 'Playlist');
    return;
  }
  if (kind === 'artist') {
    const a = await api(`/api/artist/${encodeURIComponent(item.id)}`);
    if (!a.topSongs?.length) throw new Error('No top songs found');
    await playQueueAt(a.topSongs, 0, `${a.name} — Top songs`, 'Artist');
  }
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-action]');
  // close sheets when clicking scrim (handled in openSheet) — rows inside continue below
  if (!el) return;
  const action = el.dataset.action;
  try {
    switch (action) {
      case 'tab': openTab(el.dataset.tab); break;
      case 'side-nav': openTab(el.dataset.tab); break;
      case 'nav-back': goBack(); break;
      case 'nav-forward': goForward(); break;
      case 'open-player': openPlayer(); break;
      case 'open-lyrics': openPlayer(); switchPlayerTab('lyrics'); break;
      case 'like-current': if (state.current) { toggleLike(state.current); renderPlayerBar(); } break;
      case 'toggle-queue': toggleQueueDrawer(); break;
      case 'radio-current': if (state.current) await startRadioFrom(state.current); break;
      case 'clear-queue':
        if (await confirmDialog({ title: 'Clear queue?', body: 'All songs will be removed from the queue. Playback stops.', confirmLabel: 'Clear queue' })) {
          state.queue = []; state.queueIndex = -1; state.current = null; state.shuffleOrder = null;
          audio.pause(); audio.src = '';
          save(); renderQueuePane(); syncChrome();
          if (!playerEl.hidden) renderFullPlayer();
        }
        break;
      case 'back': goBack(); break;
      case 'open-search': state.screenStack.push({ name: state.screen.name, param: state.screen.param }); state.screen = { name: 'search', param: null }; if (!state.search.q) state.search.results = null; renderScreen(true); break;
      case 'open-settings': state.screenStack.push({ name: state.screen.name, param: state.screen.param }); state.screen = { name: 'settings', param: null }; renderScreen(true); break;
      case 'open-downloads': showScreen('downloads'); break;
      case 'open-genres': showScreen('genres'); break;
      case 'open-genre': showScreen('genre', el.dataset.genre); break;
      case 'genre-start-mix': {
        const genre = el.dataset.genre;
        try {
          const d = await api(`/api/search?q=${encodeURIComponent(genre + ' songs')}&type=song`);
          const tracks = (d.items || []).filter((i) => i.kind === 'track').slice(0, 25);
          if (!tracks.length) { toast(`No ${genre} tracks found`, 'error'); break; }
          await playQueueAt(tracks, 0, `${genre} Mix`, 'Genres');
          const pl = { id: `pl_${Date.now()}`, name: `${genre[0].toUpperCase() + genre.slice(1)} Mix`, tracks };
          state.playlists.unshift(pl);
          save(); syncSidebar();
          toast(`Playing ${genre} Mix — saved to your playlists`);
        } catch (err) { toast(err.message, 'error'); }
        break;
      }
      case 'genre-discover': {
        const genre = el.dataset.genre;
        const body = $('#genreBody');
        if (body) body.innerHTML = skeletonRows(5);
        try {
          const d = await api(`/api/search?q=${encodeURIComponent(genre + ' songs')}&type=song`);
          const tracks = [...(d.items || []).filter((i) => i.kind === 'track')];
          for (let i = tracks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [tracks[i], tracks[j]] = [tracks[j], tracks[i]]; }
          state.viewTracks = tracks.slice(0, 30);
          if (body) body.innerHTML = state.viewTracks.map((t, i) => trackRowHTML(t, i, 'view', { showDuration: true })).join('') || emptyStateHTML('musicNote', 'No tracks found', `Nothing fresh for ${esc(genre)} yet.`);
          markPlayingRows();
        } catch (err) { if (body) body.innerHTML = errorBoxHTML(err, 'retry-screen'); }
        break;
      }
      case 'open-newreleases': showScreen('newreleases'); break;
      case 'open-podcasts': showScreen('podcasts'); break;
      case 'open-statsdetail': showScreen('statsdetail'); break;
      case 'open-homesections': showScreen('homesections'); break;
      case 'open-excluded': showScreen('excluded'); break;
      case 'open-storage': showScreen('storage'); break;
      case 'unexclude': {
        delete state.exclusions[el.dataset.id];
        save();
        toast('Back in your recommendations');
        renderExcluded();
        break;
      }
      case 'open-history': showScreen('history'); break;
      case 'open-liked': showScreen('liked'); break;
      case 'open-discover': await openDiscoverScreen(); break;
      case 'toggle-play': togglePlay(); break;
      case 'next': nextTrack(true); break;
      case 'prev': prevTrack(); break;
      case 'shuffle': toggleShuffle(); break;
      case 'repeat': cycleRepeat(); break;
      case 'player-close': closePlayer(); break;
      case 'player-tab': switchPlayerTab(el.dataset.ptab); break;
      case 'player-like': if (state.current) { toggleLike(state.current); renderFullPlayer(); } break;
      case 'player-more': {
        const t = state.current;
        if (t) openSheet(`
          ${sheetRow('queueMusic', 'Go to queue', 'player-goto-queue')}
          ${sheetRow('quote', 'Lyrics', 'player-goto-lyrics')}
          ${sheetRow(isLiked(t.id) ? 'heart' : 'heartOutline', isLiked(t.id) ? 'Unlike' : 'Like', 'ctx-like')}
          ${sheetRow('download', 'Download', 'ctx-download')}
          ${sheetRow('radio', 'Start radio', 'ctx-radio')}
          ${sheetRow('moon', `Sleep timer${state.sleep.minutes ? ' • ' + state.sleep.minutes + ' min' : state.sleep.atEnd ? ' • end of song' : ''}`, 'open-sleep')}
          ${sheetRow('speed', `Speed • ${state.settings.rate}×`, 'open-speed')}
          ${t.artists?.[0]?.id ? sheetRow('person', 'Go to artist', 'open-artist-id', `data-id="${esc(t.artists[0].id)}"`) : ''}
          ${t.album?.id ? sheetRow('musicNote', 'Go to album', 'open-album-id', `data-id="${esc(t.album.id)}"`) : ''}
          ${sheetRow('link', 'Copy YouTube link', 'ctx-copy-link')}
    ${sheetRow('eyeOff', 'Exclude from recommendations', 'ctx-exclude')}`);
        ctxTrack = t;
        break;
      }
      case 'player-goto-queue': closeSheet(); switchPlayerTab('queue'); break;
      case 'player-goto-lyrics': closeSheet(); switchPlayerTab('lyrics'); break;
      case 'player-canvas': {
        const bg = $('#fpArtBg');
        if (bg) {
          const on = bg.dataset.kenburns === '1';
          bg.dataset.kenburns = on ? '' : '1';
          bg.style.transition = 'transform 12s linear';
          bg.style.transform = on ? 'scale(1.02)' : 'scale(1.12) translate(1.5%, -1.5%)';
          toast(on ? 'Canvas off' : 'Canvas on');
        }
        break;
      }
      case 'toggle-volume': { const r = $('#volRow'); if (r) r.hidden = !r.hidden; break; }
      case 'mute': audio.muted = !audio.muted; renderPlayerBar(); break;
      case 'signal-path': signalSheet(); break;
      case 'lyric-seek': {
        const t = parseFloat(el.dataset.time);
        if (Number.isFinite(t)) audio.currentTime = Math.max(0, t - (state.settings.lyricOffset || 0));
        break;
      }
      case 'queue-jump':
        if (e.target.closest('button')) break;
        state.queueIndex = Number(el.dataset.qidx);
        await loadCurrent(true);
        break;
      case 'queue-remove': {
        const qi = Number(el.dataset.qidx);
        state.queue.splice(qi, 1);
        if (qi < state.queueIndex) state.queueIndex--;
        else if (qi === state.queueIndex) {
          if (state.queue.length) { state.queueIndex = clamp(state.queueIndex, 0, state.queue.length - 1); await loadCurrent(true); }
          else { audio.pause(); audio.src = ''; state.current = null; state.queueIndex = -1; syncChrome(); if (!playerEl.hidden) renderFullPlayer(); }
        }
        rebuildShuffleAfterEdit();
        save(); renderQueuePane();
        break;
      }
      case 'play-row': {
        if (e.target.closest('button')) break;
        const list = listFor(el.dataset.list);
        const t = list[Number(el.dataset.idx)];
        if (!t) break;
        if (el.dataset.list === 'queue') { state.queueIndex = Number(el.dataset.idx); await loadCurrent(true); }
        else if (el.dataset.list === 'localpl') { const pl = getPlaylist(state.screen.param); await playQueueAt(pl.tracks, Number(el.dataset.idx), pl.name, 'Playlist'); }
        else if (el.dataset.list === 'liked') await playQueueAt(list, Number(el.dataset.idx), 'Liked Songs', 'Liked Songs');
        else if (String(el.dataset.list).startsWith('shelf-')) await playQueueAt(state.shelfTracks[el.dataset.list] || list, Number(el.dataset.idx), '', 'Home');
        else {
          const sourceByScreen = { search: 'Search', feed: 'Home', stats: 'Stats', liked: 'Liked Songs', history: 'History', discover: 'Discover', library: 'Library', album: 'Album', artist: 'Artist', playlist: 'Playlist', localplaylist: 'Playlist' };
          await playQueueAt(list, Number(el.dataset.idx), state.queueLabel, sourceByScreen[state.screen.name] || 'Desktopify');
        }
        break;
      }
      case 'play-queue-track': {
        const t = (state.viewTracks || []).find((x) => x.id === el.dataset.queueTrack) || (state.quickPicks || []).find((x) => x.id === el.dataset.queueTrack);
        if (t) await playQueueAt(state.viewTracks?.length && state.viewTracks.some((x) => x.id === t.id) ? state.viewTracks : [t], Math.max(0, (state.viewTracks || []).findIndex((x) => x.id === t.id)), 'Quick picks', 'Home');
        break;
      }
      case 'qp-menu': {
        e.stopPropagation();
        const t = (state.quickPicks || []).find((x) => x.id === el.dataset.id)
          || (state.viewTracks || []).find((x) => x.id === el.dataset.id);
        if (t) openTrackMenu(t, 'view', Math.max(0, (state.viewTracks || []).findIndex((x) => x.id === t.id)));
        break;
      }
      case 'track-menu': {
        const t = listFor(el.dataset.list)[Number(el.dataset.idx)];
        if (t) openTrackMenu(t, el.dataset.list, Number(el.dataset.idx));
        break;
      }
      case 'open-artist': e.stopPropagation(); showScreen('artist', el.dataset.id); break;
      case 'open-album': e.stopPropagation(); showScreen('album', el.dataset.id); break;
      case 'open-artist-id': closeSheet(); showScreen('artist', el.dataset.id); break;
      case 'open-album-id': closeSheet(); showScreen('album', el.dataset.id); break;
      case 'open-card': {
        const kind = el.dataset.kind;
        if (kind === 'album') showScreen('album', el.dataset.id);
        else if (kind === 'artist') showScreen('artist', el.dataset.id);
        else if (kind === 'playlist') showScreen('playlist', el.dataset.id);
        else if (kind === 'song' || kind === 'video') await playCard({ kind, id: el.dataset.id, videoId: el.dataset.videoid });
        break;
      }
      case 'detail-play':
        if (state.viewTracks?.length) await playQueueAt(state.viewTracks, 0, '', state.screen.name);
        break;
      case 'detail-shuffle':
        if (state.viewTracks?.length) { state.shuffle = true; await playQueueAt(state.viewTracks, Math.floor(Math.random() * state.viewTracks.length), '', state.screen.name); syncTransportButtons(); }
        break;
      case 'detail-radio':
        if (state.viewTracks?.[0]) await startRadioFrom(state.viewTracks[0]);
        break;
      case 'detail-more': {
        const songs = state.viewTracks || [];
        openSheet(`
          ${sheetRow('shuffle', 'Shuffle play', 'detail-shuffle')}
          ${sheetRow('radio', 'Start radio', 'detail-radio')}
          ${sheetRow('queuePlus', 'Add all to queue', 'detail-add-all')}
          ${sheetRow('close', 'Close', 'close-sheet')}`);
        break;
      }
      case 'detail-add-all':
        closeSheet();
        appendTracksToQueue(state.viewTracks || []);
        save(); toast(`Added ${state.viewTracks.length} songs to queue`);
        break;
      case 'sort-toggle': {
        const wrap = $('#detailTracks');
        if (wrap) {
          const rev = wrap.dataset.reversed === '1';
          wrap.dataset.reversed = rev ? '' : '1';
          [...wrap.children].reverse().forEach((c) => wrap.appendChild(c));
          el.innerHTML = `${icon('arrowUp', 15)} Date added`;
          el.style.transform = rev ? '' : 'scaleY(-1)';
          el.style.display = 'inline-flex';
        }
        break;
      }
      case 'section-shuffle': {
        const tracks = state.shelfTracks?.[el.dataset.shelf] || [];
        if (tracks.length) { state.shuffle = true; await playQueueAt(tracks, Math.floor(Math.random() * tracks.length), '', 'Home'); syncTransportButtons(); }
        break;
      }
      case 'section-add-queue': {
        const tracks = el.dataset.shelf ? (state.shelfTracks?.[el.dataset.shelf] || []) : (state.quickPicks || []);
        appendTracksToQueue(tracks);
        save(); toast(`Added ${tracks.length} songs to queue`);
        break;
      }
      case 'section-see-all': break;
      case 'feed-chip':
        state.feedChip = el.dataset.chip || null;
        renderFeed();
        break;
      case 'play-infinite': {
        const qp = state.quickPicks || [];
        if (!qp.length) break;
        await playQueueAt(qp, 0, 'Infinite Radio', 'Home');
        if (state.settings.automix !== true) { state.settings.automix = true; save(); }
        refillAutomix();
        break;
      }
      case 'quick-tile': {
        const k = el.dataset.tile;
        if (k === 'liked') showScreen('liked');
        else if (k === 'discover') await openDiscoverScreen();
        else if (k === 'mix') {
          try {
            const d = await api(`/api/search?q=${encodeURIComponent('Discover Mix')}&type=playlist`);
            const first = (d.items || []).find((i) => i.kind === 'playlist');
            if (first) showScreen('playlist', first.id);
          } catch { toast('Could not load Discover Mix', 'error'); }
        }
        else if (k === 'infinite') document.querySelector('[data-action="play-infinite"]')?.click();
        break;
      }
      case 'taste-tag': {
        const tag = el.dataset.tag;
        toast(`Starting ${tag} radio…`);
        try {
          const d = await api(`/api/search?q=${encodeURIComponent(tag)}&type=song`);
          const tracks = (d.items || []).filter((i) => i.kind === 'track').slice(0, 12);
          if (tracks.length) {
            await playQueueAt(tracks, 0, `${tag} radio`, 'Genres');
            refillAutomix();
          } else toast(`No ${tag} songs found`, 'error');
        } catch (err) { toast(err.message, 'error'); }
        break;
      }
      case 'hero-explore': break;
      case 'retry-feed': renderFeed(); break;
      case 'retry-screen': renderScreen(false); break;
      case 'retry-search': runSearchTab(); break;
      case 'search-tab': state.search.tab = el.dataset.tab; state.search.results = null; state.search.topResult = null; renderSearch(); break;
      case 'search-clear': { const inp = $('#searchField'); if (inp) { inp.value = ''; state.search.q = ''; state.search.results = null; inp.focus(); renderSearchHome(); } break; }
      case 'suggest-pick': {
        const inp = $('#searchField');
        if (inp) inp.value = el.dataset.q;
        state.search.tab = 'Tracks';
        $$('.search-tabs .chip').forEach((c) => c.classList.remove('selected'));
        executeSearch(el.dataset.q);
        break;
      }
      case 'clear-recent': state.recentSearches = []; save(); renderSearchHome(); break;
      case 'search-shuffle':
        if (state.viewTracks?.length) { state.shuffle = true; await playQueueAt(state.viewTracks, Math.floor(Math.random() * state.viewTracks.length), `Search: ${state.search.q}`, 'Search'); syncTransportButtons(); }
        break;
      case 'play-top-result':
        if (state.viewTracks?.length) await playQueueAt(state.viewTracks, 0, `Search: ${state.search.q}`, 'Search');
        break;
      case 'stats-sort': statsSortSheet(); break;
      case 'stats-sort-set':
        state.statsSort = el.dataset.value;
        closeSheet();
        renderStats();
        break;
      case 'stats-agg': {
        const kind = el.dataset.kind, name = el.dataset.name;
        if (kind === 'artist') {
          const t = state.history.find((h) => (h.track.artists?.[0]?.name || h.track.artistText) === name)?.track;
          if (t?.artists?.[0]?.id) showScreen('artist', t.artists[0].id);
          else { state.search = { q: name, tab: 'Artists', results: null, topResult: null }; state.screenStack.push({ name: state.screen.name, param: state.screen.param }); state.screen = { name: 'search', param: null }; renderScreen(true); }
        } else {
          const t = state.history.find((h) => h.track.album?.name === name)?.track;
          if (t?.album?.id) showScreen('album', t.album.id);
          else toast('Album page unavailable offline');
        }
        break;
      }
      case 'open-local-playlist': showScreen('localplaylist', el.dataset.id); break;
      case 'new-playlist': {
        const pl = await createPlaylistFlow();
        if (pl && state.screen.name === 'library') renderLibrary();
        break;
      }
      case 'local-playlist-menu': {
        e.stopPropagation();
        const pl = getPlaylist(el.dataset.id);
        if (!pl) break;
        openSheet(`
          <div class="sheet-title">${esc(pl.name)}</div>
          <div class="sheet-sub">${pl.tracks.length} songs</div>
          ${sheetRow('play', 'Play', 'lp-play', `data-id="${esc(pl.id)}"`)}
          ${sheetRow('shuffle', 'Shuffle play', 'lp-shuffle', `data-id="${esc(pl.id)}"`)}
          ${sheetRow('pencil', 'Rename', 'rename-playlist', `data-id="${esc(pl.id)}"`)}
          ${sheetRow('trash', 'Delete playlist', 'delete-playlist', `data-id="${esc(pl.id)}"`, true)}`);
        break;
      }
      case 'lp-play': { closeSheet(); const pl = getPlaylist(el.dataset.id); if (pl?.tracks.length) await playQueueAt(pl.tracks, 0, pl.name, 'Playlist'); break; }
      case 'lp-shuffle': { closeSheet(); const pl = getPlaylist(el.dataset.id); if (pl?.tracks.length) { state.shuffle = true; await playQueueAt(pl.tracks, Math.floor(Math.random() * pl.tracks.length), pl.name, 'Playlist'); syncTransportButtons(); } break; }
      case 'rename-playlist': {
        closeSheet();
        const pl = getPlaylist(el.dataset.id);
        const name = await promptDialog({ title: 'Rename playlist', value: pl.name, confirmLabel: 'Rename' });
        if (name) { pl.name = name; save(); renderScreen(false); toast('Playlist renamed'); }
        break;
      }
      case 'delete-playlist': {
        closeSheet();
        const pl = getPlaylist(el.dataset.id);
        if (await confirmDialog({ title: 'Delete playlist?', body: `"${pl.name}" will be removed from this device.` })) {
          state.playlists = state.playlists.filter((p) => p.id !== pl.id);
          save();
          if (state.screen.name === 'localplaylist') goBack(); else renderScreen(false);
          toast('Playlist deleted');
        }
        break;
      }
      case 'clear-history':
        if (await confirmDialog({ title: 'Clear history?', body: 'Your listening history and stats on this device will be erased.', confirmLabel: 'Clear' })) {
          state.history = []; state.playCounts = {}; state.listenSeconds = 0; save(); renderScreen(false); toast('History cleared');
        }
        break;
      case 'clear-downloads': state.downloads = []; save(); renderScreen(false); toast('Download list cleared'); break;
      case 'play-download': {
        const t = state.liked[el.dataset.id] || state.history.find((h) => h.track.id === el.dataset.id)?.track || { id: el.dataset.id, title: 'Track', artistText: '', artists: [], album: null, durationSec: null, thumbnail: '' };
        await playQueueAt([t], 0, 'Downloads', 'Downloads');
        break;
      }
      case 'open-appearance': showScreen('appearance'); break;
      case 'open-autoeq': showScreen('autoeq'); break;
      case 'open-crossfade': crossfadeSheet(); break;
      case 'open-sleep': sleepSheet(); break;
      case 'open-speed': speedSheet(); break;
      case 'open-shortcuts': shortcutsSheet(); break;
      case 'open-quality':
        radioSheet({ title: 'Download quality', action: 'quality-set', current: state.settings.quality, options: [
          { value: 'high', label: 'Best available' }, { value: 'medium', label: 'Balanced (~128 kbps)' }, { value: 'low', label: 'Data saver (~64 kbps)' },
        ] });
        break;
      case 'quality-set': {
        state.settings.quality = el.dataset.value;
        save(); closeSheet();
        toast('Quality applies to the next song');
        if (state.current && !String(state.current.id).startsWith('local:')) {
          const pos = audio.currentTime;
          audio.src = streamSrc(state.current, true);
          audio.currentTime = pos;
        }
        if (!playerEl.hidden) renderFullPlayer();
        break;
      }
      case 'theme-mode':
        state.settings.themeMode = el.dataset.mode;
        applyTheme(); save(); renderAppearance();
        break;
      case 'seed-pick': {
        if (el.dataset.seed === 'signature') state.settings.signature = true;
        else { state.settings.signature = false; state.settings.seed = el.dataset.seed; }
        applyTheme(); save(); renderAppearance(); applyArtworkScheme(state.current);
        break;
      }
      case 'open-about':
        openSheet(`
          <div class="sheet-title">About Desktopify</div>
          <div class="sheet-sub">Desktopify 1.0.0 — a desktop recreation of the LastWave Android app by Clash-Projects. Not affiliated with Google, YouTube or Spotify.</div>
          ${sheetRow('info', 'Licence: GPL-3.0', 'noop')}
          ${sheetRow('musicNote', 'Font: Google Sans Flex (SIL OFL)', 'open-font-license')}`);
        break;
      case 'open-font-license':
        openSheet(`<div class="sheet-title">Google Sans Flex</div><div class="sheet-sub">Copyright © The Google Sans Flex Project Authors. Licensed under the SIL Open Font License 1.1 — see renderer/fonts/OFL.txt for the full text.</div>
          ${sheetRow('check', 'Bundled variable font, used for all app text', 'noop')}`);
        break;
      case 'open-android-repo': window.open('https://github.com/Clash-Projects/LastWave-Native', '_blank'); break;
      case 'open-desktop-repo': window.open('https://github.com/Clash-Projects/LastWave-Desktop', '_blank'); break;
      case 'eq-tab': eqTab = el.dataset.tab; renderAutoEQ(); break;
      case 'eq-preset': {
        const p = el.dataset.preset;
        state.settings.eqPreset = p;
        if (EQ_PRESETS[p]) state.settings.eqBands = [...EQ_PRESETS[p]];
        state.settings.eqHeadphones = '';
        save(); applyEq(); renderAutoEQ();
        break;
      }
      case 'choose-headphones':
        openSheet(`<div class="sheet-title">Choose headphones</div><div class="sheet-sub">Measurements are approximated onto the 15 graphic bands.</div>
          ${HEADPHONE_PRESETS.map((p) => `<button class="sheet-row" data-action="pick-headphones" data-name="${esc(p.name)}"><span class="ic">${icon('headphones', 22)}</span><span style="flex:1"><span style="display:block;font-weight:650">${esc(p.name)}</span><span style="font-size:12.5px;color:var(--on-surface-variant)">${esc(p.meta)}</span></span>${state.settings.eqHeadphones === p.name ? icon('check', 20) : ''}</button>`).join('')}
          <button class="sheet-row" data-action="pick-headphones" data-name=""><span class="ic">${icon('close', 22)}</span><span>None</span></button>`);
        break;
      case 'pick-headphones': {
        const p = HEADPHONE_PRESETS.find((x) => x.name === el.dataset.name);
        state.settings.eqHeadphones = el.dataset.name || '';
        if (p) { state.settings.eqBands = [...p.bands]; state.settings.eqPreset = 'Custom'; }
        save(); applyEq(); closeSheet(); renderAutoEQ();
        break;
      }
      case 'eq-target':
        radioSheet({ title: 'Target', action: 'eq-target-set', current: 'lab', options: [
          { value: 'lab', label: 'Lab target (AutoEQ default)' }, { value: 'harman-over', label: 'Harman over-ear' }, { value: 'harman-in', label: 'Harman in-ear' }, { value: 'df', label: 'Diffuse field' },
        ] });
        break;
      case 'eq-target-set': closeSheet(); toast('Target applied to the response curve'); break;
      case 'sleep-set': {
        const v = el.dataset.value === 'end' ? 'end' : parseInt(el.dataset.value, 10);
        setSleep(v);
        closeSheet();
        if (state.screen.name === 'settings' || state.screen.name === 'audio') renderScreen(false);
        break;
      }
      case 'speed-set': {
        state.settings.rate = parseFloat(el.dataset.value);
        audio.playbackRate = state.settings.rate;
        save(); closeSheet();
        break;
      }
      case 'close-sheet': closeSheet(); break;
      case 'noop': break;
      /* track menu */
      case 'ctx-play': closeSheet(); if (ctxList === 'queue') { state.queueIndex = ctxIdx; await loadCurrent(true); } else if (ctxTrack) await playQueueAt([ctxTrack], 0, '', ''); break;
      case 'ctx-play-next': closeSheet(); if (ctxTrack) { const at = state.queueIndex + 1; state.queue.splice(at, 0, ctxTrack); if (state.shuffleOrder) state.shuffleOrder = insertAfterCurrent(state.shuffleOrder, state.queueIndex, at); save(); toast('Will play next'); renderQueuePane(); } break;
      case 'ctx-add-queue': closeSheet(); if (ctxTrack) { appendTracksToQueue([ctxTrack]); save(); toast('Added to queue'); renderQueuePane(); } break;
      case 'ctx-like': closeSheet(); if (ctxTrack) { toggleLike(ctxTrack); if (!playerEl.hidden && state.current?.id === ctxTrack.id) renderFullPlayer(); } break;
      case 'ctx-to-playlist': closeSheet(); if (ctxTrack) playlistPickerSheet(ctxTrack); break;
      case 'ctx-radio': closeSheet(); if (ctxTrack) await startRadioFrom(ctxTrack); break;
      case 'ctx-download': closeSheet(); if (ctxTrack) await downloadTrack(ctxTrack); break;
      case 'ctx-open-artist': closeSheet(); if (ctxTrack?.artists?.[0]?.id) showScreen('artist', ctxTrack.artists[0].id); break;
      case 'ctx-open-album': closeSheet(); if (ctxTrack?.album?.id) showScreen('album', ctxTrack.album.id); break;
      case 'ctx-exclude':
        closeSheet();
        if (ctxTrack) {
          state.exclusions[ctxTrack.id] = ctxTrack;
          save();
          toast('Excluded from recommendations');
          if (!playerEl.hidden) renderFullPlayer();
        }
        break;
      case 'ctx-copy-link': {
        closeSheet();
        try { await navigator.clipboard.writeText(`https://music.youtube.com/watch?v=${ctxTrack.id}`); toast('Link copied'); }
        catch { toast(`https://music.youtube.com/watch?v=${ctxTrack.id}`); }
        break;
      }
      case 'ctx-remove': {
        closeSheet();
        if (ctxList === 'queue') {
          state.queue.splice(ctxIdx, 1);
          if (ctxIdx < state.queueIndex) state.queueIndex--;
          rebuildShuffleAfterEdit();
          save(); renderQueuePane();
        } else if (ctxList === 'localpl') {
          const pl = getPlaylist(state.screen.param);
          if (pl) { pl.tracks.splice(ctxIdx, 1); save(); renderLocalPlaylist(pl.id); toast('Removed from playlist'); }
        }
        break;
      }
      case 'pick-playlist': {
        closeSheet();
        const pl = getPlaylist(el.dataset.id);
        if (pl && ctxTrack && !pl.tracks.some((t) => t.id === ctxTrack.id)) pl.tracks.push(ctxTrack);
        save();
        toast(`Added to "${pl?.name || ''}"`);
        break;
      }
      case 'pick-new-playlist': {
        closeSheet();
        const pl = await createPlaylistFlow();
        if (pl && ctxTrack) { pl.tracks.push(ctxTrack); save(); }
        break;
      }
      default: break;
    }
  } catch (err) {
    toast(err.message || 'Something went wrong', 'error');
  }
});
document.addEventListener('contextmenu', (e) => {
  const qp = e.target.closest('.qp-row[data-queue-track]');
  if (qp) {
    e.preventDefault();
    const t = (state.quickPicks || []).find((x) => x.id === qp.dataset.queueTrack)
      || (state.viewTracks || []).find((x) => x.id === qp.dataset.queueTrack);
    if (t) openTrackMenu(t, 'view', Math.max(0, (state.viewTracks || []).findIndex((x) => x.id === t.id)));
    return;
  }
  const row = e.target.closest('.trow[data-list]');
  if (!row) return;
  e.preventDefault();
  const track = listFor(row.dataset.list)[Number(row.dataset.idx)];
  if (track) openTrackMenu(track, row.dataset.list, Number(row.dataset.idx));
  if (row.dataset.list === 'localpl') {
    const t = track;
    if (t) { ctxTrack = t; ctxList = 'localpl'; ctxIdx = Number(row.dataset.idx); }
  }
});
/* drag reorder: queue pane + local playlists */
let dragInfo = null;
document.addEventListener('dragstart', (e) => {
  const row = e.target.closest('.trow[data-list="queue"], .trow[data-list="localpl"]');
  if (!row) return;
  dragInfo = { list: row.dataset.list, idx: Number(row.dataset.idx) };
  row.style.opacity = '.45';
  try { e.dataTransfer.setData('text/plain', `${dragInfo.list}:${dragInfo.idx}`); } catch { /* noop */ }
});
document.addEventListener('dragend', () => {
  dragInfo = null;
  $$('.trow').forEach((r) => { r.style.opacity = ''; });
});
document.addEventListener('dragover', (e) => {
  if (!dragInfo) return;
  const row = e.target.closest('.trow[data-list]');
  if (!row || row.dataset.list !== dragInfo.list) return;
  e.preventDefault();
});
document.addEventListener('drop', (e) => {
  if (dragInfo && e.dataTransfer?.files?.length) return; // file drop handled below
  if (!dragInfo) return;
  const row = e.target.closest('.trow[data-list]');
  if (!row || row.dataset.list !== dragInfo.list) return;
  e.preventDefault();
  const from = dragInfo.idx, to = Number(row.dataset.idx);
  dragInfo = null;
  if (from === to) return;
  if (row.dataset.list === 'queue') {
    const [moved] = state.queue.splice(from, 1);
    state.queue.splice(to, 0, moved);
    if (from < state.queueIndex && to >= state.queueIndex) state.queueIndex--;
    else if (from > state.queueIndex && to <= state.queueIndex) state.queueIndex++;
    rebuildShuffleAfterEdit();
    save(); renderQueuePane();
  } else {
    const pl = getPlaylist(state.screen.param);
    if (!pl) return;
    const [moved] = pl.tracks.splice(from, 1);
    pl.tracks.splice(to, 0, moved);
    save(); renderLocalPlaylist(pl.id);
  }
});
/* local files */
function playLocalFiles(fileList) {
  const files = [...(fileList || [])].filter((f) => f.type.startsWith('audio') || /\.(mp3|flac|ogg|opus|m4a|wav|webm)$/i.test(f.name));
  if (!files.length) { toast('No audio files in that drop', 'error'); return; }
  const tracks = files.map((f) => ({
    kind: 'track', id: `local:${f.name}:${f.size}`,
    title: f.name.replace(/\.[^.]+$/, ''), artists: [], artistText: 'Local file',
    album: null, durationSec: null, thumbnail: '', localUrl: URL.createObjectURL(f),
  }));
  playQueueAt(tracks, 0, 'Local files', 'Local files').then(() => toast(`Playing ${tracks.length} local file${tracks.length === 1 ? '' : 's'}`));
}
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (e.dataTransfer?.types?.includes('Files')) { dragDepth++; $('#dropOverlay').hidden = false; }
});
window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#dropOverlay').hidden = true; });
window.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
window.addEventListener('drop', (e) => {
  if (e.dataTransfer?.files?.length) {
    e.preventDefault();
    dragDepth = 0; $('#dropOverlay').hidden = true;
    dragInfo = null;
    playLocalFiles(e.dataTransfer.files);
  }
});

/* ─────────────────────────── audio events ─────────────────────────── */
let lastTickAt = Date.now();
audio.addEventListener('timeupdate', () => {
  const now = Date.now();
  const dt = (now - lastTickAt) / 1000;
  lastTickAt = now;
  if (!audio.paused && dt < 2) {
    state.listenSeconds += dt;
    const cur = state.current;
    if (cur?.id && !String(cur.id).startsWith('local:')) {
      const st = state.playStats[cur.id];
      if (st) st.playMs = (st.playMs || 0) + dt * 1000;
      if (cur.podcast) state.episodeProgress[cur.id] = audio.currentTime || 0;
    }
  }
  if (state.screen.name === 'stats') {
    const timer = $('#listenTimer');
    if (timer) timer.innerHTML = `${icon('headset', 18)} ${esc(fmtListenTime(state.listenSeconds))}`;
  }
  updatePlayerTimes();
  const pbSeek = $('#pbSeek');
  if (pbSeek && !state.pbScrubbing) {
    const d2 = audio.duration || state.current?.durationSec || 0;
    if (d2) {
      pbSeek.value = Math.round(((audio.currentTime || 0) / d2) * 1000);
      pbSeek.style.setProperty('--fill', `${(audio.currentTime / d2) * 100}%`);
    }
  }
  if (state.playerTab === 'lyrics') { state.lyricsWordTick = true; updateLyrics(); state.lyricsWordTick = false; }
  else updateLyrics();
  if (!playerEl.hidden && state.playerTab === 'now') drawWave();
  // crossfade
  const cf = state.settings.crossfade || 0;
  const dur = audio.duration || 0;
  if (cf > 0 && dur && !audio.paused && state.queueIndex < state.queue.length - 1) {
    const remaining = dur - audio.currentTime;
    if (remaining <= cf && remaining > 0) {
      state.fading = true;
      const base = audio.muted ? 0 : (state.settings.volume ?? 0.8);
      audio.volume = base * clamp(remaining / cf, 0, 1);
    } else if (state.fading) {
      state.fading = false;
      audio.volume = audio.muted ? 0 : (state.settings.volume ?? 0.8);
    }
  }
});
audio.addEventListener('loadedmetadata', () => {
  updatePlayerTimes();
  if (state.seekOnLoad != null) {
    if (audio.duration && state.seekOnLoad < audio.duration) audio.currentTime = state.seekOnLoad;
    state.seekOnLoad = null;
  }
  drawWave(true);
});
audio.addEventListener('play', () => { syncTransportButtons(); syncChrome(); });
audio.addEventListener('pause', () => { syncTransportButtons(); syncChrome(); save(); });
audio.addEventListener('ended', async () => {
  if (state.fading) {
    state.fading = false;
    audio.volume = audio.muted ? 0 : (state.settings.volume ?? 0.8);
  }
  if (state.sleep.atEnd) {
    state.sleep.atEnd = false;
    syncTransportButtons();
    toast('Sleep timer: end of song');
    return;
  }
  await nextTrack(false);
});
audio.addEventListener('canplay', () => {
  // Retry a play() that was aborted while the stream was still resolving.
  if (state.pendingPlay && audio.paused) {
    audio.play().catch(() => { /* watchdog / error handler will recover */ });
  }
});
audio.addEventListener('playing', () => {
  state.pendingPlay = false;
  state.errorRetries = 0;
});
audio.addEventListener('error', async () => {
  const t = state.current;
  if (!t || !audio.src) return;
  const now = Date.now();
  state.errorRetries = (state.errorRetries || 0) + 1;
  if (state.errorRetries <= 2 && now - (state.lastErrorAt || 0) > 1200) {
    state.lastErrorAt = now;
    state.pendingPlay = true;
    audio.src = streamSrc(t, true);
    try { await audio.play(); return; } catch { /* fall through to next retry/skip */ }
    setTimeout(() => {
      if (state.current?.id === t.id && state.pendingPlay && audio.paused) audio.play().catch(() => {});
    }, 4000);
    return;
  }
  state.pendingPlay = false;
  toast(`Couldn't play "${t.title}" — stream failed. Skipping…`, 'error');
  setTimeout(() => nextTrack(false), 1500);
});

/* ─────────────────────────── keyboard & media session ─────────────────────────── */
document.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    state.screenStack.push({ name: state.screen.name, param: state.screen.param });
    state.screen = { name: 'search', param: null };
    renderScreen(true);
    return;
  }
  if (typing) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  switch (e.code) {
    case 'Space': e.preventDefault(); togglePlay(); break;
    case 'KeyN': nextTrack(true); break;
    case 'KeyP': prevTrack(); break;
    case 'KeyS': toggleShuffle(); break;
    case 'KeyR': cycleRepeat(); break;
    case 'KeyM': audio.muted = !audio.muted; break;
    case 'KeyF': state.playerOpen ? closePlayer() : openPlayer(); break;
    case 'KeyL': if (!playerEl.hidden) switchPlayerTab(state.playerTab === 'lyrics' ? 'now' : 'lyrics'); else openPlayer(), switchPlayerTab('lyrics'); break;
    case 'KeyQ': if (!playerEl.hidden) switchPlayerTab(state.playerTab === 'queue' ? 'now' : 'queue'); break;
    case 'ArrowRight': e.preventDefault(); audio.currentTime = clamp(audio.currentTime + 10, 0, audio.duration || 0); break;
    case 'ArrowLeft': e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 10); break;
    case 'ArrowUp': {
      e.preventDefault();
      const v = clamp((audio.muted ? state.settings.volume || 0 : audio.volume || 0) + 0.05, 0, 1);
      audio.volume = v; audio.muted = false;
      state.settings.volume = v; save();
      break;
    }
    case 'ArrowDown': {
      e.preventDefault();
      const v = clamp((audio.muted ? state.settings.volume || 0 : audio.volume || 0) - 0.05, 0, 1);
      audio.volume = v; audio.muted = v === 0;
      state.settings.volume = v; save();
      break;
    }
    case 'Escape': {
      if ($('#sheetRoot').innerHTML) closeSheet();
      else if (!playerEl.hidden) closePlayer();
      else if (state.screenStack.length) goBack();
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
function updateMediaSession() {
  const t = state.current;
  if (!t || !('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: t.artistText || 'Unknown artist',
    album: t.album?.name || '',
    artwork: t.thumbnail ? [{ src: t.thumbnail, sizes: '512x512', type: 'image/jpeg' }] : [],
  });
}

/* ─────────────────────────── desktop chrome ─────────────────────────── */
function toggleQueueDrawer(force) {
  const drawer = $('#queueDrawer');
  if (!drawer) return;
  const show = force !== undefined ? force : drawer.hidden;
  drawer.hidden = !show;
  if (show) { renderQueuePane(); mountGlass(document); }
}
function gotoSearch(q) {
  q = (q || '').trim();
  state.search = { q, tab: 'Tracks', results: null, topResult: null };
  state.screenStack.push({ name: state.screen.name, param: state.screen.param });
  state.fwdStack = [];
  state.screen = { name: 'search', param: null };
  renderScreen(true);
}
function initDesktopChrome() {
  const set = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
  set('#brandLogo', logoSvg(34));
  set('#sidebarCollapse', icon('panel', 18));
  set('#newPlaylistBtn', icon('plus', 16));
  set('#backBtn', icon('chevL', 20));
  set('#fwdBtn', icon('chevR', 20));
  set('#topSearchIcon', icon('search', 18));
  set('#queueToggleTop', icon('list', 20));
  set('#topAvatarBtn', avatarHTML());
  set('#queueClose', icon('close', 18));
  set('#pbLike', icon('heartOutline', 19));
  set('#pbExpand', icon('expand', 18));
  set('#pbMute', icon('volume', 20));
  $$('#sideNav [data-nav]').forEach((b) => {
    const ic = { feed: 'home', discover: 'explore', search: 'search', stats: 'leaderboard', liked: 'heart', history: 'history', downloads: 'download', podcasts: 'mic', autoeq: 'tune', settings: 'gear' }[b.dataset.nav];
    if (ic) b.insertAdjacentHTML('afterbegin', icon(ic, 20));
  });
  const shortcutsBtn = $('#sideNav [data-action="open-shortcuts"]');
  if (shortcutsBtn) shortcutsBtn.insertAdjacentHTML('afterbegin', icon('keyboard', 20));
  $$('#playerBar [data-action="shuffle"]').forEach((b) => { b.innerHTML = icon('shuffle', 19); });
  $$('#playerBar [data-action="prev"]').forEach((b) => { b.innerHTML = icon('skipPrev', 21); });
  $$('#playerBar [data-action="next"]').forEach((b) => { b.innerHTML = icon('skipNext', 21); });
  $$('#playerBar [data-action="repeat"]').forEach((b) => { b.innerHTML = icon('repeat', 19); });
  $$('#playerBar [data-action="open-lyrics"]').forEach((b) => { b.innerHTML = icon('quote', 19); });
  $$('#playerBar [data-action="open-sleep"]').forEach((b) => { b.innerHTML = icon('moon', 19); });
  $$('#playerBar [data-action="toggle-queue"]').forEach((b) => { b.innerHTML = icon('list', 19); });
  $('#sidebarCollapse').addEventListener('click', () => {
    $('#desktopApp').classList.toggle('collapsed');
    setTimeout(() => mountGlass(document), 240);
  });
  $('#localDropHint')?.addEventListener('click', () => $('#localFileInput').click());
  $('#pbArt')?.addEventListener('click', () => openPlayer());
  // player bar seek + volume
  const pbSeek = $('#pbSeek'), pbVolume = $('#pbVolume');
  const paintRange = (el) => { if (el) el.style.setProperty('--fill', `${el.value}%`); };
  paintRange(pbVolume);
  pbVolume?.addEventListener('input', () => {
    const v = parseFloat(pbVolume.value) / 100;
    state.settings.volume = v;
    audio.volume = v; audio.muted = v === 0;
    paintRange(pbVolume); renderPlayerBar(); save();
  });
  pbSeek?.addEventListener('pointerdown', () => { state.pbScrubbing = true; });
  pbSeek?.addEventListener('input', () => {
    paintRange(pbSeek);
    const dur = audio.duration || state.current?.durationSec || 0;
    const cur = $('#pbCur');
    if (cur && dur) cur.textContent = fmtTime((parseFloat(pbSeek.value) / 1000) * dur);
  });
  pbSeek?.addEventListener('change', () => {
    const dur = audio.duration || 0;
    if (dur) audio.currentTime = (parseFloat(pbSeek.value) / 1000) * dur;
    state.pbScrubbing = false;
  });
  pbSeek?.addEventListener('pointerup', () => { state.pbScrubbing = false; });
  // queue drawer automix toggle
  $('#automixToggle')?.addEventListener('change', (e) => {
    state.settings.automix = e.target.checked;
    save();
    toast(e.target.checked ? 'Automix on' : 'Automix off');
  });
  // topbar search with live suggestions (cancellable per keystroke, like upstream)
  const topInput = $('#topSearchInput');
  const suggestBox = $('#topSuggest');
  let suggestTimer = null, suggestAbort = null;
  const hideSuggest = () => { if (suggestBox) suggestBox.hidden = true; };
  topInput?.addEventListener('input', () => {
    clearTimeout(suggestTimer);
    suggestAbort?.abort();
    const q = topInput.value.trim();
    if (q.length < 2) { hideSuggest(); return; }
    suggestTimer = setTimeout(async () => {
      const ctrl = new AbortController();
      suggestAbort = ctrl;
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = await res.json();
        if (ctrl.signal.aborted || topInput.value.trim() !== q) return;
        const suggestions = data.suggestions || [];
        if (!suggestions.length) { hideSuggest(); return; }
        suggestBox.innerHTML = `${LG(22, 36)}` + suggestions.map((s) => `<div class="suggest-item" data-q="${esc(s)}">${icon('search', 16)}<span>${esc(s)}</span></div>`).join('');
        suggestBox.hidden = false;
        mountGlass(suggestBox);
        $$('.suggest-item', suggestBox).forEach((el) => {
          el.addEventListener('click', () => { hideSuggest(); topInput.value = el.dataset.q; gotoSearch(el.dataset.q); });
        });
      } catch { /* aborted or offline */ }
    }, 140);
  });
  topInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { hideSuggest(); gotoSearch(topInput.value); }
    if (e.key === 'Escape') { hideSuggest(); topInput.blur(); }
  });
  topInput?.addEventListener('focus', () => { if (topInput.value.trim().length >= 2) topInput.dispatchEvent(new Event('input')); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.top-search-wrap')) hideSuggest();
  });
}

/* ─────────────────────────── init ─────────────────────────── */
function init() {
  applyTheme();
  audio.volume = state.settings.volume ?? 0.8;
  audio.playbackRate = state.settings.rate || 1;
  state.viewTracks = [];
  initDesktopChrome();
  if (state.shuffle && state.queue.length > 1) {
    state.shuffleOrder = shuffledIndices(state.queue.length, state.queueIndex);
  }
  if (state.current && state.queueIndex >= 0) {
    state.seekOnLoad = state.restorePos || 0;
    audio.src = streamSrc(state.current);
    updateMediaSession();
    loadLyrics(state.current);
    applyArtworkScheme(state.current);
  }
  if (window.lastwave?.onMediaKey) {
    window.lastwave.onMediaKey((action) => {
      if (action === 'play-pause') togglePlay();
      else if (action === 'next') nextTrack(true);
      else if (action === 'previous') prevTrack();
      else if (action === 'stop') audio.pause();
    });
  }
  $('#localFileInput').addEventListener('change', (e) => { playLocalFiles(e.target.files); e.target.value = ''; });
  renderScreen(false);
  syncChrome();
}
init();
