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
// js/components/DiscoveryFeed.js — Yieno AI v3.0 Discovery
import { animate, stagger } from '../motion.js';
import { generateImage as generateImageCloudflare, notifyVideoWaitlist } from '../services/novaApi.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';
import { icon } from '../services/icons.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { TEMPLATES } from '../data/templates.js';
import { FREE_TIER_LINE, FREE_TIER_CTA } from '../services/copy.js';
import { initCardTilt } from '../services/tilt3d.js';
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

const FALLBACK_IMG = 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress';

// Real AI-generated videos — Show-1 model (NUS ShowLab, text-to-video research).
// Originally loaded from https://showlab.github.io/Show-1 (a third-party GitHub
// Pages demo) — that host was slow and unreliable enough to intermittently drop
// most of the clips on page load, so these ~5MB of files are now self-hosted in
// /videos/show1/ instead. Same clips, same attribution, just served reliably.
const _SHOW1 = '/videos/show1/';

// No poster images — the previous versions used unrelated stock photos as
// thumbnails, which falsely implied they were preview frames of the actual
// clip. No `tool`/`model` fields either: these are real Show-1 generations,
// not Yieno AI's own pipeline, so they're credited honestly per-tile
// instead of attributed to an invented in-house model name.
const WALL_ITEMS = [
  { src: _SHOW1 + '01.mp4', prompt: 'Astronaut in a jungle, Syd Mead style, cinematic' },
  { src: _SHOW1 + '03.mp4', prompt: 'A fierce dragon breathing fire, dramatic' },
  { src: _SHOW1 + '04.mp4', prompt: 'A lion made entirely of autumn leaves' },
  { src: _SHOW1 + '06.mp4', prompt: 'Rainbow-colored giraffe walking on the moon' },
  { src: _SHOW1 + '09.mp4', prompt: 'Lamborghini Huracán covered in flames at night' },
  { src: _SHOW1 + '12.mp4', prompt: 'Robot cat eating spaghetti, whimsical scene' },
  { src: _SHOW1 + '13.mp4', prompt: 'Tiger emerging from inside a television screen' },
  { src: _SHOW1 + '15.mp4', prompt: 'Elephant walking through an underwater ocean world' },
  { src: _SHOW1 + '17.mp4', prompt: 'Majestic lion king on a jungle throne with crown' },
  { src: _SHOW1 + '18.mp4', prompt: 'Vaporwave fashion dog in Miami aesthetic' },
  { src: _SHOW1 + '08.mp4', prompt: 'Cute dog in a movie theater eating popcorn' },
  { src: _SHOW1 + '19.mp4', prompt: 'Cherry blossom petals shower a polar bear in snow' },
];

const ALL_TOOLS = [
  /* ──── VIDEO ──── */
  {
    id: 'news-studio',
    title: 'AI News Studio VFX',
    subtitle: 'Broadcast-quality news intros',
    category: 'VIDEO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 15,
    preset: 'AI News Broadcast',
  },
  {
    id: 'talking-head',
    title: 'Talking Head Generator',
    subtitle: 'Lip-synced AI presenter',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 5,
    preset: 'Talking Head',
  },
  {
    id: 'motion-control',
    title: 'Motion Control Pro',
    subtitle: 'Camera motion & VFX',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/2873486/pexels-photo-2873486.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 15,
    preset: 'Cinematic Reel',
  },
  {
    id: 'ai-dubbing',
    title: 'AI Dubbing Studio',
    subtitle: 'Dub videos into 20+ languages',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3784221/pexels-photo-3784221.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 8,
    preset: 'AI Dubbing',
  },
  {
    id: 'music-video',
    title: 'Music Video Sync',
    subtitle: 'Beat-matched cinematic visuals',
    category: 'VIDEO',
    badge: null,
    image: 'https://images.pexels.com/photos/1540406/pexels-photo-1540406.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 15,
    preset: 'Music Video',
  },
  {
    id: 'wedding-video',
    title: 'Wedding Video AI',
    subtitle: 'Cinematic highlight reels',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/1024993/pexels-photo-1024993.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 20,
    preset: 'Wedding Cinematic',
  },
  {
    id: 'sports-highlights',
    title: 'Sports Highlights AI',
    subtitle: 'Generate match highlight reels',
    category: 'VIDEO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3718490/pexels-photo-3718490.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 10,
    preset: 'Sports Highlight',
  },
  {
    id: 'faceless-youtube',
    title: 'Faceless YouTube Builder',
    subtitle: 'Script to full video in 10 minutes',
    category: 'VIDEO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/1005473/pexels-photo-1005473.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 25,
    preset: 'Faceless YouTube',
  },
  /* ──── IMAGE ──── */
  {
    id: 'gpt-image',
    title: 'GPT Image 2.0',
    subtitle: 'Hyper-realistic AI imagery',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/8386440/pexels-photo-8386440.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 1,
    preset: 'Image Generation',
  },
  {
    id: 'character-builder',
    title: 'Character Builder',
    subtitle: 'Consistent AI characters',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/6153354/pexels-photo-6153354.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 2,
    preset: 'Character',
  },
  {
    id: 'brand-kit',
    title: 'Brand Kit AI',
    subtitle: 'Logo, colors, fonts, social templates',
    category: 'IMAGE',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/196644/pexels-photo-196644.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 5,
    preset: 'Brand Kit',
  },
  {
    id: '3d-world',
    title: '3D World Generator',
    subtitle: 'Immersive 3D environments',
    category: 'IMAGE',
    badge: null,
    image: 'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 3,
    preset: '3D World',
  },
  /* ──── AUDIO ──── */
  {
    id: 'voice-clone',
    title: 'Voice Clone Studio',
    subtitle: 'Clone any voice with AI',
    category: 'AUDIO',
    badge: 'NEW',
    image: 'https://images.pexels.com/photos/3783471/pexels-photo-3783471.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 3,
    preset: 'Voice Clone',
  },
  {
    id: 'multilingual-voice',
    title: 'Multilingual AI Voice',
    subtitle: '20+ language AI voiceovers',
    category: 'AUDIO',
    badge: 'HOT',
    image: 'https://images.pexels.com/photos/3756766/pexels-photo-3756766.jpeg?w=600&auto=compress',
    previewVideo: null,
    credits: 2,
    preset: 'Multilingual Voice',
  },
];

const WORKFLOW_CARDS = [
  {
    label: 'Script',
    title: 'Prompt to production-ready outline',
    desc: 'Turn a raw idea into scene beats, hooks, voiceover and platform-ready framing.',
    icon: 'script',
    metric: '12 sec',
  },
  {
    label: 'Generate',
    title: 'Cinematic assets in one control pass',
    desc: 'Blend video, image, voice and motion settings from the same creative surface.',
    icon: 'spark',
    metric: '4 models',
  },
  {
    label: 'Export',
    title: 'Download-ready output, no watermark on paid plans',
    desc: 'Queue renders, stitch tracks and export the finished file without leaving the app.',
    icon: 'rocket',
    metric: '1 click',
  },
];

let feedEl           = null;
let activeFilter     = 'ALL';
let _badgeInterval   = null;

// ---------------------------------------------------------------- Tool click

function openTool(id) {
  const tool = ALL_TOOLS.find(t => t.id === id);
  document.dispatchEvent(new CustomEvent('nav:navigate', {
    detail: { view: 'creator', preset: tool?.preset ?? tool?.title ?? '' },
  }));
}

// ---------------------------------------------------------------- Icon helpers

function workflowIcon(name) {
  const icons = {
    script: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/></svg>',
    spark:  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8L4 10.7l6.1 1.9L12 19l1.9-6.4 6.1-1.9-6.1-1.9z"/><path d="M5 3v4"/><path d="M3 5h4"/><path d="M19 17v4"/><path d="M17 19h4"/></svg>',
    rocket: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.1.9-1.5 3-1.5 3s2.1-.4 3-1.5c.5-.6.5-1.4 0-2s-1.2-.5-1.5-.5z"/><path d="M9 15 4 10l9-7 4 4-8 8z"/><path d="m15 9 4 4"/><path d="M9 15v4h4l7-9-4-4-7 9z"/></svg>',
  };
  return icons[name] ?? icons.spark;
}

// ---------------------------------------------------------------- Hero (prompt-bar centerpiece)

// Video generation needs a real budget behind it (Gemini/Veo's free tier
// has 0 quota for video) — disabled here rather than shipping a button that
// silently fails. Image defaults first since it's what actually works today.
const PROMPT_TOOLS = [
  { id: 'image',     label: 'Image',     icon: 'image' },
  { id: 'video',     label: 'Video',     icon: 'video', disabled: true },
  { id: 'character', label: 'Character', icon: 'user-round' },
  { id: 'audio',     label: 'Voice',     icon: 'mic' },
];

const PROMPT_SUGGESTIONS = [
  'Cinematic drone shot over a neon-lit city at night',
  'Product ad for a sneaker brand, studio lighting',
  'Talking-head intro for a tech podcast',
  'Anime-style character walk cycle, soft rim light',
];

// Custom accessible dropdown replacing the native <select> for the hero's
// Video/Image/Character/Voice picker — a raw <select> pops the OS's own
// white/blue menu, which breaks the dark premium theme entirely. Follows
// the ARIA listbox pattern: button (aria-haspopup="listbox") + a
// role="listbox" panel of role="option" items, ArrowUp/Down + Enter +
// Escape + click-outside all wired up.
// Returns a getter for the currently selected tool id.
function initToolDropdown(heroSection, { onDisabledSelect } = {}) {
  const dropdown   = heroSection.querySelector('#nm-tool-dropdown');
  const btn        = heroSection.querySelector('#nm-tool-dropdown-btn');
  const listbox    = heroSection.querySelector('#nm-tool-listbox');
  const currentEl  = heroSection.querySelector('#nm-tool-dropdown-current');
  const costHintEl = heroSection.querySelector('#nm-tool-cost-hint');
  const options    = Array.from(heroSection.querySelectorAll('.nm-tool-option'));

  let currentTool = PROMPT_TOOLS[0].id;

  // Cost is display-only here (character/audio route to Creator Studio
  // rather than generating directly) but must always read the same
  // server-fetched rates HeaderPanel/CreatorCanvas/Pricing use — never a
  // second hardcoded number that could drift from what's actually charged.
  function updateCostHint() {
    if (!costHintEl) return;
    if (currentTool === 'image') {
      const rates = getAccount().rates || {};
      const cost = rates.image;
      costHintEl.textContent = cost === undefined ? '' : (cost === 0 ? '· Free' : `· ${cost} cr`);
    } else {
      costHintEl.textContent = '';
    }
  }

  // Disabled options (video, for now) never become the active selection —
  // clicking one instead surfaces the notify-me capture and leaves whatever
  // was already selected in place.
  function selectTool(id, { focusButton = false } = {}) {
    const tool = PROMPT_TOOLS.find(pt => pt.id === id) || PROMPT_TOOLS[0];
    if (tool.disabled) {
      onDisabledSelect?.(tool);
      if (focusButton) btn.focus();
      return;
    }
    currentTool = tool.id;
    if (currentEl) currentEl.innerHTML = `${icon(tool.icon, 15)}<span>${tool.label}</span>`;
    options.forEach(opt => {
      const isSelected = opt.dataset.value === tool.id;
      opt.classList.toggle('selected', isSelected);
      opt.setAttribute('aria-selected', String(isSelected));
    });
    updateCostHint();
    if (focusButton) btn.focus();
  }

  function isOpen() { return listbox.classList.contains('open'); }

  function openListbox() {
    listbox.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    const active = options.find(o => o.classList.contains('selected')) || options[0];
    active?.focus();
  }

  function closeListbox({ focusButton = false } = {}) {
    listbox.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    if (focusButton) btn.focus();
  }

  btn.addEventListener('click', () => (isOpen() ? closeListbox() : openListbox()));
  btn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isOpen()) openListbox();
    } else if (e.key === 'Escape' && isOpen()) {
      closeListbox();
    }
  });

  options.forEach((opt, i) => {
    opt.addEventListener('click', () => {
      selectTool(opt.dataset.value, { focusButton: true });
      closeListbox();
    });
    opt.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        options[Math.min(i + 1, options.length - 1)]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        options[Math.max(i - 1, 0)]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        options[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        options[options.length - 1]?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectTool(opt.dataset.value, { focusButton: true });
        closeListbox();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeListbox({ focusButton: true });
      } else if (e.key === 'Tab') {
        closeListbox();
      }
    });
  });

  document.addEventListener('click', e => {
    if (!isOpen()) return;
    if (dropdown.contains(e.target)) return;
    closeListbox();
  }, { capture: true });

  selectTool(currentTool);
  // Cost hint needs the real rates, which may still be loading at mount —
  // stash the updater so mountDiscovery can re-run it once refreshCredits()
  // resolves (mirrors the bento credit tile's same paint-now/reconcile-later pattern).
  heroSection._updateToolCostHint = updateCostHint;

  return () => currentTool;
}

// ── Cinematic hero backdrop: lazy, staggered, mobile/reduced-motion aware ──
// Desktop: clips autoplay muted+looped, staggered so 5 tiles never fire
// simultaneous network requests. Mobile + prefers-reduced-motion: no
// autoplay at all — poster/placeholder only, tap-to-play per tile.
function initHeroMediaGrid(container) {
  const tiles = container.querySelectorAll('.nm-hero-media-tile');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  tiles.forEach((tile, i) => {
    const video = tile.querySelector('.nm-hero-media-video');
    const placeholder = tile.querySelector('.nm-hero-media-placeholder');

    const startPlayback = () => {
      if (video.src) return;
      video.src = video.dataset.src;
      video.play().then(() => {
        video.classList.add('playing');
        placeholder.classList.add('nm-hidden');
      }).catch(() => {
        // Autoplay blocked (e.g. data-saver mode) — fall back to tap-to-play
        // rather than leaving the tile permanently blank.
        tile.setAttribute('role', 'button');
        tile.setAttribute('tabindex', '0');
        tile.setAttribute('aria-label', 'Play sample clip');
        tile.addEventListener('click', startPlayback, { once: true });
      });
    };

    if (reduce) {
      // Reduced motion: still show the clip (a static loop isn't the kind of
      // motion this preference targets), just skip the continuous ken-burns
      // zoom — that's handled separately via the CSS media query.
      startPlayback();
    } else {
      // Mobile only renders 1 of these 5 tiles anyway (see CSS), and each
      // clip is ~450KB, so autoplaying on mobile too is cheap — the earlier
      // tap-to-play gate here just made the hero look broken on phones.
      setTimeout(startPlayback, i * 220);
    }
  });
}

function hero() {
  const heroSection = document.createElement('section');
  heroSection.className = 'nm-hero nm-hero-cinematic';
  heroSection.id = 'nm-hero';

  // 5 real Show-1 clips as the full-bleed cinematic backdrop — not stock
  // footage. Each tile lazy-loads its own clip (preload="none", staggered
  // src assignment) so the hero never fires 5 simultaneous video requests.
  const heroClips = [WALL_ITEMS[0], WALL_ITEMS[2], WALL_ITEMS[4], WALL_ITEMS[6], WALL_ITEMS[8]];

  heroSection.innerHTML = `
      <div class="nm-hero-media-grid" aria-hidden="true">
        ${heroClips.map((c, i) => `
          <div class="nm-hero-media-tile nm-hero-media-tile-${i}">
            <div class="nm-hero-media-placeholder">${icon('play', 18)}</div>
            <video class="nm-hero-media-video" data-src="${c.src}" muted loop playsinline preload="none"></video>
          </div>`).join('')}
      </div>
      <div class="nm-hero-scrim" aria-hidden="true"></div>
      <div class="nm-hero-orbs" aria-hidden="true">
        <div class="nm-orb3d nm-orb3d-a"></div>
        <div class="nm-orb3d nm-orb3d-b"></div>
      </div>

      <div class="nm-hero-content">
        <div class="nm-hero-badge">
          <span class="nm-hero-rule" aria-hidden="true"></span>
          AI Creator Studio &mdash; new, in beta
        </div>

        <div class="nm-live-feed" id="nm-live-feed">
          <span class="nm-live-dot"></span>
          <span id="nm-live-text">A product shot was just generated</span>
        </div>

        <h1 class="nm-hero-h1 nm-hero-h1-left">
          <span class="nm-hl"><span>Type a prompt.</span></span>
          <span class="nm-hl"><span><span class="nm-hero-gradient">Get a finished image.</span></span></span>
        </h1>

        <p class="nm-hero-p">
          <span class="nm-tw-line"><span id="nm-typewriter-el" class="nm-typewriter-text"></span><span class="nm-tw-cursor">|</span></span>
          <span class="nm-hero-static-line">No editing skills needed.</span>
        </p>

        <form class="nm-prompt-bar" id="nm-prompt-bar">
          <div class="nm-tool-dropdown" id="nm-tool-dropdown">
            <button type="button" class="nm-tool-dropdown-btn" id="nm-tool-dropdown-btn"
              aria-haspopup="listbox" aria-expanded="false" aria-controls="nm-tool-listbox">
              <span class="nm-tool-dropdown-current" id="nm-tool-dropdown-current">${icon(PROMPT_TOOLS[0].icon, 15)}<span>${PROMPT_TOOLS[0].label}</span></span>
              <span class="nm-tool-cost-hint" id="nm-tool-cost-hint"></span>
              <svg class="nm-tool-dropdown-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </button>
            <ul class="nm-tool-listbox" id="nm-tool-listbox" role="listbox" aria-label="Creation type" tabindex="-1">
              ${PROMPT_TOOLS.map((pt, i) => `
                <li class="nm-tool-option${i === 0 ? ' selected' : ''}${pt.disabled ? ' nm-tool-option-disabled' : ''}" role="option"
                  id="nm-tool-option-${pt.id}" aria-selected="${i === 0}"${pt.disabled ? ' aria-disabled="true"' : ''} data-value="${pt.id}" tabindex="-1">
                  <span class="nm-tool-option-label">${icon(pt.icon, 15)}<span>${pt.label}</span></span>
                  ${pt.disabled
                    ? '<span class="nm-tool-option-soon">Coming soon</span>'
                    : '<svg class="nm-tool-option-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'}
                </li>`).join('')}
            </ul>
          </div>
          <input class="nm-prompt-input" id="nm-prompt-input" type="text"
            placeholder="Describe what you want to create…" autocomplete="off" />
          <button class="nm-prompt-generate" id="nm-prompt-generate" type="submit">
            Generate
          </button>
        </form>

        <div class="nm-notify-row" id="nm-notify-row" hidden>
          <span class="nm-notify-text">Video generation is coming soon — want to know when it's ready?</span>
          <form class="nm-notify-form" id="nm-notify-form">
            <input class="nm-notify-input" id="nm-notify-email" type="email" placeholder="you@email.com" required autocomplete="email" />
            <button class="nm-notify-submit" type="submit">Notify me</button>
          </form>
          <button class="nm-notify-close" id="nm-notify-close" type="button" aria-label="Dismiss">${icon('x', 14)}</button>
        </div>

        <div class="nm-prompt-chips" id="nm-prompt-chips">
          ${PROMPT_SUGGESTIONS.map(s => `<button class="nm-prompt-chip" type="button">${s}</button>`).join('')}
        </div>

        <div class="nm-hero-result" id="nm-hero-result" aria-live="polite"></div>

        <div class="nm-hero-templates" id="nm-hero-templates">
          <span class="nm-hero-templates-label">Or start from a template:</span>
          <div class="nm-hero-templates-row">
            ${FEATURED_TEMPLATES.map(t => `
              <button class="nm-hero-tpl-chip" type="button" data-id="${t.id}" title="${t.title}">
                <img src="${t.preview}" alt="" loading="lazy" />
                <span>${t.title}</span>
              </button>`).join('')}
            <a class="nm-hero-tpl-more" href="/templates" data-view="templates">Browse all ${icon('arrow-right', 12)}</a>
          </div>
        </div>

        <button class="nm-hero-cta-btn" id="hero-start" type="button">${FREE_TIER_CTA}</button>

        <div class="nm-trust-pills">
          <span>${icon('check', 14)} 20 free credits daily</span>
          <span>${icon('check', 14)} Download in full resolution</span>
          <button class="nm-hero-demo-link" id="hero-demo" type="button">${icon('play', 13)} Watch 60s Demo</button>
          <button class="nm-hero-demo-link" id="hero-topup" type="button">${icon('credit-card', 13)} Top up image credits</button>
        </div>
      </div>
    `;

  initHeroMediaGrid(heroSection);

  const promptForm  = heroSection.querySelector('#nm-prompt-bar');
  const promptInput = heroSection.querySelector('#nm-prompt-input');

  const notifyRow   = heroSection.querySelector('#nm-notify-row');
  const notifyForm  = heroSection.querySelector('#nm-notify-form');
  const notifyEmail = heroSection.querySelector('#nm-notify-email');
  const notifyText  = heroSection.querySelector('.nm-notify-text');

  const getCurrentTool = initToolDropdown(heroSection, {
    onDisabledSelect: () => { notifyRow.hidden = false; notifyEmail.focus(); },
  });

  heroSection.querySelector('#nm-notify-close')?.addEventListener('click', () => { notifyRow.hidden = true; });

  notifyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = notifyEmail.value.trim();
    if (!email) return;
    const submitBtn = notifyForm.querySelector('.nm-notify-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';
    try {
      await notifyVideoWaitlist(email);
      notifyForm.hidden = true;
      notifyText.textContent = "You're on the list — we'll email you when video launches.";
    } catch (err) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Could not save your email', message: err?.error || 'Please try again.' },
      }));
      submitBtn.disabled = false;
      submitBtn.textContent = 'Notify me';
    }
  });

  heroSection.querySelectorAll('.nm-prompt-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      promptInput.value = chip.textContent;
      promptInput.focus();
    });
  });

  heroSection.querySelectorAll('.nm-hero-tpl-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const tmpl = FEATURED_TEMPLATES.find(t => t.id === chip.dataset.id);
      if (!tmpl) return;
      promptInput.value = tmpl.prompt;
      promptInput.focus();
      promptInput.setSelectionRange(promptInput.value.length, promptInput.value.length);
    });
  });
  heroSection.querySelector('.nm-hero-tpl-more')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'templates' }));
  });

  const generateBtn = heroSection.querySelector('#nm-prompt-generate');
  const resultEl    = heroSection.querySelector('#nm-hero-result');
  const btnDefaultHtml = generateBtn.innerHTML;

  promptForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = promptInput.value.trim();
    if (!value) return;
    const tool = getCurrentTool();

    // Character/Voice don't have a direct quick-generate pipeline yet —
    // send those into Creator Studio like before. Image generates right
    // here on the homepage. Video is disabled at the dropdown level
    // (see PROMPT_TOOLS), so `tool` can never actually be 'video' here.
    if (tool !== 'image') {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'creator', initialPrompt: value, tool }
      }));
      return;
    }

    generateBtn.disabled = true;
    promptInput.disabled = true;
    resultEl.innerHTML = '';
    resultEl.classList.remove('nm-hero-result--visible');
    generateBtn.textContent = 'Generating…';

    try {
      const { imageUrl } = await generateImageCloudflare(value);
      renderHeroResult(resultEl, 'image', imageUrl, value);
    } catch (err) {
      if (err?.needsAuth) {
        document.dispatchEvent(new CustomEvent('auth:open'));
      } else if (err?.status === 402) {
        showOutOfCreditsModal();
      } else {
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: {
            type: 'error',
            title: 'Generation failed',
            message: err?.error || 'Something went wrong. Please try again.',
          },
        }));
      }
    } finally {
      generateBtn.disabled = false;
      promptInput.disabled = false;
      generateBtn.innerHTML = btnDefaultHtml;
    }
  });

  return heroSection;
}

function renderHeroResult(container, type, url, prompt) {
  const media = type === 'video'
    ? `<video src="${url}" controls autoplay loop muted playsinline></video>`
    : `<img src="${url}" alt="${prompt.replace(/"/g, '&quot;')}" />`;
  container.innerHTML = `
    <div class="nm-hero-result-card">
      ${media}
      <div class="nm-hero-result-actions">
        <a class="nm-hero-result-open" href="${url}" target="_blank" rel="noopener noreferrer">Open full size ${icon('arrow-right', 14)}</a>
      </div>
    </div>`;
  requestAnimationFrame(() => container.classList.add('nm-hero-result--visible'));
}

// ── Kinetic hero timeline: headline → prompt bar → chips → stats ─────────
function initHeroTimeline(container) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hlSpans = container.querySelectorAll('.nm-hl > span');
  const targets = {
    badge: container.querySelector('.nm-hero-badge'),
    live:  container.querySelector('.nm-live-feed'),
    bar:   container.querySelector('.nm-prompt-bar'),
    chips: container.querySelector('.nm-prompt-chips'),
    trust: container.querySelector('.nm-trust-pills'),
  };

  // Headline reveal always goes through the WAAPI helper, never GSAP.
  // The CSS default is a raw `transform: translateY(100%)` (so the
  // headline stays hidden if JS never runs at all). GSAP's yPercent
  // tracking doesn't know that transform came from CSS rather than its
  // own cache, and ends up compounding on top of it instead of replacing
  // it — the span never actually reaches 0. WAAPI's animate() sets an
  // explicit keyframe list with no such cache, so it's reliable here.
  if (hlSpans.length) {
    animate(hlSpans, { y: ['100%', '0%'] }, { delay: stagger(0.12, { startDelay: 0.05 }), duration: 0.75, easing: [0.16, 1, 0.3, 1] });
  }

  if (reduce || !window.gsap) {
    // WAAPI fallback for the rest too — same beats, no scrubbing.
    animate(
      [targets.badge, targets.live, targets.bar, targets.chips, targets.trust].filter(Boolean),
      { opacity: [0, 1], y: [18, 0] },
      { delay: stagger(0.1, { startDelay: 0.3 }), duration: 0.65, easing: [0.16, 1, 0.3, 1] }
    );
    return;
  }

  // GSAP leaves its own inline `transform` on each target after the tween
  // ends — if we don't release it, that inline style permanently shadows
  // any stylesheet transform (hover/focus-within/3D-tilt effects) on these
  // same elements forever, and on at least one prior run left `.nm-prompt-bar`
  // visibly stuck a few px off its resting position. Clearing on complete
  // hands control back to CSS once the one-time intro is done.
  const tl = gsap.timeline({
    defaults: { ease: 'expo.out' },
    onComplete: () => {
      gsap.set([targets.badge, targets.live, targets.bar, targets.chips, targets.trust].filter(Boolean), { clearProps: 'transform' });
    },
  });
  tl.from(targets.badge, { opacity: 0, y: 14, duration: 0.4 })
    .from(targets.live,  { opacity: 0, y: 14, duration: 0.4 }, '-=0.28')
    .from(targets.bar,   { opacity: 0, y: 24, duration: 0.5 }, '+=0.4')
    .from(targets.chips, { opacity: 0, y: 16, duration: 0.4 }, '-=0.25')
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

// ---------------------------------------------------------------- Model chip row

function modelChipRow() {
  const MODELS = [
    { name: 'Nova Cine',   desc: 'Cinematic video' },
    { name: 'Nova V2',     desc: 'Fast video' },
    { name: 'Nova Image',  desc: 'Image generation' },
    { name: 'Nova Voice',  desc: 'Voice clone' },
    { name: 'Nova Avatar', desc: 'Talking avatars' },
  ];
  return `
    <div class="nm-model-chip-row">
      <span class="nm-model-chip-label">Powered by</span>
      <div class="nm-model-chips">
        ${MODELS.map(m => `
          <span class="nm-model-chip">
            <span class="nm-model-chip-dot"></span>
            <span class="nm-model-chip-name">${m.name}</span>
            <span class="nm-model-chip-desc">${m.desc}</span>
          </span>`).join('')}
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Suite tiles

function suiteTiles() {
  const TILES = [
    { title: 'Image',    desc: 'Studio-quality stills from a prompt.',        view: 'model-image-generation', img: 'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?w=500&auto=compress' },
    { title: 'Video',    desc: 'Cinematic AI video, tuned for short-form.',   view: 'creator',                img: 'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=500&auto=compress' },
    { title: 'Character',desc: 'Photoreal AI presenters from one photo.',     view: 'model-avatar-ai',        img: 'https://images.pexels.com/photos/3785079/pexels-photo-3785079.jpeg?w=500&auto=compress' },
    { title: 'Voice',    desc: 'Clone any voice in 20+ languages.',          view: 'model-voice-clone',      img: 'https://images.pexels.com/photos/3784221/pexels-photo-3784221.jpeg?w=500&auto=compress' },
    { title: 'Edit',     desc: 'Timeline editing with Smart-Seam cuts.',      view: 'creator',                img: 'https://images.pexels.com/photos/2873486/pexels-photo-2873486.jpeg?w=500&auto=compress' },
  ];
  return `
    <section class="nm-suite-section">
      <div class="nm-suite-header">
        <p class="nm-features-eyebrow">ONE STUDIO</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>Every tool.</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">One workspace.</span></span></span></h2>
      </div>
      <div class="nm-suite-grid">
        ${TILES.map((tl, i) => `
          <div class="nm-suite-card${i === 0 ? ' nm-suite-card--wide' : ''} nm-reveal" data-view="${tl.view}" role="button" tabindex="0">
            <div class="nm-suite-media"><img src="${tl.img}" alt="" loading="lazy" data-speed="${i % 2 === 0 ? '0.8' : '0.9'}" /></div>
            <div class="nm-suite-body">
              <h3>${tl.title}</h3>
              <p>${tl.desc}</p>
              <span class="nm-suite-open">Open ${icon('arrow-right', 14)}</span>
            </div>
          </div>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Marquee strip

function marquee() {
  const ROW1 = [
    'AI News Studio', 'Talking Head', 'Motion Control', 'Music Video',
    'AI Dubbing', 'Wedding Video AI', 'Brand Kit AI', 'Sports Highlights',
    'Voice Clone', 'Faceless YouTube',
  ];
  const ROW2 = [
    { text: 'AI Video',         accent: true  },
    { text: 'Voice Clone',      accent: false },
    { text: 'Faceless YouTube', accent: false },
    { text: 'Parallel Render',  accent: true  },
    { text: 'Smart-Seam',       accent: false },
  ];
  const d1 = [...ROW1, ...ROW1];
  const d2 = [...ROW2, ...ROW2];

  return `
    <div class="nm-marquee-wrap" aria-hidden="true">
      <div class="nm-marquee">
        <div class="nm-marquee-track">
          ${d1.map(label => `<span>${label}</span>`).join('')}
        </div>
      </div>
      <div class="nm-marquee nm-marquee-reverse">
        <div class="nm-marquee-track">
          ${d2.map(i => `<span${i.accent ? ' class="nm-pill-accent"' : ''}>${i.text}</span>`).join('')}
        </div>
      </div>
    </div>`;
}

// Keeps the homepage's "free forever" bento tile honest — pulls the same
// real balance HeaderPanel already fetched rather than a second hardcoded
// number that could drift from what's actually charged.
function applyCreditTileData(container) {
  const account = getAccount();
  if ((account.plan || 'free') !== 'free') return; // tile is free-plan-specific messaging

  const max = account.max ?? 20;
  const remaining = account.credits ?? max;
  const heading = container.querySelector('.nm-bc-free-left h3');
  const ringNum = container.querySelector('#nm-bc-ring-num');
  const ringLabel = container.querySelector('#nm-bc-ring-label');
  const ringCircle = container.querySelector('#nm-bc-ring-circle');

  if (heading) heading.textContent = `${max} Free Credits Daily`;
  if (ringNum) ringNum.textContent = String(remaining);
  if (ringLabel) ringLabel.textContent = `/ ${max}`;
  if (ringCircle) {
    const circumference = 326.7; // matches this circle's fixed r=52 dasharray
    const pct = max > 0 ? Math.max(0, Math.min(1, remaining / max)) : 0;
    ringCircle.setAttribute('stroke-dashoffset', String(circumference * (1 - pct)));
  }
}

// ---------------------------------------------------------------- Bento Grid — global feature stats

function bentoGrid() {
  return `
    <section class="nm-bento-section">
      <div class="nm-bento-header">
        <p class="nm-features-eyebrow">WHAT MAKES US DIFFERENT</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>Built different.</span></span><span class="nm-hl"><span><span class="nm-hero-gradient">At every level.</span></span></span></h2>
      </div>
      <div class="nm-bento-grid">

        <div class="nm-bc nm-bc-big nm-reveal">
          <div class="nm-bc-tag">${icon('zap', 13)} HOW IT'S ACTUALLY BUILT</div>
          <h3>Free to run,<br/>honest about limits</h3>
          <p>Image generation runs on Cloudflare Workers AI, chat runs on Groq — both free-tier. That means real daily caps, shown up front, not hidden until you hit them.</p>
          <div class="nm-bc-tracks">
            <div class="nm-bc-track"><span>Image generation</span><div class="nm-bc-bar" style="--fill:100%;--delay:0s"></div><b>1 credit</b></div>
            <div class="nm-bc-track"><span>AI chat</span><div class="nm-bc-bar" style="--fill:100%;--delay:0.2s"></div><b>Free</b></div>
            <div class="nm-bc-track"><span>Video generation</span><div class="nm-bc-bar" style="--fill:0%;--delay:0.4s"></div><b>Coming soon</b></div>
          </div>
        </div>

        <div class="nm-bc nm-bc-wide nm-reveal">
          <div class="nm-bc-tag">${icon('globe', 13)} GLOBAL VOICE</div>
          <h3>20+ Language AI Voices</h3>
          <p>English · Spanish · French · German · Japanese · Arabic · Portuguese · Hindi · and more</p>
          <div class="nm-bc-lang-pills">
            <span>EN</span><span>ES</span><span>FR</span><span>DE</span>
            <span>JA</span><span>AR</span><span>PT</span><span>HI</span>
          </div>
        </div>

        <div class="nm-bc nm-bc-stat nm-reveal">
          <div class="nm-bc-stat-num">2&ndash;5<span>s</span></div>
          <div class="nm-bc-stat-label">Typical image generation time</div>
          <div class="nm-bc-stat-sub">Flux Schnell on Cloudflare Workers AI</div>
        </div>

        <div class="nm-bc nm-bc-stat nm-bc-stat-accent nm-reveal">
          <div class="nm-bc-stat-num">$19<span>/mo</span></div>
          <div class="nm-bc-stat-label">Starting price</div>
          <div class="nm-bc-stat-sub">500 credits included</div>
        </div>

        <div class="nm-bc nm-bc-full nm-bc-dark nm-reveal">
          <div class="nm-bc-free-left">
            <div class="nm-bc-tag">${icon('gift', 13)} FREE FOREVER</div>
            <h3>20 Free Credits Daily</h3>
            <p>No credit card. Image credits reset every midnight UTC — yours for life.</p>
            <button class="nm-bc-cta" type="button" id="bento-start-btn">${FREE_TIER_CTA}</button>
          </div>
          <div class="nm-bc-free-right">
            <div class="nm-bc-credit-ring">
              <svg viewBox="0 0 120 120" width="120" height="120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(215,255,62,0.15)" stroke-width="8"/>
                <circle cx="60" cy="60" r="52" fill="none" stroke="#D7FF3E" stroke-width="8"
                  stroke-dasharray="326.7" stroke-dashoffset="0"
                  stroke-linecap="round" transform="rotate(-90 60 60)" id="nm-bc-ring-circle"/>
              </svg>
              <div class="nm-bc-ring-inner">
                <span class="nm-bc-ring-num" id="nm-bc-ring-num">20</span>
                <span class="nm-bc-ring-label" id="nm-bc-ring-label">/ 20</span>
              </div>
            </div>
            <span class="nm-bc-ring-caption" id="nm-bc-ring-caption">Image credits remaining today</span>
          </div>
        </div>

      </div>
    </section>`;
}

// ---------------------------------------------------------------- Features highlights strip

function featuresHighlights() {
  const ITEMS = [
    { i: 'mic',          title: 'Voice Clone Studio',      desc: 'Clone any voice and generate AI narration in seconds' },
    { i: 'credit-card',  title: 'Simple Pricing',          desc: 'Pay as you go — credits never expire, no lock-in' },
    { i: 'newspaper',    title: 'AI News Anchor',          desc: 'Broadcast-quality AI news anchor in 20+ languages' },
    { i: 'dollar-sign',  title: 'From $19/mo',             desc: 'Pay-as-you-go credits at creator-friendly prices' },
  ];
  return `
    <section class="nm-featstrip-section">
      <div class="nm-featstrip-badge">Key Features</div>
      <h2>Everything you need to create at scale</h2>
      <div class="nm-featstrip-grid">
        ${ITEMS.map(c => `
          <div class="nm-featstrip-card nm-reveal">
            <div class="nm-featstrip-icon">${icon(c.i, 20)}</div>
            <h3>${c.title}</h3>
            <p>${c.desc}</p>
          </div>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Features section (v4 — Jitter-style)

function featuresSection() {
  return `
    <section class="nm-features">
      <div class="nm-features-header">
        <p class="nm-features-eyebrow">WHY Yieno-AI</p>
        <h2 class="nm-features-h2 nm-mask-reveal"><span class="nm-hl"><span>Everything you need to create,</span></span><span class="nm-hl"><span>nothing you don't.</span></span></h2>
      </div>

      <div class="nm-feature-row">
        <div class="nm-feature-text">
          <span class="nm-feature-tag">${icon('image', 13)} WORKS TODAY</span>
          <h3>Real images, real limits, no surprises</h3>
          <p>Type a prompt, get a stored image back in a few seconds. 20 free credits a day,
          server-enforced — the cost shown before you generate is the cost you're actually charged.</p>
          <ul class="nm-feature-list">
            <li>${icon('check', 14)} 1 credit per image, 20 free per day</li>
            <li>${icon('check', 14)} AI chat — always free, 0 credits</li>
            <li>${icon('check', 14)} Video generation — coming soon, honestly labeled</li>
          </ul>
          <button class="nm-btn-primary nm-btn-lg" type="button" id="feat-image-btn">Generate an image ${icon('arrow-right', 14)}</button>
        </div>
        <div class="nm-feature-demo">
          <div class="nm-timeline-preview">
            <div class="nm-tl-track" style="--delay:0s">
              <span>Image generation</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:100%"></div></div>
              <span class="nm-tl-status complete">${icon('check', 14)} 1 credit</span>
            </div>
            <div class="nm-tl-track" style="--delay:0.3s">
              <span>AI chat</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:100%"></div></div>
              <span class="nm-tl-status complete">${icon('check', 14)} Free</span>
            </div>
            <div class="nm-tl-track" style="--delay:0.6s">
              <span>Video generation</span>
              <div class="nm-tl-bar"><div class="nm-tl-fill" style="--w:0%"></div></div>
              <span class="nm-tl-status queued">Coming soon</span>
            </div>
          </div>
        </div>
      </div>

      <div class="nm-feature-row nm-feature-row-reverse">
        <div class="nm-feature-demo">
          <video class="nm-feature-video"
            src="${_SHOW1}09.mp4"
            poster="https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=800&h=450&fit=crop"
            autoplay muted loop playsinline preload="auto"></video>
        </div>
        <div class="nm-feature-text">
          <span class="nm-feature-tag">${icon('globe', 13)} GLOBAL VOICE</span>
          <h3>Create in 20+ languages worldwide</h3>
          <p>Generate AI voiceovers, news anchors and dubbed video content in English, Spanish, French,
          German, Japanese, Arabic and more. Your audience is global &mdash; now your content is too.</p>
          <ul class="nm-feature-list">
            <li>${icon('check', 14)} 20+ language AI voices</li>
            <li>${icon('check', 14)} Auto lip-sync dubbing</li>
            <li>${icon('check', 14)} Multilingual AI news anchor</li>
          </ul>
          <button class="nm-btn-primary nm-btn-lg" type="button" id="feat-hindi-btn">Try Multilingual AI ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Testimonials section (v4)

// No case studies yet — this is a real-launch product, not a mature one
// with customers to quote. Real, checkable specifics instead of invented
// testimonials or a fake "trusted by" logo strip.
function honestSpecs() {
  return `
    <section class="nm-testimonials">
      <p class="nm-features-eyebrow" style="text-align:center">NEW</p>
      <h2 class="nm-features-h2 nm-mask-reveal" style="text-align:center;margin-bottom:12px"><span class="nm-hl" style="justify-content:center"><span>Be one of the first creators</span></span></h2>
      <p class="nm-specs-sub">No case studies yet — we just launched. Here's exactly what you get.</p>

      <div class="nm-testi-grid">
        <div class="nm-testi-card">
          <div class="nm-spec-label">Image model</div>
          <div class="nm-spec-value">Flux Schnell <span>via Cloudflare Workers AI</span></div>
        </div>
        <div class="nm-testi-card nm-testi-featured">
          <div class="nm-spec-label">Typical generation time</div>
          <div class="nm-spec-value">A few <span>seconds</span></div>
        </div>
        <div class="nm-testi-card">
          <div class="nm-spec-label">Free tier</div>
          <div class="nm-spec-value">20 <span>credits/day</span></div>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Workflow section

function workflowSection() {
  return `
    <section class="workflow-section">
      <div class="section-heading">
        <div>
          <span class="section-eyebrow">Production workflow</span>
          <h2>From idea to export without context switching</h2>
        </div>
        <button class="btn btn-outline" id="workflow-open">
          Open Studio
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </button>
      </div>
      <div class="workflow-grid">
        ${WORKFLOW_CARDS.map((card, i) => `
          <button class="workflow-card glass" data-workflow="${i}">
            <div class="workflow-card-top">
              <span class="workflow-icon">${workflowIcon(card.icon)}</span>
              <span class="workflow-metric">${card.metric}</span>
            </div>
            <span class="workflow-label">${card.label}</span>
            <h3>${card.title}</h3>
            <p>${card.desc}</p>
          </button>`).join('')}
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Dashboard section

function dashboardSection() {
  return `
    <section class="dashboard-strip glass">
      <div class="dashboard-copy">
        <span class="section-eyebrow">How credits work</span>
        <h2>The cost shown before you generate is the cost you're charged.</h2>
      </div>
      <div class="dashboard-metrics">
        <div class="dash-meter">
          <span>Image</span>
          <strong>1cr</strong>
        </div>
        <div class="dash-meter">
          <span>Chat</span>
          <strong>0cr</strong>
        </div>
        <div class="dash-activity">
          <div class="activity-spark"></div>
          <div>
            <strong>20 free credits daily</strong>
            <span>Resets at midnight UTC — no card needed</span>
          </div>
        </div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- Filter tabs

function filterTabs() {
  const TABS = [
    { key: 'ALL',   label: 'All' },
    { key: 'VIDEO', label: 'Video' },
    { key: 'IMAGE', label: 'Image' },
    { key: 'AUDIO', label: 'Audio' },
    { key: 'NEW',   label: 'New' },
  ];
  return `
    <div class="nm-filter-tabs" id="nm-filter-tabs">
      <div class="nm-filter-pill-bg" id="nm-filter-pill" aria-hidden="true"></div>
      ${TABS.map(tab => `
        <button class="nm-filter-tab${tab.key === activeFilter ? ' active' : ''}" data-filter="${tab.key}">
          ${tab.label}
        </button>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------- Individual card (DOM-based for proper video isolation)

function renderCard(tool, index) {
    const card = document.createElement('div');
    card.className = 'nm-tool-card nm-glow';
    card.style.animationDelay = `${index * 0.05}s`;

    let active = false;
    let ready = false;
    let failed = false;
    
    const noHover = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches;
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    card.innerHTML = `
        <img class="nm-tool-img" src="${tool.image}" alt="${tool.title}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />
        ${tool.previewVideo ? `<video class="nm-tool-video" muted loop playsinline preload="none"></video>` : ''}
        <div class="nm-tool-shimmer" style="display: none;"></div>
        <div class="nm-tool-overlay">
            ${tool.badge ? `<span class="nm-tool-flag ${tool.badge.toLowerCase()}">${tool.badge}</span>` : ''}
            <span class="nm-tool-cat">${tool.category}</span>
            <h3 class="nm-tool-title">${tool.title}</h3>
            <p class="nm-tool-sub">${tool.subtitle}</p>
            <span class="nm-tool-credits">${tool.credits} cr</span>
            <button class="nm-try-now-btn" tabindex="-1" type="button">Try Now</button>
        </div>
    `;

    const video = card.querySelector('.nm-tool-video');
    const shimmer = card.querySelector('.nm-tool-shimmer');

    if (video) {
        const enter = () => {
            if (noHover || reduce || !tool.previewVideo || failed) return;
            active = true;
            if (!video.src) {
                video.src = tool.previewVideo;
                shimmer.style.display = 'block';
            }
            video.play().catch(() => {
                failed = true;
                shimmer.style.display = 'none';
            });
        };

        const leave = () => {
            active = false;
            video.pause();
            video.currentTime = 0;
            video.classList.remove('show');
            shimmer.style.display = 'none';
        };

        video.onloadeddata = () => {
            ready = true;
            if (active) {
                video.classList.add('show');
            }
            shimmer.style.display = 'none';
        };

        video.onerror = () => {
            failed = true;
            shimmer.style.display = 'none';
        };

        card.addEventListener('mouseenter', enter);
        card.addEventListener('mouseleave', leave);
    }
    
    card.addEventListener('click', () => openTool(tool.id));

    const tryBtn = card.querySelector('.nm-try-now-btn');
    if (tryBtn) {
      tryBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openTool(tool.id);
      });
    }

    return card;
}

// ---------------------------------------------------------------- Category horizontal-scroll section

function buildCategorySection(iconHtml, label, tools) {
  const section = document.createElement('section');
  section.className = 'nm-category-section';
  section.innerHTML = `
    <div class="nm-cat-header">
      <h2>${iconHtml} ${label}</h2>
      <button class="nm-see-all" type="button" data-category="${label}">See all ${icon('arrow-right', 14)}</button>
    </div>
    <div class="nm-h-scroll" id="scroll-${label.replace(/\s+/g,'-').toLowerCase()}"></div>`;

  const scroll = section.querySelector('.nm-h-scroll');
  tools.forEach((tool, i) => scroll.appendChild(renderCard(tool, i)));
  return section;
}

// ---------------------------------------------------------------- Tool grid (for filter view)

function buildFilterGrid(tools) {
  const grid = document.createElement('div');
  grid.className = 'nm-tool-grid';
  tools.forEach((tool, i) => grid.appendChild(renderCard(tool, i)));
  return grid;
}

// ---------------------------------------------------------------- Full page builder

// ---------------------------------------------------------------- Video Wall

function videoWall() {
  return `
    <section class="nm-wall-section" aria-label="AI video examples">
      <div class="nm-wall-header">
        <p class="nm-eyebrow">WHAT AI VIDEO LOOKS LIKE TODAY</p>
        <h2 class="nm-section-title nm-mask-reveal"><span class="nm-hl"><span>See what's already <span class="nm-hero-gradient">possible</span></span></span></h2>
        <p class="nm-wall-sub">Real generations from Show-1, an open text-to-video research model — the bar Yieno AI's own pipeline is built toward.</p>
      </div>
      <div class="nm-wall" id="nm-wall" aria-label="Video wall gallery"></div>
    </section>`;
}

function buildVideoWall(container) {
  const wall = container.querySelector('#nm-wall');
  if (!wall) return;

  const COLS = window.innerWidth <= 700 ? 2 : 4;
  const cols = Array.from({ length: COLS }, () => []);
  WALL_ITEMS.forEach((item, i) => cols[i % COLS].push(item));

  wall.innerHTML = cols.map(items => {
    const cards = items.map(v => `
      <div class="nm-vw-card">
        <div class="nm-vw-placeholder" aria-hidden="true">${icon('play', 22)}</div>
        <video class="nm-vw-video" data-src="${v.src}"
               muted loop playsinline preload="none"></video>
        <div class="nm-vw-ov">
          <span class="nm-vw-model">Show-1 demo</span>
          <p class="nm-vw-prompt">${v.prompt}</p>
        </div>
      </div>`).join('');
    return `<div class="nm-vw-col"><div class="nm-vw-track">${cards}${cards}</div></div>`;
  }).join('');

  // Per-tile IO: lazy-load src + play only when tile enters the wall's visible band.
  // Requests are staggered (not fired all at once) — with ~24 tiles (12 unique
  // videos, doubled for the seamless loop) all becoming "intersecting" together
  // on first paint, firing every request simultaneously still hits the browser's
  // per-host connection limit and a chunk of them get aborted, leaving those
  // tiles stuck on the placeholder. A short index-based delay spreads the
  // requests out so they actually complete.
  let loadSeq = 0;
  const tileIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const video = en.target.querySelector('.nm-vw-video');
      if (!video) return;
      if (en.isIntersecting) {
        if (!video.src && video.dataset.src) {
          const delay = (loadSeq++ % 12) * 220;
          setTimeout(() => { video.src = video.dataset.src; video.play().catch(() => {}); }, delay);
        } else {
          video.play().catch(() => {});
        }
      } else {
        video.pause();
      }
    });
  }, { root: wall, rootMargin: '120px 0px', threshold: 0.15 });

  // Video fades in only once it's actually rendering frames — poster stays beneath
  wall.querySelectorAll('.nm-vw-video').forEach(v => {
    v.addEventListener('playing', () => v.classList.add('playing'));
    v.addEventListener('error',   () => v.classList.remove('playing'));
  });

  // tileIO's root is the wall itself, so it treats every card as "visible"
  // the instant it's attached — even while the wall is still off-screen way
  // below the hero. That fires ~24 video requests to the same external host
  // immediately on page load, starving the hero's own clips of connections
  // (this is what was actually breaking hero playback on mobile — not the
  // hero code itself). Gate tileIO behind the wall having genuinely entered
  // the real page viewport at least once, using a real-viewport observer.
  new IntersectionObserver(([e], pageObs) => {
    if (!e.isIntersecting) {
      wall.querySelectorAll('.nm-vw-video').forEach(v => v.pause());
      return;
    }
    wall.querySelectorAll('.nm-vw-card').forEach(c => tileIO.observe(c));
    pageObs.disconnect();
  }, { threshold: 0, rootMargin: '200px 0px' }).observe(wall);

  // Pause everything when wall scrolls off the page (CPU/battery)
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) wall.querySelectorAll('.nm-vw-video').forEach(v => v.pause());
  }, { threshold: 0 }).observe(wall);
}

// ---------------------------------------------------------------- Page assembly

function buildPage(container) {
  container.innerHTML = ''; // Clear previous content
  container.appendChild(hero()); // Append hero element

  const restOfThePage = document.createElement('div');
  restOfThePage.innerHTML = `
    ${marquee()}
    ${modelChipRow()}
    ${videoWall()}
    ${suiteTiles()}
    ${bentoGrid()}
    ${featuresSection()}
    ${honestSpecs()}
    ${featuresHighlights()}
    ${workflowSection()}
    ${dashboardSection()}
    ${filterTabs()}
    <div id="nm-main-content"></div>`;
  
  while (restOfThePage.firstChild) {
    container.appendChild(restOfThePage.firstChild);
  }

  renderMainContent(container);
}

function renderMainContent(container) {
  const slot = container.querySelector('#nm-main-content');
  if (!slot) return;
  slot.innerHTML = '';

  if (activeFilter === 'ALL') {
    const videoTools  = ALL_TOOLS.filter(t => t.category === 'VIDEO');
    const imageTools  = ALL_TOOLS.filter(t => t.category === 'IMAGE');
    const audioTools  = ALL_TOOLS.filter(t => t.category === 'AUDIO');
    const trendTools  = ALL_TOOLS.filter(t => t.badge === 'HOT').slice(0, 6);

    slot.appendChild(buildCategorySection(icon('flame', 18), 'Trending Now', trendTools));
    slot.appendChild(buildCategorySection(icon('clapperboard', 18), 'Video Tools', videoTools));
    slot.appendChild(buildCategorySection(icon('image', 18), 'Image Tools', imageTools));
    slot.appendChild(buildCategorySection(icon('mic', 18), 'Audio Tools', audioTools));
  } else if (activeFilter === 'NEW') {
    const newTools = ALL_TOOLS.filter(t => t.badge === 'NEW');
    slot.innerHTML = '<div class="nm-filter-heading"><h2>New Releases</h2></div>';
    slot.appendChild(buildFilterGrid(newTools));
  } else {
    const filtered = ALL_TOOLS.filter(t => t.category === activeFilter);
    const catLabel = { VIDEO: 'Video', IMAGE: 'Image', AUDIO: 'Audio' };
    slot.innerHTML = `<div class="nm-filter-heading"><h2>${catLabel[activeFilter] ?? activeFilter}</h2></div>`;
    slot.appendChild(buildFilterGrid(filtered));
  }

  animate(
    slot.querySelectorAll('.nm-category-section, .nm-tool-grid'),
    { opacity: [0, 1], y: [14, 0] },
    { delay: stagger(0.1), duration: 0.65, easing: [0.16, 1, 0.3, 1] }
  );

  initCardTilt(slot, '.nm-tool-card', { lift: 4 });
}

// ---------------------------------------------------------------- Filter event binding

function slidePill(container) {
  const pill    = container.querySelector('#nm-filter-pill');
  const active  = container.querySelector('.nm-filter-tab.active');
  const tabsEl  = container.querySelector('#nm-filter-tabs');
  if (!pill || !active || !tabsEl) return;
  const tabsRect   = tabsEl.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  pill.style.width     = activeRect.width + 'px';
  pill.style.transform = `translateX(${activeRect.left - tabsRect.left}px)`;
}

function bindFilterTabs(container) {
  requestAnimationFrame(() => slidePill(container));

  container.querySelectorAll('.nm-filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.filter === activeFilter) return;
      activeFilter = btn.dataset.filter;
      container.querySelectorAll('.nm-filter-tab').forEach(b => b.classList.toggle('active', b === btn));
      slidePill(container);
      renderMainContent(container);
    });
  });
}

// ---------------------------------------------------------------- Typewriter

function initTypewriter(container) {
  if (container._typewriterCancel) { container._typewriterCancel(); container._typewriterCancel = null; }
  const el = container.querySelector('#nm-typewriter-el');
  if (!el) return;
  // Every phrase describes what ships today — image generation — not the
  // video/voice/reel pipeline that's still "coming soon" (see FREE_TIER_LINE).
  const phrases = [
    'Product shots in seconds',
    'Cinematic portraits',
    'Social media flatlays',
    'Cyberpunk city art',
    'Food photography',
    'Fashion editorial shots',
    'Studio-quality images',
  ];
  let pi = 0, ci = 0, deleting = false;
  let _timer = null;
  let _cancelled = false;
  function tick() {
    if (_cancelled) return;
    const phrase = phrases[pi];
    el.textContent = deleting ? phrase.slice(0, ci--) : phrase.slice(0, ci++);
    let delay = deleting ? 40 : 68;
    if (!deleting && ci > phrase.length) { delay = 1800; deleting = true; }
    else if (deleting && ci < 0) { deleting = false; ci = 0; pi = (pi + 1) % phrases.length; delay = 300; }
    _timer = setTimeout(tick, delay);
  }
  tick();
  container._typewriterCancel = () => { _cancelled = true; clearTimeout(_timer); };
}

// ---------------------------------------------------------------- Counter animation

function animateHeroCounters(container) {
  const els = container.querySelectorAll('.nm-hs-num[data-end]');
  if (!els.length) return;
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el     = e.target;
      const target = parseFloat(el.dataset.end);
      const suffix = el.dataset.suffix || '';
      const dur    = 2000;
      const t0     = performance.now();
      function frame(now) {
        const p    = Math.min((now - t0) / dur, 1);
        const ease = 1 - Math.pow(1 - p, 3);
        const v    = target * ease;
        let disp;
        if (target >= 1000000)  disp = (v / 1000000).toFixed(1) + 'M';
        else if (target >= 1000) disp = Math.floor(v / 1000) + 'K';
        else if (target % 1 !== 0) disp = v.toFixed(1);
        else disp = Math.floor(v).toString();
        el.textContent = disp + suffix;
        if (p < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      obs.unobserve(el);
    });
  }, { threshold: 0.5 });
  els.forEach(el => obs.observe(el));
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

// ---------------------------------------------------------------- Live activity feed

function initLiveFeed(container) {
  const textEl  = container.querySelector('#nm-live-text');
  const feedEl2 = container.querySelector('#nm-live-feed');
  if (!textEl || !feedEl2) return;
  // Image-generation only — the real, live feature — no invented video/
  // voice/reel activity for a pipeline that isn't shipped yet.
  const msgs = [
    'A product shot was just generated',
    'A cinematic portrait was just created',
    'A social flatlay was just generated',
    'A piece of concept art was just created',
    'A food photo was just generated',
    'A fashion editorial shot was just created',
    'An image just finished generating',
  ];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // CSS transition is 0.3s (see .nm-live-feed); wait slightly longer so the
  // fade-out always fully completes before swapping text and fading back
  // in — never leaves the pill stuck at a partial opacity mid-transition.
  const FADE_MS = 320;
  const HOLD_MS = 3500;
  let i = 0;

  // A self-scheduling setTimeout chain (not setInterval) — a backgrounded
  // tab throttles/batches setInterval callbacks, and once foregrounded they
  // can fire in a burst, stacking overlapping opacity writes that leave the
  // pill visually stuck mid-fade. Chaining one timeout at a time makes that
  // impossible: the next cycle can only ever be scheduled after the current
  // one finishes at opacity 1.
  function cycle() {
    if (reduce) {
      i = (i + 1) % msgs.length;
      textEl.textContent = msgs[i];
      container._liveFeedTimer = setTimeout(cycle, HOLD_MS);
      return;
    }
    feedEl2.style.opacity = '0';
    container._liveFeedTimer = setTimeout(() => {
      i = (i + 1) % msgs.length;
      textEl.textContent = msgs[i];
      feedEl2.style.opacity = '1';
      container._liveFeedTimer = setTimeout(cycle, HOLD_MS);
    }, FADE_MS);
  }

  feedEl2.style.opacity = '1'; // guarantee a fully legible resting state before the first cycle
  container._liveFeedTimer = setTimeout(cycle, HOLD_MS);
}

// ---------------------------------------------------------------- Mount

export function mountDiscovery(container, options = {}) {
  if (_badgeInterval) { clearInterval(_badgeInterval); _badgeInterval = null; }
  if (container._liveFeedTimer) { clearTimeout(container._liveFeedTimer); container._liveFeedTimer = null; }
  if (container._typewriterCancel) { container._typewriterCancel(); container._typewriterCancel = null; }
  feedEl = container;
  buildPage(container);
  container.classList.add('view-enter');

  bindFilterTabs(container);
  initTypewriter(container);
  animateHeroCounters(container);
  initScrollReveal(container);
  initMaskedHeadings(container);
  initLiveFeed(container);
  buildVideoWall(container);
  initCardTilt(container, '.nm-suite-card', { lift: 4 });
  initHeroParallax(container);
  initDepthLayers(container);
  initParticleField();

  applyCreditTileData(container); // paint with whatever's cached immediately
  container.querySelector('#nm-hero')?._updateToolCostHint?.();
  refreshCredits().then(() => {
    applyCreditTileData(container);
    container.querySelector('#nm-hero')?._updateToolCostHint?.();
  });

  // Coming from "Use template" (or any other caller) with a prompt already
  // chosen — image is the only tool with a direct quick-generate pipeline
  // here, so this always lands in the hero's own prompt bar.
  if (options.initialPrompt) {
    const promptInput = container.querySelector('#nm-prompt-input');
    if (promptInput) {
      promptInput.value = options.initialPrompt;
      container.querySelector('#nm-hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        promptInput.focus();
        promptInput.setSelectionRange(promptInput.value.length, promptInput.value.length);
      }, 350);
    }
  }

  container.querySelector('#hero-start')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#bento-start-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });

  // Feature section CTA buttons
  container.querySelector('#feat-image-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelector('#feat-hindi-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelectorAll('.nm-suite-card').forEach(card => {
    const go = () => document.dispatchEvent(new CustomEvent('nav:navigate', { detail: card.dataset.view }));
    card.addEventListener('click', go);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  container.querySelector('#hero-demo')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Demo showreel', message: 'Playing the Yieno AI showcase.' },
    }));
  });

  container.querySelector('#hero-topup')?.addEventListener('click', () => {
    showOutOfCreditsModal();
  });

  container.querySelector('#workflow-open')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'creator' }));
  });
  container.querySelectorAll('.workflow-card').forEach((card, i) => {
    card.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'creator', preset: WORKFLOW_CARDS[i]?.title ?? '' },
      }));
    });
  });

  container.querySelectorAll('.nm-see-all').forEach(btn => {
    btn.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: btn.dataset.category, message: 'Full catalog coming soon.' },
      }));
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

  animate(
    container.querySelectorAll('.nm-feature-row'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.12, { startDelay: 0.05 }), duration: 0.7, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.nm-testi-card'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.1, { startDelay: 0.05 }), duration: 0.6, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.nm-featstrip-card'),
    { opacity: [0, 1], y: [16, 0] },
    { delay: stagger(0.1, { startDelay: 0.1 }), duration: 0.6, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.workflow-card, .dashboard-strip'),
    { opacity: [0, 1], y: [18, 0] },
    { delay: stagger(0.1, { startDelay: 0.1 }), duration: 0.65, easing: [0.16, 1, 0.3, 1] }
  );

  // ── Cursor spotlight in hero (desktop only) ──────────────────────────
  const hero = container.querySelector('#nm-hero');
  const spotlight = container.querySelector('#nm-spotlight');
  if (hero && spotlight && !('ontouchstart' in window)) {
    hero.addEventListener('mousemove', e => {
      const rect = hero.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      spotlight.style.left = x + 'px';
      spotlight.style.top  = y + 'px';
    });
    hero.addEventListener('mouseleave', () => { spotlight.style.opacity = '0'; });
    hero.addEventListener('mouseenter', () => { spotlight.style.opacity = '1'; });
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
  container.querySelectorAll('.nm-reveal, .nm-featstrip-card, .workflow-card, .nm-testi-card').forEach(el => {
    el.classList.add('nm-reveal');
    revealObserver.observe(el);
  });

  // ── Hero stat strip count-up ──────────────────────────────────────────
  const heroStats = container.querySelector('#nm-hero-stats');
  if (heroStats) {
    const hsObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.querySelectorAll('.nm-hs-num[data-end]').forEach(el => {
            const end    = parseFloat(el.dataset.end) || 0;
            const suffix = el.dataset.suffix || '';
            const dur    = 1200;
            const t0     = performance.now();
            const step   = (now) => {
              const pct   = Math.min((now - t0) / dur, 1);
              const eased = 1 - Math.pow(1 - pct, 3);
              const val   = end < 10 ? (eased * end).toFixed(1) : Math.round(eased * end);
              el.textContent = val + suffix;
              if (pct < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          });
          hsObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    hsObserver.observe(heroStats);
  }

  // ── Hero mockup glass tilt (desktop only, 6deg max) ──────────────────
  const mockupMain = container.querySelector('#nm-mockup-main');
  if (mockupMain && !('ontouchstart' in window)) {
    mockupMain.addEventListener('mousemove', e => {
      const rect = mockupMain.getBoundingClientRect();
      const dx   = (e.clientX - (rect.left + rect.width  / 2)) / (rect.width  / 2);
      const dy   = (e.clientY - (rect.top  + rect.height / 2)) / (rect.height / 2);
      mockupMain.style.transform  = `perspective(800px) rotateX(${-dy * 6}deg) rotateY(${dx * 6}deg)`;
      mockupMain.style.transition = 'transform 0.06s linear';
    });
    mockupMain.addEventListener('mouseleave', () => {
      mockupMain.style.transform  = '';
      mockupMain.style.transition = 'transform 0.5s cubic-bezier(0.16,1,0.3,1)';
    });
  }

}

// ---------------------------------------------------------------- Explore (public showcase, split out of Home)

// The Home page keeps a taste of the showcase (video wall + a few tool
// cards) to sell the pitch; /explore is the full, dedicated gallery for
// anyone who wants to browse everything — same real Show-1 clips and the
// same tool catalog, just without the hero/pitch/pricing sections around it.
export function mountExplore(container) {
  container.innerHTML = '';
  container.classList.add('view-enter');

  const page = document.createElement('div');
  page.innerHTML = `
    <section class="nm-wall-header" style="padding-top:48px">
      <p class="nm-eyebrow">EXPLORE</p>
      <h1 class="nm-section-title nm-mask-reveal"><span class="nm-hl"><span>Browse the full <span class="nm-hero-gradient">catalog</span></span></span></h1>
      <p class="nm-wall-sub">Every image and video tool Yieno AI offers, plus real demo clips below — no hero, no pitch, just the gallery.</p>
    </section>
    ${videoWall()}
    ${filterTabs()}
    <div id="nm-main-content"></div>`;
  while (page.firstChild) container.appendChild(page.firstChild);

  renderMainContent(container);
  bindFilterTabs(container);
  initScrollReveal(container);
  initMaskedHeadings(container);
  buildVideoWall(container);
}
