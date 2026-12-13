# LastWave Desktop (recreation)

A comfortable **desktop** recreation of [LastWave](https://github.com/Clash-Projects/LastWave-Native),
the Android YouTube Music client — rebuilt from scratch for a wide window, keyboard-first
control, and a local library. Written fresh for this project; **not copied from upstream source**
and not affiliated with Google, YouTube, Spotify, or the Clash-Projects team.

> Note: the upstream project also ships an official Tauri desktop build
> ([Clash-Projects/LastWave-Desktop](https://github.com/Clash-Projects/LastWave-Desktop)).
> This recreation is a lightweight alternative (Electron + vanilla JS, no build step)
> focused on the everyday listening experience.

![Home](docs-home.png)

## Run it

**Packaged Windows app (already built):**

```text
dist\LastWave-Desktop.exe      ← portable, self-contained (includes yt-dlp)
```

**From source:**

```powershell
npm install
npm start          # Electron desktop app
npm run web        # same UI in your browser at http://127.0.0.1:5173
```

Requirements: Node 18+. Playback needs `yt-dlp` reachable by the app — in order:
`LASTWAVE_YTDLP` env var → bundled `vendor\yt-dlp.exe` → `yt-dlp` on PATH →
`python -m yt_dlp`. Fetch the bundled binary with
`powershell -ExecutionPolicy Bypass -File scripts\fetch-ytdlp.ps1`
(or `pip install yt-dlp`).

Rebuild the portable exe anytime with `npm run package:win`.

## What's inside

| APK feature | Here |
|---|---|
| Stream any YouTube Music track/video | ✅ Search + playback of songs & videos (audio) |
| Home shelves, quick picks, moods/charts | ✅ Home + Explore feeds from YouTube Music |
| Search songs, albums, artists, playlists, videos | ✅ Tabbed search with live suggestions |
| Album / artist / playlist pages | ✅ Full detail pages with wide track tables |
| Synced lyrics (LRCLIB) | ✅ Millisecond-synced, karaoke highlight, click-to-seek, ±offset |
| Automix / radio | ✅ “Start radio” + Automix queue refill, crossfade |
| 15-band PEQ + AutoEQ presets | ⚠️ 10-band WebAudio EQ with presets (no headphone database) |
| Tempo & pitch control | ✅ Speed 0.5×–2×, optional pitch preservation |
| Sleep timer, skip silence* | ✅ Sleep timer incl. “end of song” (*silence-skip not included) |
| Library, local & cloud playlists, reordering | ✅ Local library (liked, playlists, history) with drag-reorder; no cloud/account sync |
| Downloads with `.lrc` lyrics | ✅ Save dialog + `.lrc` sidecar (Electron); browser download in web mode |
| Material You / Liquid Glass, dynamic theming | ✅ Glass UI, 6 palettes, pure-black & light modes, artwork-driven accent colour |
| Bit-perfect USB DAC, lossless FLAC addons | ❌ Android/USB-specific — not applicable; Chromium audio output is used |
| Spotify sync, Canvas, Last.fm, Discord RPC, listen-together | ❌ Not included in this recreation |
| Android Auto, widgets, lockscreen | ❌ Mobile/OS-specific; desktop gets media keys + tray instead |

## Desktop adaptations (what's different from the phone UI)

- **Sidebar navigation** replaces the APK's bottom bar; collapse it with the panel button.
- **Wide track tables** (title / album / time) and card grids sized for a monitor.
- **Queue drawer** on the right (`Q`) — drag to reorder, clear, Automix toggle.
- **Expanded Now Playing** with artwork beside scrolling synced lyrics (`L`/`F`).
- **Keyboard shortcuts everywhere**: `Space` play/pause, `←/→` seek ±10s, `↑/↓` volume,
  `N`/`P` next/prev, `S` shuffle, `R` repeat, `M` mute, `Ctrl+K` search, `Esc` close.
  Fullscreen list under **Shortcuts** (sidebar).
- **System media keys** + tray icon (Electron), custom window controls, remember-window-size.
- **Local files**: drag & drop audio files onto the window (or click the hint in the sidebar).
- **Right-click menus** on any song: play next, add to queue/playlist, start radio,
  download, copy link, jump to artist/album.
- Hovering a row (or the next-in-queue) pre-warms stream resolution so clicks start faster.

## How it works

```
main.js (Electron) ──▶ src/server.js (127.0.0.1, ephemeral port) ──▶ renderer/ (static UI)
                              │
                              ├─ src/ytmusic.js   youtubei.js → search/home/explore/album/
                              │                   artist/playlist/up-next (metadata only)
                              ├─ src/resolver.js  yt-dlp → direct audio URL
                              │                   (cached 25 min, concurrent resolves deduped)
                              ├─ /stream/:id      Range-capable audio proxy (same-origin ⇒ EQ works)
                              └─ LRCLIB           synced lyrics, parsed by src/lrc.js
```

Serving the UI and audio from the same local origin is deliberate: YouTube's audio
endpoints send no CORS headers, so a browser `<audio>` element plays fine but WebAudio
EQ would be blocked. The proxy fixes that and centralises resolution.

State (liked songs, playlists, history, queue, settings, EQ bands) is kept in
localStorage on your device — no account, no telemetry, no ads.

### Honest limitations

- **First play of a cold track can take ~5–15 s** while yt-dlp extracts the stream
  (YouTube-side latency; it varies). Hover-warming, next-track pre-warm and the
  25-minute URL cache hide most of it after the first play.
- No YouTube account login/sync in this build — the library is local to this device.
- Videos play as audio only (like the mobile app's audio mode); the animated
  “canvas/video background” modes from the APK aren't reproduced.
- The packaged exe is unsigned, so Windows SmartScreen may warn on first run.

## Develop

```powershell
npm run check     # syntax-check every JS file
npm test          # unit tests (parsers, LRC, server health/static)
npm run probe     # LIVE end-to-end check: search, album, home, radio,
                  # yt-dlp resolve, stream proxy range fetch, lyrics
npm run web       # browser build for quick UI work (auto-serves renderer/)
```

Project layout:

| Path | What |
|---|---|
| `main.js` / `preload.js` | Electron shell: window, tray, media keys, save dialog |
| `src/server.js` | Local API + static + `/stream` proxy + `/download` |
| `src/ytmusic.js` | YouTube Music metadata (youtubei.js), normalized to plain JSON |
| `src/resolver.js` | yt-dlp stream resolving with cache + in-flight dedupe |
| `src/lrc.js` | LRC timestamp parser |
| `renderer/` | `index.html`, `styles.css`, `app.js` — the whole UI (no build step) |
| `scripts/probe.js` | Live smoke test against real YouTube Music + LRCLIB |
| `tests/` | `node:test` suites for parsers and the server |

## Credits & disclaimer

Inspired by LastWave by Clash-Projects and its acknowledged upstreams
(Metrolist/InnerTubeX, InnerTune, NewPipeExtractor, LRCLIB, yt-dlp, youtubei.js).
Educational, non-commercial recreation. This project does not host or distribute
copyrighted media; it resolves playback from public endpoints like the original.
All trademarks belong to their respective owners.

License: GPL-3.0 (see `LICENSE`), matching the upstream project's license.
