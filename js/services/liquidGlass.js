// Liquid-glass lenses, Tier A (https://github.com/naughtyduk/liquidGL, MIT).
//
// Tiers (see also glassFx.js and css/yieno-polish.css):
//   A  real WebGL/WebGPU lens, only for elements currently in view
//   B  CSS liquid glass everywhere (.nm-glass / --strong / --lite)
//   C  solid panel when backdrop-filter is unsupported
//
// Tier A rules: a lens exists only while its element is within ~100px of the
// viewport (IntersectionObserver), at most 3 at once, each smaller than half
// the viewport in both directions. Lens options match the CSS family (same
// tint, rim, radius) so a lens turning on or off is not a visual jump.
//
// The library is vendored (/js/vendor/liquid-gl.js) and loaded by a RELATIVE
// dynamic import, so Vite, VS Code Live Server and Vercel static all work.
//
// Gates:
//   - lenses not requested (default)         -> CSS glass
//   - WebGL missing                          -> CSS glass
//   - pointer:coarse AND width <= 820        -> CSS glass (phones)
//   - deviceMemory <= 2 GB or cores <= 2     -> CSS glass (low-end)
//   - reduced-motion / "Calmer screen"       -> lens still runs, but static
//                                               (no reveal fade, no tilt)
//
// Engine: 'auto' prefers WebGPU and falls back to WebGL2/WebGL by itself when
// creation fails. If a WebGPU device is lost or reports an error we persist
// WebGL2 for the tab session and rebuild. ?glass=webgl2 forces it.
//
// URL flags (comma-combinable, kept for the tab session):
//   ?glass=debug   badge (engine, gates, lenses) + [glass] console logs
//   ?glass=lens    turn the WebGL lenses on (off by default: CPU snapshot cost)
//   ?glass=force   lenses on AND bypass the gates (WebGL still required)
//   ?glass=off     no lenses
//   ?glass=webgl2 | webgpu | auto   engine choice
//   ?glass=clear   forget
//
// Lenis is driven by the app's GSAP ticker (app.js initLenis). liquidGL is
// told `lenis: false` in syncWith so it never steps Lenis a second time.

import { isCalm } from './yienoFx.js';
import { applyGlassFx } from './glassFx.js';

const MAX_LENSES = 3;

// Shared look. Refraction chosen from the screenshot comparison in
// ui-shots.local/glass-step2 (0.015 vs 0.04).
const LOOK = {
  refraction: 0.04, bevelDepth: 0.12, bevelWidth: 0.18, frost: 1, specular: true,
  tint: 'rgba(139,124,246,0.07)', // lavender, same family as the CSS tier
};

// `featured` picks ONE element per page (first rendered match).
// Tested and rejected for Tier A (kept on the CSS tier): home door cards and
// the Stars popular pack (lens fill went black, card content disappeared,
// torn edges), the Home CTA banner (1392px wide, over the 50% limit), the
// Studio hub tile (256x489 is over 50% of height), the generate bar (ghost
// fragments). Only the hub banner copy over video/imagery rendered clean.
const LENSES = [
  { id: 'nav', sel: '#header-root .nm-navbar-links' },
  { id: 'hero-input', sel: '#nm-wish-form .nm-wish-body' },
  {
    id: 'featured',
    sel: '.nm-hub-hero--video .nm-hub-hero-copy, .nm-hub-hero--pictures .nm-hub-hero-copy',
  },
];

// Excluded from the page snapshot so they never freeze or smear into a lens.
const IGNORE = [
  '#toast-root', '[role="dialog"]', '.nm-credits-modal-backdrop', '.nm-drawer-backdrop',
  '.nm-drawer', '.vs-modal-backdrop', '#nm-mobile-drawer', '.nm-credits-popover',
  '.nm-auth-backdrop', '.nm-preloader', '#preloader', '#nm-glass-debug', '.nm-ambient',
].join(',');

const FLAGS = ['debug', 'force', 'lens', 'off', 'webgl2', 'webgpu', 'auto'];
const state = (window.__yienoGlass ||= {
  entries: [], token: 0, gateKey: '', last: null, bound: false, report: null, engineFell: false,
});

// ── flags ────────────────────────────────────────────────────────────────
function glassFlags() {
  let v = null;
  try {
    const q = new URLSearchParams(location.search).get('glass');
    if (q === 'clear' || q === '') { sessionStorage.removeItem('nmGlass'); sessionStorage.removeItem('nmGlassEngine'); }
    else if (q) sessionStorage.setItem('nmGlass', q);
    v = sessionStorage.getItem('nmGlass');
  } catch { v = new URLSearchParams(location.search).get('glass'); }
  return (v || '').split(',').map((x) => x.trim()).filter((x) => FLAGS.includes(x));
}

const dlog = (...a) => { if (glassFlags().includes('debug')) console.log('[glass]', ...a); };

function chosenEngine(flags) {
  const f = flags.find((x) => ['webgl2', 'webgpu', 'auto'].includes(x));
  if (f) return f;
  try { return sessionStorage.getItem('nmGlassEngine') || 'auto'; } catch { return 'auto'; }
}

/** Evaluates every gate and returns the full picture, passes and fails. */
function evaluate() {
  const flags = glassFlags();
  const mm = (q) => { try { return matchMedia(q).matches; } catch { return false; } };
  let webgl = false;
  try { const c = document.createElement('canvas'); webgl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { /* none */ }
  const coarse = mm('(pointer: coarse)');
  const narrow = mm('(max-width: 820px)');
  const mem = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  const reduced = mm('(prefers-reduced-motion: reduce)') || isCalm();
  const lowEnd = (mem != null && mem <= 2) || (cores != null && cores <= 2);

  const checks = [
    { name: 'lens requested (?glass=lens)', pass: flags.includes('lens') || flags.includes('force'), value: flags.includes('lens') || flags.includes('force') ? 'yes' : 'no (CSS glass is the default)' },
    { name: 'webgl', pass: webgl, value: webgl ? 'available' : 'missing' },
    { name: 'not phone (coarse+≤820)', pass: !(coarse && narrow), value: `coarse=${coarse} narrow=${narrow}` },
    { name: 'not low-end', pass: !lowEnd, value: `mem=${mem ?? '?'}GB cores=${cores ?? '?'}` },
  ];
  const failed = checks.filter((c) => !c.pass);
  // Lenses are OPT-IN (?glass=lens). Measured: the lens snapshots the page
  // with a CPU rasteriser on the main thread, which gave 14 long tasks
  // (2.4 s) and 1.3 s frames while scrolling Home; with them off there were
  // none. The CSS glass tier is the default and is what everyone sees.
  const wanted = flags.includes('lens') || flags.includes('force');
  const lens = !flags.includes('off') && webgl && wanted && (flags.includes('force') || failed.length === 0);
  return {
    flags, param: flags.join(',') || null, checks, lens, reduced,
    engine: chosenEngine(flags),
    motion: reduced ? 'static (no fade/tilt)' : 'full',
    tilt: !reduced && !coarse,
    resolution: narrow ? 1.5 : 2,
    key: `${lens}|${reduced}|${coarse}|${narrow}`,
  };
}

// ── debug badge ──────────────────────────────────────────────────────────
function backend() { return window.__liquidGLRenderer__?.backend || null; }
function backendLabel() {
  const be = backend();
  if (!be) return 'none yet';
  if (be.kind === 'webgpu') return 'WebGPU';
  return /WebGL2/.test(be.gl?.constructor?.name || '') ? 'WebGL2' : 'WebGL1';
}

function paintBadge(g) {
  const el0 = document.getElementById('nm-glass-debug');
  if (!g.flags.includes('debug')) { el0?.remove(); return; }
  let el = el0;
  if (!el) {
    el = document.createElement('div');
    el.id = 'nm-glass-debug';
    el.setAttribute('data-liquid-ignore', '');
    el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483000;max-width:360px;padding:10px 12px;'
      + 'border-radius:12px;background:rgba(7,8,15,.92);color:#EDEAF6;border:1px solid rgba(237,234,246,.2);'
      + 'font:11px/1.5 ui-monospace,Consolas,monospace;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(el);
  }
  const active = state.entries.filter((e) => e.lens);
  const engine = active.length ? backendLabel() : 'CSS tier only';
  el.textContent = [
    `glass: ${engine}   requested=${g.engine}${state.engineFell ? ' (fell back from WebGPU)' : ''}`,
    `flags=${g.param || '-'}   motion: ${g.motion}`,
    ...g.checks.map((c) => `${c.pass ? '✓' : '✗'} ${c.name}  ${c.value}`),
    `lenses: ${active.length}/${MAX_LENSES} active, ${state.entries.length} candidates`,
    ...state.entries.map((e) => `  ${e.lens ? '●' : '○'} ${e.d.id}  ${e.note || (e.lens ? 'active' : 'waiting for view')}`),
  ].join('\n');
}

// ── lifecycle ────────────────────────────────────────────────────────────
function ready() {
  const loaded = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise((r) => window.addEventListener('load', r, { once: true }));
  const fonts = document.fonts?.ready || Promise.resolve();
  const idle = new Promise((r) => (window.requestIdleCallback
    ? requestIdleCallback(r, { timeout: 2500 })
    : setTimeout(r, 300)));
  return Promise.all([loaded, fonts, idle]);
}

let vendor = null;
const loadVendor = () => (vendor ||= import('../vendor/liquid-gl.js').then(() => window.liquidGL));

function destroyEntry(e) {
  if (e.lens) { try { e.lens.destroy?.(); } catch { /* ignore */ } }
  e.lens = null;
  e.el.classList.remove(e.cls, 'nm-glass--lens');
}

function teardown() {
  state.token += 1;
  state.entries.forEach((e) => { e.io?.disconnect(); destroyEntry(e); });
  state.entries = [];
}

function markIgnored() {
  document.querySelectorAll(IGNORE).forEach((n) => n.setAttribute('data-liquid-ignore', ''));
  document.querySelectorAll('video').forEach((v) => {
    if (!v.closest('.nm-ho-media')) v.setAttribute('data-liquid-ignore', '');
  });
}

function createLens(e, g, liquidGL) {
  if (e.lens) return;
  if (state.entries.filter((x) => x.lens).length >= MAX_LENSES) { e.note = 'skipped: 3 lens cap'; return; }
  const r = e.el.getBoundingClientRect();
  if (r.width >= innerWidth * 0.5 || r.height >= innerHeight * 0.5) {
    e.note = `skipped: ${Math.round(r.width)}x${Math.round(r.height)} is not < 50% of viewport`;
    dlog(e.d.id, e.note);
    return; // too large: stays on the CSS tier
  }
  markIgnored();
  e.el.classList.add(e.cls, 'nm-glass--lens');
  try {
    const out = liquidGL({
      snapshot: 'body',
      resolution: g.resolution,
      shadow: false,
      reveal: g.reduced ? 'none' : 'fade',
      engine: g.engine,
      ...LOOK,
      target: `.${e.cls}`,
      tilt: false,
    });
    e.lens = [].concat(out || [])[0] || null;
    if (!e.lens) throw new Error('no lens returned');
    e.note = 'active';
    const canvases = Array.from(document.querySelectorAll('canvas'))
      .filter((c) => !c.hasAttribute('data-liquid-ignore') && !c.closest('[data-liquid-ignore]'));
    if (canvases.length) { try { liquidGL.registerDynamic(canvases); } catch { /* ignore */ } }
    try { liquidGL.syncWith({ lenis: false }); } catch { /* ignore */ }
    dlog('lens on', e.d.id);
  } catch (err) {
    e.el.classList.remove(e.cls, 'nm-glass--lens');
    e.note = 'failed: ' + (err?.message || err);
    console.warn(`[Yieno AI] lens "${e.d.id}" skipped:`, err);
  }
}

/** If the GPU path misbehaves, persist WebGL2 for this tab and rebuild. */
function watchWebGPU(g, token) {
  if (g.engine === 'webgl2' || g.engine === 'webgl') return;
  let tries = 0;
  const check = () => {
    if (token !== state.token) return;
    const be = backend();
    if (!be && tries++ < 20) { setTimeout(check, 250); return; }
    if (!be || be.kind !== 'webgpu') return;
    const fall = (why) => {
      if (state.engineFell || token !== state.token) return;
      state.engineFell = true;
      dlog('WebGPU problem, switching to WebGL2:', why);
      try { sessionStorage.setItem('nmGlassEngine', 'webgl2'); } catch { /* ignore */ }
      if (state.last) run(state.last);
    };
    try {
      be.device?.lost?.then((info) => { if (info?.reason !== 'destroyed') fall('device lost'); });
      be.device?.addEventListener?.('uncapturederror', (ev) => fall(ev?.error?.message || 'uncaptured error'));
    } catch { /* ignore */ }
  };
  check();
}

async function start(root, g) {
  const token = ++state.token;
  const targets = [];
  for (const d of LENSES) {
    // Hidden views keep stale DOM, so only a rendered (laid-out) match counts.
    const el = [...root.querySelectorAll(d.sel)].find((n) => n.offsetWidth > 0 && n.offsetHeight > 0);
    if (el) targets.push({ d, el, cls: `nm-lens-${d.id}`, lens: null, io: null, note: '' });
  }
  state.entries = targets;
  paintBadge(g);
  dlog('gates', g.checks.map((c) => `${c.pass ? 'pass' : 'FAIL'}:${c.name}(${c.value})`).join(' '),
    '| lens allowed:', g.lens, '| engine:', g.engine, '| motion:', g.motion,
    '| candidates:', targets.map((t) => t.d.id).join(',') || 'none');
  if (!targets.length || !g.lens) return;

  await ready();
  if (token !== state.token) return;
  let liquidGL;
  try { liquidGL = await loadVendor(); } catch (err) {
    console.warn('[Yieno AI] liquid glass unavailable, using CSS glass:', err);
    dlog('vendor import failed', err);
    return;
  }
  if (token !== state.token || !liquidGL) return;

  // One observer per candidate: a lens exists only while its element is near
  // the viewport.
  targets.forEach((e) => {
    e.io = new IntersectionObserver((list) => {
      const vis = list[list.length - 1].isIntersecting;
      if (vis) { createLens(e, g, liquidGL); } else if (e.lens) { destroyEntry(e); e.note = 'waiting for view'; }
      paintBadge(g);
    }, { rootMargin: '100px 0px 100px 0px', threshold: 0 });
    e.io.observe(e.el);
  });
  watchWebGPU(g, token);
  setTimeout(() => { if (token === state.token) paintBadge(g); }, 1500);
}

function bindOnce() {
  if (state.bound) return;
  state.bound = true;
  const refresh = () => { if (state.last) run(state.last); };
  let t = null;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      // Only rebuild when the device class changes, e.g. rotate or breakpoint.
      if (state.last && evaluate().key !== state.gateKey) refresh();
    }, 250);
  }, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(refresh, 300));
  window.addEventListener('pageshow', (e) => { if (e.persisted) refresh(); }); // bfcache
  document.addEventListener('calm:changed', refresh);
}

function run(root) {
  teardown();
  applyGlassFx(); // Tier B + ambient: idempotent, works with no WebGL at all
  const g = evaluate();
  state.gateKey = g.key;
  state.last = root;
  state.report = g;
  start(root, g).catch((err) => console.warn('[Yieno AI] liquid glass:', err));
}

/**
 * Applies glass to the current view. Destroys any lens from the previous one.
 * @param {ParentNode} root
 * @returns {() => void} cleanup
 */
export function applyLiquidGlass(root = document) {
  bindOnce();
  run(root);
  return () => { if (state.last === root) state.last = null; teardown(); };
}
