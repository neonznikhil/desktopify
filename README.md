# LastWave Desktop — desktop app with the APK's features & logic

A proper **desktop** music app (sidebar navigation, top search, wide content,
queue drawer, glass player bar, full-page player) carrying over the LastWave
Android app's screens, components, copy and — most importantly — its
**recommendation/search/queue logic**, which is mirrored from the upstream
Kotlin source. Glassmorphism is real: floating chrome is rendered through
[liquid-glass-react](https://github.com/rdev/liquid-glass-react).

Built from the upstream source (Compose screens in
[Clash-Projects/LastWave-Native](https://github.com/Clash-Projects/LastWave-Native),
checked against the official screenshots and `DESIGN.md`/`AGENTS.md` in that repo).
Original implementation code for desktop (Electron + vanilla JS); UI structure,
copy, colours and the bundled Google Sans Flex font match upstream.

![Feed](docs-home.png)

## Desktop presentation & liquid glass

Desktop window (1360×860 by default, resizable) over a blurred-artwork
backdrop, with a **desktop layout**: glass sidebar (Feed / Discover / Search,
Liked songs / History / Downloads, your playlists, EQ & Audio, Settings —
collapsible to an icon rail), glass top search bar with live suggestions,
wide content, a glass queue drawer (`Q`), a glass bottom player bar, and a
full-page player (artwork + controls left, Lyrics/Queue glass panel right).
The screens and components inside are the APK's — greeting, Infinite Radio
hero, Quick access tiles, My genres, Quick picks, shelves, stats card,
detail heroes, word-sync lyrics — arranged for a wide window, plus the
floating dock/mini-player of the phone UI are replaced by the sidebar/bar.

Glassmorphism is real, not just CSS blur: the floating chrome — sidebar,
top search bar, player bar, queue drawer, every glass button/pill in the
player, bottom sheets and dialogs — is rendered through
**[liquid-glass-react](https://github.com/rdev/liquid-glass-react)**
(Apple-style SVG displacement refraction, chromatic aberration, configurable
elasticity/blur/saturation). The library is bundled from `glass-src/` into
`renderer/glass-bundle.js` with Vite (`npm run build:glass`; the built bundle
is committed, and `npm run package:win` rebuilds it). Each surface keeps a CSS
glass fallback, so the UI still looks glassy if the bundle ever fails to load.
The library is MIT-licensed — see `glass-src/LICENSE-liquid-glass-react.txt`.

## Run it

**Install on Windows (recommended):**

```text
dist\Desktopify-Setup.exe      ← installer: per-user install, Desktop +
                                  Start-menu shortcuts, uninstall entry
                                  in Settings → Apps (includes yt-dlp)
```

The installer is unsigned, so SmartScreen may show “Windows protected your
PC” — click **More info → Run anyway** on first run. (Older portable builds
like `dist\Desktopify.exe` from `npm run package:portable` just run in place
with no installation or shortcuts.)

**From source:**

```powershell
npm install
npm start          # Electron desktop app (native frame, desktop window)
npm run web        # same UI in your browser at http://127.0.0.1:5173
npm run package:win   # rebuild dist\Desktopify-Setup.exe (installer)
npm run package:portable   # portable Desktopify.exe instead
```

Requirements: Node 18+. Playback needs `yt-dlp` reachable by the app — in order:
`LASTWAVE_YTDLP` env var → bundled `vendor\yt-dlp.exe` → `yt-dlp` on PATH →
`python -m yt_dlp`. Fetch the bundled binary with
`powershell -ExecutionPolicy Bypass -File scripts\fetch-ytdlp.ps1`.

## The exact UI, screen by screen

| Screen (upstream) | Here |
|---|---|
| **Feed tab** — brand header (logo bars + “LastWave”, search, avatar), pinned chips bar (`All`, Podcasts, Feel good, … — live YouTube Music filters), greeting + uppercase date, **Infinite Radio** hero (“MADE FOR YOU”, Play pill), **Quick access** tiles (Liked Songs / Discover / Discover Mix / Infinite Radio), **My genres** (“Tap a vibe to start instant radio”), **Quick picks** (“Trending songs worth playing now”), then home shelves in stacked 28dp container sections | ✅ Identical structure and copy; chips actually filter the feed |
| **Stats tab** — “Stats” header, “On this device” pill + listen-time pill (headset icon, `0m 32s` format), stats card (big **Plays** number in primaryContainer pill, arrow button, Tracks/Artists/Albums stat pills), **List** card with sort pill (Recent / Most Played / Top Albums / Top Artists), Now Playing row pinned first, date headers | ✅ Same layout; counts come from your real plays on this device |
| **Library tab** — “Library” header, Liked Songs / History / Downloads rows, playlist rows with collage thumbs, create-playlist FAB + dialog | ✅ Same look; library is local to this device |
| **Floating dock + mini player** — liquid-glass pill dock (Feed / Stats / Library, active pill expands icon+label), floating mini-player pill above it (artwork, title, accent play circle, next pill) | ✅ Identical |
| **Full player** — full-bleed artwork, glass chevron/more buttons, “NOW PLAYING” + source label (“Search”, “Home”…), title/artist, like + quote glass circles, wavy seekbar with knob, elapsed / `-remaining` times, centre signal label with HD badge, transport row (prev circle · **Pause** pill · next circle), bottom pills (shuffle · volume/video · repeat) | ✅ Identical; the centre label shows your real resolved format instead of the APK-lab “Hi-Res Lossless” text |
| **Lyrics (word sync)** — “WORD SYNC • …” header, huge bold lines over blurred artwork, active line white with word-by-word fill, dim past lines, thin seekbar + times + circular transport | ✅ Identical behaviour (source shown as LRCLIB, where the APK shows its provider) |
| **Queue tab** (in player) — grouped queue rows with drag reorder | ✅ Same pattern |
| **Playlist / album / artist detail** — full-bleed hero image, glass back/search/more, big title over image, shuffle circle · **Play** pill · radio circle, sort chip, track cards (52dp art, artist • album, duration, primary-coloured overflow, playing ring) | ✅ Identical |
| **Search** — pill field (“Search YouTube Music.”), back button, tabs (Tracks / Albums / Artists / Playlists / Local), live suggestions with history rows, TOP RESULT card, song rows | ✅ Identical structure |
| **Settings** — Appearance (Light/Dark/System, accent seeds incl. the **Signature** lime/teal palette `#C9FB00`/`#012226` from `Md3SchemeBuilder.kt`, AMOLED), Audio/AutoEQ, quality, sleep timer, downloads, about | ✅ APK-style grouped rows |
| **AutoEQ screen** — “AutoEQ” header + master switch, segmented `AutoEQ / PEQ` | `15-Band Graphic`, headphone card (“Choose headphones”), frequency-response chart with EQ/Measured/Target/Corrected legend, Target picker, Bass/Tilt sliders, 15 vertical band sliders | ✅ Same screen; 15 real WebAudio bands + bass/tilt shelves |
| **Theme engine** — MD3 tonal schemes built from a seed exactly like `generateDynamicScheme` (default seed `#006B58`, accent light `#5ADBBC`), exact dark neutrals (`#0C0C0E` surfaces…), Signature light/dark hard-coded from upstream, artwork-derived dark scheme in the player | ✅ Same tokens; Google Sans Flex variable font bundled (the app's own font file, SIL OFL — see `renderer/fonts/OFL.txt`) |

Deliberately **not** carried over (they have no desktop equivalent and don't
change the look): Android status bar, USB bit-perfect DAC and lossless FLAC
addons, Spotify/Canvas/account sync, Last.fm scrobbling as a network service,
Discord RPC, Android Auto, widgets, listen-together, podcasts-as-shows UI.
The official Tauri desktop build also exists upstream
([LastWave-Desktop](https://github.com/Clash-Projects/LastWave-Desktop));
this recreation instead brings the APK's screens, components and logic to a desktop window.

## Recommendation & playback logic (mirrors upstream)

Ported from `data/generate/LocalTasteSuggestionEngine.kt`,
`data/recommend/RecommendationRepository.kt`, `data/search/SearchRepository.kt`
and `playback/MusicPlayerQueue.kt`:

- **Play stats are recorded locally** — listened milliseconds (accumulated while
  playing), plays, skips (manual skip within 10 s), recency, per track.
- **Taste profile** (`src/recommend.js`): per-track score =
  `playMs×2 − skips×3 + liked 5 + recent 1.5`, ×1.3 time-of-day bonus
  (morning+recent / night+liked), floored at 0; junk-title filter
  (karaoke/mashup/8D/…), skip filter (`skips<2` or >45 s listened).
  Artist affinity normalised 0–1 gives top artists / taste tags.
- **Seeds → related**: top-scored tracks (≤5 unique seeds) expand via YouTube
  Music related songs (up-next), filtered (dedupe, ≤3 per artist, junk titles)
  and shuffled per seed — that pool is **Quick picks**; a separate
  exploration pool (trending seeds) is **Discover New Music**; the top
  artist's related list is **Because you listen to …**; liked songs fill any
  shortfall. Served as `POST /api/recommend` (10-min server cache).
- **Profile blend**: beyond local play stats, the profile also blends liked
  songs, playlist membership (+2), Home-feed picks (feed seeds) and
  search-history exploration seeds; user exclusions (track menu →
  “Exclude from recommendations”, managed in Settings → Excluded songs)
  blacklist tracks from seeds and suggestions.
- **Infinite Radio / Automix**: starts from the quick-picks queue and refills
  from up-next when the queue ends (same dedupe/junk/artist-cap filters).
- **Podcasts**: Popular episodes (Explore) and episode search (long-form
  video results), playable through the same resolver (with a youtube.com
  watch-page fallback), resume positions per episode, plus a Podcasts
  screen and search tab mirroring upstream `data/podcast`.
- **Genres / New releases / Listening stats / Home sections / Storage**:
  genre tiles with per-genre play share, genre detail with Start Mix
  (plays + saves a playlist) and Discover More, fresh albums/tracks,
  recorded-time/timeline/hourly-rhythm stats, feed-section visibility
  toggles (upstream `HomeSection` list), and a storage overview.
- **Streaming robustness**: the `/stream` proxy caps Range requests at
  512 KB chunks (upstream guidance — open-ended ranges throttle/403
  mid-song on long episodes).
- **Queue & shuffle**: ExoPlayer-style shuffle permutation
  (`renderer/shuffle.mjs`) — next/prev walk the permutation, **Play next**
  splices the inserted track right after the current one even under shuffle,
  appends go to the permutation end (not scattered randomly).
- **Search**: 80-entry result cache (10 min) + fast `suggestqueries…ds=yt`
  suggestions with per-keystroke cancellation, mirroring `SearchRepository`.
  Hovering a row (or the next-in-queue) pre-warms stream resolution.

## How it works

```
main.js (Electron, native frame) ──▶ src/server.js (127.0.0.1, ephemeral port) ──▶ renderer/
                                         │
                                         ├─ src/ytmusic.js   youtubei.js: search (cached) / home+chips /
                                         │                   explore / album / artist / playlist / up-next
                                         ├─ src/recommend.js taste profile + suggestion assembly (tested)
                                         ├─ POST /api/recommend  seeds → related → quick picks/discover/because/tags
                                         ├─ src/resolver.js  yt-dlp → direct audio URL
                                         │                   (25-min cache, in-flight dedupe, hover/next warm)
                                         ├─ /stream/:id      Range audio proxy (same-origin ⇒ EQ works)
                                         └─ LRCLIB           synced lyrics (src/lrc.js parser)
```

State (liked, playlists, history/stats, queue, settings, EQ) lives in
localStorage on this device — no account, no telemetry.

**Honest limitations**

- First play of a cold track can take ~5–15 s while yt-dlp extracts the stream
  (YouTube-side latency); hover/next-track warming and the cache hide most of it.
- Account/library sync is local-only in this build (no YouTube login). The
  profile blend therefore uses local signals (plays, likes, playlists, feed
  picks, search history) instead of upstream's Last.fm/YouTube-account history;
  Spotify sync, Canvas, Last.fm scrobbling, Discord RPC, listen-together
  (Jam), widgets and USB bit-perfect DAC need accounts/hardware and are not
  included — see the upstream repo for those.
- Videos play as audio (like the mobile app's audio mode). The centre player
  label reports the actual resolved format rather than the APK's lab text.
- The packaged exe is unsigned; SmartScreen may warn on first run.

## Develop

```powershell
npm run check     # syntax-check every JS file
npm test          # unit tests (parsers, LRC, server)
npm run probe     # LIVE check: search, album, home, radio, stream proxy, lyrics
npm run web       # browser build at http://127.0.0.1:5173
```

| Path | What |
|---|---|
| `main.js` / `preload.js` | Electron shell: desktop window, tray, system media keys, save dialog |
| `src/server.js` | Local API + static UI + `/stream` & `/download` proxies + `/api/recommend` |
| `src/ytmusic.js` | YouTube Music metadata (youtubei.js), incl. home chips + `applyFilter`, search/suggest caches |
| `src/recommend.js` | Taste profile + suggestion assembly (port of `LocalTasteSuggestionEngine`) |
| `src/resolver.js` | yt-dlp stream resolving (cache + dedupe) |
| `src/lrc.js` | LRC parser |
| `renderer/` | `index.html` (desktop shell), `styles.css` (MD3 tokens/components + desktop layout), `app.mjs` (screens + scheme builder + player), `shuffle.mjs` (shuffle-order queue), `glass-bundle.js` (built), `fonts/` (Google Sans Flex + OFL) |
| `glass-src/` | `glass-entry.jsx` — mounts `<LiquidGlass>` (liquid-glass-react) into every `[data-lg]` surface; `npm run build:glass` rebuilds `renderer/glass-bundle.js` |
| `scripts/probe.js` | Live end-to-end smoke test |

## Credits & disclaimer

UI recreation of **LastWave** by Clash-Projects (GPL-3.0 — see `LICENSE`),
following the upstream repo's `DESIGN.md` (Material 3 tokens, Liquid Glass
chrome, 4dp rhythm, one focal point per screen). Google Sans Flex © its
authors, SIL OFL 1.1 (`renderer/fonts/OFL.txt`). Data/metadata via youtubei.js,
streams via yt-dlp, lyrics via LRCLIB. Educational, non-commercial; not
affiliated with Google, YouTube, Spotify or the LastWave team, and no media
is hosted or distributed by this app.
