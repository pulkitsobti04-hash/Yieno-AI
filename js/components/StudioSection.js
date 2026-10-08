/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { TEMPLATES } from '../data/templates.js';
import { mountVideoLanding } from './VideoLanding.js';
import { viewToPath } from '../services/routes.js';
import { getCurrentUser } from '../services/supabaseClient.js';
import { getMyGenerations } from '../services/generations.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';
import { openImageToolsDrawer } from './ImageToolsDrawer.js';
import { SHOWCASE_VIDEOS } from '../data/showcaseVideos.js';
import { loadVideoPricing, videoCreditsFromLabel } from '../services/videoPricing.js';

// Video tool cards show a live price label; fetch the table once so it fills in.
loadVideoPricing().catch(() => {});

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
// background-removed (Change Background).
const TOOL_MEDIA = {
  createImage:     { treatment: 'hero',   images: ['/template-previews/product-perfume-bottle.jpg'] },
  imageVariations: { treatment: 'duo',    images: ['/template-previews/portrait-cinematic-closeup.jpg', '/template-previews/portrait-golden-hour.jpg'] },
  upscale:         { treatment: 'hero',   images: ['/template-previews/product-watch-macro.jpg'] },
  expand:          { treatment: 'framed', images: ['/template-previews/interior-living-room.jpg'] },
  editImage:       { treatment: 'duo',    images: ['/template-previews/fashion-editorial-pose.jpg', '/template-previews/fashion-streetwear.jpg'] },
  changeBg:        { treatment: 'cutout', images: ['/template-previews/product-sneaker-studio.jpg'] },
  faceSwap:        { treatment: 'hero',   images: ['/template-previews/portrait-studio-headshot.jpg'] },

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
// Community-spotlight gallery: real renders from the library, minus the tiles that
// don't read as a rendered image at thumbnail size (white logo marks, flat gradient
// and quote-card backgrounds). Those stay available on the Templates page. The count
// is kept at 30 so 5 / 3 / 2 columns always end on a full row.
const EXAMPLES_EXCLUDE = new Set([
  'logo-minimal-mark', 'logo-emblem-badge', 'logo-tech-startup', 'logo-coffee-shop',
  'social-quote-card', 'social-story-bg',
  'product-skincare-set', 'portrait-outdoor-candid', 'interior-modern-kitchen', 'fashion-minimal-studio',
]);
const EXAMPLES_GALLERY = TEMPLATES.filter(t => !EXAMPLES_EXCLUDE.has(t.id));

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
  if (media?.treatment === 'duo') {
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
  const isNew = tool.id === 'extractLayers' || tool.id === 'multiView';
  const is4K = tool.id === 'upscale';

  return `
    <a class="nm-studio-tool-card" href="${tool.route}" data-view="${tool.view}" style="border-radius:18px;background:#131119;border:1px solid rgba(255,255,255,0.08);overflow:hidden;transition:all .2s ease">
      <div class="nm-studio-card-media${mediaClass}">
        ${inner}
      </div>
      <div class="nm-studio-card-body">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <div style="display:flex;align-items:center;gap:6px">
            <h3 style="margin:0;font-size:16px;font-weight:700;color:var(--text-primary)">${tool.title}</h3>
            ${isNew ? '<span class="oa-tool-badge-new">NEW</span>' : ''}
            ${is4K ? '<span class="oa-tool-badge-new" style="background:var(--accent-soft);color:var(--accent);border-color:var(--accent-line)">4K</span>' : ''}
          </div>
          <span style="font-size:11px;font-weight:700;color:#DDD6FE;background:rgba(139,92,246,0.18);border:1px solid rgba(139,92,246,0.35);padding:2px 8px;border-radius:6px;display:inline-flex;align-items:center;gap:3px">
            ${icon('zap', 11)} ${tool.creditsDynamic === 'video'
              ? `<span class="js-video-cost-label">${videoCreditsFromLabel()}</span>`
              : `${tool.credits || 1} credit${(tool.credits || 1) === 1 ? '' : 's'}`}
          </span>
        </div>
        <p style="margin:0 0 12px 0;font-size:12.5px;color:var(--text-muted);line-height:1.45">${tool.desc}</p>
        <span class="nm-studio-card-link" style="color:var(--accent);font-weight:700">Launch studio ${icon('arrow-right', 13)}</span>
      </div>
    </a>`;
}

export function mountStudioSection(container, section) {
  if (section === 'video') { mountVideoLanding(container); return; }
  const copy = COPY[section];
  const tools = toolsForSection(section);
  const isImage = section === 'image';
  const isSound = section === 'sound';

  let extra = '';
  if (isImage) {
    extra = `${imagePresetsSection()}${imageTemplatesStripSection()}${imageExamplesSection()}`;
  }

  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section" style="max-width:1300px;margin:0 auto;padding:0 20px 60px">
      <header class="studio-section-hero">
        <div class="studio-section-hero-content">
          <div class="studio-section-hero-badge">
            ${icon('sparkles', 13)} ${copy.eyebrow}
          </div>
          <h1 class="studio-section-hero-title">${copy.title}</h1>
          <p class="studio-section-hero-sub">${copy.sub}</p>
        </div>
        <div class="studio-section-hero-actions" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          ${isImage ? `
            <a class="btn btn-neon-lime btn-md" href="/image/create" data-view="image-create">
              ${icon('zap', 14)} Open Image Studio
            </a>
            <button type="button" class="btn btn-secondary btn-md" id="btn-hero-tools-drawer">
              ${icon('wand', 14)} Open Tools Drawer
            </button>
            <a class="btn btn-secondary btn-md" href="/templates" data-view="templates">
              ${icon('layers', 14)} Browse Templates
            </a>` : ''}
          ${isSound ? `
            <a class="btn btn-neon-lime btn-md" href="/sound/create" data-view="sound-create">
              ${icon('music', 14)} Open Audio Studio
            </a>` : ''}
        </div>
      </header>

      <div class="nm-section-tool-grid">${tools.map(card).join('')}</div>
      ${extra}
    </div>`;

  bind(container);
  if (isImage) {
    bindPresetTiles(container);
    container.querySelector('#btn-hero-tools-drawer')?.addEventListener('click', () => {
      openImageToolsDrawer();
    });
  }
  animate(container.querySelectorAll('.studio-section-hero, .nm-studio-tool-card, .nm-img-presets-section'), { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .04, duration: .35 });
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

const QUICK_PROMPTS = {
  image: [
    'Close-up cinematic 35mm portrait of a cyberpunk wanderer, neon ocular reflections, shallow depth of field, anamorphic lens flare, raw photography 8k',
    'A single luxury holographic sneaker floating on dark reflective wet obsidian glass, high-end studio lighting, volumetric violet rim light',
    'Panoramic wide shot of a sprawling futuristic metropolis at twilight, towering skyscrapers pierced by golden sun rays, 8k cinematic concept art',
    'Ethereal celestial anime sorceress with flowing silver hair, surrounded by swirling glowing violet runes, Makoto Shinkai aesthetic, 4k digital art',
    'Macro shot of a luxury chronograph watch mechanism with glowing violet jewels and exposed gears, water droplets, cinematic studio lighting',
  ],
  video: [
    'Cinematic drone shot flying through neo-Tokyo streets at night, vibrant reflections on rain-slicked asphalt, 4k ultra-detailed volumetric lighting',
    '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k',
    'Dramatic slow motion drift of a matte black hypercar through a foggy rain-slicked mountain pass, glowing violet taillights trailing smoke',
    'Cinematic tracking shot following an armored samurai walking through glowing blossom petals in a neon-lit bamboo forest, 60fps 4k',
    'Slow push-in macro shot of glowing crystal coral in deep iridescent ocean abyss, bioluminescent particles drifting, 4k 60fps',
  ],
  sound: [
    'Deep cinematic movie trailer voice: "In a world where intelligence has no borders, one vision changes everything."',
    'Calm, soothing feminine voice guide for mindful meditation with gentle melodic undertones and crystal-clear pronunciation',
    'Dark synthwave electronic soundtrack with pulsing analog bassline, retro arpeggiated synths, and epic cinematic drums',
    'Cyberpunk ambient city soundscape with distant siren echoes, rain falling on neon signs, and low futuristic engine hums',
  ],
};

const VIDEO_SCENES = [
  { id: 'scene-tokyo', label: '🏙️ Tokyo Rain', clip: '/videos/showcase/video_01_tokyo_drone.mp4', poster: '/template-previews/cinematic-city-dusk.jpg', prompt: 'Cinematic drone shot flying through neo-Tokyo streets at night, vibrant reflections on rain-slicked asphalt' },
  { id: 'scene-sneaker', label: '👟 Sneaker 360', clip: '/videos/showcase/video_02_sneaker_orbit.mp4', poster: '/template-previews/product-sneaker-studio.jpg', prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass' },
  { id: 'scene-cyberpunk', label: '👤 Cyberpunk 35mm', clip: '/videos/showcase/video_03_cyberpunk_portrait.mp4', poster: '/template-previews/portrait-cinematic-closeup.jpg', prompt: 'Cinematic close-up portrait of a cyberpunk wanderer with glowing ocular implants, shallow depth of field' },
  { id: 'scene-drift', label: '🏎️ Hypercar Drift', clip: '/videos/showcase/video_08_hypercar_drift.mp4', poster: '/template-previews/cinematic-desert-hero.jpg', prompt: 'Dramatic slow motion drift of a matte black hypercar through foggy mountain pass with glowing violet taillights' },
];

const IMAGE_PRESETS = [
  { id: 'img-photo', label: '✨ Photorealism', preview: '/template-previews/portrait-cinematic-closeup.jpg', title: 'Cinematic Portrait', prompt: 'Close-up cinematic 35mm portrait of a cyberpunk wanderer, neon ocular reflections, shallow depth of field' },
  { id: 'img-sneaker', label: '👟 Product 3D', preview: '/template-previews/product-sneaker-studio.jpg', title: 'Cyber Sneaker', prompt: 'A single white sneaker floating on a dark reflective surface, high-end studio lighting, volumetric violet rim light' },
  { id: 'img-city', label: '🌆 Cyber City', preview: '/template-previews/art-cyberpunk-city.jpg', title: 'Neo-Metropolis', prompt: 'Panoramic wide shot of a sprawling futuristic metropolis at twilight, towering skyscrapers, 8k cinematic concept art' },
  { id: 'img-perfume', label: '🌸 Luxury Perfume', preview: '/template-previews/product-perfume-bottle.jpg', title: 'Monolith Perfume', prompt: 'Luxury perfume bottle on polished black marble monolith with gentle water ripples, dramatic side lighting' },
];

const SOUND_TRACKS = [
  { id: 'snd-rachel', label: 'Rachel (Narrator)', file: '/voice-previews/rachel.mp3', desc: 'Emotive Cinematic Voiceover' },
  { id: 'snd-george', label: 'George (Deep Voice)', file: '/voice-previews/george.mp3', desc: 'Authoritative Epic Trailer Voice' },
  { id: 'snd-music', label: 'Cyberpunk Synth OST', file: '/sound-previews/create-music-premium.mp3', desc: 'High-Tempo Neural Synthwave' },
];

function escAttr(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

const TOOL_ICON_MAP = {
  'image-create': 'zap',
  'image-upscale': 'maximize',
  'image-edit': 'wand',
  'image-face-swap': 'user',
  'image-background': 'layers',
  'image-expand': 'crop',
  'image-variations': 'grid',
  'video-text': 'video',
  'video-frame': 'film',
  'video-motion': 'zap',
  'video-smart-shot': 'camera',
  'video-relight': 'sun',
  'video-edit': 'sliders',
  'video-lip-sync': 'mic',
  'sound-speech': 'mic',
  'sound-create': 'music',
  'sound-effects': 'volume-2',
  'sound-clone': 'user',
};

function toolChips(section) {
  return toolsForSection(section)
    .map(t => {
      const ic = TOOL_ICON_MAP[t.view] || 'arrow-right';
      const renderedIcon = ic === 'music'
        ? `<span class="hub-moving-music-icon">${icon(ic, 12)}</span>`
        : icon(ic, 12);
      return `<a class="hub-chip" href="${t.route}" data-view="${t.view}">${renderedIcon} ${t.title}</a>`;
    })
    .join('');
}

export const CINEMA_CAMERA_PRESETS = [
  {
    id: 'orbit',
    name: 'Orbit 360°',
    icon: 'camera',
    clip: '/videos/showcase/video_02_sneaker_orbit.mp4',
    poster: '/videos/showcase/posters/video_02_sneaker_orbit.jpg',
    lens: 'Panavision C-Series 40mm Anamorphic · T2.0',
    shutter: '1/48s',
    iso: 'ISO 400',
    fps: '60 FPS',
    prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k',
    desc: 'Full 360-degree rotational trajectory preserving volumetric lighting and specular highlights with zero drift.',
  },
  {
    id: 'drone',
    name: 'Drone Flythrough',
    icon: 'compass',
    clip: '/videos/showcase/video_01_tokyo_drone.mp4',
    poster: '/template-previews/cinematic-city-dusk.jpg',
    lens: 'Zeiss Ultra Prime 24mm · T1.9',
    shutter: '1/96s',
    iso: 'ISO 800',
    fps: '60 FPS',
    prompt: 'Cinematic drone shot flying through neo-Tokyo streets at night, vibrant reflections on rain-slicked asphalt, 4k ultra-detailed volumetric lighting',
    desc: 'High-altitude forward aerial sweep tracking through urban canyons with multi-plane depth parallax.',
  },
  {
    id: 'drift',
    name: 'High-Speed Drift',
    icon: 'zap',
    clip: '/videos/showcase/video_08_hypercar_drift.mp4',
    poster: '/template-previews/cinematic-desert-hero.jpg',
    lens: 'ARRI Master Prime 35mm · T1.3',
    shutter: '1/120s',
    iso: 'ISO 640',
    fps: '60 FPS',
    prompt: 'Dramatic slow motion drift of a matte black hypercar through a foggy rain-slicked mountain pass, glowing violet taillights trailing smoke',
    desc: 'Ground-level chase camera matching vehicular acceleration with motion blur and tire smoke physics.',
  },
  {
    id: 'runway',
    name: 'Editorial Runway',
    icon: 'user',
    clip: '/videos/showcase/video_05_paris_runway.mp4',
    poster: '/videos/showcase/posters/video_05_paris_runway.jpg',
    lens: 'Cooke S4/i 75mm Prime · T2.0',
    shutter: '1/50s',
    iso: 'ISO 320',
    fps: '60 FPS',
    prompt: 'High fashion editorial runway walk in Paris haute couture, silk flowing garment, studio runway lighting, slow tracking shot',
    desc: 'Front-facing smooth pedestal tracking synchronized to model gait with fluid fabric dynamics.',
  },
  {
    id: 'handheld',
    name: 'Handheld 35mm',
    icon: 'eye',
    clip: '/videos/showcase/video_03_cyberpunk_portrait.mp4',
    poster: '/template-previews/portrait-cinematic-closeup.jpg',
    lens: 'Leica Summilux-C 35mm · T1.4',
    shutter: '1/48s',
    iso: 'ISO 500',
    fps: '60 FPS',
    prompt: 'Cinematic close-up portrait of a cyberpunk wanderer with glowing ocular implants, shallow depth of field, natural breathing micro-jitter',
    desc: 'Subtle human camera operator micro-movements, breathing cadence, and optical anamorphic distortion.',
  },
  {
    id: 'anime',
    name: 'Anime Dynamic Action',
    icon: 'crosshair',
    clip: '/videos/showcase/video_09_anime_samurai.mp4',
    poster: '/videos/showcase/posters/video_09_anime_samurai.jpg',
    lens: 'Custom Cel Anamorphic · f/1.2',
    shutter: '1/24s',
    iso: 'ISO 100',
    fps: '60 FPS',
    prompt: 'Cinematic tracking shot following an armored samurai walking through glowing blossom petals in a neon-lit bamboo forest, 60fps 4k',
    desc: 'Dynamic anime camera whip-pans and impact keyframes inspired by ufotable and MAPPA action sequences.',
  },
];

export const GENJUTSU_LAB_DATA = {
  title: 'Yieno Neural Motion Lab & Reality Transfer',
  subtitle: 'Temporal neural physics engine that separates human/object motion trajectories and applies them to completely recast 3D photorealistic environments without warping.',
  source: {
    label: 'Source Motion Input (Physical Capture)',
    badge: 'Live Capture Feed',
    clip: '/videos/showcase/video_05_paris_runway.mp4',
    poster: '/videos/showcase/posters/video_05_paris_runway.jpg',
    meta: '4K 60FPS Raw Actor Feed · 128 Joint Skeletal Rigging',
  },
  recast: {
    label: 'Recast Scene Output (Genjutsu 2.0)',
    badge: 'Neural Recast (FLUX + Genjutsu)',
    clip: '/videos/showcase/video_03_cyberpunk_portrait.mp4',
    poster: '/template-previews/portrait-cinematic-closeup.jpg',
    meta: 'Cyberpunk Wanderer Persona · 99.4% Temporal Consistency',
  },
  metrics: [
    { label: 'Temporal Consistency', value: '99.4%' },
    { label: 'Mesh Distortion', value: '< 0.02%' },
    { label: 'Skeletal Tracking', value: '128 Joints' },
    { label: 'Inference Latency', value: '2.4s / 5s Clip' },
  ],
};

export const COMMUNITY_PROMPT_RECIPES = [
  {
    id: 'recipe-editorial',
    title: 'Haute Couture Editorial Velvet',
    author: 'Seraphina_Vogue',
    preview: '/template-previews/fashion-editorial-pose.jpg',
    genre: 'Fashion',
    tags: ['Fashion', 'Editorial', 'Photorealistic'],
    model: 'FLUX.2 PRO',
    lens: 'Cooke S4/i 75mm · Soft Diffusion',
    lighting: 'Elinchrom Octabox Key + Lavender Rim',
    prompt: 'Avant-garde high fashion portrait in Parisian atelier, dramatic deep violet velvet sculptural gown, volumetric lavender mist, delicate silver jewelry, 35mm film grain, 8k raw magazine cover',
  },
  {
    id: 'recipe-cyberpunk',
    title: 'Neo-Shinjuku Holographic Rain',
    author: 'Kaito_Neural',
    preview: '/template-previews/art-cyberpunk-city.jpg',
    genre: 'Cinematic',
    tags: ['Cinematic', 'Sci-Fi', 'Anamorphic'],
    model: 'GROK IMAGINE',
    lens: 'Panavision 40mm Anamorphic · T2.0',
    lighting: 'Wet Asphalt Neon Reflections + Violet Rim',
    prompt: 'Cinematic wide establishing shot of cyberpunk Shinjuku alley at 3 AM during heavy rain, luminescent holographic advertisements casting purple reflections on wet pavement, steam vents, 8k masterwork',
  },
  {
    id: 'recipe-product',
    title: 'Monolith Chronograph Macro',
    author: 'LuxDesign_Studio',
    preview: '/template-previews/product-watch-macro.jpg',
    genre: 'Product',
    tags: ['Product', '3D', 'Macro'],
    model: 'GPT IMAGE 2',
    lens: 'Zeiss 100mm Macro · f/2.8',
    lighting: 'Polarized Edge Highlights + Obsidian Surface',
    prompt: 'Extreme macro commercial photography of a titanium luxury tourbillon watch on black obsidian glass, glowing violet sapphire bearings, subtle water micro-droplets, razor-sharp dial typography, 8k octane render',
  },
  {
    id: 'recipe-anime',
    title: 'Celestial Spirit Shrine Keeper',
    author: 'Aoi_Sakura',
    preview: '/template-previews/art-anime-character.jpg',
    genre: 'Anime',
    tags: ['Anime', 'Concept Art', 'Fantasy'],
    model: 'NANO BANANA 2 PRO',
    lens: 'Custom Cel Lens · f/1.4',
    lighting: 'Luminescent Wisteria Blooms + Moonbeam',
    prompt: 'Masterpiece anime illustration of a shrine maiden holding a glowing violet crystal bell beneath weeping luminous wisteria blossoms, floating spirit petals, Makoto Shinkai aesthetic, 4k digital wallpaper',
  },
];

const TRENDING_CREATIONS = [
  {
    id: 'trend-tokyo',
    type: 'video',
    title: 'Neo Tokyo Rain',
    category: 'cinematic',
    categoryLabel: 'Cinematic Video',
    model: 'GENJUTSU 2.0',
    media: '/videos/showcase/video_01_tokyo_drone.mp4',
    poster: '/template-previews/cinematic-city-dusk.jpg',
    prompt: 'Cinematic drone shot flying through neo-Tokyo streets at night, vibrant reflections on rain-slicked asphalt, 4k ultra-detailed volumetric lighting',
    author: 'Kaito_AI',
  },
  {
    id: 'trend-sneaker',
    type: 'image',
    title: 'Cyber Hologram Sneaker',
    category: 'product',
    categoryLabel: 'Product & Commercial',
    model: 'FLUX.2 PRO',
    media: '/template-previews/product-sneaker-studio.jpg',
    prompt: 'A single white sneaker floating on a dark reflective surface, high-end studio lighting, volumetric neon rim light, hyperrealistic product photography',
    author: 'Elena_V',
  },
  {
    id: 'trend-portrait',
    type: 'image',
    title: 'Anamorphic Cyber Wanderer',
    category: 'photorealistic',
    categoryLabel: 'Photorealistic 35mm',
    model: 'GROK IMAGINE',
    media: '/template-previews/portrait-cinematic-closeup.jpg',
    prompt: 'Close-up cinematic 35mm portrait of a cyberpunk wanderer, neon glowing ocular implants, shallow depth of field, anamorphic lens flare, raw photography',
    author: 'Marcus_Reel',
  },
  {
    id: 'trend-samurai',
    type: 'video',
    title: 'Anime Blade Action',
    category: 'anime',
    categoryLabel: 'Anime Key Visual',
    model: 'ANIMATION PRO',
    media: '/videos/showcase/video_09_anime_samurai.mp4',
    poster: '/videos/showcase/posters/video_09_anime_samurai.jpg',
    prompt: 'Cinematic tracking shot following an armored samurai walking through glowing blossom petals in a neon-lit bamboo forest, 60fps 4k',
    author: 'Ufotable_Vibe',
  },
  {
    id: 'trend-sneaker-video',
    type: 'video',
    title: 'Cyberpunk Sneaker 360',
    category: 'product',
    categoryLabel: 'Product & Commercial',
    model: 'GENJUTSU 2.0',
    media: '/videos/showcase/video_02_sneaker_orbit.mp4',
    poster: '/template-previews/product-sneaker-studio.jpg',
    prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k',
    author: 'StudioX',
  },
  {
    id: 'trend-celestial',
    type: 'image',
    title: 'Celestial Spirit Maiden',
    category: 'anime',
    categoryLabel: 'Anime Key Visual',
    model: 'NANO BANANA 2 PRO',
    media: '/template-previews/art-anime-character.jpg',
    prompt: 'Masterpiece anime illustration of a shrine maiden holding a glowing violet crystal bell beneath weeping luminous wisteria blossoms, Makoto Shinkai aesthetic',
    author: 'Aoi_Sakura',
  },
  {
    id: 'trend-perfume',
    type: 'image',
    title: 'Minimalist Perfume Bottle',
    category: 'product',
    categoryLabel: 'Product & Commercial',
    model: 'GPT IMAGE 2',
    media: '/template-previews/product-perfume-bottle.jpg',
    prompt: 'Luxury perfume bottle on polished black marble monolith with gentle water ripples, dramatic side lighting, gold foil typography, 8k render',
    author: 'AuraDesign',
  },
  {
    id: 'trend-city',
    type: 'image',
    title: 'Neo-Metropolis Skyline',
    category: 'cinematic',
    categoryLabel: 'Cinematic 4K',
    model: 'NANO BANANA 2',
    media: '/template-previews/cinematic-city-dusk.jpg',
    prompt: 'Panoramic wide shot of a sprawling futuristic metropolis at twilight, towering skyscrapers pierced by golden sun rays, flying vehicles, 8k cinematic concept art',
    author: 'VisualDreamer',
  },
];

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
    <div class="creator-wrap view-enter nm-studio-section studio-hub-page hub" style="max-width:1300px;margin:0 auto;padding:0 20px 72px">
      <!-- 1. SLEEK MINIMALIST STUDIO HEADER -->
      <header class="hub-header-minimal" data-reveal>
        <div class="hub-header-left">
          <div class="hub-header-eyebrow">
            <span class="hg-pulse-dot"></span>
            <span>YIENO CREATIVE SUITE 2.0</span>
            <span class="hub-header-sep">·</span>
            <span class="hub-header-credits">Free 10 Daily Credits</span>
          </div>
          <h1 class="hub-header-title">Creative Studio Hub</h1>
          <p class="hub-header-sub">
            Precision neural engines for generative image synthesis, cinematic video, character motion transfer, and expressive audio.
          </p>
        </div>

        <!-- STREAMLINED STUDIO SWITCHER -->
        <nav class="hub-studio-switcher" aria-label="Studio quick switcher">
          <a class="hub-switcher-btn" href="/image/create" data-view="image-create">
            ${icon('zap', 13)} Image
          </a>
          <a class="hub-switcher-btn" href="/video" data-view="video">
            ${icon('video', 13)} Video
          </a>
          <a class="hub-switcher-btn" href="/sound" data-view="sound">
            <span class="hub-moving-music-icon">${icon('music', 13)}</span> Sound
          </a>
          <a class="hub-switcher-btn" href="/video/motion" data-view="video-motion">
            ${icon('camera', 13)} Motion &amp; FX
          </a>
        </nav>
      </header>

      <!-- 2. LUXURY STUDIO CARDS BENTO GRID -->
      <div class="hub-grid">
        <!-- IMAGE STUDIO CARD -->
        <article class="hub-card hub-card--image" data-reveal style="--i:0">
          <img class="hub-card-bg" src="/template-previews/portrait-cinematic-closeup.jpg" alt="Image Studio Preview" loading="lazy">
          <div class="hub-card-shade" aria-hidden="true"></div>
          <div class="hub-card-body">
            <div class="hub-card-tag-row">
              <span class="hub-pill hub-pill--violet">${icon('sparkles', 12)} Image · FLUX.2 Pro</span>
              <span class="hub-live-badge">4K Precision</span>
            </div>
            <h2><a class="hub-card-main" href="/image/create" data-view="image-create">Image Studio</a></h2>
            <p>Synthesize photorealistic imagery from prompts, upscale details to 4K, remove backgrounds, and craft visual variations.</p>
            
            <div class="hub-chips">
              <a class="hub-chip" href="/image/create" data-view="image-create">${icon('zap', 12)} Text to Image</a>
              <a class="hub-chip" href="/image/upscale" data-view="image-upscale">${icon('maximize', 12)} 4K Upscale</a>
              <a class="hub-chip" href="/image/change-bg" data-view="image-background">${icon('layers', 12)} Remove BG</a>
              <a class="hub-chip" href="/image/edit" data-view="image-edit">${icon('wand', 12)} Inpaint & Edit</a>
            </div>

            <div class="hub-card-footer">
              <a class="hub-card-cta-btn" href="/image/create" data-view="image-create">
                <span>Launch Image Studio</span> ${icon('arrow-right', 14)}
              </a>
              <span class="hub-card-info">Free 10 Daily Credits</span>
            </div>
          </div>
        </article>

        <!-- VIDEO STUDIO CARD -->
        <article class="hub-card hub-card--video" data-reveal style="--i:1">
          <video class="hub-card-bg hub-card-video" id="hub-card-video-el" src="/videos/showcase/video_01_tokyo_drone.mp4" poster="/template-previews/cinematic-city-dusk.jpg" muted loop playsinline autoplay preload="metadata" aria-hidden="true"></video>
          <div class="hub-card-shade" aria-hidden="true"></div>
          
          <button type="button" class="hub-video-ctrl-btn" id="hub-video-play-toggle" title="Play / Pause Preview">
            ${icon('pause', 12)}
          </button>

          <div class="hub-card-body">
            <div class="hub-card-tag-row">
              <span class="hub-pill hub-pill--violet">${icon('zap', 12)} Video · Genjutsu 2.0</span>
              <span class="hub-live-badge">Cinematic 4K</span>
            </div>
            <h2><a class="hub-card-main" href="/video" data-view="video">Video Studio</a></h2>
            <p>Generate cinematic video clips with temporal consistency, character motion transfer, and 3D camera choreography.</p>
            
            <div class="hub-chips">
              <a class="hub-chip" href="/video" data-view="video">${icon('video', 12)} Text to Video</a>
              <a class="hub-chip" href="/video" data-view="video">${icon('zap', 12)} Motion Transfer</a>
              <a class="hub-chip" href="/video" data-view="video">${icon('camera', 12)} 3D Camera Orbit</a>
            </div>

            <div class="hub-card-footer">
              <a class="hub-card-cta-btn" href="/video" data-view="video">
                <span>Launch Video Studio</span> ${icon('arrow-right', 14)}
              </a>
              <span class="hub-card-info">Yieno Neural Motion Engine</span>
            </div>
          </div>
        </article>

        <!-- SOUND STUDIO CARD -->
        <article class="hub-card hub-card--sound" data-reveal style="--i:0">
          <div class="hub-sound-viz" id="hub-sound-viz-el" aria-hidden="true">${waveformBars(32)}</div>
          <div class="hub-card-shade" aria-hidden="true"></div>
          <div class="hub-card-body">
            <div class="hub-card-tag-row">
              <span class="hub-pill hub-pill--violet"><span class="hub-moving-music-icon">${icon('music', 13)}</span> Sound · Voice Galaxy <span class="hub-mini-sound-bars"><i></i><i></i><i></i><i></i></span></span>
              <span class="hub-live-badge">HD Audio</span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <h2><a class="hub-card-main" href="/sound" data-view="sound">Sound Studio</a></h2>
              <span class="hub-sound-moving-badge" title="Live audio engine">
                <span class="hub-moving-music-icon">${icon('music', 14)}</span>
                <span class="hub-mini-sound-bars"><i></i><i></i><i></i><i></i></span>
              </span>
            </div>
            <p>Turn text into natural emotive human speech, synthesize cinematic soundtrack scores, and craft immersive sound effects.</p>
            
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;position:relative;z-index:3;margin:2px 0">
              <button type="button" class="hub-audio-pill-btn" id="hub-audio-pill-toggle" data-file="/voice-previews/rachel.mp3">
                <span class="hub-audio-btn-icon">${icon('play', 12)}</span>
                <span id="hub-audio-pill-label">Preview Rachel Voice</span>
                <span class="hub-audio-time-pill" id="hub-audio-pill-time">0:05</span>
              </button>
            </div>

            <div class="hub-chips">
              <a class="hub-chip" href="/sound" data-view="sound">${icon('mic', 12)} Neural Speech</a>
              <a class="hub-chip" href="/sound/create" data-view="sound-create">${icon('music', 12)} Music Creation</a>
              <a class="hub-chip" href="/sound" data-view="sound">${icon('volume-2', 12)} Sound Effects</a>
            </div>

            <div class="hub-card-footer">
              <a class="hub-card-cta-btn" href="/sound" data-view="sound">
                <span>Launch Sound Studio</span> ${icon('arrow-right', 14)}
              </a>
              <span class="hub-card-info">Expressive Neural Speech</span>
            </div>
          </div>
        </article>

        <!-- MOTION & VIDEO FX CARD (YIENO GENJUTSU) -->
        <article class="hub-card hub-card--motion" data-reveal style="--i:1">
          <video class="hub-card-bg hub-card-video" id="hub-card-motion-el" src="/videos/showcase/video_02_sneaker_orbit.mp4" poster="/videos/showcase/posters/video_02_sneaker_orbit.jpg" muted loop playsinline autoplay preload="metadata" aria-hidden="true"></video>
          <div class="hub-card-shade" aria-hidden="true"></div>
          
          <button type="button" class="hub-video-ctrl-btn" id="hub-motion-play-toggle" title="Play / Pause Preview">
            ${icon('pause', 12)}
          </button>

          <div class="hub-card-body">
            <div class="hub-card-tag-row">
              <span class="hub-pill hub-pill--violet">${icon('zap', 12)} Motion · Genjutsu 2.0</span>
              <span class="hub-live-badge">60 FPS Motion</span>
            </div>
            <h2><a class="hub-card-main" href="/video/motion" data-view="video-motion">Motion &amp; Video FX</a></h2>
            <p>Transfer lifelike character motion, choreograph dynamic 3D camera orbits, and generate temporal video from keyframes.</p>
            
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;position:relative;z-index:3;margin:2px 0">
              <button type="button" class="hub-audio-pill-btn hub-motion-preview-pill" id="hub-motion-pill-toggle" data-clip="/videos/showcase/video_02_sneaker_orbit.mp4">
                <span class="hub-audio-btn-icon">${icon('video', 12)}</span>
                <span id="hub-motion-pill-label">3D Camera Orbit</span>
                <span class="hub-audio-time-pill">0:05</span>
              </button>
            </div>

            <div class="hub-chips">
              <a class="hub-chip" href="/video/motion" data-view="video-motion">${icon('zap', 12)} Motion Transfer</a>
              <a class="hub-chip" href="/video/frame" data-view="video-frame">${icon('image', 12)} Frame to Video</a>
              <a class="hub-chip" href="/video/smart-shot" data-view="video-smart-shot">${icon('camera', 12)} 3D Camera Orbit</a>
              <a class="hub-chip" href="/video/lip-sync" data-view="video-lip-sync">${icon('mic', 12)} Lip Sync 4K</a>
            </div>

            <div class="hub-card-footer">
              <a class="hub-card-cta-btn" href="/video/motion" data-view="video-motion">
                <span>Launch Motion Studio</span> ${icon('arrow-right', 14)}
              </a>
              <span class="hub-card-info">Yieno Temporal Motion Engine</span>
            </div>
          </div>
        </article>
      </div>

      <!-- 3. RECENT GENERATIONS (IF SIGNED IN) -->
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

      <!-- 3. YIENO CINEMATIC OPTICS & CAMERA RIG -->
      <section class="hub-section yn-cinema-rig-section" data-reveal>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">VIRTUAL CINEMATOGRAPHY RIG</span>
            <h2>Yieno Cinema Director &amp; Virtual Optics Studio</h2>
            <p class="hub-section-sub">Choreograph precision camera trajectories with real-time optical physics, anamorphic distortion, and 60 FPS temporal framerates.</p>
          </div>
          <a class="hub-link" href="/video" data-view="video">Open Video Director ${icon('arrow-right', 13)}</a>
        </div>

        <div class="yn-cinema-rig-dock">
          <!-- Horizontal Trajectory Switcher Strip -->
          <div class="yn-rig-trajectories" id="hg-camera-tabs">
            ${CINEMA_CAMERA_PRESETS.map((preset, idx) => `
              <button type="button" class="hg-cam-tab-btn yn-rig-tab-btn${idx === 0 ? ' active' : ''}" data-preset-id="${preset.id}">
                <span class="yn-rig-tab-icon">${icon(preset.icon, 13)}</span>
                <span class="yn-rig-tab-name">${preset.name}</span>
                <span class="hg-cam-tab-badge">${preset.fps}</span>
              </button>
            `).join('')}
          </div>

          <!-- Compact Split Deck: Preview (left) + Telemetry & Actions (right) -->
          <div class="yn-rig-deck">
            <!-- Compact Preview Viewport -->
            <div class="yn-rig-viewport">
              <video class="yn-rig-video" id="hg-director-video" src="${CINEMA_CAMERA_PRESETS[0].clip}" poster="${CINEMA_CAMERA_PRESETS[0].poster}" muted loop playsinline autoplay preload="metadata"></video>
              <div class="yn-rig-shade" aria-hidden="true"></div>
              
              <div class="yn-rig-viewport-overlay">
                <span class="yn-rig-live-pill"><span class="hg-pulse-dot"></span> LIVE SIM</span>
                <button type="button" class="yn-rig-play-btn" id="hg-director-play-toggle" title="Play / Pause simulation">
                  ${icon('pause', 11)}
                </button>
              </div>
            </div>

            <!-- Telemetry & Controls Panel -->
            <div class="yn-rig-details">
              <div class="yn-rig-hud-row">
                <div class="yn-rig-hud-pills">
                  <span class="hg-hud-pill yn-hud-pill" id="hg-hud-lens">${CINEMA_CAMERA_PRESETS[0].lens}</span>
                  <span class="hg-hud-pill yn-hud-pill" id="hg-hud-shutter">${CINEMA_CAMERA_PRESETS[0].shutter} · ${CINEMA_CAMERA_PRESETS[0].iso}</span>
                  <span class="hg-hud-pill yn-hud-pill" id="hg-hud-fps">${CINEMA_CAMERA_PRESETS[0].fps}</span>
                </div>
              </div>

              <p class="yn-rig-desc" id="hg-hud-desc">${CINEMA_CAMERA_PRESETS[0].desc}</p>

              <div class="yn-rig-actions">
                <a class="hg-btn-director-cta yn-btn-cta" id="hg-btn-director-cta" href="/video" data-view="video-text" data-prompt="${escAttr(CINEMA_CAMERA_PRESETS[0].prompt)}">
                  ${icon('zap', 13)} Direct Camera Move
                </a>
                <button type="button" class="hg-btn-director-secondary yn-btn-sec" id="hg-btn-director-copy" data-prompt="${escAttr(CINEMA_CAMERA_PRESETS[0].prompt)}">
                  ${icon('copy', 12)} Copy Optics Prompt
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. YIENO NEURAL MOTION & REALITY LAB -->
      <section class="hub-section hg-genjutsu-lab-section" data-reveal>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">TEMPORAL MOTION TRANSFER</span>
            <h2>${GENJUTSU_LAB_DATA.title}</h2>
            <p class="hub-section-sub">${GENJUTSU_LAB_DATA.subtitle}</p>
          </div>
          <a class="hub-link" href="/video/motion" data-view="video-motion">Open Motion Studio ${icon('arrow-right', 13)}</a>
        </div>

        <div class="hg-genjutsu-box">
          <div class="hg-genjutsu-dual">
            <!-- Left Slot: Source Physical Capture -->
            <div class="hg-genjutsu-card">
              <video id="hg-genjutsu-source-vid" src="${GENJUTSU_LAB_DATA.source.clip}" poster="${GENJUTSU_LAB_DATA.source.poster}" muted loop playsinline autoplay preload="metadata"></video>
              <div class="hg-genjutsu-card-overlay">
                <span class="hg-genjutsu-tag">${GENJUTSU_LAB_DATA.source.label}</span>
                <span class="hub-live-badge">${GENJUTSU_LAB_DATA.source.badge}</span>
              </div>
              <div class="hg-genjutsu-card-bottom">
                ${icon('crosshair', 12)} <span>${GENJUTSU_LAB_DATA.source.meta}</span>
              </div>
            </div>

            <!-- Right Slot: Recast Scene Output -->
            <div class="hg-genjutsu-card">
              <video id="hg-genjutsu-recast-vid" src="${GENJUTSU_LAB_DATA.recast.clip}" poster="${GENJUTSU_LAB_DATA.recast.poster}" muted loop playsinline autoplay preload="metadata"></video>
              <div class="hg-genjutsu-card-overlay">
                <span class="hg-genjutsu-tag">${GENJUTSU_LAB_DATA.recast.label}</span>
                <span class="hub-live-badge">${GENJUTSU_LAB_DATA.recast.badge}</span>
              </div>
              <div class="hg-genjutsu-card-bottom">
                ${icon('sparkles', 12)} <span>${GENJUTSU_LAB_DATA.recast.meta}</span>
              </div>
            </div>
          </div>

          <!-- Bottom Control Toolbar & Telemetry -->
          <div class="hg-genjutsu-toolbar">
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <button type="button" class="hg-btn-director-cta" id="hg-genjutsu-sync-btn">
                <span id="hg-genjutsu-sync-icon">${icon('pause', 12)}</span>
                <span id="hg-genjutsu-sync-text">Synchronize Playback</span>
              </button>
              <a class="hg-btn-director-secondary" href="/video/motion" data-view="video-motion">
                ${icon('sliders', 12)} Launch Motion Transfer
              </a>
            </div>

            <div class="hg-genjutsu-metrics">
              ${GENJUTSU_LAB_DATA.metrics.map(m => `
                <div class="hg-metric-item">
                  <span>${m.label}:</span>
                  <strong>${m.value}</strong>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </section>

      <!-- 5. TRENDING MASTERPIECES & PROMPT REMIX GRID -->
      <section class="hub-section hub-trending-section" data-reveal>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">COMMUNITY INSPIRATION</span>
            <h2>Trending Masterpieces &amp; Prompt Remix Grid</h2>
            <p class="hub-section-sub">Click '⚡ Remix' to open any prompt directly in Image Studio, or '🎬 Use Motion' to clone motion in Video Studio.</p>
          </div>
          <a class="hub-link" href="/templates" data-view="templates">Browse all ${TEMPLATES.length} templates ${icon('arrow-right', 13)}</a>
        </div>

        <div class="hub-trending-filters" id="hub-trending-filters">
          <button class="hub-filter-btn active" data-filter="all">All Styles</button>
          <button class="hub-filter-btn" data-filter="cinematic">Cinematic 4K</button>
          <button class="hub-filter-btn" data-filter="photorealistic">Photorealistic 35mm</button>
          <button class="hub-filter-btn" data-filter="product">Product Commercial</button>
          <button class="hub-filter-btn" data-filter="anime">Anime Key Visual</button>
        </div>

        <div class="hub-trending-grid" id="hub-trending-grid">
          ${TRENDING_CREATIONS.map(item => `
            <div class="hub-trending-card" data-category="${item.category}" data-reveal>
              <div class="hub-trending-media-wrap">
                ${item.type === 'video' ? `
                  <video src="${item.media}" poster="${item.poster}" muted loop playsinline autoplay preload="metadata"></video>
                ` : `
                  <img src="${item.media}" alt="${escAttr(item.title)}" loading="lazy">
                `}
                <span class="hub-trending-model-tag">${item.model}</span>
                <span class="hub-trending-type-icon">${icon(item.type === 'video' ? 'video' : 'image', 14)}</span>
              </div>
              <div class="hub-trending-body">
                <div class="hub-trending-title-row">
                  <h3 class="hub-trending-title">${item.title}</h3>
                  <span class="hub-trending-cat">by @${item.author}</span>
                </div>
                <p class="hub-trending-prompt-text" title="${escAttr(item.prompt)}">${item.prompt}</p>
                <div class="hub-trending-action-row">
                  ${item.type === 'video' ? `
                    <button class="hub-btn-motion" type="button" data-motion-prompt="${escAttr(item.prompt)}">
                      ${icon('video', 13)} 🎬 Use Motion
                    </button>
                  ` : `
                    <button class="hub-btn-remix" type="button" data-remix-prompt="${escAttr(item.prompt)}">
                      ${icon('zap', 13)} ⚡ Remix Prompt
                    </button>
                  `}
                  <button type="button" class="oa-recipe-btn-copy" data-copy-recipe="${escAttr(item.prompt)}" title="Copy prompt" aria-label="Copy prompt">
                    ${icon('copy', 12)}
                  </button>
                  <span style="font-size:11px;color:rgba(255,255,255,0.45);font-family:var(--font-mono);margin-left:auto">${item.categoryLabel}</span>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- 6. YIENO COMMUNITY PROMPT RECIPE CARDS -->
      <section class="hub-section oa-prompt-recipes-section" data-reveal>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">PROMPT ENGINEERING SUITE</span>
            <h2>Community Prompt Recipes &amp; Master Architectures</h2>
            <p class="hub-section-sub">Production-ready prompt architectures crafted by top digital artists. Inspect exact camera lenses, lighting rigs, and sampler configurations.</p>
          </div>
          <a class="hub-link" href="/templates" data-view="templates">Browse All Recipes ${icon('arrow-right', 13)}</a>
        </div>

        <div class="oa-recipe-grid">
          ${COMMUNITY_PROMPT_RECIPES.map(recipe => `
            <div class="oa-recipe-card" data-reveal>
              <div class="oa-recipe-thumb">
                <img src="${recipe.preview}" alt="${escAttr(recipe.title)}" loading="lazy" />
                <span class="oa-recipe-genre-badge">${recipe.genre}</span>
                <span class="oa-recipe-model-badge">${recipe.model}</span>
              </div>
              <div class="oa-recipe-body">
                <h3 class="oa-recipe-title">${recipe.title}</h3>
                <div class="oa-recipe-tags">
                  ${recipe.tags.map(tag => `<span class="oa-recipe-tag">${tag}</span>`).join('')}
                </div>
                <div style="font-size:11px;color:rgba(255,255,255,0.5);display:flex;flex-direction:column;gap:3px;font-family:var(--font-mono)">
                  <span><strong>Lens:</strong> ${recipe.lens}</span>
                  <span><strong>Lighting:</strong> ${recipe.lighting}</span>
                </div>
                <p class="oa-recipe-prompt" title="${escAttr(recipe.prompt)}">${recipe.prompt}</p>
                <div class="oa-recipe-actions">
                  <button type="button" class="oa-recipe-btn-remix" data-remix-prompt="${escAttr(recipe.prompt)}">
                    ${icon('zap', 12)} Remix Recipe
                  </button>
                  <button type="button" class="oa-recipe-btn-copy" data-copy-recipe="${escAttr(recipe.prompt)}" title="Copy recipe prompt" aria-label="Copy prompt">
                    ${icon('copy', 13)}
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- 5. TEMPLATES MASONRY -->
      <section class="hub-section" data-reveal>
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">CREATIVE TEMPLATES</span>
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

      <!-- 6. TYPOGRAPHIC DIRECTORY INDEX -->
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

  // 1. Video Studio Play / Pause Toggle
  const videoEl = container.querySelector('#hub-card-video-el');
  const videoPlayToggle = container.querySelector('#hub-video-play-toggle');
  if (videoPlayToggle && videoEl) {
    videoPlayToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (videoEl.paused) {
        videoEl.play().then(() => {
          videoPlayToggle.innerHTML = icon('pause', 12);
        }).catch(() => {});
      } else {
        videoEl.pause();
        videoPlayToggle.innerHTML = icon('play', 12);
      }
    });
  }

  // 3. Sound Studio Minimal Audio Preview Pill
  let activeAudio = null;
  const audioPillBtn = container.querySelector('#hub-audio-pill-toggle');
  const audioPillLabel = container.querySelector('#hub-audio-pill-label');
  const audioPillTime = container.querySelector('#hub-audio-pill-time');
  const soundViz = container.querySelector('#hub-sound-viz-el');

  function stopAudio() {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio = null;
    }
    if (audioPillBtn) {
      audioPillBtn.classList.remove('is-playing');
      const ic = audioPillBtn.querySelector('.hub-audio-btn-icon');
      if (ic) ic.innerHTML = icon('play', 12);
    }
    if (audioPillLabel) audioPillLabel.textContent = 'Preview Rachel Voice';
    if (audioPillTime) audioPillTime.textContent = '0:05';
    if (soundViz) soundViz.classList.remove('is-playing');
  }

  if (audioPillBtn) {
    audioPillBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (activeAudio) {
        stopAudio();
        return;
      }
      activeAudio = new Audio(audioPillBtn.dataset.file);
      audioPillBtn.classList.add('is-playing');
      const ic = audioPillBtn.querySelector('.hub-audio-btn-icon');
      if (ic) ic.innerHTML = icon('pause', 12);
      if (soundViz) soundViz.classList.add('is-playing');

      activeAudio.addEventListener('timeupdate', () => {
        if (!activeAudio) return;
        const cur = Math.floor(activeAudio.currentTime);
        const dur = Math.floor(activeAudio.duration || 5);
        if (audioPillLabel) audioPillLabel.textContent = 'Playing Rachel...';
        if (audioPillTime) audioPillTime.textContent = `0:0${cur} / 0:0${dur}`;
      });

      activeAudio.addEventListener('ended', () => {
        stopAudio();
      });

      activeAudio.play().catch(() => stopAudio());
    });
  }

  // 4. Motion Studio Play / Pause & Preview Pill
  const motionVideoEl = container.querySelector('#hub-card-motion-el');
  const motionPlayToggle = container.querySelector('#hub-motion-play-toggle');
  if (motionPlayToggle && motionVideoEl) {
    motionPlayToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (motionVideoEl.paused) {
        motionVideoEl.play().then(() => {
          motionPlayToggle.innerHTML = icon('pause', 12);
        }).catch(() => {});
      } else {
        motionVideoEl.pause();
        motionPlayToggle.innerHTML = icon('play', 12);
      }
    });
  }

  const motionPill = container.querySelector('#hub-motion-pill-toggle');
  if (motionPill && motionVideoEl) {
    motionPill.addEventListener('click', (e) => {
      e.stopPropagation();
      motionVideoEl.currentTime = 0;
      motionVideoEl.play().catch(() => {});
      if (motionPlayToggle) motionPlayToggle.innerHTML = icon('pause', 12);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: 'Camera Orbit Playing', message: '60 FPS 3D camera preview' }
      }));
    });
  }

  const onNavLeave = () => {
    stopAudio();
    document.removeEventListener('nav:navigate', onNavLeave);
  };
  document.addEventListener('nav:navigate', onNavLeave);

  // Bind Remix & Use Motion buttons
  container.querySelectorAll('[data-remix-prompt]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prompt = btn.getAttribute('data-remix-prompt');
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'image-create', initialPrompt: prompt }
      }));
    });
  });

  container.querySelectorAll('[data-motion-prompt]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prompt = btn.getAttribute('data-motion-prompt');
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'video-text', initialPrompt: prompt }
      }));
    });
  });

  // Bind category filters for trending section
  const filterButtons = container.querySelectorAll('.hub-filter-btn');
  const trendingCards = container.querySelectorAll('.hub-trending-card');
  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      trendingCards.forEach(card => {
        const match = filter === 'all' || card.dataset.category === filter;
        card.style.display = match ? 'flex' : 'none';
      });
    });
  });

  // 5. Yieno Cinema Director Camera Presets
  const camTabs = container.querySelectorAll('.hg-cam-tab-btn');
  const camVideo = container.querySelector('#hg-director-video');
  const camPlayToggle = container.querySelector('#hg-director-play-toggle');
  const hudLens = container.querySelector('#hg-hud-lens');
  const hudShutter = container.querySelector('#hg-hud-shutter');
  const hudFps = container.querySelector('#hg-hud-fps');
  const hudDesc = container.querySelector('#hg-hud-desc');
  const btnDirectorCta = container.querySelector('#hg-btn-director-cta');
  const btnDirectorCopy = container.querySelector('#hg-btn-director-copy');

  camTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const presetId = tab.dataset.presetId;
      const preset = CINEMA_CAMERA_PRESETS.find(p => p.id === presetId);
      if (!preset) return;
      camTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      if (camVideo) {
        camVideo.src = preset.clip;
        camVideo.poster = preset.poster;
        camVideo.load();
        camVideo.play().catch(() => {});
        if (camPlayToggle) camPlayToggle.innerHTML = icon('pause', 12);
      }
      if (hudLens) hudLens.textContent = preset.lens;
      if (hudShutter) hudShutter.textContent = `${preset.shutter} · ${preset.iso}`;
      if (hudFps) hudFps.textContent = preset.fps;
      if (hudDesc) hudDesc.textContent = preset.desc;
      if (btnDirectorCta) {
        btnDirectorCta.setAttribute('data-prompt', preset.prompt);
      }
      if (btnDirectorCopy) {
        btnDirectorCopy.setAttribute('data-prompt', preset.prompt);
      }
    });
  });

  if (camPlayToggle && camVideo) {
    camPlayToggle.addEventListener('click', () => {
      if (camVideo.paused) {
        camVideo.play().then(() => {
          camPlayToggle.innerHTML = icon('pause', 12);
        }).catch(() => {});
      } else {
        camVideo.pause();
        camPlayToggle.innerHTML = icon('play', 12);
      }
    });
  }

  if (btnDirectorCta) {
    btnDirectorCta.addEventListener('click', (e) => {
      e.preventDefault();
      const prompt = btnDirectorCta.getAttribute('data-prompt');
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: { view: 'video-text', initialPrompt: prompt }
      }));
    });
  }

  if (btnDirectorCopy) {
    btnDirectorCopy.addEventListener('click', async () => {
      const prompt = btnDirectorCopy.getAttribute('data-prompt');
      try {
        await navigator.clipboard.writeText(prompt);
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Camera Prompt Copied', message: 'Ready to paste into Video Studio' }
        }));
      } catch (err) {}
    });
  }

  // 6. Genjutsu Reality Lab Synchronizer
  const genjutsuSrcVid = container.querySelector('#hg-genjutsu-source-vid');
  const genjutsuRecastVid = container.querySelector('#hg-genjutsu-recast-vid');
  const genjutsuSyncBtn = container.querySelector('#hg-genjutsu-sync-btn');
  const genjutsuSyncIcon = container.querySelector('#hg-genjutsu-sync-icon');
  const genjutsuSyncText = container.querySelector('#hg-genjutsu-sync-text');

  let genjutsuIsPlaying = true;
  if (genjutsuSyncBtn && genjutsuSrcVid && genjutsuRecastVid) {
    genjutsuSyncBtn.addEventListener('click', () => {
      if (genjutsuIsPlaying) {
        genjutsuSrcVid.pause();
        genjutsuRecastVid.pause();
        genjutsuIsPlaying = false;
        if (genjutsuSyncIcon) genjutsuSyncIcon.innerHTML = icon('play', 12);
        if (genjutsuSyncText) genjutsuSyncText.textContent = 'Resume Synchronized Playback';
      } else {
        const targetTime = genjutsuSrcVid.currentTime;
        genjutsuRecastVid.currentTime = targetTime;
        genjutsuSrcVid.play().catch(() => {});
        genjutsuRecastVid.play().catch(() => {});
        genjutsuIsPlaying = true;
        if (genjutsuSyncIcon) genjutsuSyncIcon.innerHTML = icon('pause', 12);
        if (genjutsuSyncText) genjutsuSyncText.textContent = 'Synchronize Playback';
      }
    });
  }

  // 7. Yieno Community Recipe Copy
  container.querySelectorAll('[data-copy-recipe]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const prompt = btn.getAttribute('data-copy-recipe');
      try {
        await navigator.clipboard.writeText(prompt);
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Prompt Recipe Copied', message: 'Ready to paste into Studio' }
        }));
      } catch (err) {}
    });
  });

  const root = container.querySelector('.studio-hub-page');
  setupHubReveal(root);
  setupHubMedia(root);
  hydrateHubAccount(container);
}
