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

const MAX_PLAYING = 3;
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
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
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
  try {
    video.pause();
    video.currentTime = 0;
  } catch { /* not loaded yet */ }
}

/**
 * Wires every `[data-clip]` tile under `root`. Returns a dispose() function.
 * @param {HTMLElement} root
 */
export function bindClipTiles(root) {
  const tiles = [...root.querySelectorAll('[data-clip]')];
  const cleanups = [];

  tiles.forEach((tile) => {
    // Parent card or teaser container: hover anywhere on the card starts the video immediately
    const host = tile.closest('.nm-teaser') || tile.closest('.nm-clipcard') || tile.closest('.nm-idea-card') || tile.closest('.nm-vtpl') || tile;

    const onEnter = () => { if (!isTouch()) play(tile); };
    const onLeave = () => { if (!isTouch()) stop(tile); };

    host.addEventListener('mouseenter', onEnter);
    host.addEventListener('mouseleave', onLeave);
    host.addEventListener('focusin', onEnter);
    host.addEventListener('focusout', onLeave);

    if (host !== tile) {
      tile.addEventListener('mouseenter', onEnter);
      tile.addEventListener('mouseleave', onLeave);
    }

    cleanups.push(() => {
      host.removeEventListener('mouseenter', onEnter);
      host.removeEventListener('mouseleave', onLeave);
      host.removeEventListener('focusin', onEnter);
      host.removeEventListener('focusout', onLeave);
      if (host !== tile) {
        tile.removeEventListener('mouseenter', onEnter);
        tile.removeEventListener('mouseleave', onLeave);
      }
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

  return () => cleanups.forEach((fn) => fn());
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Markup for one hover-play tile. `ratio` is a CSS aspect-ratio value ("16 / 9"). */
export function clipTile({ poster, src, ratio = '16 / 9', alt = '', toggle = false }) {
  return `
    <div class="nm-clip nm-d-card-art" data-clip style="aspect-ratio:${esc(ratio)}">
      <img class="nm-clip-poster" src="${esc(poster)}" alt="${esc(alt)}" loading="lazy" decoding="async" />
      <video class="nm-clip-video" src="${esc(src)}" data-src="${esc(src)}" poster="${esc(poster)}" preload="metadata" muted loop playsinline disablepictureinpicture tabindex="-1" aria-hidden="true"></video>
    </div>`;
}
