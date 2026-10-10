/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/yienoMedia.js — hover-to-play video tiles.
//
// Markup contract (see clipTile() below):
//   <div class="nm-clip" data-clip>
//     <img class="nm-clip-poster" …>                 poster, shown first
//     <video data-src="…" preload="none" muted loop playsinline …>
//   </div>
// Rules:
//   - nothing downloads until a tile is hovered / tapped / scrolled into view
//   - mouse: enter = play (muted, looped), leave = pause + rewind
//   - touch: a tile plays while ≥ 60% visible, at most two at a time; tap toggles
//   - reduced motion or the calm preference: never autoplays; a click/tap plays one
//   - tiles that leave the viewport are paused (IntersectionObserver)
import { isCalm } from './yienoFx.js';

const MAX_PLAYING = 2;
const playing = new Set();

const isTouch = () => window.matchMedia('(hover: none)').matches || 'ontouchstart' in window;

function ensureSrc(video) {
  if (!video.getAttribute('src') && video.dataset.src) {
    video.src = video.dataset.src;
  }
}

function play(tile) {
  const video = tile.querySelector('video');
  if (!video) return;
  ensureSrc(video);
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  while (playing.size >= MAX_PLAYING) {
    const oldest = playing.values().next().value;
    stop(oldest);
  }
  playing.add(tile);
  tile.classList.add('is-playing');
  const p = video.play();
  if (p && typeof p.catch === 'function') p.catch(() => { /* autoplay refused: poster stays */ });
}

function stop(tile) {
  playing.delete(tile);
  tile.classList.remove('is-playing');
  const video = tile.querySelector('video');
  if (!video) return;
  try { video.pause(); video.currentTime = 0; } catch { /* not loaded yet */ }
}

/**
 * Wires every `[data-clip]` tile under `root`. Returns a dispose() function.
 * @param {HTMLElement} root
 */
export function bindClipTiles(root) {
  const tiles = [...root.querySelectorAll('[data-clip]')];
  const cleanups = [];

  tiles.forEach((tile) => {
    const onEnter = () => { if (!isCalm() && !isTouch()) play(tile); };
    const onLeave = () => { if (!isTouch()) stop(tile); };
    tile.addEventListener('mouseenter', onEnter);
    tile.addEventListener('mouseleave', onLeave);
    tile.addEventListener('focusin', onEnter);
    tile.addEventListener('focusout', onLeave);
    cleanups.push(() => {
      tile.removeEventListener('mouseenter', onEnter);
      tile.removeEventListener('mouseleave', onLeave);
      tile.removeEventListener('focusin', onEnter);
      tile.removeEventListener('focusout', onLeave);
      stop(tile);
    });
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const tile = entry.target;
        if (!entry.isIntersecting) { stop(tile); return; }
        // touch devices: play what is mostly on screen (never under reduced motion)
        if (isTouch() && !isCalm() && entry.intersectionRatio >= 0.6) play(tile);
        else if (isTouch() && entry.intersectionRatio < 0.6) stop(tile);
      });
    }, { threshold: [0, 0.6] });
    tiles.forEach((t) => io.observe(t));
    cleanups.push(() => io.disconnect());
  }

  // one explicit tap/click plays a tile even in calm mode (the visitor asked for it)
  tiles.forEach((tile) => {
    const btn = tile.querySelector('[data-clip-toggle]');
    if (!btn) return;
    const onClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (tile.classList.contains('is-playing')) stop(tile); else play(tile);
    };
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
  });

  return () => cleanups.forEach((fn) => fn());
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Markup for one hover-play tile. `ratio` is a CSS aspect-ratio value ("16 / 9"). */
export function clipTile({ poster, src, ratio = '16 / 9', alt = '', toggle = false }) {
  return `
    <div class="nm-clip nm-d-card-art" data-clip style="aspect-ratio:${esc(ratio)}">
      <img class="nm-clip-poster" src="${esc(poster)}" alt="${esc(alt)}" loading="lazy" decoding="async" />
      <video class="nm-clip-video" data-src="${esc(src)}" poster="${esc(poster)}" preload="none" muted loop playsinline disablepictureinpicture tabindex="-1" aria-hidden="true"></video>
      ${toggle ? '<button class="nm-clip-toggle" type="button" data-clip-toggle aria-label="Play or pause preview"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></button>' : ''}
    </div>`;
}
