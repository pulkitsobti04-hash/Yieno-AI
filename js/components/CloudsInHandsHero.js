/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 *
 * CloudsInHandsHero.js — Studio Suite Hero Engine
 * Clean, responsive, high-contrast creative studio hero with interactive prompt console,
 * live video & image showcase grid, and natural document scrolling (zero scroll-jacking).
 */

import { icon } from '../services/icons.js';

const HERO_STYLE_CHIPS = [
  { emoji: '🎬', label: 'Cinematic 4K', starter: 'Cinematic 4K movie still, anamorphic lens flare, shallow depth of field, dramatic lighting of ' },
  { emoji: '📸', label: 'Candid 85mm', starter: 'Photorealistic candid 85mm portrait, natural daylight, genuine micro-texture, soft bokeh of ' },
  { emoji: '☕', label: 'Daily Life', starter: 'Aesthetic morning coffee shop interior, warm sunlight through rain-streaked window, steam rising, ' },
  { emoji: '🏙️', label: 'Cyberpunk Rain', starter: 'Cyberpunk Tokyo alley drenched in neon rain reflections, steam vents, 35mm film grain, ' },
  { emoji: '📦', label: 'Product Commercial', starter: 'Luxury commercial studio render, floating matte black product with soft rim lighting and obsidian backdrop, ' },
];

const HERO_SHOWCASE_ITEMS = [
  {
    id: 'tokyo-drone',
    type: 'video',
    mediaUrl: '/videos/showcase/video_01_tokyo_drone.mp4',
    badge: '1080p · 24 FPS',
    tag: 'Dynamic Orbit',
    title: 'Tokyo Cyberpunk Drone Flight',
    prompt: 'FPV drone flying through neon-lit futuristic skyscraper canyon at dusk with rain reflections',
    actionText: 'Remix Video',
    actionView: 'video-text',
    aspectRatio: '16:9',
  },
  {
    id: 'watch-macro',
    type: 'image',
    mediaUrl: '/template-previews/product-watch-macro.jpg',
    badge: 'Macro 4K · Precision',
    tag: 'Commercial Studio',
    title: 'Obsidian Chronograph',
    prompt: 'Macro shot of a luxury sapphire chronograph floating in dark obsidian mist',
    actionText: 'Remix Image',
    actionView: 'image-create',
  },
  {
    id: 'golden-hour',
    type: 'image',
    mediaUrl: '/template-previews/portrait-golden-hour.jpg',
    badge: '85mm Bokeh · Candid',
    tag: 'Studio Lighting',
    title: 'Golden Hour Portrait',
    prompt: 'Golden hour studio portrait with natural 85mm bokeh and subtle freckle texture',
    actionText: 'Remix Image',
    actionView: 'image-create',
  },
  {
    id: 'cyberpunk-alley',
    type: 'video',
    mediaUrl: '/videos/showcase/video_03_cyberpunk_alley.mp4',
    badge: 'Cinema 24 FPS',
    tag: 'Volumetric Mist',
    title: 'Neon Rain Reflections',
    prompt: 'Cyberpunk Tokyo alley in cinematic rain with neon reflection puddles',
    actionText: 'Remix Video',
    actionView: 'video-text',
    aspectRatio: '16:9',
  },
];

export function stopCloudsHero() {
  // Safe cleanup handler
}

export function cloudsInHandsHero() {
  const wrap = document.createElement('section');
  wrap.className = 'nm-studio-hero-section nm-clouds-hero-wrap';
  wrap.id = 'nm-clouds-hero-wrap';

  wrap.innerHTML = `
    <!-- Ambient Studio Atmospheric Glows -->
    <div class="nm-hero-ambient-mesh" aria-hidden="true">
      <div class="nm-ambient-glow nm-ambient-glow--primary"></div>
      <div class="nm-ambient-glow nm-ambient-glow--cyan"></div>
      <div class="nm-ambient-glow nm-ambient-glow--violet"></div>
      <div class="nm-ambient-grid-overlay"></div>
    </div>

    <div class="nm-studio-hero-container">
      <!-- Eyebrow Status Pill -->
      <div class="nm-hero-status-pill">
        <span class="nm-status-dot" aria-hidden="true"></span>
        <span class="nm-status-brand">YIENO AI STUDIO SUITE</span>
        <span class="nm-status-divider">·</span>
        <span class="nm-status-highlight">100 Free Testing Credits Available</span>
      </div>

      <!-- Main Headline & Subhead -->
      <h1 class="nm-studio-hero-title">
        <span class="nm-hero-title-row">Cinematic Video & Imagery.</span>
        <span class="nm-hero-title-row nm-hero-title-gradient">Engineered for Creators.</span>
      </h1>

      <p class="nm-studio-hero-subtitle">
        Transform prompts and visual concepts into commercial-grade 1080p motion, macro product photography, and visual concepts in seconds. 11 foundation engines with full commercial licensing.
      </p>

      <!-- Interactive Studio Prompt Console -->
      <div class="nm-studio-composer-card" id="nm-hero-composer">
        <div class="nm-composer-input-row">
          <div class="nm-composer-icon" aria-hidden="true">
            ${icon('sparkles', 18)}
          </div>
          <input
            type="text"
            id="nm-hero-prompt-input"
            class="nm-composer-field"
            placeholder="Describe a scene, motion, or concept: &quot;FPV drone through neon Tokyo at dusk&quot;…"
            autocomplete="off"
            spellcheck="false"
          />
          <div class="nm-composer-actions">
            <button id="nm-hero-video-btn" class="nm-composer-btn nm-composer-btn--video" type="button" title="Generate Video">
              <span>${icon('video', 15)} Video</span>
            </button>
            <button id="nm-hero-generate-btn" class="nm-composer-btn nm-composer-btn--primary" type="button" title="Generate Image">
              <span>${icon('image', 15)} Image</span>
            </button>
          </div>
        </div>

        <!-- Quick Style Starter Chips -->
        <div class="nm-composer-chips-row">
          <span class="nm-chips-label">Popular Starters:</span>
          <div class="nm-chips-scroll">
            ${HERO_STYLE_CHIPS.map(c => `
              <button class="nm-style-chip" type="button" data-starter="${c.starter}">
                <span class="nm-chip-emoji">${c.emoji}</span>
                <span class="nm-chip-text">${c.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Trust Metrics Bar -->
      <div class="nm-studio-trust-bar">
        <div class="nm-trust-item">
          <span class="nm-trust-icon">${icon('check', 14)}</span>
          <span>100 Free Daily Testing Credits</span>
        </div>
        <div class="nm-trust-item">
          <span class="nm-trust-icon">${icon('check', 14)}</span>
          <span>6 Video & 5 Image Models</span>
        </div>
        <div class="nm-trust-item">
          <span class="nm-trust-icon">${icon('check', 14)}</span>
          <span>Commercial Rights Included</span>
        </div>
        <div class="nm-trust-item">
          <span class="nm-trust-icon">${icon('check', 14)}</span>
          <span>Sub-Second Inference</span>
        </div>
      </div>

      <!-- Live Media Showcase Bento Grid -->
      <div class="nm-hero-showcase-grid" aria-label="Featured Studio Creations">
        ${HERO_SHOWCASE_ITEMS.map((item, index) => `
          <div class="nm-hero-showcase-card ${index === 0 ? 'nm-hero-showcase-card--featured' : ''}" data-item-id="${item.id}">
            <div class="nm-showcase-media-wrap">
              ${item.type === 'video' ? `
                <video src="${item.mediaUrl}" loop muted playsinline autoplay preload="metadata" class="nm-showcase-media"></video>
              ` : `
                <img src="${item.mediaUrl}" alt="${item.title}" loading="lazy" class="nm-showcase-media" />
              `}
              <div class="nm-showcase-gradient-scrim"></div>

              <!-- Top Telemetry Badges -->
              <div class="nm-showcase-hud-top">
                <span class="nm-showcase-badge nm-showcase-badge--primary">${item.badge}</span>
                <span class="nm-showcase-badge nm-showcase-badge--sub">${item.tag}</span>
              </div>

              <!-- Bottom Content & Actions -->
              <div class="nm-showcase-hud-bottom">
                <div class="nm-showcase-meta">
                  <h3 class="nm-showcase-card-title">${item.title}</h3>
                  <p class="nm-showcase-card-prompt">&ldquo;${item.prompt}&rdquo;</p>
                </div>

                <div class="nm-showcase-card-actions">
                  <button type="button" class="nm-btn-card-action nm-btn-copy-prompt" data-copy-prompt="${item.prompt.replace(/"/g, '&quot;')}">
                    ${icon('copy', 12)} Copy
                  </button>
                  <a
                    href="/${item.actionView === 'video-text' ? 'video/text' : 'image'}"
                    class="nm-btn-card-action nm-btn-remix-action"
                    data-view="${item.actionView}"
                    data-remix-prompt="${item.prompt.replace(/"/g, '&quot;')}"
                    ${item.aspectRatio ? `data-remix-aspect="${item.aspectRatio}"` : ''}
                  >
                    ${icon('zap', 12)} ${item.actionText}
                  </a>
                </div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  return wrap;
}

export function initCloudsHeroScroll(container) {
  stopCloudsHero();

  // Autoplay all showcase videos safely with audio muted
  container.querySelectorAll('.nm-hero-showcase-card video').forEach(v => {
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.loop = true;
    v.autoplay = true;
    const p = v.play();
    if (p !== undefined) {
      p.catch(() => {
        const unlock = () => { v.play().catch(() => {}); };
        window.addEventListener('click', unlock, { once: true });
        window.addEventListener('touchstart', unlock, { once: true });
      });
    }
  });

  // Prompt composer bindings
  const input = container.querySelector('#nm-hero-prompt-input');
  const videoBtn = container.querySelector('#nm-hero-video-btn');
  const imageBtn = container.querySelector('#nm-hero-generate-btn');

  const submitVideo = () => {
    const prompt = input?.value?.trim() || '';
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: prompt ? { view: 'video-text', initialPrompt: prompt } : 'video-text',
    }));
  };

  const submitImage = () => {
    const prompt = input?.value?.trim() || '';
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: prompt ? { view: 'image-create', initialPrompt: prompt } : 'image-create',
    }));
  };

  videoBtn?.addEventListener('click', submitVideo);
  imageBtn?.addEventListener('click', submitImage);

  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      submitVideo();
    }
  });

  // Style chips
  container.querySelectorAll('.nm-style-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (!input) return;
      input.value = chip.dataset.starter || '';
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  });

  // Copy prompt buttons
  container.querySelectorAll('.nm-btn-copy-prompt').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const text = btn.dataset.copyPrompt;
      if (!text) return;
      navigator.clipboard.writeText(text).then(() => {
        const originalHtml = btn.innerHTML;
        btn.innerHTML = `${icon('check', 12)} Copied!`;
        setTimeout(() => { btn.innerHTML = originalHtml; }, 1800);
      });
    });
  });

  // Remix link buttons
  container.querySelectorAll('.nm-btn-remix-action').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      const view = btn.dataset.view || 'image-create';
      const prompt = btn.dataset.remixPrompt || '';
      const aspect = btn.dataset.remixAspect;
      const detail = prompt ? { view, initialPrompt: prompt, ...(aspect ? { initialAspectRatio: aspect } : {}) } : view;
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail }));
    });
  });

  // Entrance GSAP timeline if available
  if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const titleRows = container.querySelectorAll('.nm-hero-title-row');
    const subtitle = container.querySelector('.nm-studio-hero-subtitle');
    const composer = container.querySelector('.nm-studio-composer-card');
    const trustBar = container.querySelector('.nm-studio-trust-bar');
    const cards = container.querySelectorAll('.nm-hero-showcase-card');

    gsap.fromTo(
      [...titleRows, subtitle, composer, trustBar, ...cards].filter(Boolean),
      { opacity: 0, y: 22 },
      { opacity: 1, y: 0, duration: 0.7, stagger: 0.08, ease: 'power2.out' }
    );
  }
}
