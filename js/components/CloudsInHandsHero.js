/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 *
 * CloudsInHandsHero.js — "Imagination to Creation" 3D Cloud Scroll Hero Engine
 *
 * FEATURES:
 * - Real Three.js 3D hands & volumetric clouds engine integration (threeCloudsHandsCore.js)
 * - 5 Model Reveal Cards with real platform generated outputs:
 *   1. Nano Banana 2 (Candid Photorealism)
 *   2. Nano Banana 2 Pro (Macro & Luxury Watch Renders)
 *   3. GPT Image 2 (Complex World-Building & Composition)
 *   4. FLUX.2 Pro (High-Fashion Editorial Volumetrics)
 *   5. Grok Imagine (Cinematic Cyberpunk & Raw Style)
 * - Grand Finale Launchpad: Never drops into an empty black void — seamless handoff into Live Marquee.
 * - Smooth seamless cross-fades between stages: zero blank gaps.
 * - Full live render + full scroll-jacked experience on desktop and mobile.
 */

import { icon } from '../services/icons.js';
import lottie from 'lottie-web';
import { initClouds3DCore, stopClouds3DCore, updateClouds3DScroll } from '../services/threeCloudsHandsCore.js';

const HERO_STYLE_CHIPS = [
  { emoji: '📸', label: 'Photorealistic', starter: 'A photorealistic photo of ' },
  { emoji: '🌆', label: 'Cyberpunk',       starter: 'A cyberpunk neon-lit scene of ' },
  { emoji: '🧊', label: '3D Render',        starter: 'A 3D render of ' },
  { emoji: '🎬', label: 'Cinematic',        starter: 'A cinematic movie-still shot of ' },
];

const MODEL_REVEALS = [
  {
    id: 'nano-banana-2',
    modelBadge: 'NANO BANANA 2',
    modelTag: 'Fast Photorealism',
    title: 'Candid Realism & Organic Skin Chemistry',
    desc: 'Unfiltered daylight, genuine micro-textures, and organic 85mm optical depth — generated in sub-second inference.',
    prompt: 'Golden hour studio portrait with natural 85mm bokeh and subtle freckle texture',
    image: '/template-previews/portrait-golden-hour.jpg',
    stats: [
      { label: 'Latency', value: '0.8s' },
      { label: 'Cost', value: '1 Credit' },
      { label: 'Resolution', value: '4K Ultra' },
    ],
    ctaText: 'Create with Nano Banana 2',
  },
  {
    id: 'nano-banana-2-pro',
    modelBadge: 'NANO BANANA 2 PRO',
    modelTag: 'Macro Precision',
    title: 'Micro-Detail & High-Gloss Product Renders',
    desc: 'Subsurface scattering, metallic anisotropic reflections, and watchmaker-grade clarity for luxury commercial ads.',
    prompt: 'Macro shot of a luxury sapphire chronograph floating in dark obsidian mist',
    image: '/template-previews/product-watch-macro.jpg',
    stats: [
      { label: 'Latency', value: '1.2s' },
      { label: 'Cost', value: '2 Credits' },
      { label: 'Precision', value: '8K Master' },
    ],
    ctaText: 'Create with Nano Banana 2 Pro',
  },
  {
    id: 'gpt-image-2',
    modelBadge: 'GPT IMAGE 2',
    modelTag: 'Semantic Composition',
    title: 'Complex World-Building & Spatial Adherence',
    desc: 'Multi-subject layouts, intricate lighting scenarios, and literal prompt adherence that never forgets a detail.',
    prompt: 'Lone cinematic wanderer traversing vast bioluminescent desert dunes beneath two celestial moons',
    image: '/template-previews/cinematic-desert-hero.jpg',
    stats: [
      { label: 'Latency', value: '1.6s' },
      { label: 'Fidelity', value: '99.4%' },
      { label: 'Aspects', value: 'All Formats' },
    ],
    ctaText: 'Create with GPT Image 2',
  },
  {
    id: 'flux-2-pro',
    modelBadge: 'FLUX.2 PRO',
    modelTag: 'Editorial Volumetrics',
    title: 'High-Fashion Editorial & Volumetric Lighting',
    desc: 'Breathtaking editorial drapery, specular highlights, and color grading tuned for high-end studio productions.',
    prompt: 'Editorial fashion pose wearing sculptural translucent organza draped in cyan ambient light',
    image: '/template-previews/fashion-editorial-pose.jpg',
    stats: [
      { label: 'Latency', value: '1.9s' },
      { label: 'Cost', value: '3 Credits' },
      { label: 'Shader', value: 'Full PBR' },
    ],
    ctaText: 'Create with FLUX.2 Pro',
  },
  {
    id: 'grok-imagine',
    modelBadge: 'GROK IMAGINE',
    modelTag: 'Unconstrained Style',
    title: 'Cinematic Atmosphere & Raw Aesthetic Edge',
    desc: 'High-contrast rain reflections, stylized sci-fi realism, and visceral atmospheres crafted for visual artists.',
    prompt: 'Cyberpunk Tokyo neon alley drenched in cinematic rain with neon reflection puddles',
    image: '/template-previews/art-cyberpunk-city.jpg',
    stats: [
      { label: 'Latency', value: '1.1s' },
      { label: 'Cost', value: '1 Credit' },
      { label: 'Style Range', value: 'Limitless' },
    ],
    ctaText: 'Create with Grok Imagine',
  },
];

let _heroScrollTrigger = null;
let _lottieInstance = null;

export function stopCloudsHero() {
  if (_heroScrollTrigger) {
    _heroScrollTrigger.kill();
    _heroScrollTrigger = null;
  }
  if (_lottieInstance) {
    _lottieInstance.destroy();
    _lottieInstance = null;
  }
  stopClouds3DCore();
}

export function cloudsInHandsHero() {
  const wrap = document.createElement('section');
  wrap.className = 'nm-clouds-hero-wrap';
  wrap.id = 'nm-clouds-hero-wrap';

  wrap.innerHTML = `
    <div class="nm-clouds-hero-pin" id="nm-clouds-hero-pin">
      <!-- Luminous Dreamy Gradient Mesh Background (Always active, never pitch black) -->
      <div class="nm-clouds-mesh-bg" aria-hidden="true">
        <div class="nm-mesh-orb nm-mesh-orb--electric" id="nm-mesh-orb-1"></div>
        <div class="nm-mesh-orb nm-mesh-orb--sky" id="nm-mesh-orb-2"></div>
        <div class="nm-mesh-orb nm-mesh-orb--icy" id="nm-mesh-orb-3"></div>
        <div class="nm-mesh-glow-center" id="nm-mesh-glow-center"></div>
        <div class="nm-mesh-aurora-band" id="nm-mesh-aurora-band"></div>
      </div>

      <!-- Real Three.js 3D WebGL Canvas Stage -->
      <div class="nm-clouds-3d-wrap" id="nm-clouds-3d-wrap" aria-hidden="true">
        <canvas id="nm-clouds-3d-canvas" class="nm-clouds-3d-canvas"></canvas>
      </div>

      <!-- Center Stage: The Lottie Animation & Multi-Plane Clouds -->
      <div class="nm-clouds-stage" id="nm-clouds-stage">
        <!-- Radial Core Aura -->
        <div class="nm-hands-core-glow" id="nm-hands-core-glow" aria-hidden="true"></div>

        <!-- Lottie Animation Container -->
        <div class="nm-lottie-stage" id="nm-lottie-stage"></div>

        <!-- Volumetric 2D/3D Clouds -->
        <div class="nm-volumetric-clouds" id="nm-volumetric-clouds" aria-hidden="true">
          <div class="nm-cloud-layer nm-cloud-layer--1" id="nm-cloud-layer-1">
            <svg viewBox="0 0 280 150" class="nm-cloud-svg">
              <defs>
                <linearGradient id="cloudGradV1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />
                  <stop offset="45%" stop-color="#E8F2FF" stop-opacity="0.88" />
                  <stop offset="80%" stop-color="#6EC6FF" stop-opacity="0.75" />
                  <stop offset="100%" stop-color="#1E4FD6" stop-opacity="0.45" />
                </linearGradient>
              </defs>
              <path d="M 50,118 C 28,118 12,102 12,80 C 12,60 28,45 48,45 C 56,25 76,12 104,12 C 136,12 158,28 168,52 C 188,52 208,66 208,86 C 208,106 188,118 166,118 Z" fill="url(#cloudGradV1)" />
            </svg>
            <div class="nm-cloud-mini-label"><span>Nano Banana 2</span></div>
          </div>

          <div class="nm-cloud-layer nm-cloud-layer--2" id="nm-cloud-layer-2">
            <svg viewBox="0 0 280 150" class="nm-cloud-svg">
              <defs>
                <linearGradient id="cloudGradV2" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#6EC6FF" stop-opacity="0.95" />
                  <stop offset="50%" stop-color="#1E4FD6" stop-opacity="0.82" />
                  <stop offset="100%" stop-color="#E8F2FF" stop-opacity="0.65" />
                </linearGradient>
              </defs>
              <path d="M 46,110 C 24,110 10,94 10,74 C 10,54 26,40 46,40 C 56,20 78,10 104,10 C 132,10 152,24 162,46 C 180,46 198,60 198,78 C 198,96 182,110 160,110 Z" fill="url(#cloudGradV2)" />
            </svg>
            <div class="nm-cloud-mini-label"><span>Nano Banana 2 Pro</span></div>
          </div>

          <div class="nm-cloud-layer nm-cloud-layer--3" id="nm-cloud-layer-3">
            <svg viewBox="0 0 280 150" class="nm-cloud-svg">
              <defs>
                <linearGradient id="cloudGradV3" x1="50%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stop-color="#F5F8FF" stop-opacity="0.98" />
                  <stop offset="50%" stop-color="#6EC6FF" stop-opacity="0.82" />
                  <stop offset="100%" stop-color="#00D9FF" stop-opacity="0.65" />
                </linearGradient>
              </defs>
              <path d="M 52,122 C 28,122 12,104 12,82 C 12,62 30,46 52,46 C 62,22 88,12 118,12 C 150,12 174,30 184,54 C 206,54 226,68 226,90 C 226,112 206,122 182,122 Z" fill="url(#cloudGradV3)" />
            </svg>
            <div class="nm-cloud-mini-label"><span>GPT Image 2</span></div>
          </div>

          <div class="nm-cloud-layer nm-cloud-layer--4" id="nm-cloud-layer-4">
            <svg viewBox="0 0 280 150" class="nm-cloud-svg">
              <defs>
                <linearGradient id="cloudGradV4" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stop-color="#E8F2FF" stop-opacity="0.95" />
                  <stop offset="50%" stop-color="#6EC6FF" stop-opacity="0.8" />
                  <stop offset="100%" stop-color="#00D9FF" stop-opacity="0.5" />
                </linearGradient>
              </defs>
              <path d="M 48,114 C 26,114 10,98 10,76 C 10,56 26,42 48,42 C 58,22 80,12 108,12 C 138,12 160,26 170,50 C 190,50 210,64 210,84 C 210,104 190,114 168,114 Z" fill="url(#cloudGradV4)" />
            </svg>
            <div class="nm-cloud-mini-label"><span>FLUX.2 Pro</span></div>
          </div>

          <div class="nm-cloud-layer nm-cloud-layer--5" id="nm-cloud-layer-5">
            <svg viewBox="0 0 290 160" class="nm-cloud-svg">
              <defs>
                <linearGradient id="cloudGradV5" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98" />
                  <stop offset="50%" stop-color="#00D9FF" stop-opacity="0.85" />
                  <stop offset="100%" stop-color="#1E4FD6" stop-opacity="0.6" />
                </linearGradient>
              </defs>
              <path d="M 54,124 C 30,124 14,106 14,84 C 14,64 32,48 54,48 C 64,24 90,14 120,14 C 152,14 176,32 186,56 C 208,56 228,70 228,92 C 228,114 208,124 184,124 Z" fill="url(#cloudGradV5)" />
            </svg>
            <div class="nm-cloud-mini-label"><span>Grok Imagine</span></div>
          </div>
        </div>
      </div>

      <!-- Phase 0: Intro Hero Content (Visible on landing) -->
      <div class="nm-hero-intro-panel" id="nm-hero-intro-panel">
        <div class="nm-hero-badge">
          <span class="nm-badge-dot" aria-hidden="true"></span>
          <span>From Imagination to Creation · 5 Frontier Models</span>
        </div>

        <h1 class="nm-hero-h1">
          <span class="nm-hl"><span class="nm-h1-line">Where Pure Imagination</span></span>
          <span class="nm-hl"><span class="nm-h1-line nm-h1-serif">Becomes Reality.</span></span>
        </h1>

        <p class="nm-hero-p">
          Cradle your ideas in clouds. Scroll to release each one and discover what Yieno's 5 models actually generate — honest, camera-grade creative power.
        </p>

        <div class="nm-hero-composer-box" id="nm-hero-composer">
          <div class="nm-composer-inner">
            <input type="text" id="nm-hero-prompt-input" placeholder="Describe anything: &quot;A glowing celestial sanctuary floating in azure mist&quot;…" autocomplete="off" />
            <button id="nm-hero-generate-btn" class="nm-hero-btn-primary nm-magnetic" type="button">
              <span>⚡ Create Free</span>${icon('arrow-right', 16)}
            </button>
          </div>
          <div class="nm-hero-style-pills">
            <span class="nm-pill-label">Popular styles:</span>
            ${HERO_STYLE_CHIPS.map(c => `<button class="nm-style-chip" type="button" data-starter="${c.starter}">${c.emoji} ${c.label}</button>`).join('')}
          </div>
        </div>

        <div class="nm-trust-pills">
          <span>${icon('check', 14)} 10 free daily credits • All 5 image models included • Instant turnaround</span>
        </div>
      </div>

      <!-- The 5 Model Reveal Cards (Smoothly Cross-Fading on Scroll) -->
      ${MODEL_REVEALS.map((rev, index) => `
        <div class="nm-cloud-reveal-card nm-model-reveal-card nm-reveal--model-${index + 1}" id="nm-reveal-model-${index + 1}">
          <div class="nm-reveal-glass-panel">
            <div class="nm-reveal-split">
              <!-- Left Column: Copy & Metadata -->
              <div class="nm-reveal-meta-col">
                <div class="nm-reveal-pill">
                  <span class="nm-pill-dot"></span>
                  <span class="nm-pill-model-name">${rev.modelBadge}</span>
                  <span class="nm-pill-subtag">· ${rev.modelTag}</span>
                </div>

                <h2 class="nm-reveal-h2">${rev.title}</h2>
                <p class="nm-reveal-p">${rev.desc}</p>

                <div class="nm-reveal-prompt-box">
                  <span class="nm-prompt-label">ACTUAL PROMPT:</span>
                  <p class="nm-prompt-text">“${rev.prompt}”</p>
                </div>

                <div class="nm-reveal-stats-row">
                  ${rev.stats.map(s => `
                    <div class="nm-stat-item">
                      <span class="nm-stat-label">${s.label}</span>
                      <span class="nm-stat-val">${s.value}</span>
                    </div>
                  `).join('')}
                </div>

                <a href="/image" class="nm-reveal-link" data-view="image" data-prompt="${rev.prompt}">
                  <span>${rev.ctaText}</span> ${icon('arrow-right', 14)}
                </a>
              </div>

              <!-- Right Column: Real Generated Output Image -->
              <div class="nm-reveal-visual-col">
                <div class="nm-real-output-frame">
                  <img src="${rev.image}" alt="${rev.title}" class="nm-real-output-img" loading="eager" />
                  <div class="nm-real-output-badge">
                    <span class="nm-badge-verified">✓ REAL OUTPUT</span>
                    <span class="nm-badge-model">${rev.modelBadge}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `).join('')}

      <!-- Grand Finale Launchpad: Never drops into black void, stays visible until next section -->
      <div class="nm-cloud-reveal-card nm-grand-finale-card" id="nm-grand-finale-card">
        <div class="nm-finale-glass-panel">
          <div class="nm-finale-badge">
            <span class="nm-badge-dot" aria-hidden="true"></span>
            <span>CREATIVE STUDIO SUITE · ALL MODELS LIVE</span>
          </div>
          <h2 class="nm-finale-h2">5 Models. Endless Possibilities.</h2>
          <p class="nm-finale-p">Every visual you just saw was rendered directly on Yieno AI. Start creating your own with 10 free credits daily.</p>
          <div class="nm-finale-actions">
            <a href="/image" class="nm-hero-btn-primary" data-view="image">
              <span>⚡ Launch Image Studio</span> ${icon('arrow-right', 16)}
            </a>
            <a href="/video" class="nm-hero-btn-secondary" data-view="video">
              <span>🎬 Explore 4K Video Engine</span>
            </a>
          </div>
        </div>
      </div>

      <!-- Interactive Stage Indicators (Right Sidebar) -->
      <nav class="nm-clouds-stage-nav" id="nm-clouds-stage-nav" aria-label="Hero models navigation">
        <button type="button" class="nm-stage-nav-btn is-active" data-stage="0">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">The Spark</span>
        </button>
        <button type="button" class="nm-stage-nav-btn" data-stage="1">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">Nano Banana 2</span>
        </button>
        <button type="button" class="nm-stage-nav-btn" data-stage="2">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">Banana 2 Pro</span>
        </button>
        <button type="button" class="nm-stage-nav-btn" data-stage="3">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">GPT Image 2</span>
        </button>
        <button type="button" class="nm-stage-nav-btn" data-stage="4">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">FLUX.2 Pro</span>
        </button>
        <button type="button" class="nm-stage-nav-btn" data-stage="5">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">Grok Imagine</span>
        </button>
        <button type="button" class="nm-stage-nav-btn" data-stage="6">
          <span class="nm-stage-indicator-dot"></span>
          <span class="nm-stage-indicator-text">Creative Suite</span>
        </button>
      </nav>

      <!-- Scroll Prompter -->
      <div class="nm-clouds-scroll-prompter" id="nm-clouds-prompter">
        <span class="nm-prompter-label">Scroll to release the clouds</span>
        <div class="nm-prompter-mouse" aria-hidden="true">
          <div class="nm-prompter-wheel"></div>
        </div>
      </div>
    </div>
  </section>
  `;

  return wrap;
}

export function initCloudsHeroScroll(container) {
  stopCloudsHero();

  const wrapEl = container.querySelector('#nm-clouds-hero-wrap');
  const pinEl = container.querySelector('#nm-clouds-hero-pin');
  const introPanel = container.querySelector('#nm-hero-intro-panel');
  const coreGlow = container.querySelector('#nm-hands-core-glow');
  const prompter = container.querySelector('#nm-clouds-prompter');
  const stageNavBtns = container.querySelectorAll('.nm-stage-nav-btn');
  const finaleCard = container.querySelector('#nm-grand-finale-card');

  const reveals = [
    container.querySelector('#nm-reveal-model-1'),
    container.querySelector('#nm-reveal-model-2'),
    container.querySelector('#nm-reveal-model-3'),
    container.querySelector('#nm-reveal-model-4'),
    container.querySelector('#nm-reveal-model-5'),
  ];

  const clouds = [
    container.querySelector('#nm-cloud-layer-1'),
    container.querySelector('#nm-cloud-layer-2'),
    container.querySelector('#nm-cloud-layer-3'),
    container.querySelector('#nm-cloud-layer-4'),
    container.querySelector('#nm-cloud-layer-5'),
  ];

  if (!wrapEl || !pinEl) return;

  // 1. Initialize Real Three.js 3D Engine (Loads hand-left.glb & hand-right.glb)
  initClouds3DCore(container);

  // 2. Initialize Lottie Animation Player
  const lottieContainer = container.querySelector('#nm-lottie-stage');
  const lottiePlayer = window.lottie || lottie;
  if (lottiePlayer && lottieContainer) {
    try {
      _lottieInstance = lottiePlayer.loadAnimation({
        container: lottieContainer,
        renderer: 'svg',
        loop: false,
        autoplay: false,
        path: '/assets/animations/clouds-in-hands.json',
      });
    } catch (e) {
      console.warn('Lottie player initialization deferred:', e);
    }
  }

  // 3. Stage Navigation Click Handler (Smooth-scrolls to exact model reveal)
  const stageRatios = [0.03, 0.18, 0.36, 0.54, 0.72, 0.88, 0.98];
  stageNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const stageIdx = parseInt(btn.dataset.stage, 10);
      const targetRatio = stageRatios[stageIdx] || 0;
      const wrapRect = wrapEl.getBoundingClientRect();
      const currentScrollY = window.scrollY || window.pageYOffset;
      const wrapTop = wrapRect.top + currentScrollY;
      const targetScroll = wrapTop + targetRatio * (wrapEl.offsetHeight - window.innerHeight);

      window.scrollTo({
        top: targetScroll,
        behavior: 'smooth',
      });
    });
  });

  function updateActiveNav(progress) {
    let currentIdx = 0;
    if (progress >= 0.92) currentIdx = 6;
    else if (progress >= 0.80) currentIdx = 5;
    else if (progress >= 0.62) currentIdx = 4;
    else if (progress >= 0.44) currentIdx = 3;
    else if (progress >= 0.26) currentIdx = 2;
    else if (progress >= 0.09) currentIdx = 1;

    stageNavBtns.forEach((btn, idx) => {
      if (idx === currentIdx) btn.classList.add('is-active');
      else btn.classList.remove('is-active');
    });

    if (prompter) {
      prompter.style.opacity = progress > 0.05 ? '0' : '1';
      prompter.style.pointerEvents = progress > 0.05 ? 'none' : 'auto';
    }
  }

  // 4. GSAP ScrollTrigger Sequence: Seamless Cross-Fade (Zero Blank Screen)
  if (window.gsap && window.ScrollTrigger) {
    const isMobile = window.innerWidth <= 768;
    const scrollEndDistance = isMobile ? '+=240%' : '+=290%';

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: wrapEl,
        start: 'top top',
        end: scrollEndDistance,
        pin: pinEl,
        anticipatePin: 1,
        scrub: 1.1,
        onUpdate: (self) => {
          const prog = self.progress;

          // Scrub 3D hands & clouds
          updateClouds3DScroll(prog);

          // Scrub Lottie playhead across the 200 frames
          if (_lottieInstance && _lottieInstance.totalFrames) {
            const targetFrame = Math.round(prog * (_lottieInstance.totalFrames - 1));
            _lottieInstance.goToAndStop(targetFrame, true);
          }

          updateActiveNav(prog);
        },
      },
    });

    _heroScrollTrigger = tl.scrollTrigger;

    // Timeline Sequence with direct cross-fades (NO GAPS, NO BLACK VOID):

    // Beat 0: Intro panel cross-fades out
    tl.to(introPanel, {
      opacity: 0,
      y: -30,
      scale: 0.96,
      duration: 0.09,
      ease: 'power2.out',
    }, 0);

    // Beat 1: Nano Banana 2 (0.10 - 0.26)
    tl.to(clouds[0], { x: 260, y: -180, scale: 1.45, rotation: 24, opacity: 0, duration: 0.16, ease: 'power2.inOut' }, 0.08);
    tl.fromTo(reveals[0],
      { opacity: 0, x: -30, scale: 0.96, pointerEvents: 'none' },
      { opacity: 1, x: 0, scale: 1, pointerEvents: 'auto', duration: 0.09, ease: 'power2.out' }, 0.10
    );
    tl.to(reveals[0], { opacity: 0, x: 25, scale: 0.97, pointerEvents: 'none', duration: 0.05, ease: 'power2.in' }, 0.25);

    // Beat 2: Nano Banana 2 Pro (0.28 - 0.44)
    tl.to(clouds[1], { x: -280, y: 160, scale: 1.45, rotation: -24, opacity: 0, duration: 0.16, ease: 'power2.inOut' }, 0.26);
    tl.fromTo(reveals[1],
      { opacity: 0, x: -30, scale: 0.96, pointerEvents: 'none' },
      { opacity: 1, x: 0, scale: 1, pointerEvents: 'auto', duration: 0.09, ease: 'power2.out' }, 0.28
    );
    tl.to(reveals[1], { opacity: 0, x: 25, scale: 0.97, pointerEvents: 'none', duration: 0.05, ease: 'power2.in' }, 0.43);

    // Beat 3: GPT Image 2 (0.46 - 0.62)
    tl.to(clouds[2], { x: -240, y: -170, scale: 1.5, rotation: -18, opacity: 0, duration: 0.16, ease: 'power2.inOut' }, 0.44);
    tl.fromTo(reveals[2],
      { opacity: 0, x: -30, scale: 0.96, pointerEvents: 'none' },
      { opacity: 1, x: 0, scale: 1, pointerEvents: 'auto', duration: 0.09, ease: 'power2.out' }, 0.46
    );
    tl.to(reveals[2], { opacity: 0, x: 25, scale: 0.97, pointerEvents: 'none', duration: 0.05, ease: 'power2.in' }, 0.61);

    // Beat 4: FLUX.2 Pro (0.64 - 0.80)
    tl.to(clouds[3], { x: 270, y: 170, scale: 1.5, rotation: 20, opacity: 0, duration: 0.16, ease: 'power2.inOut' }, 0.62);
    tl.fromTo(reveals[3],
      { opacity: 0, x: -30, scale: 0.96, pointerEvents: 'none' },
      { opacity: 1, x: 0, scale: 1, pointerEvents: 'auto', duration: 0.09, ease: 'power2.out' }, 0.64
    );
    tl.to(reveals[3], { opacity: 0, x: 25, scale: 0.97, pointerEvents: 'none', duration: 0.05, ease: 'power2.in' }, 0.79);

    // Beat 5: Grok Imagine (0.82 - 0.93)
    tl.to(clouds[4], { x: 0, y: -230, scale: 1.6, rotation: 12, opacity: 0, duration: 0.16, ease: 'power2.inOut' }, 0.80);
    tl.fromTo(reveals[4],
      { opacity: 0, x: -30, scale: 0.96, pointerEvents: 'none' },
      { opacity: 1, x: 0, scale: 1, pointerEvents: 'auto', duration: 0.09, ease: 'power2.out' }, 0.82
    );
    tl.to(reveals[4], { opacity: 0, x: 25, scale: 0.97, pointerEvents: 'none', duration: 0.04, ease: 'power2.in' }, 0.92);

    // Beat 6: Grand Finale Launchpad (0.94 - 1.0) — Stays fully visible until unpin
    tl.fromTo(finaleCard,
      { opacity: 0, y: 25, scale: 0.95, pointerEvents: 'none' },
      { opacity: 1, y: 0, scale: 1, pointerEvents: 'auto', duration: 0.08, ease: 'power2.out' }, 0.93
    );

    if (coreGlow) {
      tl.to(coreGlow, { scale: 2.2, opacity: 0.85, duration: 0.08, ease: 'power2.out' }, 0.93);
    }
  }

  // 5. Hero Composer Action Bindings
  const input = container.querySelector('#nm-hero-prompt-input');
  const generateBtn = container.querySelector('#nm-hero-generate-btn');
  if (input && generateBtn) {
    const submit = () => {
      const prompt = input.value.trim();
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: prompt ? { view: 'image-create', initialPrompt: prompt } : 'image-create',
      }));
    };
    generateBtn.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });

    container.querySelectorAll('.nm-style-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        input.value = chip.dataset.starter;
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      });
    });
  }

  // 6. Reveal CTAs pre-seeding prompt into Image Studio
  container.querySelectorAll('.nm-reveal-link[data-prompt]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const prompt = btn.dataset.prompt;
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'image-create', initialPrompt: prompt },
      }));
    });
  });

  // Internal navigation links in Finale Card
  container.querySelectorAll('#nm-grand-finale-card a[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
    });
  });
}
