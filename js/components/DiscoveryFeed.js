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

// A small, hand-picked spread across categories — not "first N in the
// array" — so the hero never shows five product shots in a row.
const FEATURED_TEMPLATE_IDS = [
  'product-sneaker-studio', 'portrait-cinematic-closeup', 'social-flatlay',
  'art-cyberpunk-city', 'food-burger-closeup', 'fashion-editorial-pose',
];
const FEATURED_TEMPLATES = FEATURED_TEMPLATE_IDS
  .map(id => TEMPLATES.find(t => t.id === id))
  .filter(Boolean);

let feedEl = null;

// ---------------------------------------------------------------- Hero (pitch + one CTA, no generation UI)

// ── Cinematic hero backdrop: real Yieno AI renders, staggered fade-in ──
// Reuses the .nm-hero-media-video/-tile/-placeholder classes (and their
// existing Ken-Burns CSS animation) on <img> elements instead of <video> —
// these are real Cloudflare template renders now, not third-party clips,
// so there's no autoplay/staggered-network-request complexity left to
// manage, just a lazy-loaded image with a soft fade-in per tile.
function initHeroMediaGrid(container) {
  const tiles = container.querySelectorAll('.nm-hero-media-tile');

  tiles.forEach((tile, i) => {
    const img = tile.querySelector('.nm-hero-media-video');
    const placeholder = tile.querySelector('.nm-hero-media-placeholder');
    if (!img) return;

    const reveal = () => {
      img.classList.add('playing');
      placeholder?.classList.add('nm-hidden');
    };
    if (img.complete) reveal();
    else img.addEventListener('load', reveal, { once: true });
  });
}

function hero() {
  const heroSection = document.createElement('section');
  heroSection.className = 'nm-hero nm-hero-cinematic';
  heroSection.id = 'nm-hero';

  // 5 real Cloudflare-rendered template previews as the full-bleed cinematic
  // backdrop — a different spread from FEATURED_TEMPLATES below so the hero
  // doesn't show the same six thumbnails twice on one screen.
  const HERO_BACKDROP_IDS = [
    'art-cyberpunk-city', 'portrait-golden-hour', 'product-perfume-bottle',
    'interior-cozy-cafe', 'fashion-streetwear',
  ];
  const heroClips = HERO_BACKDROP_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

  heroSection.innerHTML = `
      <div class="nm-hero-media-grid" aria-hidden="true">
        ${heroClips.map((c, i) => `
          <div class="nm-hero-media-tile nm-hero-media-tile-${i}">
            <div class="nm-hero-media-placeholder">${icon('image', 18)}</div>
            <img class="nm-hero-media-video" src="${c.preview}" alt="" loading="lazy" />
          </div>`).join('')}
      </div>
      <div class="nm-hero-scrim" aria-hidden="true"></div>
      <div class="nm-hero-ambient" id="nm-hero-ambient" aria-hidden="true"></div>
      <div class="nm-hero-orbs" aria-hidden="true">
        <div class="nm-orb3d nm-orb3d-a"></div>
        <div class="nm-orb3d nm-orb3d-b"></div>
      </div>

      <div class="nm-hero-float-card nm-hero-float-card--1" aria-hidden="true">${icon('wand', 13)} Prompt → image</div>
      <div class="nm-hero-float-card nm-hero-float-card--2" aria-hidden="true">${icon('zap', 13)} ~a few seconds</div>
      <div class="nm-hero-float-card nm-hero-float-card--3" aria-hidden="true">${icon('credit-card', 13)} 1 credit / image</div>
      <div class="nm-hero-float-card nm-hero-float-card--4" aria-hidden="true">${icon('message-square', 13)} Free AI chat</div>

      <div class="nm-hero-inner">
        <div class="nm-hero-content">
          <h1 class="nm-hero-h1 nm-hero-h1-left">
            <span class="nm-hl"><span>Type a prompt.</span></span>
            <span class="nm-hl"><span><span class="nm-hero-gradient">Get a finished image.</span></span></span>
          </h1>

          <p class="nm-hero-p">No editing skills needed.</p>

          <button class="nm-hero-cta-btn nm-magnetic" id="hero-start" type="button">Start creating</button>

          <div class="nm-trust-pills">
            <span>${icon('check', 14)} ${FREE_TIER_LINE}</span>
          </div>
        </div>
      </div>
    `;

  initHeroMediaGrid(heroSection);
  return heroSection;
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
  // The minimal hero (see hero()) has only these four beats now — no prompt
  // bar, tool dropdown, or live feed left to animate in.
  const targets = {
    p:     container.querySelector('.nm-hero-p'),
    cta:   container.querySelector('.nm-hero-cta-btn'),
    trust: container.querySelector('.nm-trust-pills'),
  };

  if (reduce || !window.gsap) {
    // WAAPI fallback for the rest too — same beats, no scrubbing.
    animate(
      [targets.p, targets.cta, targets.trust].filter(Boolean),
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
      gsap.set([targets.p, targets.cta, targets.trust].filter(Boolean), { clearProps: 'transform' });
    },
  });
  tl.from(targets.p,     { opacity: 0, y: 14, duration: 0.4 })
    .from(targets.cta,   { opacity: 0, y: 20, duration: 0.45 }, '-=0.2')
    .from(targets.trust, { opacity: 0, y: 12, duration: 0.35 }, '-=0.2');
}


// Two depth layers moving at different scroll speeds — the media backdrop
// drifts down slightly slower than the page scrolls, the text content drifts
// up slightly faster, so the hero reads as having real depth rather than
// being one flat plane. Clamped to a small px range (not a % of scroll) so
// it stays "subtle" and never outruns the media grid's own bounds.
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
  const mediaGrid = hero?.querySelector('.nm-hero-media-grid');
  const orbs = hero?.querySelector('.nm-hero-orbs');
  const content = hero?.querySelector('.nm-hero-content');
  if (!hero || !mediaGrid) return;

  let ticking = false;
  function update() {
    ticking = false;
    const rect = hero.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const scrolled = Math.max(0, -rect.top);
    const tilt = Math.min(scrolled * 0.012, 4.5).toFixed(2);
    const drift = Math.min(scrolled * 0.08, 60).toFixed(1);
    mediaGrid.style.transform = `perspective(1200px) rotateX(${tilt}deg) translateY(${drift}px)`;
    if (orbs) orbs.style.transform = `translateY(${Math.min(scrolled * 0.15, 90).toFixed(1)}px)`;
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

// ---------------------------------------------------------------- How it works (short, 3 steps)

function howItWorks() {
  const STEPS = [
    { n: '01', i: 'wand',     title: 'Type a prompt',      desc: 'Describe what you want, or start from a ready-made template.' },
    { n: '02', i: 'zap',      title: 'Generate (1 credit)', desc: 'Our AI image engine renders it in a few seconds.' },
    { n: '03', i: 'download', title: 'Download your image', desc: 'Full-resolution download, saved to your Library.' },
  ];
  return `
    <section class="nm-how-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">HOW IT WORKS</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>From prompt to finished image,</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">in three steps.</span></span></span></h2>
      </div>
      <div class="nm-how-grid">
        <div class="nm-how-connector" aria-hidden="true">
          <div class="nm-how-connector-line"></div>
          <div class="nm-how-connector-particle" id="nm-how-particle"></div>
        </div>
        ${STEPS.map(s => `
          <div class="nm-how-card">
            <div class="nm-how-num">${s.n}</div>
            <div class="nm-bc-tag">${icon(s.i, 13)}</div>
            <h3>${s.title}</h3>
            <p>${s.desc}</p>
          </div>`).join('')}
      </div>
    </section>`;
}

// ── Scrub moment: the three steps settle in as this naturally-sized section
// crosses the viewport. This deliberately does not pin: pinning inserted a
// viewport-sized spacer and, combined with hidden cards, produced a large
// blank area after the hero when a trigger was delayed or skipped.
let _howScrubTrigger = null;

// Exported for the router (app.js) — same reasoning as stopHeroParallax:
// kill the ScrollTrigger pin/instance on every navigation away from
// discovery, since the pinned section itself is torn out of the DOM on the
// next mount and a live ScrollTrigger still referencing it would keep
// firing scroll/resize work against a detached element.
export function stopHowItWorksScrub() {
  if (_howScrubTrigger) { _howScrubTrigger.kill(); _howScrubTrigger = null; }
}

// Returns true if the scrub trigger actually took over the cards'
// entrance so the caller can skip its own fallback animation for them —
// having both drive opacity/transform on the same elements would fight.
function initHowItWorksScrub(container) {
  stopHowItWorksScrub();
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = window.matchMedia('(max-width: 900px)').matches;
  if (reduce || narrow || !window.gsap || !window.ScrollTrigger) return false;

  const section = container.querySelector('.nm-how-section');
  const cards = section?.querySelectorAll('.nm-how-card');
  const particle = section?.querySelector('#nm-how-particle');
  if (!section || !cards?.length) return false;

  // The safe initial state is visible. If ScrollTrigger fails to initialise
  // or is delayed, the section still reads as a complete section.
  gsap.set(cards, { opacity: 1, y: 24, scale: 0.98 });
  _howScrubTrigger = ScrollTrigger.create({
    trigger: section,
    start: 'top 85%',
    end: 'bottom 55%',
    scrub: 0.35,
    onUpdate(self) {
      const p = self.progress;
      cards.forEach((card, i) => {
        const start = i / cards.length;
        const end = start + 1 / cards.length;
        const local = Math.min(1, Math.max(0, (p - start) / (end - start)));
        gsap.set(card, { opacity: 1, y: 24 * (1 - local), scale: 0.98 + 0.02 * local });
      });
      // The connector line's glowing data particle travels left-to-right in
      // lockstep with the same scroll progress driving the cards in — reads
      // as "the flow" moving through the 3 steps, not a decorative loop.
      if (particle) {
        particle.style.left = `${(p * 100).toFixed(1)}%`;
        particle.style.opacity = p <= 0.02 || p >= 0.98 ? '0' : '1';
      }
    },
  });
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

// ---------------------------------------------------------------- Glass feature cards (real facts only)

// Every line here is a true, checkable product fact — no invented metrics,
// no "trusted by" framing. Tilt + the moving light reflection come from
// tilt3d.js's initCardTilt() (same utility the template grid uses), bound
// in mountDiscovery(); the glass surface + hover border are pure CSS.
const GLASS_FACTS = [
  { icon: 'dollar-sign',      text: 'Real cost shown before you generate' },
  { icon: 'gift',              text: '20 free credits daily' },
  { icon: 'zap',                text: 'Fast AI image generation' },
  { icon: 'message-square',   text: 'AI chat, free' },
  { icon: 'video',              text: 'Video — coming soon' },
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

function chatTeaser() {
  return `
    <section class="nm-chat-teaser-section">
      <div class="nm-chat-teaser-copy">
        <p class="nm-features-eyebrow">FREE, NO CREDITS NEEDED</p>
        <h2 class="nm-features-h2">Stuck on a prompt? Just ask.</h2>
        <p>Free AI chat, unlimited — refine a prompt, get style ideas, or just talk. No credit cost, ever.</p>
        <a class="btn btn-outline nm-magnetic" href="/chat" data-view="chat">Try AI chat ${icon('arrow-right', 14)}</a>
      </div>
      <div class="nm-chat-teaser-panel nm-reveal">
        <div class="nm-chat-teaser-header">
          ${icon('message-square', 14)} <span>Example conversation</span>
          <span class="nm-pill-neutral">Free · Unlimited</span>
        </div>
        <div class="nm-chat-bubble nm-chat-bubble-user">${CHAT_TEASER_EXAMPLE.user}</div>
        <div class="nm-chat-bubble nm-chat-bubble-ai" id="nm-chat-teaser-ai"></div>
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

// Hero, honest glass facts, a static product preview, a compact real-sample
// strip, a short 3-step How It Works. No generation UI, no pricing teaser,
// no FAQ, no invented stats. Footer is global, mounted separately by app.js.
function buildPage(container) {
  container.innerHTML = ''; // Clear previous content
  container.appendChild(hero()); // Append hero element

  const restOfThePage = document.createElement('div');
  restOfThePage.innerHTML = `
    ${typewriterDemo()}
    ${beforeAfterDemo()}
    ${glassFeatures()}
    ${productPreview()}
    ${styleExplorer()}
    ${chatTeaser()}
    ${sampleStrip()}
    ${howItWorks()}`;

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
          <a href="/video" class="nm-dashboard-suite-card" data-view="video"><div><h3>Video tools</h3><p>Plan every scene and motion.</p><span>Open ${icon('arrow-right', 14)}</span></div><video src="/previews/cinema-camera.mp4" muted loop playsinline preload="metadata"></video></a>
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
  initTypewriterDemo(container);
  initFloatCards(container);
  initBeforeAfterDemo(container);
  initMagneticGallery(container);

  container.querySelector('#hero-start')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'studio' }));
  });

  // "Try it" + the preview frame itself (product preview) and "Try AI chat"
  // (chat teaser) — same left-click-only SPA intercept pattern as every
  // other internal link on this page; ctrl/cmd/middle-click still opens the
  // real page in a new tab.
  container.querySelectorAll('a[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
    });
  });

  bindStyleExplorer(container);
  initChatTeaserTypewriter(container);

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
