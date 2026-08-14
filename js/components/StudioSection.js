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
  editVideo:    { treatment: 'duo',  images: ['/previews/news.jpg', '/previews/vfx.jpg'], sample: true },
  motionSync:   { treatment: 'hero', images: ['/template-previews/fashion-streetwear.jpg'], sample: true },
  lipSync:      { treatment: 'hero', images: ['/previews/talking-head.jpg'], sample: true },
  relight:      { treatment: 'hero', images: ['/template-previews/product-perfume-bottle.jpg'], sample: true },
};
const MEDIA_CLASS = { duo: ' nm-studio-card-media--duo', framed: ' nm-studio-card-media--framed', cutout: ' nm-studio-card-media--cutout' };

function bind(container) { container.querySelectorAll('[data-view]').forEach(a => a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view })); })); }

function card(tool) {
  const media = TOOL_MEDIA[tool.id];
  const alt = `${tool.title} example`;
  const inner = media?.images.length
    ? media.images.map(src => `<img src="${src}" alt="${alt}" loading="lazy">`).join('')
    : `<div class="nm-studio-card-art">${icon(tool.icon, 28)}</div>`;
  const mediaClass = MEDIA_CLASS[media?.treatment] || '';
  return `<a class="nm-studio-tool-card" href="${tool.route}" data-view="${tool.view}"><div class="nm-studio-card-media${mediaClass}">${inner}<span class="nm-studio-card-icon">${icon(tool.icon, 16)}</span>${media?.sample ? '<span class="nm-studio-sample-tag">Sample</span>' : ''}${tool.status === 'soon' ? '<span class="nm-studio-soon">Soon</span>' : ''}</div><div class="nm-studio-card-body"><h3>${tool.title}</h3><p>${tool.desc}</p><span>${tool.status === 'live' ? 'Open tool' : 'View tool'} ${icon('arrow-right', 14)}</span></div></a>`;
}

export function mountStudioSection(container, section) { const copy = COPY[section]; const tools = toolsForSection(section); container.innerHTML = `<div class="creator-wrap view-enter nm-studio-section"><header class="studio-header"><div class="studio-header-text"><span class="section-eyebrow">${section}</span><h1>${copy.title}</h1><p>${copy.sub}</p></div></header><div class="nm-section-tool-grid">${tools.map(card).join('')}</div></div>`; bind(container); animate(container.querySelectorAll('.studio-header, .nm-studio-tool-card'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .05, duration: .36 }); }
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
        <div class="nm-studio-stub-head"><h2>Examples</h2></div>
        <p class="nm-studio-stub-note">Real examples from the studio, coming in a later update.</p>
      </section>
    </div>`;
  bind(container);
  animate(container.querySelectorAll('.studio-header, .nm-studio-hub-card, .nm-studio-stub-section'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .06, duration: .38 });
}
