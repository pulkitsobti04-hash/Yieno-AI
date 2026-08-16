/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { TEMPLATES } from '../data/templates.js';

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
    eyebrow: 'CREATIVE COPILOT',
    title: 'AI Assistant & Prompt Engineer',
    sub: 'Your always-on creative collaborator for prompt engineering, brainstorming, and design briefs.',
  },
};

// Separate from COPY above (which also feeds each section page's own header
// tagline) — the hub cards get their own short one-liner so a copy tweak
// here can never accidentally change /image, /video or /chat's page copy.
const HUB_CARD_COPY = {
  image: 'Create & refine images',
  video: 'AI video tools',
  chat: 'AI assistant — free',
};

// A different spread than the home page's featured templates, purely so the
// hub's "Templates" teaser doesn't show the exact same four thumbnails a
// visitor may have just seen on Home.
const STUDIO_TEASER_TEMPLATE_IDS = ['product-perfume-bottle', 'portrait-golden-hour', 'interior-cozy-cafe', 'fashion-streetwear'];
const STUDIO_TEASER_TEMPLATES = STUDIO_TEASER_TEMPLATE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

// The hub's "Examples" showcase — a different 6-template spread than the
// Templates teaser row above, so the hub page never shows the same
// thumbnail twice. Real Cloudflare renders, same as everywhere else.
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

  textToVideo:  { treatment: 'hero', images: ['/template-previews/art-cyberpunk-city.jpg'], sample: true },
  frameToVideo: { treatment: 'duo',  images: ['/template-previews/portrait-studio-headshot.jpg', '/template-previews/portrait-golden-hour.jpg'], sample: true },
  smartShot:    { treatment: 'hero', images: ['/template-previews/thumbnail-travel-vlog.jpg'], sample: true },
  editVideo:    { treatment: 'duo',  images: ['/template-previews/cinematic-city-dusk.jpg', '/template-previews/cinematic-desert-hero.jpg'], sample: true },
  motionSync:   { treatment: 'hero', images: ['/template-previews/fashion-streetwear.jpg'], sample: true },
  lipSync:      { treatment: 'hero', images: ['/template-previews/portrait-studio-dramatic.jpg'], sample: true },
  relight:      { treatment: 'hero', images: ['/template-previews/product-perfume-bottle.jpg'], sample: true },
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
  const inner = media?.images.length
    ? media.images.map(src => `<img src="${src}" alt="${alt}" loading="lazy">`).join('')
    : `<div class="nm-studio-card-art">${icon(tool.icon, 32)}</div>`;
  const mediaClass = MEDIA_CLASS[media?.treatment] || '';
  const isLive = tool.status === 'live';

  return `
    <a class="nm-studio-tool-card" href="${tool.route}" data-view="${tool.view}">
      <div class="nm-studio-card-media${mediaClass}">
        ${inner}
        <div class="nm-studio-card-badges">
          <span class="nm-studio-card-icon-pill">${icon(tool.icon, 14)}</span>
          ${isLive 
            ? '<span class="nm-studio-live-tag">Live</span>' 
            : '<span class="nm-studio-soon-tag">Soon</span>'}
        </div>
      </div>
      <div class="nm-studio-card-body">
        <h3>${tool.title}</h3>
        <p>${tool.desc}</p>
        <span class="nm-studio-card-link">${isLive ? 'Launch studio' : 'Preview tool'} ${icon('arrow-right', 13)}</span>
      </div>
    </a>`;
}

export function mountStudioSection(container, section) {
  const copy = COPY[section];
  const tools = toolsForSection(section);
  const isImage = section === 'image';
  const extra = isImage ? `${imagePresetsSection()}${imageTemplatesStripSection()}${imageExamplesSection()}` : '';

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
        ${isImage ? `
        <div class="studio-section-hero-actions">
          <a class="btn btn-primary btn-md" href="/image/create" data-view="image-create">
            ${icon('zap', 14)} Open Image Studio
          </a>
          <a class="btn btn-secondary btn-md" href="/templates" data-view="templates">
            ${icon('layers', 14)} Browse Templates
          </a>
        </div>` : ''}
      </header>

      <div class="nm-section-tool-grid">${tools.map(card).join('')}</div>
      ${extra}
    </div>`;

  bind(container);
  if (isImage) bindPresetTiles(container);
  animate(container.querySelectorAll('.studio-section-hero, .nm-studio-tool-card, .nm-img-presets-section, .nm-studio-stub-section, .nm-img-examples-section'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .04, duration: .35 });
}
const FEATURED_STUDIO_TOOLS = [
  { id: 'createImage', title: 'Create Image', desc: 'Generate high-res imagery from text prompts', icon: 'image', route: '/image/create', view: 'image-create', status: 'live' },
  { id: 'changeBg', title: 'Change Background', desc: 'Isolate foreground and repaint backdrops', icon: 'refresh-cw', route: '/image/background', view: 'image-background', status: 'live' },
  { id: 'imageVariations', title: 'Image Variations', desc: 'Generate creative variations preserving subject', icon: 'shuffle', route: '/image/variations', view: 'image-variations', status: 'live' },
  { id: 'upscale', title: 'Image Upscale', desc: 'Enhance micro-textures, sharpness & detail', icon: 'maximize', route: '/image/upscale', view: 'image-upscale', status: 'live' },
  { id: 'expand', title: 'Expand Canvas', desc: 'Outpaint and extend aspect ratios smoothly', icon: 'expand', route: '/image/expand', view: 'image-expand', status: 'live' },
  { id: 'faceSwap', title: 'Face Swap', desc: 'Seamless identity blending and photorealism', icon: 'users', route: '/image/face-swap', view: 'image-face-swap', status: 'live' },
  { id: 'textToVideo', title: 'Text to Video', desc: 'Generate cinematic motion clips from text', icon: 'video', route: '/video/text', view: 'video-text', status: 'soon' },
  { id: 'aiChat', title: 'AI Assistant', desc: 'Collaborate with intelligent prompt copilot', icon: 'message-square', route: '/chat', view: 'chat', status: 'live' },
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
    tag: '7 Tools · In Beta',
    isLive: false,
    title: 'Video Studio',
    desc: 'Transform text and image keyframes into fluid video scenes, camera motion, and cinematic sequences.',
    images: ['/template-previews/cinematic-city-dusk.jpg', '/template-previews/fashion-streetwear.jpg', '/template-previews/thumbnail-travel-vlog.jpg'],
    action: 'Explore Video Studio',
  },
  {
    id: 'chat',
    route: '/chat',
    view: 'chat',
    tag: 'Unlimited · Free',
    isLive: true,
    title: 'AI Assistant',
    desc: 'Collaborate with an intelligent prompt engineer to brainstorm concepts, craft high-performing prompts, and format briefs.',
    images: ['/template-previews/logo-tech-startup.jpg'],
    action: 'Start AI Chat',
  },
];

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
          <span class="studio-hub-stat-pill">${icon('layers', 13)} 40+ Templates</span>
          <span class="studio-hub-stat-pill">${icon('message-square', 13)} Free AI Chat</span>
        </div>
      </header>

      <!-- 3 Major Studio Suite Cards -->
      <div class="studio-suites-grid">
        ${STUDIO_SUITES.map(suite => `
          <a class="studio-suite-card" href="${suite.route}" data-view="${suite.view}">
            <div class="studio-suite-media">
              <div class="studio-suite-collage">
                ${suite.images.map(img => `<img src="${img}" alt="${suite.title}" loading="lazy" />`).join('')}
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
