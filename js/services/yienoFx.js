/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/yienoFx.js — the motion layer of the Yieno design.
//
// Everything here is progressive: with no GSAP, with reduced motion, or with the
// "calmer screen" preference on, the page is simply static and fully usable.
//   - calm mode   : localStorage 'nm-calm' + html.nm-calm (CSS turns every animation off)
//   - starfield   : a handful of CSS-twinkling dots behind the app (opacity only)
//   - scroll reveal: any `.nm-rv` element rises in once, staggered per batch
//   - counters    : countTo(el, n) tweens a number (the stars balance)
//   - header      : html.nm-scrolled once the page has moved (nav blur)

const CALM_KEY = 'nm-calm';

function safeGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode: preference just won't persist */ }
}

const reduceQuery = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

/** True when the visitor asked for less motion (OS setting or our own toggle). */
export function isCalm() {
  return document.documentElement.classList.contains('nm-calm') || Boolean(reduceQuery?.matches);
}

/** The "calmer screen" toggle in Account. Persists and applies immediately. */
export function getCalmPreference() {
  return safeGet(CALM_KEY) === '1';
}
export function setCalmPreference(on) {
  safeSet(CALM_KEY, on ? '1' : '0');
  document.documentElement.classList.toggle('nm-calm', Boolean(on));
  document.dispatchEvent(new CustomEvent('calm:changed', { detail: Boolean(on) }));
}

// ── starfield ───────────────────────────────────────────────────────────
function buildStarfield() {
  const field = document.getElementById('nm-field');
  if (!field || field.querySelector('.nm-stars')) return;
  let seed = 11;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const wrap = document.createElement('div');
  wrap.className = 'nm-stars';
  wrap.setAttribute('aria-hidden', 'true');
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 64; i += 1) {
    const s = document.createElement('span');
    s.className = 'nm-star';
    const size = rnd() < 0.85 ? 1.5 : 2.5;
    s.style.cssText = `left:${(rnd() * 100).toFixed(2)}%;top:${(rnd() * 100).toFixed(2)}%;width:${size}px;height:${size}px;`
      + `animation-delay:${(rnd() * 5).toFixed(2)}s;animation-duration:${(3 + rnd() * 5).toFixed(2)}s;`
      + (rnd() < 0.15 ? 'background:#F2C879;' : '');
    frag.appendChild(s);
  }
  wrap.appendChild(frag);
  field.appendChild(wrap);
}

// ── scroll reveal ───────────────────────────────────────────────────────
let revealObserver = null;
let pendingBatch = [];
let batchTimer = 0;

function flushBatch() {
  batchTimer = 0;
  const els = pendingBatch.splice(0);
  if (!els.length) return;
  if (isCalm() || !window.gsap) {
    // no tween available: reveal at once (CSS adds a short rise unless calm mode is on)
    els.forEach((el) => { el.classList.add('is-in', 'nm-rv--css'); });
    return;
  }
  // transform/opacity only; clearProps hands the element back to its own CSS afterwards
  window.gsap.fromTo(
    els,
    { opacity: 0, y: 18 },
    {
      opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07,
      onComplete() { els.forEach((el) => { el.classList.add('is-in'); window.gsap.set(el, { clearProps: 'opacity,transform' }); }); },
    },
  );
}

function observeReveal(el) {
  if (!revealObserver || el.dataset.nmRvBound) return;
  el.dataset.nmRvBound = '1';
  revealObserver.observe(el);
}

/** Registers every `.nm-rv` under `root` (new DOM is picked up automatically too). */
export function revealIn(root = document) {
  if (!revealObserver) return;
  root.querySelectorAll?.('.nm-rv').forEach(observeReveal);
}

function initReveal() {
  if (!('IntersectionObserver' in window)) {
    document.documentElement.classList.add('nm-no-rv');
    return;
  }
  revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      revealObserver.unobserve(entry.target);
      pendingBatch.push(entry.target);
    });
    if (pendingBatch.length && !batchTimer) batchTimer = window.setTimeout(flushBatch, 30);
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

  const area = document.getElementById('content-area') || document.body;
  new MutationObserver((records) => {
    for (const rec of records) {
      rec.addedNodes.forEach((node) => {
        if (node.nodeType !== 1) return;
        if (node.classList?.contains('nm-rv')) observeReveal(node);
        node.querySelectorAll?.('.nm-rv').forEach(observeReveal);
      });
    }
  }).observe(area, { childList: true, subtree: true });
  revealIn(document);

  // Safety net: content must never stay hidden if an observer never fires.
  window.setTimeout(() => {
    document.querySelectorAll('.nm-rv:not(.is-in)').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 1.1) { el.classList.add('is-in'); }
    });
  }, 2500);
}

// ── number counter ──────────────────────────────────────────────────────
/** Tweens the text of `el` to `value`. Falls back to setting it outright. */
export function countTo(el, value, { duration = 0.8 } = {}) {
  if (!el) return;
  const target = Number(value);
  const from = Number(el.dataset.nmCount ?? el.textContent.replace(/[^\d.-]/g, ''));
  el.dataset.nmCount = String(target);
  if (!Number.isFinite(target)) { el.textContent = String(value); return; }
  if (!Number.isFinite(from) || from === target || isCalm() || !window.gsap) {
    el.textContent = target.toLocaleString('en-IN');
    return;
  }
  const state = { n: from };
  window.gsap.to(state, {
    n: target, duration, ease: 'power2.out',
    onUpdate() { el.textContent = Math.round(state.n).toLocaleString('en-IN'); },
    onComplete() { el.textContent = target.toLocaleString('en-IN'); },
  });
}

// ── soft magnetic hover for gold buttons (desktop, fine pointer only) ───
function initSoftMagnet() {
  if (window.matchMedia('(hover: none)').matches) return;
  let active = null;
  document.addEventListener('mousemove', (e) => {
    if (isCalm()) return;
    const el = e.target.closest?.('.nm-d-btn--gold, .nm-magnetic') || null;
    if (el !== active) {
      if (active) active.style.transform = '';
      active = el;
    }
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.14;
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.2;
    el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }, { passive: true });
  document.addEventListener('mouseleave', () => { if (active) { active.style.transform = ''; active = null; } });
}

// ── header blur once scrolled ───────────────────────────────────────────
function initScrollState() {
  let ticking = false;
  const apply = () => {
    ticking = false;
    document.documentElement.classList.toggle('nm-scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(apply);
  }, { passive: true });
  apply();
}

let started = false;
/** Call once at boot. Safe to call twice. */
export function initYienoFx() {
  if (started) return;
  started = true;
  document.documentElement.classList.toggle('nm-calm', getCalmPreference());
  buildStarfield();
  initReveal();
  initSoftMagnet();
  initScrollState();
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('nm-hidden-tab', document.hidden);
  });
}
