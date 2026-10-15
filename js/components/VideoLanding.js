/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 *
 * js/components/VideoLanding.js — The /video Hub: Hover-Play Template Gallery
 * Pure template gallery:
 *   - Compact header: Serif H1 "Video templates", 1-line sub, cyan "Create from scratch", "Image to Video →"
 *   - Optional "Your recent videos" row if signed in
 *   - Sticky category filter chips with keyboard arrow support
 *   - Responsive template grid (Desktop 4, Tablet 3, Mobile 2)
 *   - Hover-to-play with zero CLS (aspect-ratio fixed), touch >=60% autoplay (max 2)
 *   - Tap / Click / Enter opens Studio (/video/text?template=<id>) with prefilled prompt & ratio
 *   - Zero editor controls on hub; all controls live inside the Studio.
 */

import { icon } from '../services/icons.js';
import { VIDEO_TEMPLATES, VIDEO_TEMPLATE_CATEGORIES, VIDEO_TEMPLATE_BY_ID } from '../data/videoTemplates.js';
import { getMyGenerations } from '../services/generations.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { loadVideoPricing, videoCreditsFromLabel, videoToolFromLabel } from '../services/videoPricing.js';

loadVideoPricing().catch(() => {});

const VIDEO_TOOL_MEDIA = {
  textToVideo:  { treatment: 'hero', images: ['/videos/showcase/posters/video_01_tokyo_drone.jpg'] },
  imageToVideo: { treatment: 'duo',  images: ['/videos/showcase/posters/video_03_cyberpunk_portrait.jpg', '/videos/showcase/posters/video_05_paris_runway.jpg'] },
  smartShot:    { treatment: 'hero', images: ['/videos/showcase/posters/video_08_hypercar_drift.jpg'] },
  editVideo:    { treatment: 'duo',  images: ['/videos/showcase/posters/video_02_sneaker_orbit.jpg', '/videos/showcase/posters/video_04_lava_macro.jpg'] },
  motionSync:   { treatment: 'duo',  images: ['/videos/showcase/posters/video_05_paris_runway.jpg', '/videos/showcase/posters/video_09_anime_samurai.jpg'] },
  lipSync:      { treatment: 'hero', images: ['/videos/showcase/posters/video_03_cyberpunk_portrait.jpg'] },
  relight:      { treatment: 'hero', images: ['/videos/showcase/posters/video_07_alpine_villa.jpg'] },
};

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const GALLERY_MAX = 8;
const MAX_PLAYING = 2;

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

function isTouchDevice() {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
}

function supportsHoverPreview() {
  return typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;
}

// ── Hover & Scroll-Aware Video Player Controller (OpenArt Architecture) ───
function createTemplatePlayerController() {
  let currentCard = null;
  let playPromise = null;
  let stopTimer = null;
  let scrollCheckTimer = null;
  let unlistenWindow = null;
  let touchObserver = null;
  const lastMousePos = { x: -1, y: -1 };

  const playCard = (card) => {
    if (!card || prefersReducedMotion()) return;
    if (stopTimer) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }
    if (card === currentCard) return;

    if (currentCard && currentCard !== card) {
      stopCardImmediate(currentCard);
    }

    currentCard = card;
    card.classList.add('is-hovered', 'is-playing');
    const video = card.querySelector('video');
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    try {
      const p = video.play();
      if (p !== undefined) {
        playPromise = p.catch((err) => {
          if (err?.name !== 'AbortError') {
            console.debug?.('Video playback:', err);
          }
        });
      }
    } catch {}
  };

  const stopCardImmediate = (card) => {
    if (!card) return;
    card.classList.remove('is-hovered', 'is-playing', 'is-active-view');
    const video = card.querySelector('video');
    if (video) {
      if (playPromise) {
        playPromise
          .then(() => {
            video.pause();
            video.currentTime = 0;
          })
          .catch(() => {});
      } else {
        try {
          video.pause();
          video.currentTime = 0;
        } catch {}
      }
    }
    if (currentCard === card) {
      currentCard = null;
      playPromise = null;
    }
  };

  const scheduleStop = (card, delayMs = 120) => {
    if (stopTimer) clearTimeout(stopTimer);
    stopTimer = setTimeout(() => {
      stopTimer = null;
      stopCardImmediate(card);
    }, delayMs);
  };

  const bindCards = (container) => {
    const cards = container.querySelectorAll('.vl-card');

    if (supportsHoverPreview()) cards.forEach((card) => {
      // 1. Desktop Hover: instant play on mouseenter
      card.addEventListener('mouseenter', () => {
        playCard(card);
      });

      // 2. Desktop Leave: graceful stop
      card.addEventListener('mouseleave', () => {
        scheduleStop(card, 80);
      });
    });

    // 3. Touch device support: IntersectionObserver (>=50% viewport)
    if (isTouchDevice()) {
      if (touchObserver) touchObserver.disconnect();
      touchObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const card = entry.target;
            if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
              card.classList.add('is-active-view');
              playCard(card);
            } else if (card === currentCard) {
              card.classList.remove('is-active-view');
              stopCardImmediate(card);
            }
          });
        },
        { threshold: [0.5] }
      );
      cards.forEach((c) => touchObserver.observe(c));
    }
  };

  const initGlobalListeners = () => {
    if (unlistenWindow) return;

    // Track mouse cursor position
    const onMouseMove = (e) => {
      lastMousePos.x = e.clientX;
      lastMousePos.y = e.clientY;
    };

    // Scroll & Wheel Check: play whatever card moves under the cursor
    const checkHoverUnderMouse = () => {
      if (lastMousePos.x < 0 || lastMousePos.y < 0) return;
      const el = document.elementFromPoint(lastMousePos.x, lastMousePos.y);
      const card = el?.closest?.('.vl-card');
      if (card) {
        playCard(card);
      } else if (currentCard) {
        // Tolerant gap delay while scrolling through grid spacing
        scheduleStop(currentCard, 140);
      }
    };

    const onScrollOrWheel = () => {
      checkHoverUnderMouse();
      clearTimeout(scrollCheckTimer);
      scrollCheckTimer = setTimeout(checkHoverUnderMouse, 80);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('scroll', onScrollOrWheel, { passive: true });
    window.addEventListener('wheel', onScrollOrWheel, { passive: true });

    unlistenWindow = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('scroll', onScrollOrWheel);
      window.removeEventListener('wheel', onScrollOrWheel);
    };
  };

  const dispose = () => {
    if (stopTimer) clearTimeout(stopTimer);
    if (scrollCheckTimer) clearTimeout(scrollCheckTimer);
    if (touchObserver) {
      touchObserver.disconnect();
      touchObserver = null;
    }
    if (unlistenWindow) {
      unlistenWindow();
      unlistenWindow = null;
    }
    if (currentCard) {
      stopCardImmediate(currentCard);
    }
  };

  return { bindCards, initGlobalListeners, dispose };
}

// ── Render Template Masonry Cards (OpenArt Reference) ────────────────────
function renderTemplateCards(category = 'All') {
  const items = category === 'All'
    ? VIDEO_TEMPLATES
    : VIDEO_TEMPLATES.filter((t) => t.category === category);

  if (!items.length) {
    return `
      <div class="vl-empty-state">
        <p>No video templates in this category yet.</p>
        <button type="button" class="vl-btn-empty-reset" data-reset-cat="All">View All Templates</button>
      </div>
    `;
  }

  return items.map((tpl) => `
    <article class="vl-card"
             data-template-id="${esc(tpl.id)}"
             data-category="${esc(tpl.category)}"
             tabindex="0"
             role="button"
             aria-label="Use template: ${esc(tpl.title)} (${esc(tpl.category)})">
      <div class="vl-card-inner" style="aspect-ratio: ${tpl.aspect};">
        <img src="${esc(tpl.posterUrl)}" alt="${esc(tpl.title)}" class="vl-card-poster" loading="lazy" />
        <video src="${esc(tpl.clipUrl)}" poster="${esc(tpl.posterUrl)}" muted loop playsinline preload="metadata" tabindex="-1" disablepictureinpicture class="vl-card-video"></video>
        
        <span class="vl-card-badge-ratio">${esc(tpl.ratio)}</span>

        <span class="vl-card-hover-action" aria-hidden="true">
          ${icon('zap', 13)} <span>Use template</span>
        </span>

        <div class="vl-card-play-wave" aria-hidden="true">
          <span class="vl-wave-bar"></span>
          <span class="vl-wave-bar"></span>
          <span class="vl-wave-bar"></span>
        </div>

        <div class="vl-card-scrim"></div>

        <div class="vl-card-info">
          <div class="vl-card-tag-row">
            <span class="vl-card-category">${esc(tpl.category)}</span>
          </div>
          <h3 class="vl-card-title">${esc(tpl.title)}</h3>
          <p class="vl-card-prompt">${esc(tpl.prompt)}</p>
        </div>
      </div>
    </article>
  `).join('');
}

// ── Render Video Tool Suite Cards (Matching Image Section) ───────────────
function renderVideoToolCards() {
  const tools = toolsForSection('video');
  return tools.map((tool) => {
    const media = VIDEO_TOOL_MEDIA[tool.id];
    const alt = `${tool.title} preview`;
    let inner = '';
    if (media?.treatment === 'duo') {
      inner = `
        <img src="${media.images[0]}" alt="${alt}" loading="lazy">
        <img src="${media.images[1]}" alt="${alt}" loading="lazy">
        <div class="nm-studio-card-badges">
          <span class="nm-studio-card-icon-pill">${icon(tool.icon, 14)}</span>
          <span class="nm-studio-live-tag">Live</span>
        </div>`;
    } else if (media?.images?.length) {
      inner = `
        <img src="${media.images[0]}" alt="${alt}" loading="lazy">
        <div class="nm-studio-card-badges">
          <span class="nm-studio-card-icon-pill">${icon(tool.icon, 14)}</span>
          <span class="nm-studio-live-tag">Live</span>
        </div>`;
    } else {
      inner = `
        <div class="nm-studio-card-art">${icon(tool.icon, 32)}</div>
        <div class="nm-studio-card-badges">
          <span class="nm-studio-card-icon-pill">${icon(tool.icon, 14)}</span>
          <span class="nm-studio-live-tag">Live</span>
        </div>`;
    }
    const mediaClass = media?.treatment === 'duo' ? ' nm-studio-card-media--duo' : '';
    const costText = tool.creditsDynamic === 'video'
      ? `<span class="js-video-cost-label">${videoCreditsFromLabel()}</span>`
      : tool.creditsDynamic === 'video-tool'
        ? videoToolFromLabel(tool.videoTool)
        : `${tool.credits || 1} star${(tool.credits || 1) === 1 ? '' : 's'}`;

    return `
      <a class="nm-studio-tool-card" href="${esc(tool.route)}" data-view="${esc(tool.view)}" style="border-radius:18px;background:#131119;border:1px solid rgba(255,255,255,0.08);overflow:hidden;transition:all .2s ease">
        <div class="nm-studio-card-media${mediaClass}">
          ${inner}
        </div>
        <div class="nm-studio-card-body">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:6px">
              <h3 style="margin:0;font-size:16px;font-weight:700;color:var(--text-primary)">${esc(tool.title)}</h3>
            </div>
            <span style="font-size:11px;font-weight:700;color:#DDD6FE;background:rgba(139,92,246,0.18);border:1px solid rgba(139,92,246,0.35);padding:2px 8px;border-radius:6px;display:inline-flex;align-items:center;gap:3px">
              ${icon('zap', 11)} ${costText}
            </span>
          </div>
          <p style="margin:0 0 12px 0;font-size:12.5px;color:var(--text-muted);line-height:1.45">${esc(tool.desc)}</p>
          <span class="nm-studio-card-link" style="color:var(--accent);font-weight:700">Launch studio ${icon('arrow-right', 13)}</span>
        </div>
      </a>
    `;
  }).join('');
}

// ── Mount Video Landing ──────────────────────────────────────────────────
export function mountVideoLanding(container) {
  let activeCategory = 'All';
  const player = createTemplatePlayerController();

  const go = (detail) => document.dispatchEvent(new CustomEvent('nav:navigate', { detail }));

  container.innerHTML = `
    <div class="creator-wrap view-enter vl-gallery-hub" id="vl-root">
      <!-- Ambient subtle background -->
      <div class="vl-bg-subtle" aria-hidden="true">
        <span class="vl-glow-orb vl-glow-orb--a"></span>
        <span class="vl-glow-orb vl-glow-orb--b"></span>
      </div>

      <!-- 1. HERO HEADER WITH SUITE ACTIONS (Matching Image Section) -->
      <header class="studio-section-hero vl-suite-hero">
        <div class="studio-section-hero-content">
          <div class="studio-section-hero-badge">
            ${icon('sparkles', 13)} GENERATIVE VIDEO SUITE
          </div>
          <h1 class="studio-section-hero-title">AI Video Studio</h1>
          <p class="studio-section-hero-sub">Turn a prompt or a picture into a clip, direct the camera, edit your footage, match motion and lips, and re-light a scene — with a choice of leading video models.</p>
        </div>
        <div class="studio-section-hero-actions" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <a class="vl-btn-hero-primary" href="/video/text" data-view="video-text">
            ${icon('zap', 14)} <span>Open Video Studio</span>
          </a>
          <a class="vl-btn-hero-secondary" href="/video/image" data-view="video-image">
            ${icon('image', 14)} <span>Image to Video</span>
          </a>
          <a class="vl-btn-hero-secondary" href="#vl-templates-section">
            ${icon('layers', 14)} <span>Browse Templates</span>
          </a>
        </div>
      </header>

      <!-- 2. VIDEO TOOL SUITE GRID (7 Live Tools Matching Image Section) -->
      <section class="nm-section-tool-grid" aria-label="Video generation tools">
        ${renderVideoToolCards()}
      </section>

      <!-- 3. RECENT VIDEOS STRIP (Signed-in with videos only) -->
      <section class="vl-recent-strip is-hidden" id="vl-personal-recent" aria-label="Your recent videos"></section>

      <!-- 4. TEMPLATES SECTION (Explore & Hover-Play Masonry) -->
      <section class="vl-templates-section" id="vl-templates-section" aria-label="Video templates gallery">
        <div class="vl-templates-head">
          <div class="vl-templates-head-left">
            <h2 class="vl-h1">Video templates</h2>
            <p class="vl-lead">Hover to preview motion. Click any template to open the studio with its prompt prefilled.</p>
          </div>
        </div>

        <!-- STICKY CATEGORY FILTER CHIPS -->
        <nav class="vl-filter-bar" id="vl-filter-bar" aria-label="Template categories" role="tablist">
          <div class="vl-filter-scroll">
            ${VIDEO_TEMPLATE_CATEGORIES.map((cat) => `
              <button type="button"
                      role="tab"
                      class="vl-cat-chip${cat === activeCategory ? ' is-active' : ''}"
                      data-cat="${esc(cat)}"
                      aria-selected="${cat === activeCategory}"
                      tabindex="${cat === activeCategory ? '0' : '-1'}">
                ${esc(cat)}
              </button>
            `).join('')}
          </div>
        </nav>

        <!-- 4-COLUMN OPENART MASONRY GRID -->
        <section class="vl-grid" id="vl-grid" aria-label="Video templates grid">
          ${renderTemplateCards(activeCategory)}
        </section>
      </section>
    </div>
  `;

  const root = container.querySelector('#vl-root');
  const grid = root.querySelector('#vl-grid');
  const filterChips = root.querySelectorAll('.vl-cat-chip');

  // Bind player events to cards
  const bindCards = () => {
    player.bindCards(root);
  };
  bindCards();
  player.initGlobalListeners();

  // ── Open Template in Studio ─────────────────────────────────────────────
  const openTemplate = (templateId) => {
    const tpl = VIDEO_TEMPLATE_BY_ID[templateId];
    if (!tpl) {
      go({ view: 'video-text' });
      return;
    }
    go({
      view: 'video-text',
      template: tpl.id,
      initialPrompt: tpl.prompt,
      initialAspect: tpl.ratio,
    });
  };

  // ── Category Filter Logic & Keyboard Navigation ────────────────────────
  const setCategory = (cat) => {
    activeCategory = cat;
    filterChips.forEach((chip) => {
      const match = chip.dataset.cat === cat;
      chip.classList.toggle('is-active', match);
      chip.setAttribute('aria-selected', match ? 'true' : 'false');
      chip.setAttribute('tabindex', match ? '0' : '-1');
    });

    if (grid) {
      grid.innerHTML = renderTemplateCards(activeCategory);
      bindCards();
    }
  };

  filterChips.forEach((chip, idx) => {
    chip.addEventListener('click', () => {
      setCategory(chip.dataset.cat);
    });

    // Arrow keys navigation between filter chips
    chip.addEventListener('keydown', (e) => {
      let targetIdx = null;
      if (e.key === 'ArrowRight') {
        targetIdx = (idx + 1) % filterChips.length;
      } else if (e.key === 'ArrowLeft') {
        targetIdx = (idx - 1 + filterChips.length) % filterChips.length;
      }
      if (targetIdx !== null) {
        e.preventDefault();
        filterChips[targetIdx].focus();
        setCategory(filterChips[targetIdx].dataset.cat);
      }
    });
  });

  // ── Delegated Clicks & Keyboard Enter ───────────────────────────────────
  root.addEventListener('click', (e) => {
    // Browse templates anchor smooth scroll
    const browseLink = e.target.closest('a[href="#vl-templates-section"]');
    if (browseLink) {
      e.preventDefault();
      root.querySelector('#vl-templates-section')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    // Links (Create from scratch, Image to Video, Tool cards)
    const link = e.target.closest('a[data-view]');
    if (link) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go(link.dataset.view);
      return;
    }

    // Reset button in empty state
    const resetBtn = e.target.closest('[data-reset-cat]');
    if (resetBtn) {
      setCategory('All');
      return;
    }

    // Template Card Click -> Open Studio
    const card = e.target.closest('.vl-card');
    if (card) {
      const id = card.dataset.templateId;
      if (id) openTemplate(id);
      return;
    }
  });

  // Keyboard accessibility: Enter or Space on card opens Studio
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.vl-card');
      if (card && document.activeElement === card) {
        e.preventDefault();
        const id = card.dataset.templateId;
        if (id) openTemplate(id);
      }
    }
  });

  // ── Load User Recent Videos Strip (Signed-in only) ──────────────────────
  const recentStrip = root.querySelector('#vl-personal-recent');
  getMyGenerations().then((rows) => {
    const videos = (rows || []).filter((g) => g.type === 'video' && g.status === 'complete' && g.output_url).slice(0, GALLERY_MAX);
    if (!videos.length || !recentStrip || !root.isConnected) return;
    recentStrip.classList.remove('is-hidden');
    recentStrip.innerHTML = `
      <div class="vl-recent-header">
        <div class="vl-recent-title">
          <span class="vl-live-dot"></span>
          <strong>Your Recent Videos (${videos.length})</strong>
        </div>
        <a href="/library" data-view="library" class="vl-recent-link">Open Full Library ${icon('arrow-right', 13)}</a>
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

    // Hover-play for recent videos
    recentStrip.querySelectorAll('.vl-recent-item').forEach((item) => {
      const v = item.querySelector('video');
      if (!v) return;
      if (supportsHoverPreview() && !prefersReducedMotion()) item.addEventListener('mouseenter', () => {
        try { v.muted = true; v.play().catch(() => {}); } catch {}
      });
      item.addEventListener('mouseleave', () => {
        try { v.pause(); v.currentTime = 0; } catch {}
      });
    });
  }).catch(() => {});

  // ── Cleanup on Unmount ──────────────────────────────────────────────────
  const watcher = new MutationObserver(() => {
    if (root.isConnected) return;
    player.dispose();
    watcher.disconnect();
  });
  watcher.observe(container, { childList: true });
}
