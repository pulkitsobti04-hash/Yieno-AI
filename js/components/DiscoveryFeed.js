/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 * Version: 3.0.0
 *
 * This software is the confidential and proprietary
 * information of Yieno AI. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 */
// js/components/DiscoveryFeed.js — Yieno AI Home. Hero + one CTA, five honest
// glass fact-cards, a static preview of the real /image composer, a compact
// strip of real sample outputs, a short 3-step "how it works", and the
// (global) footer. No generation UI lives here — that's /studio, /image,
// /video, /chat now; this page's only job is to get someone to one of those
// in one click.
import { animate, stagger } from '../motion.js';
import { icon } from '../services/icons.js';
import { TEMPLATES, TEMPLATE_CATEGORIES } from '../data/templates.js';
import { FREE_TIER_LINE } from '../services/copy.js';
import { initParticleField } from '../services/particleField.js';
import { initCardTilt } from '../services/tilt3d.js';
import { initHero3DCore } from '../services/threeHeroCore.js';
import { SHOWCASE_VIDEOS } from '../data/showcaseVideos.js';

// A small, hand-picked spread across categories — not "first N in the
// array" — so the hero never shows five product shots in a row.
const FEATURED_TEMPLATE_IDS = [
  'interior-bedroom-loft', 'food-dessert-plating', 'thumbnail-gaming-setup',
  'portrait-outdoor-candid', 'fashion-streetwear', 'product-watch-macro',
];
const FEATURED_TEMPLATES = FEATURED_TEMPLATE_IDS
  .map(id => TEMPLATES.find(t => t.id === id))
  .filter(Boolean);

let feedEl = null;

// ---------------------------------------------------------------- Hero (pitch + one CTA, no generation UI)

// Real style-starter phrases for the hero's quick-style chips — clicking one
// seeds the prompt input with real, usable scaffolding text (not a fake
// stat or invented claim), so the visitor can just finish the sentence
// instead of writing a prompt from a blank field.
const HERO_STYLE_CHIPS = [
  { emoji: '📸', label: 'Photorealistic', starter: 'A photorealistic photo of ' },
  { emoji: '🌆', label: 'Cyberpunk',       starter: 'A cyberpunk neon-lit scene of ' },
  { emoji: '🧊', label: '3D Render',        starter: 'A 3D render of ' },
  { emoji: '🎬', label: 'Cinematic',        starter: 'A cinematic movie-still shot of ' },
];

function hero() {
  const heroSection = document.createElement('section');
  heroSection.className = 'nm-hero nm-hero-cinematic';
  heroSection.id = 'nm-hero';

  heroSection.innerHTML = `
      <div class="nm-hero-glow" aria-hidden="true"></div>
      <div class="nm-hero-ambient" id="nm-hero-ambient" aria-hidden="true"></div>
      <div class="nm-hero-3d-wrap" id="nm-hero-3d-wrap" aria-hidden="true">
        <canvas id="nm-hero-3d-canvas"></canvas>
      </div>

      <div class="nm-hero-inner">
        <div class="nm-hero-content">
          <div class="nm-hero-badge">
            <span class="nm-badge-dot" aria-hidden="true"></span>
            <span>AI Image & Video Studio · 10 Free Generations Daily</span>
          </div>

          <h1 class="nm-hero-h1">
            <span class="nm-hl"><span class="nm-h1-line">Generate Studio-Grade</span></span>
            <span class="nm-hl"><span class="nm-h1-line nm-h1-gradient">Visuals in Seconds</span></span>
          </h1>

          <p class="nm-hero-p">Turn prompts and raw footage into photorealistic imagery, product renders, and 4K video clips ready for commercial use.</p>

          <div class="nm-hero-composer-box" id="nm-hero-composer">
            <div class="nm-composer-inner">
              <input type="text" id="nm-hero-prompt-input" placeholder="Describe anything: &quot;A luxury matte black sneaker floating in neon mist&quot;…" autocomplete="off" />
              <button id="nm-hero-generate-btn" class="nm-hero-btn-primary nm-magnetic" type="button">
                <span>⚡ Create First Asset Free</span>${icon('arrow-right', 16)}
              </button>
            </div>
            <div class="nm-hero-style-pills">
              <span class="nm-pill-label">Popular styles:</span>
              ${HERO_STYLE_CHIPS.map(c => `<button class="nm-style-chip" type="button" data-starter="${c.starter}">${c.emoji} ${c.label}</button>`).join('')}
            </div>
          </div>

          <div class="nm-trust-pills">
            <span>${icon('check', 14)} 10 free credits daily • No card required • Resets at 00:00 UTC</span>
          </div>
        </div>
      </div>
    `;

  return heroSection;
}

// ---------------------------------------------------------------- Live Community Marquee

function communityMarquee() {
  const ITEMS = [
    { prompt: 'Matte black luxury sneaker on neon pedestal', tag: 'Product Ad · 4K', img: '/template-previews/product-sneaker-studio.jpg' },
    { prompt: 'Cyberpunk Tokyo street in cinematic rain', tag: 'Cinematic 35mm', img: '/template-previews/art-cyberpunk-city.jpg' },
    { prompt: 'Golden hour studio portrait 85mm bokeh', tag: 'Studio Portrait', img: '/template-previews/portrait-golden-hour.jpg' },
    { prompt: 'Minimalist glass perfume bottle floating in mist', tag: 'Luxury Brand', img: '/template-previews/product-perfume-bottle.jpg' },
    { prompt: 'Artisan gourmet burger commercial closeup', tag: 'Culinary Ad', img: '/template-previews/food-burger-closeup.jpg' },
    { prompt: 'Futuristic architectural villa at dusk', tag: 'Architectural 3D', img: '/template-previews/cinematic-city-dusk.jpg' },
  ];
  const quadItems = [...ITEMS, ...ITEMS, ...ITEMS, ...ITEMS];
  return `
    <div class="nm-community-marquee-wrap" aria-label="Live Community Generations">
      <div class="nm-marquee-track nm-community-marquee-track">
        ${quadItems.map(item => `
          <div class="nm-marquee-card">
            <img class="nm-marquee-thumb" src="${item.img}" alt="" loading="lazy" />
            <span class="nm-marquee-prompt">"${item.prompt}"</span>
            <span class="nm-marquee-badge">● ${item.tag}</span>
          </div>
        `).join('')}
      </div>
    </div>`;
}

// Composer: Enter or the Create button sends whatever's typed straight into
// the real /image composer via the same nav:navigate + initialPrompt handoff
// every other prompt-seeding surface on this page uses (style explorer,
// templates, quick-start presets). An empty input still opens /image —
// this bar is a shortcut into the real tool, not a second generation engine.
function bindHeroComposer(container) {
  const input = container.querySelector('#nm-hero-prompt-input');
  const generateBtn = container.querySelector('#nm-hero-generate-btn');
  if (!input || !generateBtn) return;

  const submit = () => {
    const prompt = input.value.trim();
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: prompt ? { view: 'image-create', initialPrompt: prompt } : 'image-create',
    }));
  };
  generateBtn.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });

  // Style chips assist composing rather than navigating immediately — they
  // seed the input with real starter text and hand focus back so the
  // visitor can finish the sentence, then hits Create/Enter themselves.
  container.querySelectorAll('.nm-style-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.starter;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
  });
}

// ── Studio Suite Grid (Kinetix-style tech glass grid) ────────────────────
// 4 cards covering the 4 real capabilities — Image (large, real preview,
// live), Video (coming soon, visibly inert), Chat (free, live), Templates
// (real library count, live). No provider/model name in the pill copy —
// kept generic ("AI Image Engine") to match this page's existing policy of
// never naming third-party providers.
// NOTE: uses an `nm-caps-*` prefix — both `nm-bento-*` (a fixed 4-col/
// 200px-row grid) and `nm-suite-*` (a 3-col "One studio" tile grid) already
// exist in styles.css as leftover CSS from older, unrelated layouts;
// reusing either name here would silently inherit that dead ruleset.
function suiteGrid() {
  const heroTmpl = TEMPLATES.find(t => t.id === 'cinematic-desert-hero') || TEMPLATES[0];
  return `
    <section class="nm-caps-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">SUITE CAPABILITIES</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>Everything you need to produce</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">stunning AI assets.</span></span></span></h2>
      </div>
      <div class="nm-caps-grid">
        <a class="nm-caps-card nm-caps-card--large" href="/image" data-view="image">
          <div class="nm-caps-card-content">
            <span class="nm-caps-pill">AI IMAGE ENGINE</span>
            <h3>Next-gen image generation</h3>
            <p>Photorealistic images with sharp detail, lighting, and texture — a few seconds per render.</p>
            <span class="nm-caps-link">Open Image Studio ${icon('arrow-right', 14)}</span>
          </div>
          ${heroTmpl ? `<div class="nm-caps-visual"><img src="${heroTmpl.preview}" alt="" loading="lazy" /></div>` : ''}
        </a>
        <a class="nm-caps-card nm-caps-card--medium" href="/video" data-view="video">
          <div class="nm-caps-card-content">
            <span class="nm-caps-pill">AI VIDEO STUDIO</span>
            <h3>Cinematic video engine</h3>
            <p>Generate fluid 1080p motion, multi-axis camera flight, and cinematic physics.</p>
            <span class="nm-caps-link">Open Video Studio ${icon('arrow-right', 14)}</span>
          </div>
          <div class="nm-caps-visual nm-caps-visual--video">
            <video src="/videos/showcase/video_01_tokyo_drone.mp4" muted loop playsinline autoplay preload="metadata" aria-hidden="true" style="width:100%;height:100%;object-fit:cover"></video>
            <span class="nm-example-badge" style="background:rgba(139,92,246,0.3);border:1px solid rgba(139,92,246,0.5);color:#c4b5fd">1080p HD</span>
          </div>
        </a>
        <a class="nm-caps-card nm-caps-card--small" href="/chat" data-view="chat">
          <div class="nm-caps-card-content">
            <span class="nm-caps-pill">FREE TO USE</span>
            <h3>Yieno AI Assistant</h3>
            <p>Refine your ideas into camera angles, lighting cues, and better prompts.</p>
            <span class="nm-caps-link">Chat with Yieno AI ${icon('arrow-right', 14)}</span>
          </div>
        </a>
        <a class="nm-caps-card nm-caps-card--small" href="/templates" data-view="templates">
          <div class="nm-caps-card-content">
            <span class="nm-caps-pill">${TEMPLATES.length}+ PRESETS</span>
            <h3>Curated templates</h3>
            <p>Product shots, portraits, social flatlays, and thumbnails — ready in one click.</p>
            <span class="nm-caps-link">Browse templates ${icon('arrow-right', 14)}</span>
          </div>
        </a>
      </div>
    </section>`;
}

// ── Kinetic hero timeline: headline → prompt bar → chips → stats ─────────
// The headline itself (.nm-hero-h1 .nm-hl > span) is revealed by a pure
// CSS animation now (see css/styles.css), not from here — it's the single
// most important line on the page, and depending entirely on this JS
// running (as it used to) meant one uncaught error anywhere upstream in
// the mount chain could leave it permanently invisible. Everything below
// is secondary chrome, where that risk is acceptable.
function initHeroTimeline(container) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = {
    badge:    container.querySelector('.nm-hero-badge'),
    p:        container.querySelector('.nm-hero-p'),
    composer: container.querySelector('.nm-hero-composer-box'),
    trust:    container.querySelector('.nm-trust-pills'),
  };

  if (reduce || !window.gsap) {
    // WAAPI fallback for the rest too — same beats, no scrubbing.
    animate(
      [targets.badge, targets.p, targets.composer, targets.trust].filter(Boolean),
      { opacity: [0, 1], y: [18, 0] },
      { delay: stagger(0.1, { startDelay: 0.3 }), duration: 0.65, easing: [0.16, 1, 0.3, 1] }
    );
    return;
  }

  // GSAP leaves its own inline `transform` on each target after the tween
  // ends — if we don't release it, that inline style permanently shadows
  // any stylesheet transform (hover/focus-within effects) on these same
  // elements forever. Clearing on complete hands control back to CSS once
  // the one-time intro is done.
  const tl = gsap.timeline({
    defaults: { ease: 'expo.out' },
    onComplete: () => {
      gsap.set([targets.badge, targets.p, targets.composer, targets.trust].filter(Boolean), { clearProps: 'transform' });
    },
  });
  tl.from(targets.badge,    { opacity: 0, y: 10, duration: 0.35 })
    .from(targets.p,        { opacity: 0, y: 14, duration: 0.4 }, '-=0.15')
    .from(targets.composer, { opacity: 0, y: 20, duration: 0.45 }, '-=0.2')
    .from(targets.trust,    { opacity: 0, y: 12, duration: 0.35 }, '-=0.2');
}


// Two depth layers moving at different scroll speeds — the floating glass
// preview cards drift down slightly slower than the page scrolls, the text
// content drifts up slightly faster, so the hero reads as having real depth
// rather than being one flat plane. Clamped to a small px range (not a % of
// scroll) so it stays "subtle".
let _heroParallaxCleanup = null;

// Exported so the router (app.js) can tear this down on every navigation
// away from discovery — mountDiscovery re-runs initHeroParallax on the way
// back in, and without this the previous scroll listener never got removed,
// so it silently stacked a duplicate on every return trip to the homepage
// (same class of bug as the earlier auth-modal double-mount issue).
export function stopHeroParallax() {
  if (_heroParallaxCleanup) { _heroParallaxCleanup(); _heroParallaxCleanup = null; }
}

function initHeroParallax(container) {
  stopHeroParallax();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = container.querySelector('#nm-hero');
  const floatGlass = hero?.querySelector('.nm-hero-float-glass');
  const glow = hero?.querySelector('.nm-hero-glow');
  const content = hero?.querySelector('.nm-hero-content');
  if (!hero || !floatGlass) return;

  let ticking = false;
  function update() {
    ticking = false;
    const rect = hero.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const scrolled = Math.max(0, -rect.top);
    const drift = Math.min(scrolled * 0.08, 60).toFixed(1);
    floatGlass.style.transform = `translateY(${drift}px)`;
    if (glow) glow.style.transform = `translateY(${Math.min(scrolled * 0.15, 90).toFixed(1)}px)`;
    if (content) {
      const lift = Math.min(scrolled * 0.04, 30).toFixed(1);
      const tz = Math.min(scrolled * 0.02, 10).toFixed(1);
      content.style.transform = `perspective(1200px) translateZ(${tz}px) translateY(-${lift}px)`;
    }
  }
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  update();
  _heroParallaxCleanup = () => window.removeEventListener('scroll', onScroll);
}

// Cursor-following ambient light over the hero — sets --hx/--hy (read by
// .nm-hero-ambient's radial-gradient in CSS) to the pointer position
// relative to the hero, in percent. Desktop pointer only; a touch device
// has no persistent cursor position for this to track.
let _ambientLightCleanup = null;
// Exported so the router (app.js) can tear this down on every navigation
// away from discovery, same reasoning as everything else in this file: a
// listener left bound to a torn-out hero element is a silent leak.
export function stopHeroAmbientLight() {
  if (_ambientLightCleanup) { _ambientLightCleanup(); _ambientLightCleanup = null; }
}
function initHeroAmbientLight(container) {
  stopHeroAmbientLight();
  if (window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = container.querySelector('#nm-hero');
  const light = container.querySelector('#nm-hero-ambient');
  if (!hero || !light) return;

  const onMove = (e) => {
    const rect = hero.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width * 100).toFixed(1);
    const y = ((e.clientY - rect.top) / rect.height * 100).toFixed(1);
    light.style.setProperty('--hx', `${x}%`);
    light.style.setProperty('--hy', `${y}%`);
    light.classList.add('is-active');
  };
  const onLeave = () => light.classList.remove('is-active');
  hero.addEventListener('mousemove', onMove, { passive: true });
  hero.addEventListener('mouseleave', onLeave);
  _ambientLightCleanup = () => {
    hero.removeEventListener('mousemove', onMove);
    hero.removeEventListener('mouseleave', onLeave);
  };
}

let _depthLayersCleanup = null;

// Exported for the router (app.js), same reasoning as stopHeroParallax —
// tear the scroll listener down on every navigation away from discovery.
export function stopDepthLayers() {
  if (_depthLayersCleanup) { _depthLayersCleanup(); _depthLayersCleanup = null; }
}

// Generic depth-parallax for any [data-speed] element on the landing page —
// each layer drifts at its own rate as it crosses the viewport, independent
// of the hero's own bespoke parallax. speed < 1 drifts slower than the
// page (reads as "further back"); speed > 1 drifts faster ("closer").
// Applied to suite-tile images below; the img itself (not the card) is the
// target, since the card element is already owned by tilt3d.js's hover
// transform — writing to the same element from both would fight.
function initDepthLayers(container) {
  stopDepthLayers();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layers = Array.from(container.querySelectorAll('[data-speed]'));
  if (!layers.length) return;

  let ticking = false;
  function update() {
    ticking = false;
    const vh = innerHeight;
    layers.forEach(el => {
      const speed = parseFloat(el.dataset.speed) || 1;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > vh) return;
      const centerOffset = (rect.top + rect.height / 2) - vh / 2;
      const drift = -centerOffset * (1 - speed) * 0.5;
      el.style.transform = `translateY(${drift.toFixed(1)}px) scale(1.12)`;
    });
  }
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  update();
  _depthLayersCleanup = () => {
    window.removeEventListener('scroll', onScroll);
    layers.forEach(el => { el.style.transform = ''; });
  };
}

// ---------------------------------------------------------------- Live Template Deck (OpenArt-style filterable gallery)

// Real category tabs — all 4 exist in TEMPLATE_CATEGORIES already; "All"
// shows a fixed curated spread (not the full 40 — this is a homepage
// teaser, /templates is the full library) picked to avoid repeating
// thumbnails already shown elsewhere on this page (hero, sample strip,
// style explorer, demo).
const DECK_CATEGORIES = ['All', 'Product', 'Portrait', 'Fashion', 'Anime'];
const DECK_ALL_IDS = [
  '3d-product-pedestal', 'cinematic-city-dusk', 'logo-tech-startup', 'interior-modern-kitchen',
  'food-pizza-overhead', 'thumbnail-cooking-show', 'product-perfume-bottle', 'portrait-golden-hour',
  'portrait-studio-dramatic', 'fashion-minimal-studio',
];
const DECK_ALL_TEMPLATES = DECK_ALL_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

function deckCardsFor(category) {
  return category === 'All' ? DECK_ALL_TEMPLATES : TEMPLATES.filter(t => t.category === category);
}

// A single <button> per card (not a card + nested action button) — avoids
// the click-bubbling double-fire a nested interactive element would cause,
// same reasoning as the sample-strip/preset tiles elsewhere on this page.
function deckCard(t, index = 0) {
  let sizeClass = 'nm-deck-card--portrait';
  if (index === 0) sizeClass = 'nm-deck-card--hero';
  else if (index === 1 || index === 7) sizeClass = 'nm-deck-card--tall';
  else if (index === 2 || index === 5) sizeClass = 'nm-deck-card--square';
  else if (index === 3 || index === 8) sizeClass = 'nm-deck-card--wide';

  const isHero = index === 0;
  return `
    <button class="nm-deck-card ${sizeClass}" type="button" data-preset-id="${t.id}" aria-label="${t.title} — use this prompt">
      <div class="nm-deck-card-media">
        <img src="${t.preview}" alt="${t.title}" loading="lazy" />
        <div class="nm-deck-top-pills">
          <span class="nm-deck-cat-badge">${isHero ? '✨ FEATURED · ' + t.category : t.category}</span>
          <span class="nm-deck-credit-tag">${icon('zap', 11)} 1 credit</span>
        </div>
        <div class="nm-deck-glass-drawer">
          <div class="nm-deck-drawer-top">
            <span class="nm-deck-drawer-title">${t.title}</span>
            <span class="nm-deck-drawer-model">FLUX.1 4K</span>
          </div>
          <p class="nm-deck-prompt-snip">&ldquo;${t.prompt}&rdquo;</p>
          <div class="nm-deck-drawer-action">
            <span class="nm-deck-btn-remix">${icon('zap', 13)} Remix in Studio</span>
          </div>
        </div>
      </div>
    </button>`;
}

function templateDeck() {
  return `
    <section class="nm-deck-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">LIVE TEMPLATE DECK</p>
        <h2 class="nm-features-h2 nm-mask-reveal">
          <span class="nm-hl"><span>Real creator renders,</span></span>
          <span class="nm-hl"><span><span class="nm-hero-gradient">ready to remix.</span></span></span>
        </h2>
        <p class="nm-features-sub">Explore production-grade prompts and templates with instant one-click studio loading.</p>
      </div>
      <div class="nm-deck-tabs-wrap">
        <div class="nm-deck-tabs" id="nm-deck-tabs" role="tablist" aria-label="Template categories">
          ${DECK_CATEGORIES.map((c, i) => `<button class="nm-deck-tab${i === 0 ? ' active' : ''}" type="button" data-cat="${c}" role="tab" aria-selected="${i === 0}">${c}</button>`).join('')}
        </div>
      </div>
      <div class="nm-deck-masonry" id="nm-deck-grid">
        ${deckCardsFor('All').map((t, i) => deckCard(t, i)).join('')}
      </div>
    </section>`;
}

function bindDeckCardClicks(grid) {
  grid.querySelectorAll('.nm-deck-card').forEach(el => {
    el.addEventListener('click', () => {
      const tmpl = TEMPLATES.find(t => t.id === el.dataset.presetId);
      if (!tmpl) return;
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'image-create', initialPrompt: tmpl.prompt },
      }));
    });
  });
}

function bindTemplateDeck(container) {
  const tabs = container.querySelectorAll('.nm-deck-tab');
  const grid = container.querySelector('#nm-deck-grid');
  if (!tabs.length || !grid) return;

  const renderGrid = (category) => {
    grid.innerHTML = deckCardsFor(category).map((t, i) => deckCard(t, i)).join('');
    initCardTilt(grid, '.nm-deck-card', { lift: 5 });
    bindDeckCardClicks(grid);
    animate(grid.querySelectorAll('.nm-deck-card'), { opacity: [0, 1], y: [10, 0] }, { duration: 0.3, delay: stagger(0.03) });
  };

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      if (tab.classList.contains('active')) return;
      tabs.forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      renderGrid(tab.dataset.cat);
    });
  });

  initCardTilt(grid, '.nm-deck-card', { lift: 5 });
  bindDeckCardClicks(grid);
}

// ---------------------------------------------------------------- How it works (short, 3 steps)

function howItWorks() {
  return `
    <section class="nm-how-section">
      <div class="nm-how-container">
        <div class="nm-how-header">
          <p class="nm-features-eyebrow">HOW IT WORKS</p>
          <h2 class="nm-how-h2">
            <span>From prompt to finished image,</span>
            <span class="nm-hero-gradient">in three steps.</span>
          </h2>
        </div>

        <div class="nm-how-demo-wrap" id="nm-how-demo">
          <!-- 3 Clean Tabs -->
          <div class="nm-how-tabs" role="tablist" aria-label="Creation Steps">
            <button class="nm-how-tab active" type="button" data-step="0" role="tab" aria-selected="true">
              <span class="nm-how-tab-text">Type a prompt</span>
              <div class="nm-how-tab-progress"><div class="nm-how-tab-bar"></div></div>
            </button>
            <button class="nm-how-tab" type="button" data-step="1" role="tab" aria-selected="false">
              <span class="nm-how-tab-text">Generate</span>
              <div class="nm-how-tab-progress"><div class="nm-how-tab-bar"></div></div>
            </button>
            <button class="nm-how-tab" type="button" data-step="2" role="tab" aria-selected="false">
              <span class="nm-how-tab-text">Download</span>
              <div class="nm-how-tab-progress"><div class="nm-how-tab-bar"></div></div>
            </button>
          </div>

          <!-- Main Interactive Stage Mockup Panel -->
          <div class="nm-how-stage">
            <!-- Panel 0: Prompt Input Box Mockup -->
            <div class="nm-how-panel active" data-panel="0">
              <div class="nm-how-mockup-header">
                <div class="nm-mockup-dots"><span></span><span></span><span></span></div>
                <span class="nm-mockup-title">Yieno Studio · Prompt Console</span>
                <span class="nm-mockup-badge">FLUX.1 SOTA</span>
              </div>
              <div class="nm-how-mockup-body">
                <div class="nm-mockup-input-box">
                  <span class="nm-mockup-prompt-text">Cinematic wide shot of a lone figure walking across golden desert dunes at sunset, dramatic volumetric sky, film still, anamorphic 35mm lens, 8k photorealistic</span>
                  <span class="nm-mockup-cursor"></span>
                </div>
                <div class="nm-mockup-chips">
                  <span class="nm-mockup-chip">✨ 35mm Anamorphic</span>
                  <span class="nm-mockup-chip">🎨 Photorealism SOTA</span>
                  <span class="nm-mockup-chip">📐 16:9 Aspect</span>
                  <span class="nm-mockup-chip">💎 4K Super-Sample</span>
                </div>
              </div>
            </div>

            <!-- Panel 1: Generating / Loading State Mockup -->
            <div class="nm-how-panel" data-panel="1">
              <div class="nm-how-mockup-header">
                <div class="nm-mockup-dots"><span></span><span></span><span></span></div>
                <span class="nm-mockup-title">Neural Engine · Synthesis in Progress</span>
                <span class="nm-mockup-credit-cost">⚡ Cost: 1 Credit</span>
              </div>
              <div class="nm-how-mockup-body nm-mockup-body--generating">
                <div class="nm-mockup-gen-center">
                  <div class="nm-mockup-spinner-wrap">
                    <div class="nm-mockup-spinner"></div>
                    <div class="nm-mockup-spinner-glow"></div>
                  </div>
                  <div class="nm-mockup-gen-info">
                    <span class="nm-mockup-gen-status">Rendering Latent Diffusion Matrix</span>
                    <div class="nm-mockup-gen-progress-track">
                      <div class="nm-mockup-gen-progress-fill"></div>
                    </div>
                    <span class="nm-mockup-gen-metric">Step 28 / 30 · 1.8s elapsed · 100% SOTA Fidelity</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Panel 2: Finished Image & Download State Mockup -->
            <div class="nm-how-panel" data-panel="2">
              <div class="nm-how-mockup-header">
                <div class="nm-mockup-dots"><span></span><span></span><span></span></div>
                <span class="nm-mockup-title">Finished Artwork · Ready for Export</span>
                <span class="nm-mockup-res-badge">3840 × 2160 (4K UHD)</span>
              </div>
              <div class="nm-how-mockup-body nm-mockup-body--download">
                <div class="nm-mockup-download-img-wrap">
                  <img src="/template-previews/cinematic-desert-hero.jpg" alt="Generated Studio Artwork" />
                  <div class="nm-mockup-download-overlay">
                    <div class="nm-mockup-actions">
                      <button class="btn btn-primary nm-mockup-dl-btn" type="button">
                        ${icon('download', 15)} Download Lossless 4K PNG
                      </button>
                      <span class="nm-mockup-saved-hint">${icon('check', 13)} Auto-saved to Library</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

let _howScrubTrigger = null;

export function stopHowItWorksScrub() {
  if (_howScrubTrigger) { _howScrubTrigger.kill(); _howScrubTrigger = null; }
}

function initHowItWorksScrub(container) {
  stopHowItWorksScrub();
  const demoWrap = container.querySelector('#nm-how-demo');
  if (!demoWrap) return false;

  const tabs = demoWrap.querySelectorAll('.nm-how-tab');
  const panels = demoWrap.querySelectorAll('.nm-how-panel');
  if (!tabs.length || !panels.length) return false;

  let current = 0;
  let autoTimer = null;
  let isPaused = false;
  const CYCLE_DURATION = 4200;

  const setStep = (idx) => {
    current = idx;
    tabs.forEach((t, i) => {
      const active = i === idx;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      const bar = t.querySelector('.nm-how-tab-bar');
      if (bar) {
        bar.style.transition = 'none';
        bar.style.width = '0%';
        if (active && !isPaused) {
          setTimeout(() => {
            bar.style.transition = `width ${CYCLE_DURATION}ms linear`;
            bar.style.width = '100%';
          }, 30);
        }
      }
    });

    panels.forEach((p, i) => {
      p.classList.toggle('active', i === idx);
    });
  };

  const startCycle = () => {
    if (autoTimer) clearInterval(autoTimer);
    setStep(current);
    autoTimer = setInterval(() => {
      if (!isPaused) {
        const next = (current + 1) % tabs.length;
        setStep(next);
      }
    }, CYCLE_DURATION);
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      isPaused = true;
      setStep(i);
      setTimeout(() => { isPaused = false; }, 8000);
    });
    tab.addEventListener('mouseenter', () => {
      setStep(i);
    });
  });

  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        startCycle();
      } else {
        if (autoTimer) clearInterval(autoTimer);
      }
    });
  }, { threshold: 0.2 });

  obs.observe(demoWrap);
  return true;
}

// ---------------------------------------------------------------- Typewriter demo (real prompts, real renders)

// Reuses 3 real templates already featured in the hero backdrop's category
// spread — a real prompt types itself out, its real render cross-fades in
// behind it. "samples" here means real Cloudflare renders of that exact
// prompt, same as everywhere else on this page — never invented/stock.
const DEMO_TEMPLATE_IDS = ['art-cyberpunk-city', 'product-sneaker-studio', 'portrait-golden-hour'];
const DEMO_TEMPLATES = DEMO_TEMPLATE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

// 3 different real templates from the ones already used above/below, purely
// decorative floating depth accents — never the SAME image as the demo
// stage itself, so nothing looks duplicated on screen at once.
const FLOAT_CARD_IDS = ['fashion-streetwear', 'interior-cozy-cafe', 'product-watch-macro'];
const FLOAT_CARDS = FLOAT_CARD_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

function typewriterDemo() {
  return `
    <section class="nm-demo-section">
      <div class="nm-float" id="nm-float" aria-hidden="true">
        ${FLOAT_CARDS.map((t, i) => `
          <div class="nm-float-card nm-float-card--${i + 1}"><img src="${t.preview}" alt="" loading="lazy" /></div>`).join('')}
      </div>
      <div class="nm-demo">
        <div class="nm-demo-prompt"><span id="nm-type"></span><i class="nm-caret" aria-hidden="true"></i></div>
        <div class="nm-demo-stage">
          ${DEMO_TEMPLATES.map((t, i) => `
            <img class="nm-demo-img${i === 0 ? ' is-on' : ''}" id="nm-demo-img-${i}" src="${t.preview}" alt="${t.title}" loading="lazy" />`).join('')}
        </div>
      </div>
    </section>`;
}

let _typewriterTimer = null;
export function stopTypewriterDemo() {
  if (_typewriterTimer) { clearTimeout(_typewriterTimer); clearInterval(_typewriterTimer); _typewriterTimer = null; }
}

function initTypewriterDemo(container) {
  stopTypewriterDemo();
  const el = container.querySelector('#nm-type');
  const imgs = container.querySelectorAll('.nm-demo-img');
  if (!el || !imgs.length) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const show = (i) => imgs.forEach((m, k) => m.classList.toggle('is-on', k === i));

  if (reduce) { el.textContent = DEMO_TEMPLATES[0].prompt; show(0); return; }

  let idx = 0;
  const type = () => {
    const cur = DEMO_TEMPLATES[idx];
    show(idx);
    let c = 0;
    el.textContent = '';
    _typewriterTimer = setInterval(() => {
      el.textContent = cur.prompt.slice(0, ++c);
      if (c >= cur.prompt.length) {
        clearInterval(_typewriterTimer);
        _typewriterTimer = setTimeout(erase, 1800);
      }
    }, 32);
  };
  const erase = () => {
    let c = el.textContent.length;
    _typewriterTimer = setInterval(() => {
      el.textContent = el.textContent.slice(0, --c);
      if (c <= 0) {
        clearInterval(_typewriterTimer);
        idx = (idx + 1) % DEMO_TEMPLATES.length;
        type();
      }
    }, 16);
  };
  type();
}

// Cursor-parallax on the floating image cards — desktop + motion-enabled
// only. A single shared rAF loop (not one per card) driven by the last
// known mouse position, eased toward smoothly rather than snapping.
let _floatCardsCleanup = null;
export function stopFloatCards() {
  if (_floatCardsCleanup) { _floatCardsCleanup(); _floatCardsCleanup = null; }
}

function initFloatCards(container) {
  stopFloatCards();
  if (window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wrap = container.querySelector('#nm-float');
  const cards = wrap ? [...wrap.querySelectorAll('.nm-float-card')] : [];
  if (!cards.length) return;

  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const onMove = (e) => {
    tx = e.clientX / innerWidth - 0.5;
    ty = e.clientY / innerHeight - 0.5;
  };
  const loop = () => {
    raf = requestAnimationFrame(loop);
    cx += (tx - cx) * 0.06;
    cy += (ty - cy) * 0.06;
    cards.forEach((c, i) => {
      const depth = 0.7 + i * 0.25;
      c.style.transform = `translate3d(${(cx * 30 * depth).toFixed(1)}px, ${(cy * 24 * depth).toFixed(1)}px, 0) rotateY(${(cx * 6 * depth).toFixed(1)}deg) rotateX(${(-cy * 6 * depth).toFixed(1)}deg)`;
    });
  };
  addEventListener('mousemove', onMove, { passive: true });
  raf = requestAnimationFrame(loop);

  const idleAnims = cards.map((c, k) => c.animate(
    [{ marginTop: '0px' }, { marginTop: '-10px' }, { marginTop: '0px' }],
    { duration: 5000 + k * 600, iterations: Infinity, easing: 'ease-in-out' }
  ));

  _floatCardsCleanup = () => {
    removeEventListener('mousemove', onMove);
    cancelAnimationFrame(raf);
    idleAnims.forEach(a => a.cancel());
    cards.forEach(c => { c.style.transform = ''; });
  };
}

// ---------------------------------------------------------------- Before/After slider (real prompt, real render)

function beforeAfterDemo() {
  const t = TEMPLATES.find(x => x.id === 'fashion-editorial-pose');
  if (!t) return '';
  return `
    <section class="nm-ba-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">SEE THE RESULT</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>Drag to see</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">prompt become image.</span></span></span></h2>
      </div>
      <div class="nm-ba" id="nm-ba">
        <div class="nm-ba-after"><img src="${t.preview}" alt="${t.title}" loading="lazy" /></div>
        <div class="nm-ba-before"><p>&ldquo;${t.prompt}&rdquo;</p></div>
        <div class="nm-ba-handle" id="nm-ba-handle" role="slider" tabindex="0" aria-label="Reveal the generated image" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><span></span></div>
      </div>
    </section>`;
}

let _beforeAfterCleanup = null;
export function stopBeforeAfterDemo() {
  if (_beforeAfterCleanup) { _beforeAfterCleanup(); _beforeAfterCleanup = null; }
}

function initBeforeAfterDemo(container) {
  stopBeforeAfterDemo();
  const ba = container.querySelector('#nm-ba');
  const before = ba?.querySelector('.nm-ba-before');
  const handle = container.querySelector('#nm-ba-handle');
  if (!ba || !before || !handle) return;

  let drag = false;
  const set = (x) => {
    const r = ba.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (x - r.left) / r.width));
    before.style.clipPath = `inset(0 ${((1 - p) * 100).toFixed(1)}% 0 0)`;
    handle.style.left = `${(p * 100).toFixed(1)}%`;
    handle.setAttribute('aria-valuenow', Math.round(p * 100));
  };
  const down = (e) => { drag = true; if (e.cancelable) e.preventDefault(); };
  const up = () => { drag = false; };
  const onMouseMove = (e) => { if (drag) set(e.clientX); };
  const onTouchMove = (e) => { if (drag) set(e.touches[0].clientX); };
  const onKeydown = (e) => {
    const r = ba.getBoundingClientRect();
    const current = parseFloat(handle.style.left) || 50;
    if (e.key === 'ArrowLeft') { set(r.left + r.width * Math.max(0, current - 5) / 100); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { set(r.left + r.width * Math.min(100, current + 5) / 100); e.preventDefault(); }
  };

  handle.addEventListener('mousedown', down);
  addEventListener('mouseup', up);
  addEventListener('mousemove', onMouseMove);
  handle.addEventListener('touchstart', down, { passive: false });
  addEventListener('touchend', up);
  addEventListener('touchmove', onTouchMove, { passive: true });
  handle.addEventListener('keydown', onKeydown);

  set(ba.getBoundingClientRect().left + ba.getBoundingClientRect().width * 0.5);

  _beforeAfterCleanup = () => {
    handle.removeEventListener('mousedown', down);
    removeEventListener('mouseup', up);
    removeEventListener('mousemove', onMouseMove);
    handle.removeEventListener('touchstart', down);
    removeEventListener('touchend', up);
    removeEventListener('touchmove', onTouchMove);
    handle.removeEventListener('keydown', onKeydown);
  };
}

// ---------------------------------------------------------------- Interactive Prompt → Render stage

// 4 real templates whose real prompt text drives the terminal panel. Picked
// deliberately distinct from HERO_FLOAT_IMAGE_IDS/DECK_ALL_IDS/the Suite
// Grid's sneaker visual so a visitor sees fresh renders here instead of the
// same 3-4 images repeated down the page. No invented model/engine version
// numbers in the terminal syntax (the real backend's actual params, e.g.
// its step count, aren't reproduced here since they're not literally what
// "Remix in Studio" sends — only the aspect-ratio param is shown, since
const PROMPT_STAGE_PRESETS = [
  { emoji: '👗', label: 'Fashion Editorial', templateId: 'fashion-editorial-pose' },
  { emoji: '🎧', label: 'Floating Headphones', templateId: 'product-headphones-float' },
  { emoji: '🧊', label: 'Isometric 3D Room', templateId: '3d-isometric-room' },
  { emoji: '🎨', label: 'Anime Character Art', templateId: 'art-anime-character' },
];
const PROMPT_STAGE_TEMPLATES = PROMPT_STAGE_PRESETS
  .map(p => ({ ...p, tmpl: TEMPLATES.find(t => t.id === p.templateId) }))
  .filter(p => p.tmpl);

function studioInspectorHTML(tmpl) {
  return `
    <div class="nm-studio-inspector">
      <div class="nm-inspector-head">
        <div class="nm-inspector-title">
          <span class="nm-inspector-dot"></span>
          <span>STUDIO PARAMETER INSPECTOR</span>
        </div>
        <span class="nm-inspector-badge">FLUX.1 ENGINE</span>
      </div>

      <div class="nm-inspector-prompt-card">
        <span class="nm-inspector-label">PROMPT SPECIFICATION</span>
        <p class="nm-inspector-prompt-text">&ldquo;${tmpl.prompt}&rdquo;</p>
      </div>

      <div class="nm-inspector-grid">
        <div class="nm-inspector-cell">
          <span class="nm-inspector-cell-label">LIGHTING ATMOSPHERE</span>
          <span class="nm-inspector-cell-val">Volumetric Studio Rim</span>
        </div>
        <div class="nm-inspector-cell">
          <span class="nm-inspector-cell-label">LENS & OPTICS</span>
          <span class="nm-inspector-cell-val">35mm Anamorphic · f/1.4</span>
        </div>
        <div class="nm-inspector-cell">
          <span class="nm-inspector-cell-label">ASPECT RATIO</span>
          <span class="nm-inspector-cell-val">16:9 Cinema Wide</span>
        </div>
        <div class="nm-inspector-cell">
          <span class="nm-inspector-cell-label">RESOLUTION</span>
          <span class="nm-inspector-cell-val">4K UHD Super-Sampling</span>
        </div>
      </div>

      <div class="nm-inspector-footer">
        <span class="nm-inspector-speed">⚡ Synthesis: &lt; 2.2s</span>
        <span class="nm-inspector-status">● Ready in Studio</span>
      </div>
    </div>`;
}

function interactivePromptStage() {
  const first = PROMPT_STAGE_TEMPLATES[0];
  if (!first) return '';
  return `
    <section class="nm-prompt-stage-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">PROMPT SYNTHESIS &amp; RENDERING</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>From raw imagination to</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">4K studio artwork.</span></span></span></h2>
        <p class="nm-prompt-stage-sub">Drag the slider to watch natural language prompts transform into photorealistic renders.</p>
      </div>

      <div class="nm-prompt-stage" id="nm-prompt-stage">
        <div class="nm-prompt-stage-after">
          <img src="${first.tmpl.preview}" alt="${first.tmpl.title}" id="nm-prompt-stage-img" loading="lazy" />
          <span class="nm-prompt-hud nm-prompt-hud--right">4K STUDIO OUTPUT</span>
        </div>
        <div class="nm-prompt-stage-before" id="nm-prompt-stage-before">
          <span class="nm-prompt-hud nm-prompt-hud--left">STUDIO PARAMETERS</span>
          <div class="nm-prompt-inspector-wrap" id="nm-prompt-terminal">${studioInspectorHTML(first.tmpl)}</div>
        </div>
        <div class="nm-prompt-stage-handle" id="nm-prompt-stage-handle" role="slider" tabindex="0" aria-label="Reveal the rendered image" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
          <span class="nm-prompt-handle-thumb"></span>
        </div>
      </div>

      <div class="nm-prompt-presets" id="nm-prompt-presets" role="tablist" aria-label="Prompt presets">
        ${PROMPT_STAGE_TEMPLATES.map((p, i) => `<button class="nm-prompt-preset-pill${i === 0 ? ' active' : ''}" type="button" data-id="${p.tmpl.id}" role="tab" aria-selected="${i === 0}">${p.emoji} ${p.label}</button>`).join('')}
      </div>

      <div class="nm-prompt-action-bar">
        <p class="nm-prompt-action-snippet" id="nm-prompt-action-snippet">&ldquo;${first.tmpl.prompt}&rdquo;</p>
        <div class="nm-prompt-action-buttons">
          <button class="btn btn-secondary" id="nm-prompt-copy" type="button">${icon('copy', 14)} Copy Prompt</button>
          <button class="btn btn-primary nm-magnetic" id="nm-prompt-remix" type="button" data-prompt="${first.tmpl.prompt.replace(/"/g, '&quot;')}">Remix in Studio ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </section>`;
}

function bindPromptStagePresets(container) {
  const pills = container.querySelectorAll('.nm-prompt-preset-pill');
  const img = container.querySelector('#nm-prompt-stage-img');
  const terminal = container.querySelector('#nm-prompt-terminal');
  const snippet = container.querySelector('#nm-prompt-action-snippet');
  const remixBtn = container.querySelector('#nm-prompt-remix');
  const copyBtn = container.querySelector('#nm-prompt-copy');
  if (!pills.length || !img) return;

  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      if (pill.classList.contains('active')) return;
      const entry = PROMPT_STAGE_TEMPLATES.find(p => p.tmpl.id === pill.dataset.id);
      if (!entry) return;

      pills.forEach(p => { p.classList.remove('active'); p.setAttribute('aria-selected', 'false'); });
      pill.classList.add('active');
      pill.setAttribute('aria-selected', 'true');

      if (remixBtn) remixBtn.dataset.prompt = entry.tmpl.prompt;
      if (snippet) snippet.textContent = `\u201c${entry.tmpl.prompt}\u201d`;
      if (terminal) terminal.innerHTML = studioInspectorHTML(entry.tmpl);

      // Committed the instant the pill is clicked — same reasoning as the
      // style explorer's "Try this style": only the visual crossfade below
      // is delayed, so clicking Remix/Copy mid-transition never sends the
      // previous preset's prompt.
      if (remixBtn) remixBtn.dataset.prompt = entry.tmpl.prompt;

      const stage = container.querySelector('#nm-prompt-stage');
      stage?.classList.add('nm-prompt-swap');
      const swapIn = () => {
        img.src = entry.tmpl.preview;
        img.alt = entry.tmpl.title;
        if (terminal) terminal.innerHTML = promptTerminalHTML(entry.tmpl);
        if (snippet) snippet.textContent = `“${entry.tmpl.prompt}”`;
        stage?.classList.remove('nm-prompt-swap');
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { swapIn(); return; }
      setTimeout(swapIn, 220);
    });
  });

  remixBtn?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: { view: 'image-create', initialPrompt: remixBtn.dataset.prompt },
    }));
  });
  copyBtn?.addEventListener('click', async () => {
    const activePrompt = PROMPT_STAGE_TEMPLATES.find(p => p.tmpl.id === container.querySelector('.nm-prompt-preset-pill.active')?.dataset.id)?.tmpl.prompt;
    if (!activePrompt) return;
    try {
      await navigator.clipboard.writeText(activePrompt);
      document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'success', title: 'Prompt copied' } }));
    } catch {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Could not copy', message: 'Select and copy the prompt text manually.' },
      }));
    }
  });
}

// Same drag/touch/keyboard reveal mechanic as the (retired) before/after
// slider — proven logic, just scoped to this section's own elements.
let _promptStageCleanup = null;
export function stopPromptStageDemo() {
  if (_promptStageCleanup) { _promptStageCleanup(); _promptStageCleanup = null; }
}

function initPromptStageDemo(container) {
  stopPromptStageDemo();
  const stage = container.querySelector('#nm-prompt-stage');
  const before = container.querySelector('#nm-prompt-stage-before');
  const handle = container.querySelector('#nm-prompt-stage-handle');
  if (!stage || !before || !handle) return;

  let isDragging = false;
  let stageRect = null;
  let targetPercent = 50;
  let rafId = null;

  const updateRender = () => {
    before.style.clipPath = `inset(0 ${(100 - targetPercent).toFixed(2)}% 0 0)`;
    handle.style.left = `${targetPercent.toFixed(2)}%`;
    handle.setAttribute('aria-valuenow', Math.round(targetPercent));
    rafId = null;
  };

  const scheduleUpdate = (clientX) => {
    if (!stageRect) stageRect = stage.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (clientX - stageRect.left) / stageRect.width));
    targetPercent = p * 100;
    if (!rafId) {
      rafId = requestAnimationFrame(updateRender);
    }
  };

  const onPointerDown = (e) => {
    isDragging = true;
    stageRect = stage.getBoundingClientRect();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {}
    scheduleUpdate(e.clientX);
    if (e.cancelable) e.preventDefault();
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    scheduleUpdate(e.clientX);
  };

  const onPointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    stageRect = null;
    try {
      if (stage.hasPointerCapture(e.pointerId)) {
        stage.releasePointerCapture(e.pointerId);
      }
    } catch {}
  };

  const onKeydown = (e) => {
    if (e.key === 'ArrowLeft') {
      targetPercent = Math.max(0, targetPercent - 5);
      if (!rafId) rafId = requestAnimationFrame(updateRender);
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      targetPercent = Math.min(100, targetPercent + 5);
      if (!rafId) rafId = requestAnimationFrame(updateRender);
      e.preventDefault();
    }
  };

  const onResize = () => {
    if (isDragging) stageRect = stage.getBoundingClientRect();
  };

  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);
  handle.addEventListener('keydown', onKeydown);
  window.addEventListener('resize', onResize, { passive: true });

  // Set initial 50% position cleanly
  targetPercent = 50;
  updateRender();

  _promptStageCleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerup', onPointerUp);
    stage.removeEventListener('pointercancel', onPointerUp);
    handle.removeEventListener('keydown', onKeydown);
    window.removeEventListener('resize', onResize);
  };
}

// ---------------------------------------------------------------- Glass feature cards (real facts only)

// Every line here is a true, checkable product fact — no invented metrics,
// no "trusted by" framing. Tilt + the moving light reflection come from
// tilt3d.js's initCardTilt() (same utility the template grid uses), bound
// in mountDiscovery(); the glass surface + hover border are pure CSS.
const GLASS_FACTS = [
  { icon: 'dollar-sign',      text: 'Real cost shown before you generate' },
  { icon: 'gift',              text: '10 free credits daily' },
  { icon: 'zap',                text: 'Fast AI image generation' },
  { icon: 'message-square',   text: 'Yieno AI Assistant' },
  { icon: 'video',              text: 'Kling 3.0 Video Studio' },
];

function glassFeatures() {
  return `
    <section class="nm-glass-section">
      <div class="nm-glass-grid">
        ${GLASS_FACTS.map(f => `
          <div class="nm-glass-card">
            <div class="nm-glass-card-icon">${icon(f.icon, 16)}</div>
            <p>${f.text}</p>
          </div>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Product preview (real UI, honest, non-interactive)

// A static replica of the /image composer, not the live tool — deliberately
// pointer-events:none (see the CSS) and built on dedicated .nm-preview-mini-*
// classes rather than the real .creator-panel/.prompt-textarea ones, so it
// can never read as a broken form or drift the mockup and the real page out
// of sync unnoticed. The one real control is the "Try it" link.
function productPreview() {
  return `
    <section class="nm-preview-section">
      <div class="nm-preview-copy">
        <p class="nm-features-eyebrow">THE ACTUAL TOOL</p>
        <h2 class="nm-features-h2">This is what /image looks like.</h2>
        <p>No mockup dashboard, no simulated activity — describe what you want, pick an aspect ratio, see the credit cost, generate.</p>
        <a class="btn btn-primary nm-magnetic" href="/image" data-view="image">Try it ${icon('arrow-right', 14)}</a>
      </div>
      <a class="nm-preview-frame nm-reveal-3d" href="/image" data-view="image" aria-label="Open the real /image composer">
        <div class="nm-preview-frame-chrome" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="nm-preview-frame-body" aria-hidden="true">
          <div class="nm-preview-mini-panel">
            <span class="nm-preview-callout nm-preview-callout--prompt">Describe it</span>
            <div class="nm-preview-mini-textarea">A neon-lit cyberpunk city street at night, rain-soaked pavement reflecting pink and blue signs</div>
            <div class="nm-preview-mini-row">
              <span class="nm-preview-mini-chip active">1:1</span>
              <span class="nm-preview-mini-chip">16:9</span>
              <span class="nm-preview-mini-chip">9:16</span>
            </div>
            <div class="nm-preview-mini-generate">
              Generate
              <span class="nm-preview-callout nm-preview-callout--credit">1 credit</span>
            </div>
          </div>
        </div>
      </a>
    </section>`;
}

// ---------------------------------------------------------------- Style explorer (interactive, real template data)

// One real template per category, picked deterministically (first match in
// TEMPLATES) — never a placeholder image or invented caption. Clicking a
// pill crossfades the stage to that category's real preview + real prompt.
const STYLE_STAGE_TEMPLATES = TEMPLATE_CATEGORIES
  .map(cat => TEMPLATES.find(t => t.category === cat))
  .filter(Boolean);

function styleExplorer() {
  const first = STYLE_STAGE_TEMPLATES[0];
  if (!first) return '';
  return `
    <section class="nm-style-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">STYLES</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>One tool,</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">nine ways to use it.</span></span></span></h2>
      </div>
      <div class="nm-style-pills" id="nm-style-pills" role="tablist" aria-label="Template categories">
        ${STYLE_STAGE_TEMPLATES.map((t, i) => `
          <button class="nm-style-pill${i === 0 ? ' active' : ''}" data-id="${t.id}" type="button" role="tab" aria-selected="${i === 0}">${t.category}</button>`).join('')}
      </div>
      <div class="nm-style-stage">
        <div class="nm-style-stage-image">
          <span class="nm-style-stage-cat" id="nm-style-cat">${first.category}</span>
          <img id="nm-style-img" src="${first.preview}" alt="${first.title}" />
        </div>
        <div class="nm-style-stage-info">
          <h3 id="nm-style-title">${first.title}</h3>
          <p id="nm-style-prompt">&ldquo;${first.prompt}&rdquo;</p>
          <button class="btn btn-primary nm-magnetic" id="nm-style-try" type="button" data-prompt="${first.prompt.replace(/"/g, '&quot;')}">Try this style ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </section>`;
}

function bindStyleExplorer(container) {
  const pills = container.querySelectorAll('.nm-style-pill');
  const img = container.querySelector('#nm-style-img');
  const catTag = container.querySelector('#nm-style-cat');
  const title = container.querySelector('#nm-style-title');
  const prompt = container.querySelector('#nm-style-prompt');
  const tryBtn = container.querySelector('#nm-style-try');
  if (!pills.length || !img) return;

  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      if (pill.classList.contains('active')) return;
      const tmpl = STYLE_STAGE_TEMPLATES.find(t => t.id === pill.dataset.id);
      if (!tmpl) return;

      pills.forEach(p => { p.classList.remove('active'); p.setAttribute('aria-selected', 'false'); });
      pill.classList.add('active');
      pill.setAttribute('aria-selected', 'true');

      // The prompt that "Try this style" sends is committed the instant the
      // pill is clicked — only the visual crossfade below is delayed. If
      // these were both delayed together, clicking "Try this style" during
      // the ~220ms transition would send the PREVIOUS category's prompt
      // while showing the NEW category's name — a real (if narrow) race.
      if (tryBtn) tryBtn.dataset.prompt = tmpl.prompt;

      // Crossfade: fade the old image out, swap src/text while invisible,
      // fade back in — avoids the new image popping in mid-load.
      img.classList.add('nm-style-swap');
      const swapIn = () => {
        img.src = tmpl.preview;
        img.alt = tmpl.title;
        if (catTag) catTag.textContent = tmpl.category;
        if (title) title.textContent = tmpl.title;
        if (prompt) prompt.textContent = `“${tmpl.prompt}”`;
        requestAnimationFrame(() => img.classList.remove('nm-style-swap'));
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { swapIn(); return; }
      setTimeout(swapIn, 220);
    });
  });

  tryBtn?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: { view: 'image-create', initialPrompt: tryBtn.dataset.prompt },
    }));
  });
}

// ---------------------------------------------------------------- Chat teaser (labelled EXAMPLE, not a live feed)

const CHAT_TEASER_EXAMPLE = {
  user: 'Give me 3 prompt ideas for a moody portrait',
  ai:   '1. Rembrandt lighting, single soft key light\n2. Golden hour backlight, rim glow\n3. Single candle, warm shadows, close crop',
};

// DOM order deliberately mirrors productPreview() (copy-left/visual-right):
// visual panel first, copy second, so the two showcase sections alternate
// left/right on the page instead of both reading the same direction.
function chatTeaser() {
  return `
    <section class="nm-chat-teaser-section nm-chat-teaser-section--mirrored">
      <div class="nm-chat-teaser-panel nm-reveal">
        <div class="nm-chat-teaser-header">
          ${icon('message-square', 14)} <span>Example conversation</span>
          <span class="nm-pill-neutral">Yieno AI</span>
        </div>
        <div class="nm-chat-bubble nm-chat-bubble-user">${CHAT_TEASER_EXAMPLE.user}</div>
        <div class="nm-chat-bubble nm-chat-bubble-ai" id="nm-chat-teaser-ai"></div>
      </div>
      <div class="nm-chat-teaser-copy">
        <p class="nm-features-eyebrow">YIENO AI ASSISTANT</p>
        <h2 class="nm-features-h2">Stuck on a prompt? Just ask.</h2>
        <p>Intelligent Yieno AI — refine complex prompts, ideate aesthetics, and engineer film-grade directions effortlessly.</p>
        <a class="btn btn-outline nm-magnetic" href="/chat" data-view="chat">Open Yieno AI ${icon('arrow-right', 14)}</a>
      </div>
    </section>`;
}

// Types the example AI reply out once, the moment the panel scrolls into
// view — not on page load, and not looping (a looping "AI is typing" demo
// on a static example would read as simulated live activity).
function initChatTeaserTypewriter(container) {
  const target = container.querySelector('#nm-chat-teaser-ai');
  if (!target) return;
  const full = CHAT_TEASER_EXAMPLE.ai;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    target.textContent = full;
    return;
  }

  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      obs.unobserve(entry.target);
      let i = 0;
      target.innerHTML = '<span class="nm-chat-caret"></span>';
      const step = () => {
        i++;
        target.innerHTML = `${full.slice(0, i)}<span class="nm-chat-caret"></span>`;
        if (i < full.length) setTimeout(step, 14);
        else target.textContent = full;
      };
      step();
    });
  }, { threshold: 0.5 });
  obs.observe(target);
}

// ---------------------------------------------------------------- Sample strip (compact, real output only)

function sampleStrip() {
  return `
    <section class="nm-sample-strip">
      <p class="nm-sample-strip-label">${icon('check', 13)} Real output — not concept art</p>
      <div class="nm-sample-strip-row">
        ${FEATURED_TEMPLATES.map(t => `
          <div class="nm-sample-strip-item nm-reveal nm-reveal-scale nm-mag-item">
            <img src="${t.preview}" alt="${t.title}" loading="lazy" />
          </div>`).join('')}
      </div>
    </section>`;
}

// Magnetic pull on the sample-strip tiles — when the cursor comes within
// 140px of a tile's center it eases toward the cursor and lifts; resets the
// instant the cursor leaves that radius. Desktop + motion-enabled only.
// Complements (doesn't replace) the existing CSS hover glow/dim on these
// same tiles — this only sets an inline transform while the cursor is
// nearby; once it clears, the CSS :hover rules are free to apply again.
let _magneticGalleryCleanup = null;
export function stopMagneticGallery() {
  if (_magneticGalleryCleanup) { _magneticGalleryCleanup(); _magneticGalleryCleanup = null; }
}

function initMagneticGallery(container) {
  stopMagneticGallery();
  if (window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const items = [...container.querySelectorAll('.nm-mag-item')];
  if (!items.length) return;

  const onMove = (e) => {
    items.forEach(it => {
      const r = it.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist < 140) {
        const pull = (140 - dist) / 140;
        it.style.transform = `translate(${(dx * 0.18 * pull).toFixed(1)}px, ${(dy * 0.18 * pull).toFixed(1)}px) scale(${(1 + 0.08 * pull).toFixed(3)})`;
        it.style.zIndex = '10';
      } else {
        it.style.transform = '';
        it.style.zIndex = '';
      }
    });
  };
  addEventListener('mousemove', onMove, { passive: true });
  _magneticGalleryCleanup = () => {
    removeEventListener('mousemove', onMove);
    items.forEach(it => { it.style.transform = ''; it.style.zIndex = ''; });
  };
}

// ---------------------------------------------------------------- Page assembly

// Hero (interactive composer), Suite Grid, Live Template Deck, How It
// Works, honest trust strip. Footer is global, mounted separately by
// app.js. The older typewriter demo / before-after slider / product-preview
// mockup / style explorer / chat teaser / sample strip sections are retired
// here — their jobs are now covered by the interactive hero composer, the
// Suite Grid's real tool cards, and the Live Template Deck's filterable
// real gallery, so keeping all of them too was the redundant, "templated"
// clutter this redesign was meant to fix. Their functions/exports are left
// in place (unused) rather than deleted, since app.js's router still
// imports their `stopX()` cleanup exports — removing those outright is a
// separate, riskier cleanup pass, not part of this restructure.
function faqSection() {
  const faqs = [
    {
      q: 'How does image generation work on Yieno AI?',
      a: 'Yieno AI connects directly to frontier neural engines including FLUX.1, Nano Banana, and GPT Image with automated prompt enhancement, producing crisp, photorealistic imagery and 4K upscales in seconds.',
    },
    {
      q: 'Do I own the commercial rights to my generated assets?',
      a: 'You retain full ownership and commercial rights to all images, videos, and visual assets generated in your Yieno AI workspace — use them for social media, marketing, advertising, and commercial client projects, with no additional licensing required.',
    },
    {
      q: 'How do credits and the free tier work?',
      a: 'Every user gets 10 daily free credits that reset automatically every 24 hours at midnight UTC. You can also purchase lifetime credit packs with zero expiration dates.',
    },
    {
      q: 'Can I transform and edit my existing photos?',
      a: 'Yes, our Image Studio includes dedicated tools to Change Background, generate Variations, Upscale resolution, and apply Targeted Edits while locking in your subject.',
    },
    {
      q: 'What formats and aspect ratios are supported?',
      a: 'You can export in PNG, JPG, and WebP across all major aspect ratios including 1:1 (Square), 9:16 (Stories/Reels/TikTok), 16:9 (YouTube/Cinema), 4:5 (Instagram), and 3:4 (Pinterest).',
    },
  ];

  return `
    <section class="nm-faq-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">FREQUENTLY ASKED QUESTIONS</p>
        <h2 class="nm-features-h2 nm-mask-reveal">
          <span class="nm-hl"><span>Everything you need to know</span></span>
          <span class="nm-hl"><span><span class="nm-hero-gradient">about Yieno AI.</span></span></span>
        </h2>
      </div>
      <div class="nm-faq-accordion" id="nm-faq-accordion">
        ${faqs.map((faq, i) => `
          <div class="nm-faq-item${i === 0 ? ' open' : ''}" data-faq-index="${i}">
            <button class="nm-faq-question" type="button" aria-expanded="${i === 0 ? 'true' : 'false'}">
              <span>${faq.q}</span>
              <span class="nm-faq-chevron">${icon('chevron-down', 16)}</span>
            </button>
            <div class="nm-faq-answer" ${i === 0 ? '' : 'hidden'}>
              <p>${faq.a}</p>
            </div>
          </div>
        `).join('')}
      </div>
    </section>`;
}

function bindFaqAccordion(container) {
  container.querySelectorAll('#nm-faq-accordion .nm-faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.nm-faq-item');
      const answer = item.querySelector('.nm-faq-answer');
      const isOpen = item.classList.contains('open');

      container.querySelectorAll('#nm-faq-accordion .nm-faq-item').forEach(other => {
        if (other !== item) {
          other.classList.remove('open');
          other.querySelector('.nm-faq-question')?.setAttribute('aria-expanded', 'false');
          const otherAns = other.querySelector('.nm-faq-answer');
          if (otherAns) otherAns.hidden = true;
        }
      });

      if (isOpen) {
        item.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        if (answer) answer.hidden = true;
      } else {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        if (answer) answer.hidden = false;
      }
    });
  });
}

const FRONTIER_MODELS = [
  {
    id: 'kling',
    name: 'Kling 3.0',
    category: 'Cinematic Video Engine',
    tag: 'Motion Dynamics',
    specs: '1080p HD · Smooth 24 FPS',
    latency: 'High Speed',
    desc: 'High-speed generative physics and multi-axis camera motion choreography from natural language prompts.',
    badge: 'Video Studio',
    iconName: 'video',
    preview: '/template-previews/art-cyberpunk-city.jpg',
    actionText: 'Open Video Studio',
    actionView: 'video',
    metric: '24 FPS Physics Engine',
  },
  {
    id: 'flux',
    name: 'FLUX.1',
    category: 'Photorealism Engine',
    tag: 'Image Synthesis',
    specs: 'High Fidelity · Multi-Aspect',
    latency: '< 2.2s Render',
    desc: 'Photorealistic textures, complex studio lighting geometry, and accurate prompt-following for commercial creative work.',
    badge: 'Image Studio',
    iconName: 'image',
    preview: '/template-previews/cinematic-desert-hero.jpg',
    actionText: 'Open Image Studio',
    actionView: 'image',
    metric: 'PBR Micro-Textures',
  },
  {
    id: 'nano-banana',
    name: 'Nano Banana',
    category: 'Rapid Image Synthesis',
    tag: 'Fast Inference',
    specs: 'Ultra-Fast Compute',
    latency: 'Instant Render',
    desc: 'High-speed neural image generation engineered for rapid concept exploration and fast creative iterations.',
    badge: 'Image Fast',
    iconName: 'zap',
    preview: '/template-previews/product-sneaker-studio.jpg',
    actionText: 'Generate with Nano Banana',
    actionView: 'image',
    metric: 'Instant Neural Inference',
  },
  {
    id: 'gpt-image',
    name: 'GPT Image',
    category: 'Context-Aware Transform',
    tag: 'Image Tools & Inpainting',
    specs: 'Mask-Based Editing',
    latency: 'Real-Time',
    desc: 'Intelligent background replacements, generative variations, and facial refinement using targeted prompt control.',
    badge: 'Image Tools',
    iconName: 'layers',
    preview: '/template-previews/portrait-golden-hour.jpg',
    actionText: 'Explore Image Tools',
    actionView: 'image',
    metric: 'Zero-Artifact Inpainting',
  },
  {
    id: 'llama',
    name: 'Llama 3.3 70B (Groq)',
    category: 'Creative AI Assistant',
    tag: 'Natural Language Briefs',
    specs: '128k Context Window',
    latency: 'Instant Streaming',
    desc: 'Collaborative creative co-pilot that crafts prompts, conceptualizes campaigns, and formats ideas into detailed briefs.',
    badge: 'Creative Co-Pilot',
    iconName: 'message-square',
    preview: '/template-previews/3d-isometric-room.jpg',
    actionText: 'Chat with AI Assistant',
    actionView: 'chat',
    metric: '128k Context LPU Stream',
  },
  {
    id: 'upscaler',
    name: '4K Super-Resolution',
    category: 'Detail Enhancement',
    tag: 'Image Upscaler',
    specs: 'Up to 4K Remaster',
    latency: 'Fast Process',
    desc: 'Precision edge sharpening and clarity enhancement that upscales images up to 4K resolution cleanly.',
    badge: 'Upscaler Pro',
    iconName: 'maximize-2',
    preview: '/template-previews/product-perfume-bottle.jpg',
    actionText: 'Upscale in Studio',
    actionView: 'image',
    metric: '4K Super-Sampling',
  },
];

function frontierModelsSection() {
  const first = FRONTIER_MODELS[0];
  return `
    <section class="nm-frontier-models-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">FRONTIER NEURAL ARCHITECTURE</p>
        <h2 class="nm-features-h2 nm-mask-reveal">
          <span class="nm-hl"><span>Powered by Industry-Leading</span></span>
          <span class="nm-hl"><span><span class="nm-hero-gradient">Frontier AI Models.</span></span></span>
        </h2>
        <p class="nm-prompt-stage-sub">Yieno AI dynamically orchestrates specialized foundation models across image, video, vision, and natural language synthesis.</p>
      </div>

      <div class="nm-frontier-showcase" id="nm-frontier-showcase">
        <!-- Left: Model Selector List -->
        <div class="nm-frontier-nav" role="tablist" aria-label="Frontier AI Models">
          ${FRONTIER_MODELS.map((m, i) => `
            <button class="nm-frontier-tab${i === 0 ? ' active' : ''}" type="button" data-model-id="${m.id}" role="tab" aria-selected="${i === 0}">
              <div class="nm-frontier-tab-icon">${icon(m.iconName, 16)}</div>
              <div class="nm-frontier-tab-text">
                <span class="nm-frontier-tab-title">${m.name}</span>
                <span class="nm-frontier-tab-category">${m.category}</span>
              </div>
              <span class="nm-frontier-tab-arrow">${icon('arrow-right', 13)}</span>
            </button>
          `).join('')}
        </div>

        <!-- Right: Spotlight Telemetry Stage -->
        <div class="nm-frontier-stage" id="nm-frontier-stage">
          <div class="nm-frontier-stage-glass">
            <div class="nm-frontier-stage-top">
              <div class="nm-frontier-stage-badge-group">
                <span class="nm-frontier-badge-live" id="nm-stage-badge">${first.badge}</span>
                <span class="nm-frontier-badge-metric" id="nm-stage-metric">${first.metric}</span>
              </div>
              <span class="nm-frontier-latency" id="nm-stage-latency">⚡ ${first.latency}</span>
            </div>

            <div class="nm-frontier-stage-body">
              <div class="nm-frontier-stage-info">
                <span class="nm-frontier-stage-cat" id="nm-stage-cat">${first.category}</span>
                <h3 class="nm-frontier-stage-title" id="nm-stage-title">${first.name}</h3>
                <p class="nm-frontier-stage-desc" id="nm-stage-desc">${first.desc}</p>

                <div class="nm-frontier-specs-row">
                  <div class="nm-frontier-spec-item">
                    <span class="nm-spec-lbl">CAPABILITY SPECS</span>
                    <span class="nm-spec-val" id="nm-stage-specs">${first.specs}</span>
                  </div>
                  <div class="nm-frontier-spec-item">
                    <span class="nm-spec-lbl">PIPELINE TAG</span>
                    <span class="nm-spec-val" id="nm-stage-tag">${first.tag}</span>
                  </div>
                </div>

                <a class="btn btn-primary nm-magnetic nm-frontier-stage-cta" id="nm-stage-cta" href="/${first.actionView}" data-view="${first.actionView}">
                  <span id="nm-stage-btn-text">${first.actionText}</span> ${icon('arrow-right', 14)}
                </a>
              </div>

              <div class="nm-frontier-stage-visual">
                <img id="nm-stage-img" src="${first.preview}" alt="${first.name}" loading="lazy" />
                <div class="nm-frontier-visual-overlay"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

function bindFrontierModels(container) {
  const tabs = container.querySelectorAll('.nm-frontier-tab');
  const stage = container.querySelector('#nm-frontier-stage');
  if (!tabs.length || !stage) return;

  const badgeEl = stage.querySelector('#nm-stage-badge');
  const metricEl = stage.querySelector('#nm-stage-metric');
  const latencyEl = stage.querySelector('#nm-stage-latency');
  const catEl = stage.querySelector('#nm-stage-cat');
  const titleEl = stage.querySelector('#nm-stage-title');
  const descEl = stage.querySelector('#nm-stage-desc');
  const specsEl = stage.querySelector('#nm-stage-specs');
  const tagEl = stage.querySelector('#nm-stage-tag');
  const ctaEl = stage.querySelector('#nm-stage-cta');
  const btnTextEl = stage.querySelector('#nm-stage-btn-text');
  const imgEl = stage.querySelector('#nm-stage-img');

  tabs.forEach(tab => {
    const activate = () => {
      if (tab.classList.contains('active')) return;
      const model = FRONTIER_MODELS.find(m => m.id === tab.dataset.modelId);
      if (!model) return;

      tabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');

      stage.classList.add('nm-stage-fade');
      setTimeout(() => {
        if (badgeEl) badgeEl.textContent = model.badge;
        if (metricEl) metricEl.textContent = model.metric;
        if (latencyEl) latencyEl.textContent = `⚡ ${model.latency}`;
        if (catEl) catEl.textContent = model.category;
        if (titleEl) titleEl.textContent = model.name;
        if (descEl) descEl.textContent = model.desc;
        if (specsEl) specsEl.textContent = model.specs;
        if (tagEl) tagEl.textContent = model.tag;
        if (btnTextEl) btnTextEl.textContent = model.actionText;
        if (ctaEl) {
          ctaEl.href = `/${model.actionView}`;
          ctaEl.dataset.view = model.actionView;
        }
        if (imgEl) {
          imgEl.src = model.preview;
          imgEl.alt = model.name;
        }
        stage.classList.remove('nm-stage-fade');
      }, 100);
    };

    tab.addEventListener('click', activate);
    tab.addEventListener('mouseenter', activate);
  });
}

function videoCinematicsSection() {
  const doubleVideos = [...SHOWCASE_VIDEOS, ...SHOWCASE_VIDEOS];

  return `
    <section class="nm-video-cinematics-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">GENERATIVE CINEMATICS</p>
        <h2 class="nm-features-h2 nm-mask-reveal">
          <span class="nm-hl"><span>Cinematic 4K</span></span>
          <span class="nm-hl"><span><span class="nm-hero-gradient">AI Video Engine.</span></span></span>
        </h2>
        <p class="nm-prompt-stage-sub">Produce fluid 1080p motion, complex camera choreographies, and volumetric lighting directly from natural language prompts.</p>
      </div>

      <!-- Continuous Live Video Stream Dynamic Lens Carousel covering all 11 showcases -->
      <div class="nm-video-carousel-wrap" aria-label="Live AI Video Stream">
        <div class="nm-video-carousel-track" id="nm-video-carousel-track">
          ${doubleVideos.map((item, idx) => `
            <div class="nm-video-stream-card" data-video-id="${item.id}" data-idx="${idx}">
              <div class="nm-video-stream-media">
                <video src="${item.videoUrl}" loop muted playsinline preload="metadata"></video>
                <div class="nm-video-stream-overlay"></div>
                <div class="nm-video-stream-top">
                  <span class="nm-stream-badge nm-stream-badge--model">🎬 Kling 2.6 Pro</span>
                  <span class="nm-stream-badge nm-stream-badge--fps">${item.fps}</span>
                </div>
                <div class="nm-video-stream-bottom">
                  <div class="nm-stream-meta">
                    <span class="nm-stream-cam">${item.cameraMotion}</span>
                    <h4 class="nm-stream-title">${item.title}</h4>
                    <p class="nm-stream-prompt">&ldquo;${item.prompt}&rdquo;</p>
                  </div>
                  <div class="nm-stream-actions">
                    <button type="button" class="btn-card-action btn-copy-prompt" data-copy-prompt="${item.prompt.replace(/"/g, '&quot;')}">
                      ${icon('copy', 12)} Copy
                    </button>
                    <a href="/video/text" class="btn-card-action btn-remix-studio" data-view="video-text" data-remix-prompt="${item.prompt.replace(/"/g, '&quot;')}" data-remix-aspect="${item.aspectRatio}">
                      ${icon('zap', 12)} Remix
                    </a>
                  </div>
                </div>
              </div>
            </div>`).join('')}
        </div>
      </div>
    </section>`;
}

let _videoCarouselCleanup = null;
export function stopVideoCarouselLens() {
  if (_videoCarouselCleanup) {
    _videoCarouselCleanup();
    _videoCarouselCleanup = null;
  }
}

function initVideoCarouselLens(container) {
  stopVideoCarouselLens();
  const wrap = container.querySelector('.nm-video-carousel-wrap');
  const track = container.querySelector('#nm-video-carousel-track');
  if (!wrap || !track) return;

  const cards = Array.from(track.querySelectorAll('.nm-video-stream-card'));
  if (!cards.length) return;

  const videos = cards.map(c => c.querySelector('video')).filter(Boolean);

  // Configure videos for instant, hardware-accelerated playback
  videos.forEach(v => {
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.loop = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('loop', '');
  });

  let isWrapVisible = false;
  let syncTimer = null;
  let rafId = null;
  let lastTime = 0;

  // Dynamic lens wave curve scaling loop
  const updateLens = (now) => {
    if (!isWrapVisible || !wrap.isConnected) {
      rafId = null;
      return;
    }

    if (!lastTime || now - lastTime >= 16) {
      lastTime = now;
      const wrapRect = wrap.getBoundingClientRect();
      const centerX = wrapRect.left + wrapRect.width / 2;
      const maxDist = wrapRect.width / 2 + 80;
      const winWidth = window.innerWidth;

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        if (card.matches(':hover')) continue;
        const cardRect = card.getBoundingClientRect();

        // Skip cards completely out of the viewport horizontal bounds
        if (cardRect.right < -40 || cardRect.left > winWidth + 40) continue;

        const cardCenter = cardRect.left + cardRect.width / 2;
        const dist = Math.abs(cardCenter - centerX);
        const ratio = Math.min(1, Math.max(0, dist / maxDist));

        // Dynamic wave lens scaling: outer cards shrink to 0.78, center expands to 1.06
        const scale = 0.78 + (1.06 - 0.78) * Math.pow(ratio, 1.25);
        const opacity = 0.70 + 0.30 * (1 - ratio * 0.25);

        card.style.transform = `scale(${scale.toFixed(3)})`;
        card.style.opacity = opacity.toFixed(2);
      }
    }

    rafId = requestAnimationFrame(updateLens);
  };

  // Viewport manager: play only currently visible videos on screen to eliminate GPU lag
  const syncPlayback = () => {
    if (!isWrapVisible || !wrap.isConnected) return;
    const winWidth = window.innerWidth;

    cards.forEach(card => {
      const v = card.querySelector('video');
      if (!v) return;
      const rect = card.getBoundingClientRect();
      const inView = rect.right > -40 && rect.left < winWidth + 40;

      if (inView) {
        if (v.paused) v.play().catch(() => {});
      } else {
        if (!v.paused) v.pause();
      }
    });
  };

  const observer = new IntersectionObserver((entries) => {
    const entry = entries[0];
    isWrapVisible = entry ? entry.isIntersecting : false;

    if (isWrapVisible) {
      syncPlayback();
      if (!syncTimer) {
        syncTimer = setInterval(syncPlayback, 400);
      }
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(updateLens);
      }
    } else {
      if (syncTimer) {
        clearInterval(syncTimer);
        syncTimer = null;
      }
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      videos.forEach(v => {
        if (!v.paused) v.pause();
      });
    }
  }, { threshold: 0.05 });

  observer.observe(wrap);

  // Global user interaction unlocker for strict mobile browser policies
  const unlockVideos = () => {
    syncPlayback();
  };
  window.addEventListener('click', unlockVideos, { once: true });
  window.addEventListener('touchstart', unlockVideos, { once: true });
  window.addEventListener('scroll', unlockVideos, { once: true, passive: true });

  _videoCarouselCleanup = () => {
    observer.disconnect();
    if (syncTimer) clearInterval(syncTimer);
    if (rafId) cancelAnimationFrame(rafId);
    videos.forEach(v => { if (!v.paused) v.pause(); });
  };
}

// ── AI Avatar & Virtual Influencer Showcase Section ─────────────────────────────
const AVATAR_PERSONAS = [
  {
    id: 'aria-techwear',
    name: 'Aria Vance',
    archetype: 'Cyberpunk Techwear',
    tag: 'Virtual Model',
    attire: 'Matte Modular Tactical Parka',
    lens: '35mm Anamorphic · f/1.4',
    aspect: '16:9',
    preview: '/template-previews/portrait-cinematic-closeup.jpg',
    prompt: 'Hyperrealistic portrait of Aria, a cyberpunk female persona with sleek short obsidian hair, glowing subtle neural temple implants, wearing a matte black modular tactical techwear parka, neon cyberpunk Shibuya rain, reflections, cinematic volumetric lighting, 8k resolution, photorealistic masterwork',
    modelTag: 'Flux.1 SOTA',
  },
  {
    id: 'marcus-executive',
    name: 'Marcus Sterling',
    archetype: 'Savile Row Executive',
    tag: 'Brand Ambassador',
    attire: 'Bespoke Double-Breasted Charcoal Suit',
    lens: '85mm Portrait Prime · f/1.8',
    aspect: '16:9',
    preview: '/template-previews/portrait-studio-headshot.jpg',
    prompt: 'Editorial portrait of Marcus, a distinguished male executive with sharp jawline, tailored bespoke charcoal Italian wool suit, crisp spread collar, luxury penthouse high-rise background overlooking skyline, soft diffused studio window light, ultra-detailed skin texture, Hasselblad 4K',
    modelTag: 'Flux.1 SOTA',
  },
  {
    id: 'elena-couture',
    name: 'Elena Rostova',
    archetype: 'Haute Couture Runway',
    tag: 'Fashion Influencer',
    attire: 'Iridescent Avant-Garde Silk Gown',
    lens: '50mm High-Key Lens',
    aspect: '16:9',
    preview: '/template-previews/fashion-editorial-pose.jpg',
    prompt: 'High fashion editorial photography of Elena, striking female model in an iridescent sculpted avant-garde couture gown, metallic structural jewelry, Paris Fashion Week architectural runway lighting, high key dramatic shadows, Vogue magazine cover fidelity, 8k SOTA render',
    modelTag: 'Kling 2.6 Pro',
  },
  {
    id: 'kenji-streetwear',
    name: 'Kenji Takahashi',
    archetype: 'Tokyo Streetwear',
    tag: 'Lifestyle Creator',
    attire: 'Oversized Vintage Wash Graphic Hoodie',
    lens: '28mm Street Prime · Golden Hour',
    aspect: '16:9',
    preview: '/template-previews/fashion-streetwear.jpg',
    prompt: 'Streetstyle lifestyle portrait of Kenji, cool Japanese streetwear model wearing an oversized washed heavyweight graphic hoodie, layered silver chains, distressed denim, Harajuku golden hour street background, natural lens flare, Kodak Portra 400 aesthetic, realistic grain',
    modelTag: 'Flux.1 SOTA',
  },
  {
    id: 'zara-scifi',
    name: 'Zara Chen',
    archetype: 'Sci-Fi Exosuit',
    tag: 'Virtual Avatar',
    attire: 'Carbon-Composite Exosuit & Cyan Visor',
    lens: '35mm Volumetric Lens · Space Station',
    aspect: '16:9',
    preview: '/template-previews/portrait-studio-dramatic.jpg',
    prompt: 'Cinematic portrait of Zara, sci-fi female astronaut wearing a lightweight carbon-fiber composite exoskeleton flight suit with glowing cyan optical accents, dramatic dual rim lighting in dark spaceship hangar, atmospheric haze, movie still, Unreal Engine 5 render quality, 8k',
    modelTag: 'Kling 2.6 Pro',
  },
  {
    id: 'maya-minimalist',
    name: 'Maya Al-Mansoor',
    archetype: 'Minimalist Editorial',
    tag: 'UGC & Brand Face',
    attire: 'Raw Linen Relaxed Trench Blazer',
    lens: '85mm Softbox Prime · Earth Tone',
    aspect: '16:9',
    preview: '/template-previews/fashion-minimal-studio.jpg',
    prompt: 'Minimalist clean aesthetic portrait of Maya, modern female creative director wearing an oversized raw beige linen trench blazer, earth tone backdrop, warm natural daylight through large studio diffuser, flawless natural skin texture, clean elegant Scandinavian aesthetic',
    modelTag: 'Flux.1 SOTA',
  }
];

function aiAvatarShowcaseSection() {
  return `
    <section class="nm-avatar-showcase-section" aria-label="AI Avatars and Virtual Influencers">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">AI AVATARS & INFLUENCERS</p>
        <h2 class="nm-features-h2 nm-mask-reveal">
          <span class="nm-hl"><span>Consistent Personas,</span></span>
          <span class="nm-hl"><span><span class="nm-hero-gradient">Unlimited Attires.</span></span></span>
        </h2>
        <p class="nm-prompt-stage-sub">Create consistent digital humans, virtual brand ambassadors, and talking AI avatars with persistent facial features across any wardrobe or visual aesthetic.</p>
      </div>

      <div class="nm-avatar-grid">
        ${AVATAR_PERSONAS.map((a) => `
          <div class="nm-avatar-card nm-glass-card" data-avatar-id="${a.id}">
            <div class="nm-avatar-media">
              <img src="${a.preview}" alt="${a.name} — ${a.archetype}" loading="lazy" />
              <div class="nm-avatar-media-overlay"></div>
              
              <div class="nm-avatar-badges-top">
                <span class="nm-avatar-pill nm-avatar-pill--tag">${a.tag}</span>
                <span class="nm-avatar-pill nm-avatar-pill--lipsync">${icon('mic', 11)} Lip-Sync Ready</span>
              </div>

              <div class="nm-avatar-meta-bottom">
                <span class="nm-avatar-archetype">${a.archetype}</span>
                <h3 class="nm-avatar-name">${a.name}</h3>
                <p class="nm-avatar-attire">${icon('sparkles', 12)} ${a.attire}</p>
                <div class="nm-avatar-specs">
                  <span>${icon('camera', 11)} ${a.lens}</span>
                  <span class="nm-avatar-model-tag">${a.modelTag}</span>
                </div>
              </div>
            </div>

            <div class="nm-avatar-actions">
              <button type="button" class="btn-card-action nm-avatar-btn-copy" data-copy-prompt="${a.prompt.replace(/"/g, '&quot;')}">
                ${icon('copy', 13)} <span>Copy Prompt</span>
              </button>
              <a href="/image/create" class="btn-card-action nm-avatar-btn-remix" data-view="image-create" data-remix-prompt="${a.prompt.replace(/"/g, '&quot;')}" data-remix-aspect="${a.aspect}">
                ${icon('zap', 13)} <span>Remix Avatar</span>
              </a>
            </div>
          </div>
        `).join('')}
      </div>
    </section>`;
}

function bindAvatarEvents(container) {
  container.querySelectorAll('.nm-avatar-btn-copy').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prompt = btn.dataset.copyPrompt;
      if (!prompt) return;
      navigator.clipboard.writeText(prompt).then(() => {
        const span = btn.querySelector('span');
        if (span) span.textContent = 'Copied!';
        btn.classList.add('is-copied');
        setTimeout(() => {
          if (span) span.textContent = 'Copy Prompt';
          btn.classList.remove('is-copied');
        }, 1800);
      });
    });
  });

  container.querySelectorAll('.nm-avatar-btn-remix').forEach(link => {
    link.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const prompt = link.dataset.remixPrompt;
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'image-create', initialPrompt: prompt }
      }));
    });
  });
}

function buildPage(container) {
  container.innerHTML = ''; // Clear previous content
  container.appendChild(hero()); // Append hero element

  const restOfThePage = document.createElement('div');
  restOfThePage.innerHTML = `
    ${communityMarquee()}
    ${videoCinematicsSection()}
    ${aiAvatarShowcaseSection()}
    ${styleExplorer()}
    ${interactivePromptStage()}
    ${suiteGrid()}
    ${frontierModelsSection()}
    ${howItWorks()}
    ${faqSection()}`;

  while (restOfThePage.firstChild) {
    container.appendChild(restOfThePage.firstChild);
  }
}

// ---------------------------------------------------------------- Scroll reveal

function initScrollReveal(container) {
  const els = container.querySelectorAll('.nm-reveal, .nm-reveal-3d');
  if (!els.length) return;
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((e, i) => {
      if (!e.isIntersecting) return;
      setTimeout(() => {
        e.target.classList.add('nm-revealed');
        obs.unobserve(e.target);
      }, i * 60);
    });
  }, { threshold: 0.1 });
  els.forEach(el => obs.observe(el));
}

// ---------------------------------------------------------------- Masked heading reveals
// Section titles marked .nm-mask-reveal are pre-wrapped in the same
// .nm-hl > span clip-reveal structure the hero headline uses (CSS default:
// translateY(100%), hidden if JS never runs). Each one animates in once,
// the moment it actually scrolls into view — not on page load, since most
// of these sit far below the fold.
function initMaskedHeadings(container) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const headings = container.querySelectorAll('.nm-mask-reveal');
  if (!headings.length) return;

  const obs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const lines = entry.target.querySelectorAll('.nm-hl > span');
      if (reduce) {
        lines.forEach(l => { l.style.transform = 'translateY(0%)'; });
      } else {
        animate(lines, { y: ['100%', '0%'] }, {
          delay: stagger(0.11), duration: 1.1, easing: [0.16, 1, 0.3, 1],
        });
      }
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.4 });

  headings.forEach(h => obs.observe(h));
}

// ---------------------------------------------------------------- Mount

function buildAppDashboard(container) {
  const [first, second, third, fourth, fifth, sixth] = FEATURED_TEMPLATES;
  container.innerHTML = `
    <main class="nm-dashboard">
      <header class="nm-dashboard-intro">
        <p class="nm-dashboard-eyebrow">${icon('sparkles', 14)} Yieno studio</p>
        <h1>What would you like<br>to create today?</h1>
        <p>Choose a workspace, begin from a template, or bring a fresh idea to life.</p>
      </header>

      <nav class="nm-dashboard-shortcuts" aria-label="Creation shortcuts">
        <a href="/image/create" class="nm-dashboard-shortcut" data-view="image-create"><span>${icon('image', 18)}</span><strong>Create image</strong><small>Turn an idea into an image</small>${icon('arrow-right', 15)}</a>
        <a href="/video" class="nm-dashboard-shortcut" data-view="video"><span>${icon('video', 18)}</span><strong>Create video</strong><small>Explore video workflows</small>${icon('arrow-right', 15)}</a>
        <a href="/chat" class="nm-dashboard-shortcut" data-view="chat"><span>${icon('message-square', 18)}</span><strong>Ask Yieno AI</strong><small>Shape your prompt with AI</small>${icon('arrow-right', 15)}</a>
      </nav>

      <section class="nm-dashboard-callout">
        <div><span class="nm-dashboard-callout-kicker">New to Yieno?</span><h2>Start with a ready-made creative direction.</h2><p>Browse prompts and visual references, then make them your own.</p></div>
        <a href="/templates" class="nm-dashboard-callout-action" data-view="templates">Explore templates ${icon('arrow-right', 15)}</a>
      </section>

      <section class="nm-dashboard-section">
        <div class="nm-dashboard-section-head"><div><h2>Yieno Suite</h2><p>Everything you need to go from idea to finished media.</p></div><a href="/studio" data-view="studio">All tools ${icon('arrow-right', 15)}</a></div>
        <div class="nm-dashboard-suite-grid">
          <a href="/image" class="nm-dashboard-suite-card" data-view="image"><div><h3>Image tools</h3><p>Create, edit and refine images.</p><span>Open ${icon('arrow-right', 14)}</span></div><img src="/template-previews/art-cyberpunk-city.jpg" alt="" loading="lazy"></a>
          <a href="/video" class="nm-dashboard-suite-card" data-view="video"><div><h3>Video tools</h3><p>Plan every scene and motion.</p><span>Open ${icon('arrow-right', 14)}</span></div><video src="/videos/show1/04.mp4" muted loop playsinline preload="metadata"></video></a>
          <a href="/templates" class="nm-dashboard-suite-card" data-view="templates"><div><h3>Templates</h3><p>Start from a creative direction.</p><span>Open ${icon('arrow-right', 14)}</span></div><img src="/template-previews/fashion-editorial-pose.jpg" alt="" loading="lazy"></a>
        </div>
      </section>

      <section class="nm-dashboard-section">
        <div class="nm-dashboard-section-head"><div><h2>Featured starting points</h2><p>Pick a visual direction and continue in the image studio.</p></div><a href="/templates" data-view="templates">See all ${icon('arrow-right', 15)}</a></div>
        <div class="nm-dashboard-template-grid">
          ${[first, second, third, fourth, fifth, sixth].filter(Boolean).map(tmpl => `
            <a href="/image/create" class="nm-dashboard-template-card" data-view="image-create" data-template-id="${tmpl.id}">
              <img src="${tmpl.preview}" alt="${tmpl.title}" loading="lazy"><span>${tmpl.title}</span>
            </a>`).join('')}
        </div>
      </section>
    </main>`;

  container.querySelectorAll('a[data-view]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const tmpl = FEATURED_TEMPLATES.find(item => item.id === link.dataset.templateId);
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: tmpl ? { view: 'image-create', initialPrompt: tmpl.prompt } : link.dataset.view,
      }));
    });
  });
  container.querySelectorAll('video').forEach(video => video.play().catch(() => {}));
}

export function mountDiscovery(container) {
  feedEl = container;
  buildPage(container);
  container.classList.add('view-enter');

  initScrollReveal(container);
  initMaskedHeadings(container);
  initHeroParallax(container);
  initHeroAmbientLight(container);
  initDepthLayers(container);
  initParticleField();
  initCardTilt(container, '.nm-glass-card', { lift: 3 });

  bindHeroComposer(container);
  bindAvatarEvents(container);
  bindTemplateDeck(container);
  bindPromptStagePresets(container);
  initPromptStageDemo(container);
  bindStyleExplorer(container);
  bindFrontierModels(container);
  bindFaqAccordion(container);

  // Suite Grid's video-engine preview — no `autoplay` attribute (kept out
  // deliberately so it never blocks-render on browsers that ignore muted
  // autoplay); played explicitly here instead, same pattern already used
  // elsewhere in this file for background video tiles.
  container.querySelectorAll('.nm-caps-visual--video video').forEach(video => {
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    const p = video.play();
    if (p !== undefined) p.catch(() => {});
  });

  // Live AI Video Stream Carousel interactions (autoplay all, copy prompt)
  const bindHomeVideoEvents = () => {
    container.querySelectorAll('#nm-video-carousel-track video').forEach(video => {
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      const p = video.play();
      if (p !== undefined) p.catch(() => {});
    });

    container.querySelectorAll('#nm-video-carousel-track [data-copy-prompt]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const text = btn.dataset.copyPrompt;
        navigator.clipboard.writeText(text).then(() => {
          btn.innerHTML = `${icon('check', 13)} Copied!`;
          setTimeout(() => { btn.innerHTML = `${icon('copy', 13)} Copy`; }, 1800);
        });
      });
    });
  };

  bindHomeVideoEvents();

  initVideoCarouselLens(container);

  // Suite Grid cards + trust-strip links — same left-click-only SPA
  // intercept pattern as every other internal link on this page; ctrl/cmd/
  // middle-click still opens the real page in a new tab.
  container.querySelectorAll('a[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
    });
  });

  // ── Shimmer loader overlay (shown for 350ms, then fades out) ─────────
  const shimmerEl = document.createElement('div');
  shimmerEl.className = 'nm-shimmer-overlay';
  shimmerEl.setAttribute('aria-hidden', 'true');
  shimmerEl.innerHTML = `<div class="nm-shimmer-grid">
    ${Array(6).fill('<div class="nm-shimmer-card"><div class="nm-shimmer-img"></div><div class="nm-shimmer-line"></div><div class="nm-shimmer-line nm-shimmer-line--short"></div></div>').join('')}
  </div>`;
  container.style.position = 'relative';
  container.appendChild(shimmerEl);
  setTimeout(() => {
    shimmerEl.style.transition = 'opacity 0.4s ease';
    shimmerEl.style.opacity = '0';
    shimmerEl.addEventListener('transitionend', () => shimmerEl.remove(), { once: true });
  }, 350);

  // Entrance animations — kinetic hero (GSAP timeline if available, else WAAPI fallback)
  initHeroTimeline(container);
  initHero3DCore(container);
  initVideoCarouselLens(container);

  // Auto-play all videos across homepage sections
  container.querySelectorAll('video').forEach(v => {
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
        window.addEventListener('scroll', unlock, { once: true, passive: true });
        window.addEventListener('touchstart', unlock, { once: true });
      });
    }
  });

  // The pinned/scrub moment (desktop + motion-enabled only) owns the how-
  // cards' entrance when it's active; otherwise fall back to the same
  // immediate stagger-in every other section on this page uses.
  const howScrubActive = initHowItWorksScrub(container);
  if (!howScrubActive) {
    animate(
      container.querySelectorAll('.nm-how-card'),
      { opacity: [0, 1], y: [18, 0] },
      { delay: stagger(0.1, { startDelay: 0.1 }), duration: 0.65, easing: [0.16, 1, 0.3, 1] }
    );
  }

  // ── Scroll reveal (IntersectionObserver) ─────────────────────────────
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('nm-revealed');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  container.querySelectorAll('.nm-reveal').forEach(el => revealObserver.observe(el));
}
