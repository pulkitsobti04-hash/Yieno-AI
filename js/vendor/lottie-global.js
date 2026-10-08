/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/vendor/lottie-global.js — resolves `import lottie from 'lottie-web'`.
//
// The site is served as plain static files with no bundler (vercel.json), so a
// bare specifier like 'lottie-web' can't be resolved by the browser. index.html
// maps it (importmap) to this file, which re-exports the lottie player that the
// page already loads from a CDN <script> (window.lottie). No extra dependency.
//
// If that CDN script failed to load, window.lottie is undefined. Rather than
// let one missing animation library take the whole app down, export an inert
// stand-in: the hero simply renders without its lottie animation. (Callers
// such as CloudsInHandsHero.js also read window.lottie at call time, so a
// real player that finishes loading later is still picked up.)
const noop = () => {};

const inertAnimation = () => ({
  destroy: noop, play: noop, stop: noop, pause: noop, setSpeed: noop,
  goToAndStop: noop, goToAndPlay: noop, addEventListener: noop, removeEventListener: noop,
});

const fallback = {
  loadAnimation: inertAnimation,
  setSpeed: noop, play: noop, stop: noop, pause: noop, destroy: noop,
  __isFallback: true,
};

export default window.lottie || fallback;
