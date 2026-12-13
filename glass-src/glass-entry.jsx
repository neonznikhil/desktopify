/*
 * Liquid-glass surface mounts, powered by liquid-glass-react
 * (https://github.com/rdev/liquid-glass-react, MIT — see LICENSE-liquid-glass-react.txt).
 *
 * The app UI itself is vanilla, so this bundle exposes one job: find every
 * [data-lg] placeholder and render a real <LiquidGlass> surface inside it.
 * Parents keep a CSS glass fallback, so the UI still looks glassy if this
 * bundle fails to load; with the bundle present, the mounts get the
 * library's SVG displacement refraction, chromatic aberration and elasticity.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import LiquidGlass from 'liquid-glass-react';

const roots = new Map(); // element -> { root }

function GlassSurface({ el }) {
  const num = (key, fallback) => {
    const v = parseFloat(el.dataset[key] || '');
    return Number.isFinite(v) ? v : fallback;
  };
  return (
    <LiquidGlass
      displacementScale={num('lgDisp', 64)}
      blurAmount={num('lgBlur', 0.0625)}
      saturation={num('lgSat', 140)}
      aberrationIntensity={num('lgAberr', 2)}
      elasticity={num('lgElastic', 0.18)}
      cornerRadius={num('lgRadius', 999)}
      padding="0px"
      mode={el.dataset.lgMode || 'standard'}
      overLight={el.dataset.lgOverLight === '1'}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
    >
      <div style={{ width: '100%', height: '100%' }} />
    </LiquidGlass>
  );
}

function mountAll(rootEl = document) {
  // Unmount surfaces whose host element left the DOM (screen re-renders).
  for (const [el, entry] of [...roots.entries()]) {
    if (!el.isConnected) {
      try { entry.root.unmount(); } catch { /* already gone */ }
      roots.delete(el);
    }
  }
  const found = rootEl.querySelectorAll ? rootEl.querySelectorAll('[data-lg]') : [];
  found.forEach((el) => {
    if (roots.has(el)) return;
    if (!el.clientWidth && !el.clientHeight) {
      // Zero-size mount (hidden panel): retry on next mountAll pass.
      return;
    }
    const root = createRoot(el);
    roots.set(el, { root });
    root.render(<GlassSurface el={el} />);
  });
}

window.LwGlass = { mountAll };
