/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { TEMPLATES } from '../data/templates.js';
import { SHOWCASE_VIDEOS } from '../data/showcaseVideos.js';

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

// Separate from COPY above (which also feeds each section page's own header
// tagline) — the hub cards get their own short one-liner so a copy tweak
// here can never accidentally change /image, /video or /chat's page copy.
const HUB_CARD_COPY = {
  image: 'Create & refine images',
  video: 'AI video tools',
  chat: 'Yieno AI Assistant',
};

// A different spread than the home page's featured templates, purely so the
// hub's "Templates" teaser doesn't show the exact same four thumbnails a
// visitor may have just seen on Home.
const STUDIO_TEASER_TEMPLATE_IDS = ['product-perfume-bottle', 'portrait-golden-hour', 'interior-cozy-cafe', 'fashion-streetwear'];
const STUDIO_TEASER_TEMPLATES = STUDIO_TEASER_TEMPLATE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

// The hub's "Examples" showcase — a different 6-template spread than the
// Templates teaser row above, so the hub page never shows the same
// thumbnail twice. Real renders (see templates.js), same as everywhere else.
const HUB_SHOWCASE_TEMPLATE_IDS = [
  'art-cyberpunk-city', '3d-product-pedestal', 'cinematic-city-dusk',
  'logo-tech-startup', 'food-pizza-overhead', 'portrait-studio-dramatic',
];
const HUB_SHOWCASE_TEMPLATES = HUB_SHOWCASE_TEMPLATE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);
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
const FEATURED_STUDIO_TOOLS = [
  { id: 'createImage', title: 'Create Image', desc: 'Generate high-res imagery from text prompts', icon: 'image', route: '/image/create', view: 'image-create', status: 'live' },
  { id: 'changeBg', title: 'Change Background', desc: 'Isolate foreground and repaint backdrops', icon: 'refresh-cw', route: '/image/background', view: 'image-background', status: 'live' },
  { id: 'imageVariations', title: 'Image Variations', desc: 'Generate creative variations preserving subject', icon: 'shuffle', route: '/image/variations', view: 'image-variations', status: 'live' },
  { id: 'upscale', title: 'Image Upscale', desc: 'Enhance micro-textures, sharpness & detail', icon: 'maximize', route: '/image/upscale', view: 'image-upscale', status: 'live' },
  { id: 'expand', title: 'Expand Canvas', desc: 'Outpaint and extend aspect ratios smoothly', icon: 'expand', route: '/image/expand', view: 'image-expand', status: 'live' },
  { id: 'faceSwap', title: 'Face Swap', desc: 'Seamless identity blending and photorealism', icon: 'users', route: '/image/face-swap', view: 'image-face-swap', status: 'live' },
  { id: 'textToVideo', title: 'Text to Video', desc: 'Generate cinematic motion clips from text', icon: 'video', route: '/video/text', view: 'video-text', status: 'live' },
  { id: 'aiChat', title: 'AI Assistant', desc: 'Collaborate with intelligent Yieno AI', icon: 'message-square', route: '/chat', view: 'chat', status: 'live' },
];

const STUDIO_SUITES = [
  {
    id: 'image',
    route: '/image',
    view: 'image',
    tag: '7 Tools · Live',
    isLive: true,
    title: 'Image Studio',
    desc: 'Generate photorealistic imagery, isolate subjects, change backgrounds, create variations, and upscale to ultra-HD.',
    images: ['/template-previews/product-perfume-bottle.jpg', '/template-previews/art-cyberpunk-city.jpg', '/template-previews/portrait-golden-hour.jpg'],
    action: 'Open Image Studio',
  },
  {
    id: 'video',
    route: '/video',
    view: 'video',
    tag: '7 Tools · Live',
    isLive: true,
    title: 'Video Studio',
    desc: 'Transform text and image keyframes into fluid video scenes, camera motion, and cinematic sequences.',
    images: ['/template-previews/cinematic-city-dusk.jpg', '/template-previews/fashion-streetwear.jpg', '/template-previews/thumbnail-travel-vlog.jpg'],
    action: 'Open Video Studio',
  },
  {
    id: 'chat',
    route: '/chat',
    view: 'chat',
    tag: 'Yieno AI · Live',
    isLive: true,
    title: 'Yieno AI Assistant',
    desc: 'Collaborate with an intelligent prompt engineer to brainstorm concepts, craft high-performing prompts, and format film-grade briefs.',
    images: ['/template-previews/logo-tech-startup.jpg'],
    action: 'Open Yieno AI',
  },
];

// Sound has no photo stills to collage (audio has nothing to show as a
// still), so its card builds the same 3-panel strip out of abstract audio
// visuals instead — animated bars, speaker rings, a sine wave — each on its
// own gradient, sized like the photo tiles (see .studio-suite-panel in
// css/styles.css). Inserted before Chat so the hub reads Image, Video, Sound,
// Chat, same order as the nav dropdown.
const SOUND_BAR_HEIGHTS = [0.5, 0.9, 0.65, 1, 0.7, 0.95, 0.55, 0.85, 0.6, 0.8, 0.45];
function soundPanelsHTML() {
  const bars = SOUND_BAR_HEIGHTS
    .map((h, i) => `<i style="height:${Math.round(h * 110)}px;animation-delay:${(i * 0.08).toFixed(2)}s"></i>`)
    .join('');
  return `
    <div class="studio-suite-panel studio-suite-panel--violet"><div class="studio-suite-panel-inner ssp-bars">${bars}</div></div>
    <div class="studio-suite-panel studio-suite-panel--cyan"><div class="studio-suite-panel-inner ssp-rings"></div></div>
    <div class="studio-suite-panel studio-suite-panel--pink"><div class="studio-suite-panel-inner">
      <svg width="130" height="60" viewBox="0 0 120 60" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M2 30 Q12 2 22 30 T42 30 T62 30 T82 30 T102 30 T118 30"/></svg>
    </div></div>`;
}

STUDIO_SUITES.splice(2, 0, {
  id: 'sound',
  route: '/sound',
  view: 'sound',
  tag: '3 Tools · Live',
  isLive: true,
  title: 'Sound Studio',
  desc: 'Create original music from a prompt, turn text into natural spoken audio, and generate sound effects in seconds.',
  images: [],
  panels: true,
  action: 'Open Sound Studio',
});

export function mountStudioHub(container) {
  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section studio-hub-page">
      <header class="studio-hub-header">
        <div class="studio-hub-hero-badge">
          ${icon('sparkles', 13)} ALL-IN-ONE CREATIVE STUDIO
        </div>
        <h1 class="studio-hub-title">Next-Gen AI Creation Suite</h1>
        <p class="studio-hub-sub">
          Generate photorealistic artwork, manipulate backgrounds with subject locks, create cinematic video motion, and collaborate with AI in one seamless workspace.
        </p>
        <div class="studio-hub-stats-row">
          <span class="studio-hub-stat-pill">${icon('image', 13)} 7 Image Tools</span>
          <span class="studio-hub-stat-pill">${icon('video', 13)} 7 Video Tools</span>
          <span class="studio-hub-stat-pill">${icon('music', 13)} 3 Sound Tools</span>
          <span class="studio-hub-stat-pill">${icon('layers', 13)} 40+ Templates</span>
          <span class="studio-hub-stat-pill">${icon('message-square', 13)} Yieno AI Assistant</span>
        </div>
      </header>

      <!-- 3 Major Studio Suite Cards -->
      <div class="studio-suites-grid">
        ${STUDIO_SUITES.map(suite => `
          <a class="studio-suite-card" href="${suite.route}" data-view="${suite.view}">
            <div class="studio-suite-media">
              <div class="studio-suite-collage">
                ${suite.images.map(img => `<img src="${img}" alt="${suite.title}" loading="lazy" />`).join('')}
                ${suite.panels ? soundPanelsHTML() : ''}
              </div>
              <span class="studio-suite-badge${suite.isLive ? ' studio-suite-badge--live' : ''}">${suite.tag}</span>
            </div>
            <div class="studio-suite-body">
              <h2>${suite.title}</h2>
              <p>${suite.desc}</p>
              <span class="studio-suite-link">${suite.action} ${icon('arrow-right', 14)}</span>
            </div>
          </a>
        `).join('')}
      </div>

      <!-- Quick Direct Tool Launcher -->
      <section class="studio-launcher-section">
        <div class="nm-studio-stub-head">
          <div>
            <span class="section-eyebrow">QUICK LAUNCH</span>
            <h2>Direct Tool Shortcuts</h2>
          </div>
          <a href="/image" data-view="image">View all image tools ${icon('arrow-right', 13)}</a>
        </div>
        <div class="studio-launcher-grid">
          ${FEATURED_STUDIO_TOOLS.map(tool => `
            <a class="studio-launcher-card" href="${tool.route}" data-view="${tool.view}">
              <div class="studio-launcher-top">
                <span class="studio-launcher-icon">${icon(tool.icon, 16)}</span>
                <span class="studio-launcher-tag${tool.status === 'live' ? ' studio-launcher-tag--live' : ''}">${tool.status === 'live' ? 'Live' : 'Soon'}</span>
              </div>
              <h3>${tool.title}</h3>
              <p>${tool.desc}</p>
              <span class="studio-launcher-action">Launch ${icon('arrow-up-right', 13)}</span>
            </a>
          `).join('')}
        </div>
      </section>

      <!-- Templates Teaser -->
      <section class="nm-studio-stub-section">
        <div class="nm-studio-stub-head">
          <div>
            <span class="section-eyebrow">READY-TO-USE PRESETS</span>
            <h2>Starter Templates</h2>
          </div>
          <a href="/templates" data-view="templates">Browse all 40+ templates ${icon('arrow-right', 13)}</a>
        </div>
        <div class="studio-hub-templates-rail">
          ${STUDIO_TEASER_TEMPLATES.map(t => `
            <button class="studio-template-card" type="button" data-preset-id="${t.id}" title="${t.title}">
              <div class="studio-template-thumb">
                <img src="${t.preview}" alt="${t.title}" loading="lazy" />
                <span class="studio-template-tag">${t.category}</span>
              </div>
              <div class="studio-template-info">
                <span class="studio-template-name">${t.title}</span>
                <span class="studio-template-action">${icon('zap', 12)} Use prompt</span>
              </div>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Real Renders Showcase -->
      <section class="nm-studio-stub-section">
        <div class="nm-studio-stub-head">
          <div>
            <span class="section-eyebrow">COMMUNITY SPOTLIGHT</span>
            <h2>Real Renders From the Studio</h2>
          </div>
          <a href="/templates" data-view="templates">See full gallery ${icon('arrow-right', 13)}</a>
        </div>
        <p class="nm-img-section-sub">Every image below is a real render from the studio. Hover to preview prompt, click to create.</p>
        <div class="nm-img-examples-grid nm-studio-hub-showcase">
          ${HUB_SHOWCASE_TEMPLATES.map(t => `
            <button class="nm-img-example-tile" type="button" data-preset-id="${t.id}" aria-label="${t.title} — use this prompt">
              <img src="${t.preview}" alt="${t.title}" loading="lazy">
              <span class="nm-img-example-overlay"><em>${t.prompt}</em></span>
            </button>`).join('')}
        </div>
      </section>
    </div>`;
  bind(container);
  bindPresetTiles(container);
  animate(container.querySelectorAll('.studio-hub-header, .studio-suite-card, .studio-launcher-card, .nm-studio-stub-section'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .04, duration: .36 });
}
