# Desktopify — plan & audit

Goal: fix the reported issues (Add-to-playlist, micro-interactions, glass,
desktop feel), rebrand to **Desktopify**, and publish as open source.

## Audit findings (verified live in this session)

### Add to playlist — verify, then fix what breaks
Flow: right-click / ⋮ menu on a track → *Add to playlist…* → pick existing
playlist or *Create new playlist* → track lands in Library → playlist detail.
Tested end-to-end in headless Chrome; fixes applied where the flow broke
(see git history). Local playlists only — no account sync in this build.

### Liquid glass (rdev/liquid-glass-react) — what works, what doesn't
Library: React component using SVG displacement filters; needs React ≥ 19.
Verified working in Electron/Chromium:
- Real refraction + blur + saturation + chromatic aberration on the dock,
  mini-player (phone layout) / sidebar, topbar, player bar, queue drawer,
  player glass buttons & pills, bottom sheets and dialogs.
- Configurable `displacementScale`, `blurAmount`, `saturation`,
  `aberrationIntensity`, `elasticity`, `cornerRadius`, `mode`
  (standard/polar/prominent/shader), `mouseContainer`.
Limitations found by testing:
- The effect needs **varied content behind the surface** (scrolling content,
  artwork, scrim). Over a flat solid background only the rim refracts —
  glass cards on solid panels therefore look mostly like frosted CSS glass.
- Our mounts are background layers (`pointer-events:none`) so clicks land on
  the real buttons above; the library's hover *elasticity* therefore does not
  trigger on them (the surface itself still refracts on scroll/resize).
- Zero-size (hidden) mounts are skipped until visible — remount on tab switch.
- Safari/Firefox only partially support displacement (upstream README);
  Electron/Chromium is the target here and works.
- `mode:"shader"` is the most accurate but least stable (upstream note) —
  we ship `standard` everywhere.
Response: bump displacement on the main chrome (dock/player bar/topbar),
add mounts to tiles/stat-card/top-result/suggest surfaces, keep CSS glass
as fallback everywhere.

### Micro-interactions — audit
Was: basic hover fades only. Added: springy press/hover scales on all
buttons/chips/pills, card lift + artwork zoom on hover, row hover lift,
screen-entry stagger fade-up, sheet spring overshoot, toast slide-in,
heart pop animation on like, range-thumb hover grow, suggest-row slide,
queue drag feedback. `prefers-reduced-motion` still disables them.

## Execution checklist
- [x] Audit upstream logic (recommendation/search/queue/podcasts)
- [x] Desktop layout + recommendation engine + shuffle queue (previous commits)
- [x] Liquid glass via liquid-glass-react (previous commit)
- [ ] Expand glass mounts + displacement tuning (above)
- [ ] Micro-interactions pass (above)
- [ ] Verify + fix Add-to-playlist end-to-end live
- [ ] Rebrand: package/product/window/sidebar/README → Desktopify
- [ ] Tests + desktop CDP pass + packaged exe launch check
- [ ] Create public GitHub repo `neonznikhil/desktopify` and push
