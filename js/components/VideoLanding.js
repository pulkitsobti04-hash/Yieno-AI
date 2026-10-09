/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 *
 * js/components/VideoLanding.js — The Next-Gen /video Hub
 * Inspired by Kling.ai, Higgsfield.ai, and OpenArt.ai:
 *   1. Full Cinematic Ambient Video Showreel Background
 *   2. Interactive Kling/Higgsfield Hero Generator Dock (Text & Image modes, camera motion, aspect ratio, prompt enhancer)
 *   3. Video-Backed Living Cards for Creation Tools & the 7 AI Models
 *   4. Higgsfield & OpenArt Style Trending Community Explore Grid with hover-autoplay & 1-click Remix Prompt
 *   5. User's Personal Recent Videos Strip when logged in
 */

import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { VIDEO_MODELS } from '../data/videoModels.js';
import { loadVideoPricing, getCachedVideoPricing, videoToolPricing } from '../services/videoPricing.js';
import { getMyGenerations } from '../services/generations.js';
import { SHOWCASE_VIDEOS, VIDEO_CATEGORIES } from '../data/showcaseVideos.js';
import { showToast } from '../services/toastManager.js';

const toast = (type, title, message) => {
  if (typeof type === 'object') {
    showToast(type);
  } else {
    showToast({ type, title, message });
  }
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const GALLERY_MAX = 8;
const MAX_PLAYING = 3;

const SOUND_BADGE = { always: 'With sound', toggle: 'Optional sound', 'sound-feature': 'Silent + effects' };
const COMING_SOON_IDS = new Set(['smartShot', 'editVideo', 'motionSync', 'lipSync', 'relight']);

// Real video clips attached to the 7 video models (Kling, Veo, Seedance, etc.)
const MODEL_PREVIEWS = {
  'kling-3-standard': {
    video: '/videos/showcase/video_08_hypercar_drift.mp4',
    poster: '/videos/showcase/posters/video_08_hypercar_drift.jpg',
    tag: 'Smooth motion & physics',
  },
  'veo-3-1': {
    video: '/videos/showcase/video_07_alpine_villa.mp4',
    poster: '/videos/showcase/posters/video_07_alpine_villa.jpg',
    tag: 'Google 4K photorealism',
  },
  'seedance-2-5': {
    video: '/videos/showcase/video_05_paris_runway.mp4',
    poster: '/videos/showcase/posters/video_05_paris_runway.jpg',
    tag: 'Multi-shot with sound',
  },
  'seedance-2': {
    video: '/videos/showcase/video_10_crystal_coral.mp4',
    poster: '/videos/showcase/posters/video_10_crystal_coral.jpg',
    tag: 'Dynamic environments',
  },
  'grok-imagine': {
    video: '/videos/showcase/video_09_anime_samurai.mp4',
    poster: '/videos/showcase/posters/video_09_anime_samurai.jpg',
    tag: 'Raw cinematic edge',
  },
  'wan-3': {
    video: '/videos/showcase/video_04_lava_macro.mp4',
    poster: '/videos/showcase/posters/video_04_lava_macro.jpg',
    tag: 'Volumetric fluid details',
  },
  'minimax-h3': {
    video: '/videos/showcase/video_02_sneaker_orbit.mp4',
    poster: '/videos/showcase/posters/video_02_sneaker_orbit.jpg',
    tag: '360° product orbit',
  },
};

const CAMERA_PRESETS = [
  { id: 'pan', label: 'Pan', icon: 'move' },
  { id: 'zoom', label: 'Zoom In', icon: 'zoom-in' },
  { id: 'orbit', label: '360° Orbit', icon: 'refresh-cw' },
  { id: 'drone', label: 'FPV Drone', icon: 'compass' },
  { id: 'tilt', label: 'Tilt', icon: 'arrow-up-down' },
];

const ASPECT_PRESETS = [
  { id: '16:9', label: '16:9', sub: 'Landscape' },
  { id: '9:16', label: '9:16', sub: 'Reels / Shorts' },
  { id: '1:1', label: '1:1', sub: 'Square' },
];

const PROMPT_STARTERS = [
  'Cinematic drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt, 4k 60fps',
  '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, 8k',
  'Close-up cinematic portrait of a cyberpunk wanderer in rain, shallow depth of field, anamorphic bokeh, 4k photoreal',
  'Hypercar drifting around a wet mountain hairpin turn at sunset, tire smoke, sparks flying, motion blur',
  'Epic anime style battle-ready samurai standing in bamboo forest under thunderstorm, cherry blossom petals flying',
];

const prefersReduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ── Pricing helpers ───────────────────────────────────────────────────────
function cheapestModelCredits(mode) {
  const models = getCachedVideoPricing()?.models;
  if (!Array.isArray(models)) return null;
  let min = Infinity;
  for (const m of models) {
    if (m.available?.[mode] === false) continue;
    for (const [key, v] of Object.entries(m.prices?.[mode] || {})) {
      if (typeof v === 'number' && key.endsWith('|0') && v < min) min = v;
    }
  }
  return Number.isFinite(min) ? min : null;
}

function cheapestToolCredits(toolId) {
  const t = videoToolPricing(toolId);
  const vals = t ? Object.values(t.prices || {}).filter((v) => typeof v === 'number') : [];
  return vals.length ? Math.min(...vals) : null;
}

function priceFor(tool) {
  if (tool.creditsDynamic === 'video-tool') return cheapestToolCredits(tool.videoTool);
  return cheapestModelCredits(tool.id === 'imageToVideo' ? 'image' : 'text');
}

function priceChip(tool) {
  const n = priceFor(tool);
  return n == null ? '' : `<span class="vl-chip vl-chip--credits">${icon('zap', 11)} From ${n} credits</span>`;
}

function isComingSoon(tool) {
  if (COMING_SOON_IDS.has(tool.id) || tool.comingSoon) return true;
  const p = getCachedVideoPricing();
  if (!p) return false;
  if (tool.creditsDynamic === 'video-tool') return videoToolPricing(tool.videoTool)?.available === false;
  return false;
}

// ── Multi-video performance player ───────────────────────────────────────
function makePlayer(root) {
  const reduce = prefersReduced();
  const playing = new Set();
  const visible = new WeakSet();
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          visible.add(en.target);
        } else {
          visible.delete(en.target);
          stop(en.target);
        }
      });
    }, { threshold: 0.25 })
    : null;

  function stop(v) {
    if (!v) return;
    try { v.pause(); } catch {}
    playing.delete(v);
    v.closest('[data-clip]')?.classList.remove('is-playing');
  }

  function start(v, force = false) {
    if (!v || !root.isConnected) return;
    if (reduce && !force) return;
    if (io && !visible.has(v) && !force) return;
    v.preload = 'metadata';
    v.play().then(() => {
      playing.add(v);
      v.closest('[data-clip]')?.classList.add('is-playing');
      while (playing.size > MAX_PLAYING) stop(playing.values().next().value);
    }).catch(() => {});
  }

  return {
    watch(v) { if (v) io?.observe(v); },
    start,
    stop,
    bindHover(card) {
      const v = card.querySelector('video');
      if (!v) return;
      card.setAttribute('data-clip', '');
      this.watch(v);
      card.addEventListener('mouseenter', () => start(v));
      card.addEventListener('mouseleave', () => stop(v));
      card.addEventListener('focusin', () => start(v));
      card.addEventListener('focusout', () => stop(v));
      card.addEventListener('click', (e) => {
        if (e.target.closest('button, a, input, textarea')) return;
        playing.has(v) ? stop(v) : start(v, true);
      });
    },
    dispose() {
      io?.disconnect();
      playing.forEach(stop);
    },
  };
}

// ── Models Section (Video-Backed Living Cards) ──────────────────────────
function modelCards() {
  const live = getCachedVideoPricing()?.models;
  return VIDEO_MODELS.map((meta, i) => {
    const m = live?.find((x) => x.id === meta.id);
    const on = !live || m?.available?.text !== false;
    const prices = m ? Object.values(m.prices?.text || {}).filter((v) => typeof v === 'number') : [];
    const from = prices.length ? `From ${Math.min(...prices)} credits` : 'From 6 credits';
    const badge = m ? SOUND_BADGE[m.audioMode] : 'Sound Sync';
    const preview = MODEL_PREVIEWS[meta.id] || {
      video: '/videos/showcase/video_01_tokyo_drone.mp4',
      poster: '/videos/showcase/posters/video_01_tokyo_drone.jpg',
      tag: 'Frontier AI Video',
    };

    return `
      <div class="vl-model-card vl-reveal${on ? '' : ' is-off'}" style="--i:${i}" data-model="${meta.id}" data-clip>
        <div class="vl-model-media">
          <img src="${preview.poster}" alt="${esc(meta.name)}" class="vl-model-poster" loading="lazy" />
          <video src="${preview.video}" muted loop playsinline preload="none" class="vl-model-video"></video>
          <div class="vl-model-badge-top">
            <span class="vl-badge-pill">${esc(meta.best || preview.tag)}</span>
            ${badge ? `<span class="vl-badge-sound">${icon('volume-2', 12)} ${esc(badge)}</span>` : ''}
          </div>
          <span class="vl-media-play-indicator" aria-hidden="true">${icon('play', 14)}</span>
        </div>
        <div class="vl-model-info">
          <div class="vl-model-head">
            <h3 class="vl-model-name">${esc(meta.name)}</h3>
            <span class="vl-model-price">${esc(from)}</span>
          </div>
          <p class="vl-model-desc">${esc(meta.blurb)}</p>
          <button type="button" class="vl-model-btn" data-action="use-model" data-model="${meta.id}">
            <span>Launch with ${esc(meta.name)}</span> ${icon('arrow-right', 13)}
          </button>
        </div>
      </div>`;
  }).join('');
}

// ── Explore Grid (Higgsfield & OpenArt Style Masonry Feed) ─────────────
function exploreGrid(selectedCat = 'All') {
  const filtered = selectedCat === 'All'
    ? SHOWCASE_VIDEOS
    : SHOWCASE_VIDEOS.filter((v) => v.category === selectedCat);

  return filtered.map((item, i) => `
    <article class="vl-explore-card vl-reveal" style="--i:${i % 8}" data-clip data-card-id="${item.id}" data-prompt="${esc(item.prompt)}">
      <div class="vl-explore-media ${item.aspectCls ? ('vl-' + item.aspectCls) : 'vl-ar-16-9'}">
        <img src="/videos/showcase/posters/${item.id}.jpg" alt="${esc(item.title)}" class="vl-explore-poster" loading="lazy" />
        <video src="${item.videoUrl}" muted loop playsinline preload="none" class="vl-explore-video"></video>
        <div class="vl-explore-overlay-top">
          <span class="vl-pill-tag">${esc(item.aspectRatio)}</span>
          ${item.cameraMotion ? `<span class="vl-pill-cam">${icon('video', 11)} ${esc(item.cameraMotion)}</span>` : ''}
          <span class="vl-pill-time">${item.duration}s</span>
        </div>
        <span class="vl-explore-play-icon" aria-hidden="true">${icon('play', 16)}</span>
      </div>
      <div class="vl-explore-drawer">
        <div class="vl-explore-meta">
          <span class="vl-explore-cat">${esc(item.category)}</span>
          <h4 class="vl-explore-title">${esc(item.title)}</h4>
        </div>
        <p class="vl-explore-prompt" title="${esc(item.prompt)}">“${esc(item.prompt)}”</p>
        <div class="vl-explore-actions">
          <button type="button" class="vl-btn-remix" data-action="remix" data-prompt="${esc(item.prompt)}" data-camera="${esc(item.cameraMotion || '')}">
            ${icon('zap', 13)} <span>Remix Prompt</span>
          </button>
          <button type="button" class="vl-btn-copy" data-action="copy" data-prompt="${esc(item.prompt)}" title="Copy Prompt" aria-label="Copy Prompt">
            ${icon('copy', 13)}
          </button>
        </div>
      </div>
    </article>
  `).join('');
}

// ── Cinema Lightbox Modal (Kling & OpenArt Style Full Preview) ───────────
let activeLightboxEl = null;

function openVideoLightbox(item, go, root, promptInput) {
  if (activeLightboxEl) {
    activeLightboxEl.remove();
    activeLightboxEl = null;
  }

  const el = document.createElement('div');
  el.className = 'vl-lightbox-backdrop';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', item.title || 'Video Preview');

  el.innerHTML = `
    <div class="vl-lightbox-dialog">
      <button type="button" class="vl-lightbox-close" aria-label="Close Preview">&times;</button>
      <div class="vl-lightbox-media">
        <video src="${item.videoUrl}" autoplay loop playsinline controls class="vl-lightbox-video" poster="/videos/showcase/posters/${item.id}.jpg"></video>
      </div>
      <div class="vl-lightbox-sidebar">
        <div class="vl-lightbox-head">
          <span class="vl-lightbox-cat">${esc(item.category)}</span>
          <h3 class="vl-lightbox-title">${esc(item.title)}</h3>
        </div>

        <div class="vl-lightbox-tags">
          <span class="vl-lightbox-pill">${esc(item.aspectRatio)} · 4K UHD</span>
          ${item.cameraMotion ? `<span class="vl-lightbox-pill vl-pill-cam">${icon('video', 12)} ${esc(item.cameraMotion)}</span>` : ''}
          <span class="vl-lightbox-pill">${item.duration}s Loop</span>
        </div>

        <div class="vl-lightbox-prompt-box">
          <span class="vl-prompt-box-label">Prompt Used</span>
          <p class="vl-lightbox-prompt-text">“${esc(item.prompt)}”</p>
          <button type="button" class="vl-btn-copy-prompt" data-prompt="${esc(item.prompt)}">
            ${icon('copy', 13)} <span>Copy Prompt</span>
          </button>
        </div>

        <div class="vl-lightbox-actions">
          <button type="button" class="vl-btn-lightbox-remix" data-prompt="${esc(item.prompt)}">
            <span>⚡ Remix in Studio</span>
            ${icon('arrow-right', 14)}
          </button>
          <button type="button" class="vl-btn-lightbox-dock" data-prompt="${esc(item.prompt)}">
            <span>✦ Load into Hero Dock</span>
          </button>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    try {
      const v = el.querySelector('video');
      if (v) v.pause();
    } catch {}
    el.classList.add('is-closing');
    setTimeout(() => {
      el.remove();
      if (activeLightboxEl === el) activeLightboxEl = null;
    }, 200);
    document.removeEventListener('keydown', onKeyDown);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') close();
  };

  el.querySelector('.vl-lightbox-close')?.addEventListener('click', close);
  el.addEventListener('click', (e) => {
    if (e.target === el) close();
  });
  document.addEventListener('keydown', onKeyDown);

  // Copy prompt inside modal
  el.querySelector('.vl-btn-copy-prompt')?.addEventListener('click', (e) => {
    const p = e.currentTarget.dataset.prompt;
    navigator.clipboard?.writeText(p).then(() => {
      toast('success', 'Copied to Clipboard', 'Prompt copied.');
    }).catch(() => {
      toast('info', 'Prompt Selected', p.slice(0, 45) + '…');
    });
  });

  // Remix in Studio
  el.querySelector('.vl-btn-lightbox-remix')?.addEventListener('click', () => {
    close();
    go({
      view: 'video-text',
      initialPrompt: item.prompt,
      initialCamera: item.cameraMotion ? item.cameraMotion.toLowerCase() : 'pan',
      initialAspect: item.aspectRatio || '16:9',
    });
  });

  // Load into Hero Dock
  el.querySelector('.vl-btn-lightbox-dock')?.addEventListener('click', () => {
    close();
    if (promptInput) {
      promptInput.value = item.prompt;
      const textTab = root.querySelector('[data-dock-mode="text"]');
      if (textTab && !textTab.classList.contains('is-active')) textTab.click();
      const heroDock = root.querySelector('#vl-generator-dock');
      if (heroDock) {
        heroDock.scrollIntoView({ behavior: 'smooth', block: 'center' });
        heroDock.classList.add('vl-dock-pulse');
        setTimeout(() => heroDock.classList.remove('vl-dock-pulse'), 1200);
      }
      promptInput.focus();
      toast('info', 'Prompt Loaded', 'Ready to generate or customize in the dock.');
    }
  });

  document.body.appendChild(el);
  activeLightboxEl = el;
}

// ── Mount Video Landing ──────────────────────────────────────────────────
export function mountVideoLanding(container) {
  const tools = toolsForSection('video');
  const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
  const more = tools.filter((t) => !['textToVideo', 'imageToVideo'].includes(t.id));

  let currentCategory = 'All';
  let activeMode = 'text'; // 'text' | 'image'
  let activeAspect = '16:9';
  let activeCamera = 'pan';
  let activeModel = 'kling-3-standard';
  let withAudio = true;

  container.innerHTML = `
    <div class="creator-wrap view-enter vl" id="vl-root">
      <!-- Background Ambient Aurora & Subtle Grain -->
      <div class="vl-bg" aria-hidden="true">
        <span class="vl-orb vl-orb--a"></span>
        <span class="vl-orb vl-orb--b"></span>
        <span class="vl-orb vl-orb--c"></span>
        <span class="vl-grain"></span>
      </div>

      <!-- HERO SECTION: Showreel Video Backdrop & Interactive Kling/Higgsfield Generator Dock -->
      <header class="vl-hero" id="vl-hero">
        <div class="vl-hero-backdrop" aria-hidden="true">
          <video class="vl-hero-bg-video" src="/videos/hero-bg.mp4" autoplay loop muted playsinline preload="auto"></video>
          <div class="vl-hero-gradient-overlay"></div>
        </div>

        <div class="vl-hero-content">
          <div class="vl-hero-badge vl-rise" style="--i:0">
            <span class="vl-badge-spark">✦</span>
            <span>NEXT-GEN AI VIDEO ENGINE · 7 MODELS LIVE · 4K & REALISTIC MOTION</span>
          </div>

          <h1 class="vl-title vl-rise" style="--i:1">
            Turn Words &amp; Images <br/>
            <em>into Cinematic Video</em>
          </h1>

          <p class="vl-sub vl-rise" style="--i:2">
            Direct camera-grade motion, multi-shot pacing, and native sound generation powered by Kling 3.0, Veo 3.1, and Seedance 2.5.
          </p>

          <!-- KLING & HIGGSFIELD STYLE HERO GENERATOR DOCK -->
          <div class="vl-generator-dock vl-rise" style="--i:3" id="vl-generator-dock">
            <!-- Top Segmented Bar: Mode Switcher + Magic Enhance -->
            <div class="vl-dock-topbar">
              <div class="vl-dock-switch" role="tablist">
                <button type="button" class="vl-dock-tab is-active" data-dock-mode="text" role="tab" aria-selected="true">
                  ${icon('video', 14)} <span>Text to Video</span>
                </button>
                <button type="button" class="vl-dock-tab" data-dock-mode="image" role="tab" aria-selected="false">
                  ${icon('image', 14)} <span>Image to Video</span>
                </button>
              </div>

              <button type="button" class="vl-enhance-btn" id="vl-enhance-prompt-btn" title="Enhance prompt with cinematic modifiers">
                <span class="vl-spark-icon">✦</span>
                <span>Enhance</span>
              </button>
            </div>

            <!-- Generator Inner Body -->
            <div class="vl-dock-body">
              <!-- Text Mode Controls -->
              <div class="vl-dock-pane" id="vl-pane-text">
                <div class="vl-prompt-wrapper">
                  <textarea id="vl-hero-prompt" class="vl-prompt-input" rows="2" placeholder="Describe the scene: camera movement, lighting, motion dynamics, subject action…"></textarea>
                </div>

                <!-- Quick Inspiration Starter Chips -->
                <div class="vl-starter-row">
                  <span class="vl-starter-label">Inspiration:</span>
                  <div class="vl-starter-chips">
                    ${PROMPT_STARTERS.map((s, idx) => `
                      <button type="button" class="vl-chip-starter" data-starter="${esc(s)}">
                        ${idx === 0 ? '🌧️ Neo Tokyo' : idx === 1 ? '👟 Sneaker 360' : idx === 2 ? '👤 Cyber Nomad' : idx === 3 ? '🏎️ Hypercar Drift' : '⚔️ Anime Ronin'}
                      </button>
                    `).join('')}
                  </div>
                </div>
              </div>

              <!-- Image to Video Mode Controls -->
              <div class="vl-dock-pane is-hidden" id="vl-pane-image">
                <div class="vl-image-dock-row">
                  <div class="vl-image-dropzone" id="vl-hero-dropzone">
                    <input type="file" id="vl-hero-file-input" accept="image/png,image/jpeg,image/webp" hidden />
                    <div class="vl-drop-empty" id="vl-drop-empty">
                      <span class="vl-drop-icon">${icon('upload-cloud', 18)}</span>
                      <div class="vl-drop-text">
                        <strong>Starting Frame</strong>
                        <span>Drop or click</span>
                      </div>
                      <button type="button" class="vl-btn-browse" id="vl-browse-btn">Browse</button>
                    </div>
                    <div class="vl-drop-preview is-hidden" id="vl-drop-preview">
                      <img id="vl-preview-img" alt="Starting Frame" />
                      <button type="button" class="vl-preview-remove" id="vl-remove-img" title="Remove Image">&times;</button>
                    </div>
                  </div>
                  <div class="vl-prompt-wrapper vl-prompt-wrapper--image">
                    <textarea id="vl-hero-image-prompt" class="vl-prompt-input" rows="2" placeholder="Describe how the image should come alive: camera zoom, moving clouds, gentle wind…"></textarea>
                  </div>
                </div>
              </div>

              <!-- Unified Single-Row Toolbar -->
              <div class="vl-dock-toolbar">
                <div class="vl-toolbar-left">
                  <!-- Model Selector Pill -->
                  <div class="vl-tool-pill vl-tool-select">
                    <span class="vl-tool-icon">${icon('cpu', 13)}</span>
                    <select id="vl-dock-model" class="vl-select-ghost" aria-label="Select Video Model">
                      <option value="kling-3-standard" selected>Kling 3.0</option>
                      <option value="veo-3-1">Veo 3.1</option>
                      <option value="seedance-2-5">Seedance 2.5</option>
                      <option value="seedance-2">Seedance 2.0</option>
                      <option value="grok-imagine">Grok Imagine</option>
                      <option value="wan-3">Wan 3</option>
                      <option value="minimax-h3">MiniMax H3</option>
                    </select>
                    <span class="vl-select-arrow">▾</span>
                  </div>

                  <!-- Aspect Ratio Switcher Group -->
                  <div class="vl-tool-pill-group" id="vl-aspect-group">
                    ${ASPECT_PRESETS.map((a) => `
                      <button type="button" class="vl-pill-opt${a.id === '16:9' ? ' is-selected' : ''}" data-aspect="${a.id}" title="${a.label} (${a.sub})">
                        <span>${a.label}</span>
                      </button>
                    `).join('')}
                  </div>

                  <!-- Camera Motion Selector Pill -->
                  <div class="vl-tool-pill vl-tool-select">
                    <span class="vl-tool-icon">${icon('video', 13)}</span>
                    <select id="vl-dock-camera-select" class="vl-select-ghost" aria-label="Camera Motion">
                      <option value="pan" selected>Camera: Pan</option>
                      <option value="zoom">Camera: Zoom In</option>
                      <option value="orbit">Camera: 360° Orbit</option>
                      <option value="drone">Camera: FPV Drone</option>
                      <option value="tilt">Camera: Tilt</option>
                    </select>
                    <span class="vl-select-arrow">▾</span>
                    <!-- Hidden buttons for programmatic .click() compatibility -->
                    <div id="vl-camera-group" class="vl-hidden-group">
                      ${CAMERA_PRESETS.map((c) => `
                        <button type="button" class="vl-pill-opt${c.id === 'pan' ? ' is-selected' : ''}" data-camera="${c.id}" aria-hidden="true"></button>
                      `).join('')}
                    </div>
                  </div>

                  <!-- Audio Toggle Pill -->
                  <button type="button" class="vl-tool-pill vl-pill-toggle is-active" id="vl-audio-toggle" title="Toggle Sound Generation">
                    <span class="vl-tool-icon">${icon('volume-2', 13)}</span>
                    <span id="vl-audio-label">Sound On</span>
                  </button>
                </div>

                <!-- Right Action Group -->
                <div class="vl-toolbar-right">
                  <span class="vl-cost-badge">⚡ <span id="vl-cost-credits">8</span> Credits</span>
                  <button type="button" class="vl-btn-generate" id="vl-btn-dock-generate">
                    <span>Generate Video</span>
                    ${icon('arrow-right', 14)}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button type="button" class="vl-scroll-down" id="vl-scroll" aria-label="Scroll to creation tools">
          <span>Explore Tools</span> ${icon('chevron-down', 16)}
        </button>
      </header>

      <!-- SECTION 1: LIVING CREATION TOOLS -->
      <section class="vl-section" id="vl-tools" aria-label="Creation Tools">
        <div class="vl-head vl-reveal">
          <div>
            <span class="vl-eyebrow">CREATION SUITES</span>
            <h2>Living Video Studios</h2>
          </div>
          <p class="vl-note">Direct text prompts or bring existing photographs and 3D renders into cinematic motion.</p>
        </div>

        <!-- Two Large Living Studio Cards with Real Video Loop Previews -->
        <div class="vl-living-grid">
          <a class="vl-living-card vl-reveal" style="--i:0" href="/video/text" data-view="video-text" data-clip>
            <div class="vl-living-media">
              <img src="/videos/showcase/posters/video_01_tokyo_drone.jpg" alt="Text to Video" class="vl-living-poster" loading="lazy" />
              <video src="/videos/showcase/video_01_tokyo_drone.mp4" muted loop playsinline preload="none" class="vl-living-video"></video>
              <div class="vl-living-badge">
                <span class="vl-live-dot"></span>
                <span>CORE STUDIO</span>
              </div>
            </div>
            <div class="vl-living-body">
              <div class="vl-living-header">
                <h3>Text to Video</h3>
                <span class="vl-price-tag">${priceChip(byId['textToVideo'] || { id: 'textToVideo' })}</span>
              </div>
              <p>Type any scene, mood, camera path, and lighting description — our frontier models render high-framerate photorealistic footage.</p>
              <div class="vl-living-foot">
                <span class="vl-flow-step">Prompt → Pick Model → Generate</span>
                <span class="vl-open-btn">Launch Text Studio ${icon('arrow-right', 14)}</span>
              </div>
            </div>
          </a>

          <a class="vl-living-card vl-reveal" style="--i:1" href="/video/image" data-view="video-image" data-clip>
            <div class="vl-living-media">
              <img src="/videos/showcase/posters/video_03_cyberpunk_portrait.jpg" alt="Image to Video" class="vl-living-poster" loading="lazy" />
              <video src="/videos/showcase/video_03_cyberpunk_portrait.mp4" muted loop playsinline preload="none" class="vl-living-video"></video>
              <div class="vl-living-badge">
                <span class="vl-live-dot"></span>
                <span>ANIMATE STILLS</span>
              </div>
            </div>
            <div class="vl-living-body">
              <div class="vl-living-header">
                <h3>Image to Video</h3>
                <span class="vl-price-tag">${priceChip(byId['imageToVideo'] || { id: 'imageToVideo' })}</span>
              </div>
              <p>Breathe living motion, natural character expressions, fluid hair dynamics, and cinematic lighting changes into still portraits or art.</p>
              <div class="vl-living-foot">
                <span class="vl-flow-step">Upload Frame → Direct Motion → Generate</span>
                <span class="vl-open-btn">Launch Image Studio ${icon('arrow-right', 14)}</span>
              </div>
            </div>
          </a>
        </div>

        <!-- Secondary Special Tools -->
        <div class="vl-tiles-more" id="vl-more">
          ${more.map((t, i) => `
            <div class="vl-tile vl-tile--small is-soon vl-reveal" style="--i:${i}" aria-disabled="true">
              <span class="vl-tile-icon" aria-hidden="true">${icon(t.icon, 20)}</span>
              <span class="vl-tile-text">
                <span class="vl-tile-name">${esc(t.title)}</span>
                <span class="vl-tile-desc">${esc(t.desc)}</span>
              </span>
              <span class="vl-chip vl-chip--soon">Coming soon</span>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- SECTION 2: THE 7 AI VIDEO MODELS SHOWCASE (Living Cards with Real Video Demonstrations) -->
      <section class="vl-section" id="vl-models-section" aria-label="Video Models">
        <div class="vl-head vl-reveal">
          <div>
            <span class="vl-eyebrow">FRONTIER GENERATION</span>
            <h2>Select Your Video Engine</h2>
          </div>
          <p class="vl-note">Each model offers distinct strengths across camera motion, physical accuracy, and native audio synchronization.</p>
        </div>
        <div class="vl-models-grid" id="vl-models">${modelCards()}</div>
      </section>

      <!-- SECTION 3: TRENDING COMMUNITY CREATIONS (Higgsfield & OpenArt Explore Grid) -->
      <section class="vl-section" id="vl-explore-section" aria-label="Community Showcase">
        <div class="vl-head vl-reveal">
          <div>
            <span class="vl-eyebrow">COMMUNITY SHOWCASE</span>
            <h2>Explore Generated Clips</h2>
          </div>
          <p class="vl-note">Hover over any clip to preview live playback. Click “Remix Prompt” to load the exact settings into your studio.</p>
        </div>

        <!-- Personal Recent Videos Strip (Visible when user has completions) -->
        <div class="vl-recent-strip is-hidden" id="vl-personal-recent"></div>

        <!-- Category Filter Tabs -->
        <div class="vl-filter-bar vl-reveal">
          <div class="vl-filter-scroll">
            <button type="button" class="vl-filter-pill is-active" data-cat="All">All Categories</button>
            ${VIDEO_CATEGORIES.map((c) => `<button type="button" class="vl-filter-pill" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}
          </div>
        </div>

        <!-- Masonry Explore Feed -->
        <div class="vl-explore-grid" id="vl-explore-feed">
          ${exploreGrid('All')}
        </div>
      </section>

      <!-- Trust Footer Banner -->
      <footer class="vl-footer-banner vl-reveal">
        <div class="vl-foot-inner">
          <div class="vl-foot-pill">${icon('shield-check', 16)} 100% Transparent Rendering</div>
          <h3>Create Studio-Grade Video at Creator Prices</h3>
          <p>Credit costs are shown upfront before every render. If any video job encounters a server error, your credits are refunded automatically.</p>
          <div class="vl-foot-actions">
            <a href="/video/text" class="vl-btn vl-btn--primary" data-view="video-text">
              ${icon('zap', 16)} <span>Open Text to Video Studio</span>
            </a>
            <a href="/pricing" class="vl-btn vl-btn--glass" data-view="pricing">
              <span>View Video Credit Plans</span>
            </a>
          </div>
        </div>
      </footer>
    </div>`;

  const root = container.querySelector('#vl-root');
  const player = makePlayer(root);
  const go = (detail) => document.dispatchEvent(new CustomEvent('nav:navigate', { detail }));

  // Bind video cards for hover playback
  const bindVideoCards = () => {
    root.querySelectorAll('[data-clip]').forEach((card) => player.bindHover(card));
  };
  bindVideoCards();

  // Scroll Reveal Animations
  let reveal = null;
  const armReveal = () => {
    if (prefersReduced() || !('IntersectionObserver' in window)) return;
    root.classList.add('vl-js');
    reveal ||= new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          reveal.unobserve(en.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
    root.querySelectorAll('.vl-reveal:not(.is-in)').forEach((el) => reveal.observe(el));
  };
  armReveal();
  const revealFailsafe = window.setTimeout(() => root.querySelectorAll('.vl-reveal').forEach((el) => el.classList.add('is-in')), 2000);

  // ── HERO DOCK INTERACTIONS ─────────────────────────────────────────────
  const textPane = root.querySelector('#vl-pane-text');
  const imagePane = root.querySelector('#vl-pane-image');
  const dockTabs = root.querySelectorAll('.vl-dock-tab');
  const promptInput = root.querySelector('#vl-hero-prompt');
  const imagePromptInput = root.querySelector('#vl-hero-image-prompt');
  const modelSelect = root.querySelector('#vl-dock-model');
  const aspectBtns = root.querySelectorAll('#vl-aspect-group button');
  const cameraBtns = root.querySelectorAll('#vl-camera-group button');
  const audioToggle = root.querySelector('#vl-audio-toggle');
  const audioLabel = root.querySelector('#vl-audio-label');
  const enhanceBtn = root.querySelector('#vl-enhance-prompt-btn');
  const dropzone = root.querySelector('#vl-hero-dropzone');
  const fileInput = root.querySelector('#vl-hero-file-input');
  const browseBtn = root.querySelector('#vl-browse-btn');
  const dropEmpty = root.querySelector('#vl-drop-empty');
  const dropPreview = root.querySelector('#vl-drop-preview');
  const previewImg = root.querySelector('#vl-preview-img');
  const removeImgBtn = root.querySelector('#vl-remove-img');
  const generateBtn = root.querySelector('#vl-btn-dock-generate');

  let uploadedImageObjUrl = null;

  // Mode Tab Switcher (Text vs Image)
  dockTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      dockTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');

      activeMode = tab.dataset.dockMode;
      if (activeMode === 'image') {
        textPane.classList.add('is-hidden');
        imagePane.classList.remove('is-hidden');
        generateBtn.querySelector('span:first-child').textContent = '⚡ Animate Image';
      } else {
        imagePane.classList.add('is-hidden');
        textPane.classList.remove('is-hidden');
        generateBtn.querySelector('span:first-child').textContent = '⚡ Generate Video';
      }
    });
  });

  // Prompt Enhancer (Magic Rewrite)
  if (enhanceBtn && promptInput) {
    enhanceBtn.addEventListener('click', () => {
      const current = promptInput.value.trim();
      const additions = [
        ', 4k cinematic photorealism, volumetric golden rim lighting, 35mm anamorphic lens bokeh, fluid 60fps physics',
        ', ultra-detailed documentary cinematography, atmospheric mist, high dynamic range specular reflections',
        ', cinematic slow-motion tracking shot, hyperrealistic micro-textures, master color grading',
      ];
      const pick = additions[Math.floor(Math.random() * additions.length)];
      promptInput.value = current ? current + pick : 'Cinematic sweeping drone shot across glowing bioluminescent crystal caverns' + pick;
      toast('success', 'Prompt Enhanced', 'Added cinematic camera, lens, and lighting modifiers.');
      promptInput.focus();
    });
  }

  // Quick Starter Chips
  root.querySelectorAll('.vl-chip-starter').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (promptInput) {
        promptInput.value = btn.dataset.starter;
        promptInput.focus();
      }
    });
  });

  // Aspect Ratio Selection
  aspectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      aspectBtns.forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      activeAspect = btn.dataset.aspect;
    });
  });

  // Camera Motion Selection
  const cameraSelect = root.querySelector('#vl-dock-camera-select');
  if (cameraSelect) {
    cameraSelect.addEventListener('change', () => {
      activeCamera = cameraSelect.value;
      cameraBtns.forEach((b) => {
        b.classList.toggle('is-selected', b.dataset.camera === activeCamera);
      });
    });
  }

  cameraBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      cameraBtns.forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      activeCamera = btn.dataset.camera;
      if (cameraSelect) cameraSelect.value = activeCamera;
    });
  });

  // Model Selection
  const costCreditsEl = root.querySelector('#vl-cost-credits');
  if (modelSelect) {
    modelSelect.addEventListener('change', () => {
      activeModel = modelSelect.value;
      if (costCreditsEl) {
        costCreditsEl.textContent = (activeModel.includes('veo') || activeModel.includes('kling')) ? '8' : '6';
      }
    });
  }

  // Audio Toggle
  if (audioToggle) {
    audioToggle.addEventListener('click', () => {
      withAudio = !withAudio;
      if (withAudio) {
        audioToggle.classList.add('is-active');
        audioLabel.textContent = 'Sound On';
      } else {
        audioToggle.classList.remove('is-active');
        audioLabel.textContent = 'Muted';
      }
    });
  }

  // Image Upload Handling
  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      toast('error', 'Invalid File', 'Please upload a valid JPG, PNG, or WebP image.');
      return;
    }
    if (uploadedImageObjUrl) URL.revokeObjectURL(uploadedImageObjUrl);
    uploadedImageObjUrl = URL.createObjectURL(file);
    previewImg.src = uploadedImageObjUrl;
    dropEmpty.classList.add('is-hidden');
    dropPreview.classList.remove('is-hidden');
    toast('success', 'Image Loaded', 'Ready to animate with camera motion.');
  };

  if (browseBtn && fileInput) {
    browseBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
      if (e.target.files?.[0]) handleFile(e.target.files[0]);
    });
  }

  if (dropzone) {
    ['dragenter', 'dragover'].forEach((ev) => {
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      dropzone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-drag-over');
      });
    });
    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer?.files?.[0]) handleFile(e.dataTransfer.files[0]);
    });
  }

  if (removeImgBtn) {
    removeImgBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (uploadedImageObjUrl) URL.revokeObjectURL(uploadedImageObjUrl);
      uploadedImageObjUrl = null;
      previewImg.src = '';
      dropPreview.classList.add('is-hidden');
      dropEmpty.classList.remove('is-hidden');
      if (fileInput) fileInput.value = '';
    });
  }

  // Generate Button Click from Hero Dock
  if (generateBtn) {
    generateBtn.addEventListener('click', () => {
      if (activeMode === 'image') {
        const prompt = imagePromptInput ? imagePromptInput.value.trim() : '';
        go({
          view: 'video-image',
          initialPrompt: prompt,
          initialModel: activeModel,
          initialCamera: activeCamera,
          initialImageUrl: uploadedImageObjUrl,
        });
      } else {
        const prompt = promptInput ? promptInput.value.trim() : '';
        go({
          view: 'video-text',
          initialPrompt: prompt,
          initialModel: activeModel,
          initialAspect: activeAspect,
          initialCamera: activeCamera,
        });
      }
    });
  }

  // Scroll Down Indicator
  const scrollBtn = root.querySelector('#vl-scroll');
  if (scrollBtn) {
    scrollBtn.addEventListener('click', () => {
      root.querySelector('#vl-tools')?.scrollIntoView({
        behavior: prefersReduced() ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  // ── CATEGORY FILTERING FOR EXPLORE FEED ──────────────────────────────
  const filterPills = root.querySelectorAll('.vl-filter-pill');
  const exploreFeed = root.querySelector('#vl-explore-feed');

  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      filterPills.forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      currentCategory = pill.dataset.cat;
      if (exploreFeed) {
        exploreFeed.innerHTML = exploreGrid(currentCategory);
        bindVideoCards();
        armReveal();
      }
    });
  });

  // ── DELEGATED CLICKS (Remix, Copy, Navigation, Use Model) ─────────────
  root.addEventListener('click', (e) => {
    // Nav links
    const link = e.target.closest('a[data-view]');
    if (link) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go(link.dataset.view);
      return;
    }

    // Launch with specific Model
    const modelBtn = e.target.closest('[data-action="use-model"]');
    if (modelBtn) {
      const modelId = modelBtn.dataset.model;
      go({ view: 'video-text', initialModel: modelId });
      return;
    }

    // Remix Prompt Button from Explore Grid
    const remixBtn = e.target.closest('[data-action="remix"]');
    if (remixBtn) {
      const prompt = remixBtn.dataset.prompt;
      const camera = remixBtn.dataset.camera;
      // Populate Hero Prompt and scroll to hero smoothly
      if (promptInput) {
        promptInput.value = prompt;
        // Sync camera motion if defined
        if (camera) {
          const matchCam = CAMERA_PRESETS.find((c) => c.label.toLowerCase().includes(camera.toLowerCase()) || camera.toLowerCase().includes(c.id));
          if (matchCam) {
            activeCamera = matchCam.id;
            cameraBtns.forEach((b) => b.classList.toggle('is-selected', b.dataset.camera === matchCam.id));
            if (cameraSelect) cameraSelect.value = matchCam.id;
          }
        }
        // Switch to text mode if not active
        const textTab = root.querySelector('[data-dock-mode="text"]');
        if (textTab && !textTab.classList.contains('is-active')) textTab.click();
        const heroDock = root.querySelector('#vl-generator-dock');
        if (heroDock) {
          heroDock.scrollIntoView({ behavior: 'smooth', block: 'center' });
          heroDock.classList.add('vl-dock-pulse');
          setTimeout(() => heroDock.classList.remove('vl-dock-pulse'), 1200);
        }
        promptInput.focus();
        toast('info', 'Prompt Loaded', 'Ready to generate or customize in the creation dock.');
      }
      return;
    }

    // Copy Prompt Button
    const copyBtn = e.target.closest('[data-action="copy"]');
    if (copyBtn) {
      const prompt = copyBtn.dataset.prompt;
      if (prompt) {
        navigator.clipboard?.writeText(prompt).then(() => {
          toast('success', 'Copied to Clipboard', 'Prompt copied.');
        }).catch(() => {
          toast('info', 'Prompt Selected', prompt.slice(0, 50) + '…');
        });
      }
      return;
    }

    // Explore Card Click -> Open Cinema Lightbox Modal
    const exploreCard = e.target.closest('.vl-explore-card');
    if (exploreCard) {
      const cardId = exploreCard.dataset.cardId;
      const item = SHOWCASE_VIDEOS.find((v) => v.id === cardId);
      if (item) {
        openVideoLightbox(item, go, root, promptInput);
      }
      return;
    }

    // Model Card Click -> Launch Studio with Model
    const modelCard = e.target.closest('.vl-model-card');
    if (modelCard && !e.target.closest('button')) {
      const modelId = modelCard.dataset.model;
      if (modelId) {
        go({ view: 'video-text', initialModel: modelId });
      }
      return;
    }
  });

  // ── LOAD USER RECENT VIDEOS STRIP IF SIGNED IN ─────────────────────────
  const recentStrip = root.querySelector('#vl-personal-recent');
  getMyGenerations().then((rows) => {
    const videos = (rows || []).filter((g) => g.type === 'video' && g.status === 'complete' && g.output_url).slice(0, GALLERY_MAX);
    if (!videos.length || !recentStrip || !root.isConnected) return;
    recentStrip.classList.remove('is-hidden');
    recentStrip.innerHTML = `
      <div class="vl-recent-header">
        <div class="vl-recent-title">
          <span class="vl-live-dot"></span>
          <strong>Your Recent Generations (${videos.length})</strong>
        </div>
        <a href="/library" data-view="library" class="vl-link">Open Full Library ${icon('arrow-right', 13)}</a>
      </div>
      <div class="vl-recent-scroller">
        ${videos.map((g) => `
          <div class="vl-recent-item" data-clip>
            <video src="${esc(g.output_url)}#t=0.1" muted loop playsinline preload="metadata"></video>
            <span class="vl-recent-play-icon" aria-hidden="true">${icon('play', 14)}</span>
            <div class="vl-recent-caption">${esc(g.prompt || 'Generated Video')}</div>
          </div>
        `).join('')}
      </div>
    `;
    recentStrip.querySelectorAll('[data-clip]').forEach((c) => player.bindHover(c));
    armReveal();
  }).catch(() => {});

  // ── PRICING UPDATES ─────────────────────────────────────────────────────
  loadVideoPricing().then(() => {
    if (!root.isConnected) return;
    const modelsEl = root.querySelector('#vl-models');
    if (modelsEl) {
      modelsEl.innerHTML = modelCards();
      bindVideoCards();
      armReveal();
    }
  }).catch(() => {});

  // ── CLEANUP ON UNMOUNT ──────────────────────────────────────────────────
  const watcher = new MutationObserver(() => {
    if (root.isConnected) return;
    if (uploadedImageObjUrl) URL.revokeObjectURL(uploadedImageObjUrl);
    player.dispose();
    reveal?.disconnect();
    window.clearTimeout(revealFailsafe);
    watcher.disconnect();
  });
  watcher.observe(container, { childList: true });
}
