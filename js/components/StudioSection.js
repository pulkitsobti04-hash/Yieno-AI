/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { TEMPLATES } from '../data/templates.js';

const COPY = {
  image: { title: 'Image tools.', sub: 'Create, refine, and transform images in one studio.' },
  video: { title: 'Video tools.', sub: 'Plan every scene, motion, and finishing touch.' },
  chat: { title: 'AI Chat.', sub: 'Your always-on creative collaborator.' },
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
      <span class="section-eyebrow">Popular styles</span>
      <div class="nm-studio-stub-head"><h2>Quick-start presets</h2></div>
      <p class="nm-img-section-sub">Pick a look — it opens Create Image with the prompt ready to go.</p>
      <div class="nm-img-presets-row">
        ${POPULAR_STYLES.map(t => `
          <button class="nm-img-preset-card" type="button" data-preset-id="${t.id}">
            <img src="${t.preview}" alt="${t.title}" loading="lazy">
            <span>${t.title}</span>
          </button>`).join('')}
      </div>
    </section>`;
}

function imageExamplesSection() {
  return `
    <section class="nm-img-examples-section">
      <span class="section-eyebrow">Real output</span>
      <div class="nm-studio-stub-head"><h2>Examples from the studio</h2></div>
      <p class="nm-img-section-sub">Every image below is a real render, not concept art. Hover for the prompt.</p>
      <div class="nm-img-examples-grid">
        ${EXAMPLES_GALLERY.map(t => `
          <button class="nm-img-example-tile" type="button" data-preset-id="${t.id}" aria-label="${t.title} — use this prompt">
            <img src="${t.preview}" alt="${t.title}" loading="lazy">
            <span class="nm-img-example-overlay"><em>${t.prompt}</em></span>
          </button>`).join('')}
      </div>
    </section>`;
}

function imageTemplatesStripSection() {
  return `
    <section class="nm-studio-stub-section">
      <div class="nm-studio-stub-head">
        <h2>Templates for images</h2>
        <a href="/templates" data-view="templates">See all templates ${icon('arrow-right', 13)}</a>
      </div>
      <div class="nm-studio-stub-row">
        ${IMAGE_TEMPLATES_STRIP.map(t => `
          <button class="nm-studio-stub-tile nm-studio-stub-tile--clickable" type="button" data-preset-id="${t.id}" aria-label="${t.title} — use this prompt">
            <img src="${t.preview}" alt="${t.title}" loading="lazy">
          </button>`).join('')}
      </div>
    </section>`;
}

function card(tool) {
  const media = TOOL_MEDIA[tool.id];
  const alt = `${tool.title} example`;
  const inner = media?.images.length
    ? media.images.map(src => `<img src="${src}" alt="${alt}" loading="lazy">`).join('')
    : `<div class="nm-studio-card-art">${icon(tool.icon, 28)}</div>`;
  const mediaClass = MEDIA_CLASS[media?.treatment] || '';
  const isLive = tool.status === 'live';

  return `
    <a class="nm-studio-tool-card glass" href="${tool.route}" data-view="${tool.view}">
      <div class="nm-studio-card-media${mediaClass}">
        ${inner}
        <div class="nm-studio-card-badges">
          <span class="nm-studio-card-icon">${icon(tool.icon, 15)}</span>
          ${isLive 
            ? '<span class="nm-studio-live-tag">Live</span>' 
            : '<span class="nm-studio-soon">Soon</span>'}
        </div>
      </div>
      <div class="nm-studio-card-body">
        <div class="nm-studio-card-title-row">
          <h3>${tool.title}</h3>
        </div>
        <p>${tool.desc}</p>
        <span class="nm-studio-card-link">${isLive ? 'Launch studio' : 'Preview tool'} ${icon('arrow-right', 13)}</span>
      </div>
    </a>`;
}

export function mountStudioSection(container, section) {
  const copy = COPY[section];
  const tools = toolsForSection(section);
  // Only /image is furnished with the extra presets/examples/templates
  // sections for now — this brief's scope is /image specifically, and video
  // generation isn't wired yet so a "quick-start preset" or "try this prompt"
  // flow there would send someone into a tool that can't act on it.
  const extra = section === 'image' ? `${imagePresetsSection()}${imageExamplesSection()}${imageTemplatesStripSection()}` : '';
  container.innerHTML = `<div class="creator-wrap view-enter nm-studio-section"><header class="studio-header"><div class="studio-header-text"><span class="section-eyebrow">${section}</span><h1>${copy.title}</h1><p>${copy.sub}</p></div></header><div class="nm-section-tool-grid">${tools.map(card).join('')}</div>${extra}</div>`;
  bind(container);
  if (section === 'image') bindPresetTiles(container);
  animate(container.querySelectorAll('.studio-header, .nm-studio-tool-card'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .05, duration: .36 });
}
export function mountStudioHub(container) {
  const sections = ['image', 'video', 'chat'];
  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section">
      <header class="studio-header">
        <div class="studio-header-text">
          <span class="section-eyebrow">Studio</span>
          <h1>What do you want to create?</h1>
          <p>Explore every image, video, and chat tool in the Yieno studio.</p>
        </div>
      </header>

      <div class="nm-studio-hub-grid">${sections.map(section => {
        const count = toolsForSection(section).length;
        const ico = section === 'chat' ? 'message-square' : section;
        const soon = section === 'video';
        return `<a class="nm-studio-hub-card" href="/${section}" data-view="${section}">${icon(ico, 24)}<span class="nm-studio-hub-card-meta">${count} tool${count === 1 ? '' : 's'}${soon ? '<em>Soon</em>' : ''}</span><h2>${section}</h2><p>${HUB_CARD_COPY[section]}</p>${icon('arrow-right', 16)}</a>`;
      }).join('')}</div>

      <section class="nm-studio-stub-section">
        <div class="nm-studio-stub-head">
          <h2>Templates</h2>
          <a href="/templates" data-view="templates">Browse all ${icon('arrow-right', 13)}</a>
        </div>
        <div class="nm-studio-stub-row">${STUDIO_TEASER_TEMPLATES.map(t => `<div class="nm-studio-stub-tile"><img src="${t.preview}" alt="${t.title}" loading="lazy"></div>`).join('')}</div>
      </section>

      <section class="nm-studio-stub-section">
        <div class="nm-studio-stub-head">
          <h2>Examples</h2>
          <a href="/templates" data-view="templates">See all ${icon('arrow-right', 13)}</a>
        </div>
        <p class="nm-img-section-sub">Real renders from the studio, not concept art. Hover for the prompt, click to try it.</p>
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
  animate(container.querySelectorAll('.studio-header, .nm-studio-hub-card, .nm-studio-stub-section'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .06, duration: .38 });
}
