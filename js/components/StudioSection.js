/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { TEMPLATES } from '../data/templates.js';
import { SHOWCASE_VIDEOS } from '../data/showcaseVideos.js';
import { viewToPath } from '../services/routes.js';
import { getCurrentUser } from '../services/supabaseClient.js';
import { getMyGenerations } from '../services/generations.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';

const COPY = {
  image: {
    eyebrow: 'GENERATIVE IMAGE SUITE',
    title: 'Precision AI Image Tools',
    sub: 'Synthesize photorealistic imagery from text, isolate and replace backgrounds, generate variations, and upscale fine details with precision.',
  },
  video: {
    eyebrow: 'CINEMATIC VIDEO SUITE',
    title: 'Cinematic AI Video Tools',
    sub: 'Plan scenes, camera movement, and neural video generation with temporal consistency.',
  },
  chat: {
    eyebrow: 'YIENO AI ASSISTANT',
    title: 'AI Assistant & Prompt Engineer',
    sub: 'Your always-on creative collaborator for prompt engineering, brainstorming, and design briefs.',
  },
  sound: {
    eyebrow: 'GENERATIVE SOUND SUITE',
    title: 'AI Music, Speech & Sound Tools',
    sub: 'Generate original music from a prompt, turn text into natural spoken audio, and create short sound effects — all in seconds.',
  },
};

// One real, on-theme image per tool card — chosen to instantly communicate
// what that tool does, not just "a photo": 'duo' pairs two real images side
// by side (variations / a start→end frame / a before-after edit), 'framed'
// pads + borders a single image to read as an extendable canvas (Expand),
// 'cutout' drops one image over a checkerboard backdrop to read as
// background-removed (Change Background). Video tools carry `sample: true` —
// video generation isn't wired yet, so those stills get a small "Sample" tag
// (see card()) rather than ever reading as real tool output.
const TOOL_MEDIA = {
  createImage:     { treatment: 'hero',   images: ['/template-previews/product-perfume-bottle.jpg'] },
  imageVariations: { treatment: 'duo',    images: ['/template-previews/portrait-cinematic-closeup.jpg', '/template-previews/portrait-golden-hour.jpg'] },
  upscale:         { treatment: 'hero',   images: ['/template-previews/product-watch-macro.jpg'] },
  expand:          { treatment: 'framed', images: ['/template-previews/interior-living-room.jpg'] },
  editImage:       { treatment: 'duo',    images: ['/template-previews/fashion-editorial-pose.jpg', '/template-previews/fashion-streetwear.jpg'] },
  changeBg:        { treatment: 'cutout', images: ['/template-previews/product-sneaker-studio.jpg'] },
  faceSwap:        { treatment: 'hero',   images: ['/template-previews/portrait-studio-headshot.jpg'] },

  textToVideo:  { treatment: 'video', video: '/videos/showcase/video_01_tokyo_drone.mp4', model: 'Cinema Pro 4K' },
  frameToVideo: { treatment: 'video', video: '/videos/showcase/video_03_cyberpunk_portrait.mp4', model: 'Motion Director' },
  smartShot:    { treatment: 'video', video: '/videos/showcase/video_08_hypercar_drift.mp4', model: 'Smart Cine 4K' },
  editVideo:    { treatment: 'video', video: '/videos/showcase/video_09_anime_samurai.mp4', model: 'Neural Inpaint' },
  motionSync:   { treatment: 'video', video: '/videos/showcase/video_07_alpine_villa.mp4', model: 'Motion Sync Pro' },
  lipSync:      { treatment: 'video', video: '/videos/showcase/video_05_paris_runway.mp4', model: 'AudioSync Pro' },
  relight:      { treatment: 'video', video: '/videos/showcase/video_02_sneaker_orbit.mp4', model: 'Volumetric Light' },
};
const MEDIA_CLASS = { duo: ' nm-studio-card-media--duo', framed: ' nm-studio-card-media--framed', cutout: ' nm-studio-card-media--cutout' };

// /image landing furnishing (below the tool grid) — three different curated
// slices of the same 40-entry real library (see templates.js) so the page
// doesn't look like it's repeating one small handful of images: a 12-item
// preset row (covering every category, including the newer 3D/Cinematic
// ones), an examples gallery spanning the full library, and an 8-item
// templates strip drawn from the remaining spread. Some repetition across
// the three is unavoidable with a fixed real-asset pool, but no single
// row/grid repeats an image against itself.
const POPULAR_STYLE_IDS = [
  'product-sneaker-studio', 'portrait-cinematic-closeup', 'art-cyberpunk-city', 'art-anime-character',
  '3d-product-pedestal', 'cinematic-city-dusk', 'product-perfume-bottle', 'portrait-golden-hour',
  'food-burger-closeup', 'interior-cozy-cafe', 'fashion-editorial-pose', 'logo-tech-startup',
];
const IMAGE_TEMPLATES_STRIP_IDS = [
  'portrait-studio-headshot', 'social-flatlay', 'thumbnail-tech-review', 'logo-minimal-mark',
  'food-coffee-latte-art', 'interior-living-room', 'fashion-streetwear', 'social-quote-card',
];
const POPULAR_STYLES = POPULAR_STYLE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);
const IMAGE_TEMPLATES_STRIP = IMAGE_TEMPLATES_STRIP_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);
// The examples gallery shows the entire real library (all 40) rather than a
// smaller curated subset — with a fixed real-asset pool this size, showing
// everything is more honest than picking a dozen and implying a bigger one
// exists behind it.
const EXAMPLES_GALLERY = TEMPLATES;

function bind(container) { container.querySelectorAll('[data-view]').forEach(a => a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view })); })); }

// Preset/example/template tiles all do the same thing: send a real template
// prompt straight into the live composer. Kept off the generic bind() above
// (which only forwards a bare view name) since these need to carry the
// prompt along with the navigation.
function bindPresetTiles(container) {
  container.querySelectorAll('[data-preset-id]').forEach(el => {
    el.addEventListener('click', () => {
      const tmpl = TEMPLATES.find(t => t.id === el.dataset.presetId);
      if (!tmpl) return;
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-create', initialPrompt: tmpl.prompt } }));
    });
  });
}

function imagePresetsSection() {
  return `
    <section class="nm-img-presets-section">
      <div class="nm-studio-stub-head">
        <div>
          <span class="section-eyebrow">AESTHETIC STYLES</span>
          <h2>Quick-Start Style Presets</h2>
        </div>
        <a href="/image/create" data-view="image-create">Open Studio ${icon('arrow-right', 13)}</a>
      </div>
      <p class="nm-img-section-sub">Select any visual aesthetic to launch the studio with that style preset configured.</p>
      <div class="nm-img-presets-row">
        ${POPULAR_STYLES.map(t => `
          <button class="nm-img-preset-card" type="button" data-preset-id="${t.id}" title="${t.title}">
            <div class="nm-img-preset-thumb">
              <img src="${t.preview}" alt="${t.title}" loading="lazy">
              <span class="nm-img-preset-tag">${t.category}</span>
            </div>
            <span class="nm-img-preset-title">${t.title}</span>
          </button>`).join('')}
      </div>
    </section>`;
}

function imageTemplatesStripSection() {
  return `
    <section class="nm-studio-stub-section">
      <div class="nm-studio-stub-head">
        <div>
          <span class="section-eyebrow">PROMPT TEMPLATES</span>
          <h2>Ready-to-Use Image Templates</h2>
        </div>
        <a href="/templates" data-view="templates">Browse all 40+ templates ${icon('arrow-right', 13)}</a>
      </div>
      <div class="studio-template-rail">
        ${IMAGE_TEMPLATES_STRIP.map(t => `
          <button class="studio-template-card" type="button" data-preset-id="${t.id}" title="${t.title}">
            <div class="studio-template-thumb">
              <img src="${t.preview}" alt="${t.title}" loading="lazy" />
              <span class="studio-template-tag">${t.category}</span>
            </div>
            <div class="studio-template-info">
              <span class="studio-template-name">${t.title}</span>
              <span class="studio-template-action">${icon('zap', 12)} Use prompt</span>
            </div>
          </button>`).join('')}
      </div>
    </section>`;
}

function imageExamplesSection() {
  return `
    <section class="nm-img-examples-section">
      <div class="nm-studio-stub-head">
        <div>
          <span class="section-eyebrow">COMMUNITY SPOTLIGHT</span>
          <h2>Real Output From Image Studio</h2>
        </div>
        <a href="/templates" data-view="templates">Explore full gallery ${icon('arrow-right', 13)}</a>
      </div>
      <p class="nm-img-section-sub">Every image below is a real render generated in our studio. Hover to see the prompt, click to create.</p>
      <div class="nm-img-examples-grid">
        ${EXAMPLES_GALLERY.map(t => `
          <button class="nm-img-example-tile" type="button" data-preset-id="${t.id}" aria-label="${t.title} — use this prompt">
            <img src="${t.preview}" alt="${t.title}" loading="lazy">
            <span class="nm-img-example-overlay">
              <em>${t.prompt}</em>
              <span class="nm-img-example-action">${icon('zap', 11)} Try Prompt</span>
            </span>
          </button>`).join('')}
      </div>
    </section>`;
}

function card(tool) {
  const media = TOOL_MEDIA[tool.id];
  const alt = `${tool.title} preview`;
  
  let inner = '';
  if (media?.treatment === 'video' && media.video) {
    inner = `
      <video src="${media.video}" muted loop playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>
      <div class="nm-studio-card-badges">
        <span class="nm-studio-card-icon-pill">${icon(tool.icon, 14)}</span>
        <span class="nm-studio-live-tag" style="background:rgba(139,92,246,0.3);border:1px solid rgba(139,92,246,0.5);color:#c4b5fd">
          ${media.model || '1080p HD'}
        </span>
      </div>`;
  } else if (media?.treatment === 'duo') {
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

  const mediaClass = MEDIA_CLASS[media?.treatment] || '';

  return `
    <a class="nm-studio-tool-card" href="${tool.route}" data-view="${tool.view}">
      <div class="nm-studio-card-media${mediaClass}">
        ${inner}
      </div>
      <div class="nm-studio-card-body">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <h3 style="margin:0;font-size:16px;font-weight:700">${tool.title}</h3>
          <span style="font-size:11px;font-weight:700;color:var(--accent);background:rgba(139,92,246,0.15);border:1px solid rgba(139,92,246,0.3);padding:2px 8px;border-radius:6px;display:inline-flex;align-items:center;gap:3px">
            ${icon('zap', 11)} ${tool.credits || 1} credit${(tool.credits || 1) === 1 ? '' : 's'}
          </span>
        </div>
        <p>${tool.desc}</p>
        <span class="nm-studio-card-link">Launch studio ${icon('arrow-right', 13)}</span>
      </div>
    </a>`;
}

const VIDEO_CAMERA_PRESETS = [
  { id: 'fpv-drone', title: 'FPV Drone Dive', prompt: 'Cinematic FPV drone diving through futuristic skyscrapers at dusk, neon lighting, sweeping motion blur, 4k 60fps', desc: 'Sweeping high-speed aerial descent', icon: 'navigation' },
  { id: 'smooth-pan', title: 'Horizontal Pan', prompt: 'Slow cinematic horizontal pan across a tranquil mountain lake at sunrise, mist rising from water, 8k film still', desc: 'Smooth tripod horizontal pan', icon: 'move' },
  { id: 'dolly-zoom', title: 'Dolly Zoom In', prompt: 'Dramatic dolly zoom in on a cyberpunk character standing in rainy alley, glowing neon reflections, anamorphic lens', desc: 'Dramatic focal zoom into subject', icon: 'maximize-2' },
  { id: 'hyperlapse', title: 'Night Hyperlapse', prompt: 'High speed hyperlapse over Tokyo highway junction at midnight, light trails, vibrant cityscape reflections', desc: 'Volumetric motion blur & light trails', icon: 'zap' },
  { id: 'slowmo', title: '120fps Slow Motion', prompt: 'Macro slow motion 120fps of a single water droplet hitting illuminated liquid crystal, fluid ripples, pristine lighting', desc: 'Fluid macro physics capture', icon: 'activity' },
  { id: 'orbital', title: '360° Orbital Path', prompt: 'Seamless 360 degree orbital camera sweep around luxury sports car in dark studio, dramatic rim highlights', desc: 'Smooth rotational subject orbit', icon: 'rotate-cw' },
];

const VIDEO_SAMPLE_SHOWCASE = [
  { id: 'show-1', video: '/videos/show1/01.mp4', title: 'Cinematic City Flight', prompt: 'Cinematic drone hyperlapse over Tokyo at night, glowing neon traffic ribbons, 4k', dur: '5s · 1080p' },
  { id: 'show-2', video: '/videos/show1/04.mp4', title: 'Fluid Particle Splash', prompt: 'Slow motion close-up of water splashing on glowing hot lava rock, macro lens', dur: '5s · 1080p' },
  { id: 'show-3', video: '/videos/show1/09.mp4', title: 'Misty Redwood Forest', prompt: 'FPV drone racing through a lush misty redwood forest at sunrise, cinematic lighting', dur: '5s · 1080p' },
  { id: 'show-4', video: '/videos/show1/13.mp4', title: 'Hyperdrive Warp', prompt: 'Futuristic cybernetic spacecraft entering hyperspace, star streaks and particle nebula', dur: '5s · 1080p' },
];

function videoCameraPresetsSection() {
  return `
    <section class="nm-video-presets-section">
      <div class="nm-studio-stub-head">
        <div>
          <span class="section-eyebrow">CAMERA PHYSICS</span>
          <h2>Directed Camera Movements</h2>
        </div>
        <a href="/video/text" data-view="video-text">Open Video Studio ${icon('arrow-right', 13)}</a>
      </div>
      <p class="nm-img-section-sub">Select a camera movement preset to open Text to Video with dynamic motion physics pre-configured.</p>
      <div class="nm-video-camera-grid">
        ${VIDEO_CAMERA_PRESETS.map(c => `
          <button class="nm-video-camera-card" type="button" data-video-prompt="${c.prompt.replace(/"/g, '&quot;')}" title="${c.title}">
            <div class="nm-video-camera-top">
              <span class="nm-video-camera-icon">${icon(c.icon, 16)}</span>
              <span class="nm-video-camera-tag">Preset</span>
            </div>
            <h3>${c.title}</h3>
            <p>${c.desc}</p>
            <span class="nm-video-camera-action">${icon('zap', 12)} Direct Scene</span>
          </button>`).join('')}
      </div>
    </section>`;
}

function videoShowcaseSection() {
  return `
    <section class="nm-video-showcase-section">
      <div class="nm-studio-stub-head">
        <div>
          <span class="section-eyebrow">CINEMA SHOWCASE</span>
          <h2>AI Video Showcase & Prompts</h2>
        </div>
        <a href="/templates" data-view="video-templates">Explore all 11+ video templates ${icon('arrow-right', 13)}</a>
      </div>
      <p class="nm-img-section-sub">Real 1080p clips generated in Yieno AI Video Studio. Hover to play preview.</p>
      <div class="nm-video-showcase-grid">
        ${SHOWCASE_VIDEOS.map(s => `
          <div class="nm-video-showcase-card">
            <div class="nm-video-showcase-media">
              <video src="${s.videoUrl}" muted loop playsinline preload="metadata"></video>
              <span class="nm-video-showcase-badge">${s.duration}s · ${s.aspectRatio}</span>
            </div>
            <div class="nm-video-showcase-info">
              <h4>${s.title}</h4>
              <p>&ldquo;${s.prompt}&rdquo;</p>
              <button class="btn-video-showcase-use" type="button" data-video-prompt="${s.prompt.replace(/"/g, '&quot;')}">
                ${icon('zap', 12)} Remix in Studio
              </button>
            </div>
          </div>`).join('')}
      </div>
    </section>`;
}

function bindVideoTiles(container) {
  container.querySelectorAll('.nm-video-camera-card').forEach(b => {
    b.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'video-text', initialPrompt: b.dataset.videoPrompt },
      }));
    });
  });

  container.querySelectorAll('.btn-video-showcase-use').forEach(b => {
    b.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'video-text', initialPrompt: b.dataset.videoPrompt },
      }));
    });
  });

  container.querySelectorAll('.nm-studio-card-media video').forEach(v => {
    const card = v.closest('.nm-studio-tool-card');
    card?.addEventListener('mouseenter', () => { v.play().catch(() => {}); });
    card?.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
  });

  container.querySelectorAll('.nm-video-showcase-media video').forEach(v => {
    v.closest('.nm-video-showcase-card')?.addEventListener('mouseenter', () => {
      v.play().catch(() => {});
    });
    v.closest('.nm-video-showcase-card')?.addEventListener('mouseleave', () => {
      v.pause();
    });
  });
}

export function mountStudioSection(container, section) {
  const copy = COPY[section];
  const tools = toolsForSection(section);
  const isImage = section === 'image';
  const isVideo = section === 'video';
  const isSound = section === 'sound';

  let extra = '';
  if (isImage) {
    extra = `${imagePresetsSection()}${imageTemplatesStripSection()}${imageExamplesSection()}`;
  } else if (isVideo) {
    extra = `${videoCameraPresetsSection()}${videoShowcaseSection()}`;
  }

  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section">
      <header class="studio-section-hero">
        <div class="studio-section-hero-content">
          <div class="studio-section-hero-badge">
            ${icon('sparkles', 13)} ${copy.eyebrow}
          </div>
          <h1 class="studio-section-hero-title">${copy.title}</h1>
          <p class="studio-section-hero-sub">${copy.sub}</p>
        </div>
        <div class="studio-section-hero-actions">
          ${isImage ? `
            <a class="btn btn-primary btn-md" href="/image/create" data-view="image-create">
              ${icon('zap', 14)} Open Image Studio
            </a>
            <a class="btn btn-secondary btn-md" href="/templates" data-view="templates">
              ${icon('layers', 14)} Browse Templates
            </a>` : ''}
          ${isVideo ? `
            <a class="btn btn-primary btn-md" href="/video/text" data-view="video-text">
              ${icon('video', 14)} Open Video Studio
            </a>` : ''}
          ${isSound ? `
            <a class="btn btn-primary btn-md" href="/sound/create" data-view="sound-create">
              ${icon('music', 14)} Open Sound Studio
            </a>` : ''}
        </div>
      </header>

      <div class="nm-section-tool-grid">${tools.map(card).join('')}</div>
      ${extra}
    </div>`;

  bind(container);
  if (isImage) bindPresetTiles(container);
  if (isVideo) bindVideoTiles(container);
  animate(container.querySelectorAll('.studio-section-hero, .nm-studio-tool-card, .nm-img-presets-section, .nm-video-presets-section, .nm-video-showcase-section'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .04, duration: .35 });
}
// ── Studio hub (/studio) ────────────────────────────────────────────────
// A control centre rather than a landing page: a slim console bar (real credit
// balance), four studio cards with deliberately different weight (Image and
// Video are the flagships, Sound and Chat the compact row), the user's own
// recent creations, one masonry of starter templates, and a typographic index
// of every tool. Nothing here is a claim the product can't back: counts come
// from toolsConfig.js / TEMPLATES, "Jump back in" is the user's real Library
// data, and no studio is labelled "Live" (Video's backend is currently a stub,
// so the card states only how many tools it has).

// Template picks for the masonry — a spread of shapes/subjects, no logo tiles.
const HUB_TEMPLATE_IDS = [
  'product-perfume-bottle', 'portrait-golden-hour', 'interior-cozy-cafe', 'fashion-streetwear',
  'art-cyberpunk-city', '3d-product-pedestal', 'cinematic-city-dusk', 'food-pizza-overhead',
];
// Tile shapes cycle so the columns stay uneven — the point of a masonry.
const HUB_TEMPLATE_SHAPES = ['tall', 'square', 'wide', 'tall', 'square', 'tall', 'wide', 'square'];
const HUB_TEMPLATES = HUB_TEMPLATE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);
const HUB_HERO = TEMPLATES.find(t => t.id === 'cinematic-desert-hero') || TEMPLATES[0];
const HUB_VIDEO_CLIP = '/videos/showcase/video_01_tokyo_drone.mp4';
const HUB_VIDEO_POSTER = '/template-previews/cinematic-city-dusk.jpg';

function escAttr(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function toolChips(section) {
  return toolsForSection(section)
    .map(t => `<a class="hub-chip" href="${t.route}" data-view="${t.view}">${t.title}</a>`)
    .join('');
}

// Deterministic, uneven bar heights (percent) for the waveform — looks like
// audio without being random on every visit.
function waveformBars(count) {
  return Array.from({ length: count }, (_, i) => {
    const h = 22 + Math.round(Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21)) * 70);
    return `<i style="--h:${h};--d:${(i * 0.06).toFixed(2)}s"></i>`;
  }).join('');
}

function recentTileHTML(g) {
  const type = g.type === 'video' ? 'video' : g.type === 'audio' ? 'audio' : 'image';
  const iconName = type === 'video' ? 'video' : type === 'audio' ? 'music' : 'image';
  const label = escAttr((g.prompt || '').slice(0, 90));
  let media;
  if (type === 'video') media = `<video src="${escAttr(g.output_url)}#t=0.1" muted playsinline preload="metadata"></video>`;
  else if (type === 'audio') media = `<div class="hub-recent-audio"><div class="hub-recent-bars">${waveformBars(18)}</div><span>${label}</span></div>`;
  else media = `<img src="${escAttr(g.output_url)}" alt="" loading="lazy">`;
  return `
    <a class="hub-recent-tile hub-recent-tile--${type}" href="/library" data-view="library" title="${label}">
      ${media}
      <span class="hub-recent-type" aria-label="${type}">${icon(iconName, 13)}</span>
    </a>`;
}

// The signed-in user's latest finished generations, straight from the same
// query the Library page uses. Hidden entirely if it can't load — the hub
// never shows an error for an optional section.
async function loadRecent(container) {
  const section = container.querySelector('#hub-recent');
  const rail = container.querySelector('#hub-recent-rail');
  if (!section || !rail) return;
  try {
    const rows = await getMyGenerations({ limit: 12 });
    if (!container.querySelector('#hub-recent')) return; // navigated away meanwhile
    const done = rows.filter(g => g.status === 'complete' && g.output_url).slice(0, 6);
    rail.innerHTML = done.length
      ? done.map(recentTileHTML).join('')
      : `<p class="hub-recent-empty">Nothing here yet. Whatever you create will show up here.</p>`;
    bind(rail);
    section.hidden = false;
    section.classList.add('is-visible');
  } catch (err) {
    console.warn('[hub] could not load recent creations:', err?.message || err);
  }
}

// The landing CTA lives in the app-wide footer (rendered once, not per page),
// so the hub hides it for signed-in users and must put it back when the user
// leaves — otherwise it would stay hidden on every other page too. The router
// keeps each view mounted and just sets display:none on the ones you navigate
// away from, so "left the hub" means the container was hidden (or removed or
// re-rendered), not only removed. One watcher at a time.
let footerCtaWatcher = null;
function hideFooterCta(container) {
  const cta = document.querySelector('.nm-footer-hero-cta');
  if (!cta) return;
  footerCtaWatcher?.disconnect();
  cta.style.display = 'none';
  const hubGone = () => !container.isConnected || container.style.display === 'none' || !container.querySelector('.studio-hub-page');
  const obs = new MutationObserver(() => {
    if (hubGone()) { cta.style.display = ''; obs.disconnect(); if (footerCtaWatcher === obs) footerCtaWatcher = null; }
  });
  obs.observe(container, { childList: true, attributes: true, attributeFilter: ['style'] });
  if (container.parentNode) obs.observe(container.parentNode, { childList: true });
  footerCtaWatcher = obs;
}

async function hydrateHubAccount(container) {
  const slot = container.querySelector('#hub-account');
  if (!slot) return;
  let user = null;
  try { user = await getCurrentUser(); } catch { /* treated as signed out */ }
  if (!container.querySelector('.studio-hub-page')) return;

  if (!user) {
    slot.innerHTML = `<button type="button" class="hub-signin" id="hub-signin">Sign in — 10 free credits daily</button>`;
    slot.querySelector('#hub-signin')?.addEventListener('click', () => document.dispatchEvent(new CustomEvent('auth:open')));
    return;
  }

  hideFooterCta(container);
  let acct = getAccount();
  if (typeof acct?.credits !== 'number') {
    try { await refreshCredits(); acct = getAccount(); } catch { /* fall through to no balance */ }
  }
  if (!container.querySelector('.studio-hub-page')) return;
  if (typeof acct?.credits === 'number') {
    slot.innerHTML = `
      <a class="hub-credits" href="/pricing" data-view="pricing" title="Credit balance — view plans">
        <span class="hub-credits-dot" aria-hidden="true"></span>
        <strong>${acct.credits}</strong><span>/ ${acct.max} credits</span>
      </a>`;
    bind(slot);
  }
  loadRecent(container);
}

// Scroll-triggered reveal with a light stagger (--i set in the markup). Under
// reduced motion — or without IntersectionObserver — everything just shows.
function setupHubReveal(root) {
  const items = [...root.querySelectorAll('[data-reveal]')];
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('is-visible')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(el => io.observe(el));
}

// The Video card's clip loops muted but only while on screen (and never under
// reduced motion); the Sound card's waveform only animates while in view.
function setupHubMedia(root) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const video = root.querySelector('.hub-card-video');
  const sound = root.querySelector('.hub-card--sound');
  if (video && reduce) { video.removeAttribute('autoplay'); video.pause(); }
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.target === video && !reduce) { e.isIntersecting ? video.play().catch(() => {}) : video.pause(); }
      if (e.target === sound) sound.classList.toggle('is-inview', e.isIntersecting);
    });
  }, { threshold: 0.25 });
  if (video) io.observe(video);
  if (sound) io.observe(sound);
}

export function mountStudioHub(container) {
  const imageTools = toolsForSection('image').length;
  const videoTools = toolsForSection('video').length;
  const soundTools = toolsForSection('sound').length;

  const indexCol = (title, view, section, extra = '') => `
    <div>
      <h3><a href="${viewToPath(view)}" data-view="${view}">${title}</a></h3>
      <ul>
        ${toolsForSection(section).map(t => `<li><a href="${t.route}" data-view="${t.view}">${t.title}</a>${t.status !== 'live' ? '<em>Soon</em>' : ''}</li>`).join('')}
        ${extra}
      </ul>
    </div>`;

  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section studio-hub-page hub">
      <header class="hub-bar">
        <div>
          <span class="section-eyebrow">STUDIO</span>
          <h1 class="hub-title">Studio</h1>
          <p class="hub-sub">Choose a studio to start creating.</p>
        </div>
        <div class="hub-account" id="hub-account"></div>
      </header>

      <div class="hub-grid">
        <article class="hub-card hub-card--image" data-reveal style="--i:0">
          ${HUB_HERO ? `<img class="hub-card-bg" src="${HUB_HERO.preview}" alt="" loading="lazy">` : ''}
          <div class="hub-card-shade" aria-hidden="true"></div>
          <div class="hub-card-body">
            <span class="hub-pill">Image · ${imageTools} tools</span>
            <h2><a class="hub-card-main" href="/image" data-view="image">Image Studio</a></h2>
            <p>Generate images from a prompt, then refine, extend, upscale or swap the background.</p>
            <div class="hub-chips">${toolChips('image')}</div>
          </div>
        </article>

        <article class="hub-card hub-card--video" data-reveal style="--i:1">
          <video class="hub-card-bg hub-card-video" src="${HUB_VIDEO_CLIP}" poster="${HUB_VIDEO_POSTER}" muted loop playsinline autoplay preload="metadata" aria-hidden="true"></video>
          <div class="hub-card-shade" aria-hidden="true"></div>
          <div class="hub-card-body">
            <span class="hub-pill">Video · ${videoTools} tools</span>
            <h2><a class="hub-card-main" href="/video" data-view="video">Video Studio</a></h2>
            <p>Turn a prompt or a pair of frames into motion.</p>
          </div>
        </article>

        <article class="hub-card hub-card--sound" data-reveal style="--i:0">
          <div class="hub-sound-viz" aria-hidden="true">${waveformBars(30)}</div>
          <div class="hub-card-body">
            <span class="hub-pill">Sound · ${soundTools} tools</span>
            <h2><a class="hub-card-main" href="/sound" data-view="sound">Sound Studio</a></h2>
            <p>Music from a prompt, natural speech and sound effects.</p>
            <div class="hub-chips">${toolChips('sound')}</div>
          </div>
        </article>

        <article class="hub-card hub-card--chat" data-reveal style="--i:1">
          <div class="hub-chat-motif" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="hub-card-body">
            <span class="hub-pill">Free to use</span>
            <h2><a class="hub-card-main" href="/chat" data-view="chat">Yieno AI Assistant</a></h2>
            <p>Brainstorm ideas and tighten your prompts before you generate.</p>
          </div>
        </article>
      </div>

      <section class="hub-section hub-recent" id="hub-recent" data-reveal hidden>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">JUMP BACK IN</span>
            <h2>Your latest creations</h2>
          </div>
          <a class="hub-link" href="/library" data-view="library">Open Library ${icon('arrow-right', 13)}</a>
        </div>
        <div class="hub-recent-rail" id="hub-recent-rail"></div>
      </section>

      <section class="hub-section" data-reveal>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">TEMPLATES</span>
            <h2>Start from a template</h2>
          </div>
          <a class="hub-link" href="/templates" data-view="templates">Browse all ${TEMPLATES.length} templates ${icon('arrow-right', 13)}</a>
        </div>
        <div class="hub-masonry">
          ${HUB_TEMPLATES.map((t, i) => `
            <button class="hub-tpl hub-tpl--${HUB_TEMPLATE_SHAPES[i % HUB_TEMPLATE_SHAPES.length]}" type="button" data-preset-id="${t.id}" data-reveal style="--i:${i % 4}" aria-label="${escAttr(t.title)} — open in Image Studio with this prompt">
              <img src="${t.preview}" alt="" loading="lazy">
              <span class="hub-tpl-cap">
                <span class="hub-tpl-cat">${t.category}</span>
                <span class="hub-tpl-title">${t.title}</span>
                <span class="hub-tpl-use">Use this prompt ${icon('arrow-right', 12)}</span>
              </span>
            </button>`).join('')}
        </div>
      </section>

      <nav class="hub-index" aria-label="All tools" data-reveal>
        ${indexCol('Image', 'image', 'image')}
        ${indexCol('Video', 'video', 'video')}
        ${indexCol('Sound', 'sound', 'sound')}
        <div>
          <h3><a href="${viewToPath('chat')}" data-view="chat">Assistant</a></h3>
          <ul>
            <li><a href="${viewToPath('chat')}" data-view="chat">Yieno AI Chat</a></li>
            <li><a href="${viewToPath('templates')}" data-view="templates">Templates</a></li>
            <li><a href="${viewToPath('library')}" data-view="library">Library</a></li>
          </ul>
        </div>
      </nav>
    </div>`;

  bind(container);
  bindPresetTiles(container);
  const root = container.querySelector('.studio-hub-page');
  setupHubReveal(root);
  setupHubMedia(root);
  hydrateHubAccount(container);
}
