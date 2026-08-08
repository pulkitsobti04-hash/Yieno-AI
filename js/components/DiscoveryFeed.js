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
// js/components/DiscoveryFeed.js — Yieno AI Home. Small and clean by design:
// hero + one CTA, a compact strip of real sample outputs, a short 3-step
// "how it works", and the (global) footer. No generation UI lives here —
// that's /studio, /image, /video, /chat now; this page's only job is to get
// someone to one of those in one click.
import { animate, stagger } from '../motion.js';
import { icon } from '../services/icons.js';
import { TEMPLATES } from '../data/templates.js';
import { FREE_TIER_LINE } from '../services/copy.js';
import { initParticleField } from '../services/particleField.js';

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
      <div class="nm-hero-orbs" aria-hidden="true">
        <div class="nm-orb3d nm-orb3d-a"></div>
        <div class="nm-orb3d nm-orb3d-b"></div>
      </div>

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
    { n: '01', i: 'wand',     title: 'Type a prompt', desc: 'Describe what you want, or start from a ready-made template.' },
    { n: '02', i: 'zap',      title: 'Generate',      desc: 'Flux Schnell on Cloudflare Workers AI renders it in a few seconds.' },
    { n: '03', i: 'download', title: 'Download',      desc: 'Full-resolution download, saved to your Library.' },
  ];
  return `
    <section class="nm-how-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">HOW IT WORKS</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>From prompt to finished image,</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">in three steps.</span></span></span></h2>
      </div>
      <div class="nm-how-grid">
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
    },
  });
  return true;
}

// ---------------------------------------------------------------- Sample strip (compact, real output only)

function sampleStrip() {
  return `
    <section class="nm-sample-strip">
      <p class="nm-sample-strip-label">${icon('check', 13)} Real output — not concept art</p>
      <div class="nm-sample-strip-row">
        ${FEATURED_TEMPLATES.map(t => `
          <div class="nm-sample-strip-item nm-reveal nm-reveal-scale">
            <img src="${t.preview}" alt="${t.title}" loading="lazy" />
          </div>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Page assembly

// Small and clean, on purpose: Hero (one CTA), a compact real-sample strip,
// a short 3-step How It Works. Nothing else — no generation UI, no pricing
// teaser, no FAQ. Footer is global, mounted separately by app.js.
function buildPage(container) {
  container.innerHTML = ''; // Clear previous content
  container.appendChild(hero()); // Append hero element

  const restOfThePage = document.createElement('div');
  restOfThePage.innerHTML = `
    ${sampleStrip()}
    ${howItWorks()}`;

  while (restOfThePage.firstChild) {
    container.appendChild(restOfThePage.firstChild);
  }
}

// ---------------------------------------------------------------- Scroll reveal

function initScrollReveal(container) {
  const els = container.querySelectorAll('.nm-reveal');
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

export function mountDiscovery(container) {
  feedEl = container;
  buildPage(container);
  container.classList.add('view-enter');

  initScrollReveal(container);
  initMaskedHeadings(container);
  initHeroParallax(container);
  initDepthLayers(container);
  initParticleField();

  container.querySelector('#hero-start')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'studio' }));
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
