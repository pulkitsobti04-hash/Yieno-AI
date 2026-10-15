// Glass family, Tier B (CSS) + ambient layer. No WebGL here — see liquidGlass.js
// for the Tier A lenses. Everything in this file works on any device and any
// browser; it only adds classes to existing elements, so no template changes.
//
//   .nm-glass          normal  (blur + sheen + rim, follows the cursor)
//   .nm-glass--strong  panels, bars, modals
//   .nm-glass--lite    big grids: same look without a backdrop blur
//
// The CSS for all three lives at the end of css/yieno-polish.css.

import { isCalm } from './yienoFx.js';

// selector -> variant. Order matters only for readability: a node keeps the
// first variant that matches it.
const TIER_B = [
  // Header and chrome
  ['#header-root .nm-credits-pill', 'nm-glass'],
  ['#header-root .nm-credits-popover', 'nm-glass--strong nm-glass--refract'],
  ['#nm-mobile-drawer', 'nm-glass--strong nm-glass--refract'],
  // Dialogs: strong, and ignored by the lens snapshot (liquidGlass.js IGNORE)
  ['.nm-credits-modal', 'nm-glass--strong nm-glass--refract'],
  ['.vs-modal', 'nm-glass--strong nm-glass--refract'],
  ['.oa-model-modal, .oa-drawer-modal, .nm-tpl-modal-body', 'nm-glass--strong'],
  // Panels and bars
  ['#vs-genbar', 'nm-glass--strong'],
  ['.vs-panel, .nm-panel, .studio-rail, .nm-tool-rail, .nm-contact-card', 'nm-glass--strong'],
  ['.nm-d-panel, .nm-rail-card, .hg-audio-card, .live-tool-result-card, .sound-result-card', 'nm-glass'],
  ['.nm-tabs, .vs-tabs, .nm-wish', 'nm-glass'],
  // A few featured cards get the full blur (budget: well under 12 per view)
  ['.nm-door, .nm-pack, .nm-stars-balance', 'nm-glass'],
  // Grids and small controls: same family, no backdrop blur
  ['.nm-d-card, .nm-tpl-card, .vl-card, .hub-card, .oa-tool-card, .oa-model-card', 'nm-glass--lite'],
  ['.nm-d-faq-item, .vs-otile, .studio-prompt-card, .nm-gated-example-card', 'nm-glass--lite'],
  ['.nm-d-chip:not(.nm-d-chip--gold), .hub-chip, .vs-chip, .vs-tab, .aspect-chip, .prompt-chip', 'nm-glass--lite'],
  ['.nm-d-pill, .hub-pill, .nm-d-badge:not(.nm-d-badge--gold):not(.nm-d-badge--static), .nm-pill-neutral', 'nm-glass--lite'],
];

// Ambient orbs live behind these. Never behind long body text.
const AMBIENT_HOSTS = [
  '.nm-hub-hero', '.nm-hub-head', '.nm-d-hero', '.nm-help-hero', '.nm-contact',
];

const calm = () => {
  try { return isCalm() || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

function decorate() {
  for (const [sel, cls] of TIER_B) {
    let nodes;
    try { nodes = document.querySelectorAll(sel); } catch { continue; }
    nodes.forEach((n) => {
      if (n.dataset.glassDone) return; // first matching rule wins
      n.dataset.glassDone = '1';
      cls.split(' ').forEach((c) => n.classList.add(c));
    });
  }
}

function ambient() {
  const hosts = [...document.querySelectorAll(AMBIENT_HOSTS.join(','))];
  // (The home hero deliberately has no ambient orbs: its own backdrop, the
  // starfield and the moon carry the scene, and orbs read as a mauve smudge.)
  const auth = document.querySelector('#auth-portal-root > *');
  if (auth) hosts.push(auth);
  hosts.forEach((h) => {
    if (h.querySelector(':scope > .nm-ambient')) return;
    h.classList.add('nm-ambient-host');
    const layer = document.createElement('div');
    layer.className = 'nm-ambient';
    layer.setAttribute('aria-hidden', 'true');
    layer.setAttribute('data-liquid-ignore', '');
    layer.innerHTML = '<i></i><i></i><i></i>';
    h.insertBefore(layer, h.firstChild);
  });
}

function refractionFilter() {
  if (document.getElementById('nm-refract-svg')) return;
  let chromium = false;
  try {
    chromium = !!navigator.userAgentData?.brands?.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand));
    chromium = chromium && CSS.supports('backdrop-filter', 'url(#nm-refract) blur(1px)');
  } catch { chromium = false; }
  if (!chromium || calm()) return; // Safari/Firefox: silently plain blur
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'nm-refract-svg';
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('data-liquid-ignore', '');
  svg.style.cssText = 'position:absolute;pointer-events:none';
  svg.innerHTML = '<filter id="nm-refract" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">'
    + '<feTurbulence type="fractalNoise" baseFrequency="0.010 0.018" numOctaves="1" seed="4" result="n"/>'
    + '<feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G"/></filter>';
  document.body.appendChild(svg);
  document.documentElement.classList.add('nm-refract');
}

// rAF-throttled: the specular highlight follows the cursor over a glass node.
function pointerSpecular() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0; let ev = null;
  document.addEventListener('pointermove', (e) => {
    if (calm()) return;
    ev = e;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const t = ev?.target?.closest?.('.nm-glass, .nm-glass--strong');
      if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty('--mx', `${Math.round(ev.clientX - r.left)}px`);
      t.style.setProperty('--my', `${Math.round(ev.clientY - r.top)}px`);
    });
  }, { passive: true });
}

let scrollT = 0;
function scrollPause() {
  const root = document.documentElement;
  window.addEventListener('scroll', () => {
    if (!root.classList.contains('nm-scrolling')) root.classList.add('nm-scrolling');
    clearTimeout(scrollT);
    scrollT = setTimeout(() => root.classList.remove('nm-scrolling'), 160);
  }, { passive: true });
}

let installed = false;
let pending = 0;
function refresh() {
  clearTimeout(pending);
  pending = setTimeout(() => { decorate(); ambient(); }, 90);
}

/** Idempotent. Safe to call on every route change. */
export function applyGlassFx() {
  decorate();
  ambient();
  if (installed) return;
  installed = true;
  refractionFilter();
  pointerSpecular();
  scrollPause();
  // Views re-render parts of themselves (filters, tabs, modals): re-decorate.
  const mo = new MutationObserver((list) => {
    if (list.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.classList?.contains('nm-ambient')))) refresh();
  });
  mo.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('calm:changed', () => {
    document.documentElement.classList.toggle('nm-glass-static', calm());
  });
  document.documentElement.classList.toggle('nm-glass-static', calm());
}
