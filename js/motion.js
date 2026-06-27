/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: NovaMorph Engineering Team
 * Version: 2.0.0
 * License: Proprietary
 */
// js/motion.js — Web Animations API shim with Motion-compatible interface.
// Replaces the CDN dependency entirely; no network required.

// ─── Target resolution ────────────────────────────────────────────────────────

function resolveTargets(t) {
  if (!t) return [];
  if (typeof t === 'string')    return Array.from(document.querySelectorAll(t));
  if (t instanceof Element)     return [t];
  if (t instanceof NodeList)    return Array.from(t);
  if (Array.isArray(t))         return t.filter(Boolean);
  return [t];
}

// ─── Easing ───────────────────────────────────────────────────────────────────

function toEasing(e) {
  if (!e || e === 'ease') return 'ease';
  if (typeof e === 'string') return e;
  if (Array.isArray(e) && e.length === 4) {
    return `cubic-bezier(${e[0]},${e[1]},${e[2]},${e[3]})`;
  }
  return 'ease';
}

// ─── Keyframe building ────────────────────────────────────────────────────────

const TRANSFORM_PROPS = new Set(['x', 'y', 'scale', 'scaleX', 'scaleY', 'rotate']);

function transformValue(key, v) {
  const n = typeof v === 'number';
  if (key === 'x')      return `translateX(${n ? v + 'px' : v})`;
  if (key === 'y')      return `translateY(${n ? v + 'px' : v})`;
  if (key === 'scale')  return `scale(${v})`;
  if (key === 'scaleX') return `scaleX(${v})`;
  if (key === 'scaleY') return `scaleY(${v})`;
  if (key === 'rotate') return `rotate(${n ? v + 'deg' : v})`;
  return '';
}

function scalarValue(key, v) {
  const n = typeof v === 'number';
  if (key === 'opacity') return v;        // always unitless
  if (key === 'width' || key === 'height') return n ? v + '%' : v;
  return n ? v + 'px' : String(v);
}

/**
 * Convert Motion keyframe object to WAAPI keyframe array.
 * Handles both array (from→to) and scalar (to-only) values.
 */
function buildKeyframes(motionKf) {
  const entries   = Object.entries(motionKf);
  const hasArray  = entries.some(([, v]) => Array.isArray(v));

  if (!hasArray) {
    // Single-value "animate TO" style — one final keyframe; WAAPI uses current state as start.
    const frame      = {};
    const transforms = [];
    for (const [k, v] of entries) {
      if (TRANSFORM_PROPS.has(k)) {
        transforms.push(transformValue(k, v));
      } else {
        frame[k] = scalarValue(k, v);
      }
    }
    if (transforms.length) frame.transform = transforms.join(' ').trim();
    return [frame];
  }

  // Array values — build explicit from→to keyframes.
  let n = 2;
  for (const [, v] of entries) {
    if (Array.isArray(v)) n = Math.max(n, v.length);
  }

  const frames = Array.from({ length: n }, () => ({ _t: [] }));

  for (const [k, raw] of entries) {
    const vals = Array.isArray(raw) ? raw : Array.from({ length: n }, () => raw);
    while (vals.length < n) vals.push(vals[vals.length - 1]);

    if (TRANSFORM_PROPS.has(k)) {
      vals.forEach((v, i) => { if (i < n) frames[i]._t.push(transformValue(k, v)); });
    } else {
      vals.forEach((v, i) => { if (i < n) frames[i][k] = scalarValue(k, v); });
    }
  }

  return frames.map(f => {
    const { _t, ...rest } = f;
    if (_t.length) rest.transform = _t.join(' ').trim();
    return rest;
  });
}

// ─── Promise helper ───────────────────────────────────────────────────────────

function makeResult(finished) {
  return {
    finished,
    then(fn) { finished.then(fn); return this; },
  };
}

// ─── animate ─────────────────────────────────────────────────────────────────

/**
 * Animate elements with a Motion-compatible API.
 *
 * @param {Element|NodeList|Array|string} targets
 * @param {Object} keyframes   e.g. { opacity: [0,1], y: [20,0] }
 * @param {Object} options     { duration, delay, easing, fill }
 */
export function animate(targets, keyframes, options = {}) {
  const els = resolveTargets(targets);
  if (!els.length) return makeResult(Promise.resolve());

  const kfs       = buildKeyframes(keyframes);
  // Skill: 150-300ms micro-interactions; expo-out cubic-bezier(0.16,1,0.3,1) for premium feel
  const ms        = Math.max(0, Math.round((options.duration ?? 0.28) * 1000));
  const easing    = toEasing(options.easing ?? 'cubic-bezier(0.16,1,0.3,1)');
  const delayOpt  = options.delay;

  // Apply first keyframe instantly so there's no flash-of-unstyled state.
  if (kfs[0] && kfs.length > 1) {
    els.forEach(el => Object.assign(el.style, kfs[0]));
  }

  const anims = els.map((el, i) => {
    const delayMs =
      typeof delayOpt === 'function' ? Math.round(delayOpt(i, els.length) * 1000)
      : typeof delayOpt === 'number' ? Math.round(delayOpt * 1000)
      : 0;

    const anim = el.animate(kfs, {
      delay: Math.max(0, delayMs),
      duration: ms,
      easing,
      fill: 'forwards',
    });

    // "Commit and cancel" pattern — locks final styles into inline style
    // so they persist after the animation object is GC'd.
    anim.finished.then(() => {
      const last = kfs[kfs.length - 1];
      if (last) Object.assign(el.style, last);
      try { anim.cancel(); } catch (_) { /* already cancelled */ }
    }).catch(() => {});

    return anim;
  });

  const finished = Promise.all(anims.map(a => a.finished)).catch(() => {});
  return makeResult(finished);
}

// ─── stagger ─────────────────────────────────────────────────────────────────

/**
 * Returns a delay function for use as `options.delay` in animate().
 * Each element gets an extra `duration` seconds of delay per index.
 *
 * @param {number} duration  Seconds between each element's start
 * @param {Object} options   { startDelay?: number }
 */
export function stagger(duration, options = {}) {
  const start = options.startDelay ?? 0;
  return (i) => start + i * duration;
}

// ─── spring ──────────────────────────────────────────────────────────────────

/**
 * Returns a CSS spring-like cubic-bezier easing string.
 * Pass as `options.easing` in animate().
 */
export function spring(/* options ignored — CSS approximation */) {
  return 'cubic-bezier(0.34,1.56,0.64,1)';
}
