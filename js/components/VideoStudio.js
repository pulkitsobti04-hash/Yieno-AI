/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the three prompt-driven video studios: /video/text (Text to
// Video), /video/image (Image to Video) and /video/smart-shot (Smart Shot: Text or Image to Video
// with a camera-move builder). One module, one layout, laid out like the Image studio:
//
//   desktop: [ controls panel | big preview stage + recent videos ]   phone: stacked
//
// The panel holds, top to bottom: the start image (image mode only), the prompt with a few
// example prompts, the Model card (opens a picker of the seven models), Aspect (text mode),
// Duration, Resolution and Sound as tap-to-select chips, then the Generate button, which always
// shows the total credits. Duration and resolution appear only for models that really offer a
// choice. The stage shows the empty state, live progress, or the finished clip, and a strip of
// the user's recent videos sits under it.
//
// Nothing numeric lives in this file. Every option list (durations, resolutions,
// aspect ratios), every price and every "is this model on" comes from the server's
// table (js/services/videoPricing.js ← GET /api/video), so what the screen shows is
// what the server accepts and charges. A price is always a lookup, never a sum.
//
// Sound works three ways, set per model by the server (audioMode):
//   toggle         Kling, Veo      — a real on/off switch in the model.
//   always         Seedance, Grok  — sound is part of the clip. "Without sound" only
//                  mutes THIS player; the downloaded file still has the audio track,
//                  and the Download button says so.
//   sound-feature  Wan, MiniMax    — the clip is silent; "With sound" generates a
//                  sound-effect track from the sound prompt and mixes it in.

import { modelMark } from '../services/modelMark.js';
import { generateVideo, uploadVideoInputImage } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { TEXT_TO_VIDEO_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE } from '../services/toolsConfig.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { VIDEO_MODELS, VIDEO_MODEL_BY_ID } from '../data/videoModels.js';
import { VIDEO_TEMPLATES, VIDEO_TEMPLATE_BY_ID } from '../data/videoTemplates.js';
import {
  loadVideoPricing, videoModelPricing, videoCredits, getCachedVideoPricing, videoCreditsFromLabel,
} from '../services/videoPricing.js';
import { getMyGenerations } from '../services/generations.js';
import {
  CAMERA_MOVES, SHOT_SIZES, SHOT_SPEEDS, composeSmartShotPrompt,
} from '../data/cameraMoves.js';

const MAX_PROMPT = 2000;
const MAX_SOUND_PROMPT = 300;
const STORAGE_MARKER = '/storage/v1/object/public/generations/';
const DEFAULT_LIMITS = { maxBytes: 10 * 1024 * 1024, minSide: 300, maxSide: 6000, types: ['image/jpeg', 'image/png', 'image/webp'] };

/**
 * Diverse, real-world daily-life video prompts for Text to Video.
 * Designed with camera motion, pacing, and sensory details for high-fidelity video rendering.
 */
const VIDEO_SURPRISE_PROMPTS_TEXT = [
  // Morning & Daily Routines
  'Pouring freshly brewed espresso over ice in a tall glass, milk swirling in slow motion, morning sunbeams streaming through window',
  'Barista skillfully pouring steamed milk to craft intricate latte art into a ceramic cup, warm cafe ambience, close-up macro',
  'Opening sheer bedroom curtains to reveal a sunny golden morning cityscape, gentle camera tracking forward, soft lens flare',
  'Cozy study desk with a warm lamp, raindrops sliding down the glass pane outside, hands typing on laptop next to steaming cup of tea',
  'Time-lapse of golden sunlight shifting across a modern aesthetic living room, indoor monstera plants gently swaying in breeze',
  
  // Cooking, Food & Drinks
  'Tossing freshly cooked pasta with garlic, olive oil, and cherry tomatoes in a smoking skillet, slow motion kitchen steam',
  'Slicing smoothly through a warm chocolate lava cake, molten gooey chocolate oozing out onto a porcelain plate, macro shot',
  'Drizzling raw golden honey over Greek yogurt topped with fresh berries and crushed walnuts, gentle camera orbit, soft morning light',
  'Sizzling smash burger patty on a hot cast iron griddle, cheese melting over the edges, crispy caramelized crust, close-up',
  'Steaming hot bowl of Japanese ramen with rich broth, noodles lifted gracefully with wooden chopsticks, soft restaurant bokeh',
  'Slicing a ripe avocado cleanly on a rustic wooden cutting board, knife glide, fresh natural kitchen lighting, aesthetic food reel',
  'Crispy golden sourdough bread being sliced with a bread knife, steam rising from the soft interior, crackling crust texture',

  // Product Showcase & Commercial Aesthetics
  'Unboxing a sleek matte-black smartwatch from minimalist packaging, hands lifting the lid, slow smooth studio glide, clean tabletop',
  'Luxury glass perfume bottle resting on wet black marble, ultra-fine water droplets misting into the air in slow motion, studio rim lighting',
  '360-degree turntable orbit around a futuristic clean white sneaker on dark reflective floor, soft neon rim light',
  'Clear glass dropper dispensing a single drop of vitamin C facial serum into water, generating clean ripples, macro slow motion',
  'Overhead flat-lay unboxing of luxury stationery, unrolling a leather pouch, turning crisp cream paper pages, calm aesthetic',

  // Fitness, Wellness & Sports
  'Runner in athletic wear sprinting down an empty coastal highway at dawn, sun rising over ocean horizon, low angle tracking shot',
  'Outdoor morning yoga stretch on a wooden seaside deck at golden hour, gentle waves washing against shoreline, deep breathing',
  'Cyclist riding along a winding autumn mountain road, golden trees canopy overhead, helmet camera POV, smooth motion blur',
  'Gym workout, athlete chalking hands before lifting barbell, cloud of white chalk floating through dramatic sunbeams, slow motion',

  // Pets & Heartwarming Moments
  'Fluffy Golden Retriever puppy chasing floating soap bubbles in a sunlit backyard, ears flopping in slow motion, happy expression',
  'Sleepy ginger kitten curled up and stretching in a warm afternoon sunbeam on a linen sofa, yawning, soft close-up focus',
  'Playful border collie catching a flying frisbee mid-air against vibrant blue sky, high-speed camera freeze frame, graceful landing',

  // Travel, Scenic & Daily Commute
  'Passenger looking out the train window cruising along the Mediterranean coastline at sunset, sea breeze moving hair, golden sea glow',
  'POV walking through a vibrant evening street market filled with fresh fruits and glowing lanterns, smooth gimbal glide',
  'Aerial drone shot gliding low over gentle ocean waves crashing onto a sandy beach at sunset, glistening seafoam',
  'Driving down a palm tree lined coastal boulevard at golden hour, convertible side mirror reflection of the setting sun',
  'Walking through a serene bamboo grove in Kyoto, warm sunlight filtering through tall green stalks, gentle breeze whispering',

  // Creative & Cinematic Moments
  'Artist applying vibrant watercolor wash across wet textured paper, colors blooming and blending smoothly in real-time',
  'Macro shot of vintage vinyl record spinning on a turntable, needle softly dropping into the groove, warm amber glow',
  'Close-up of hands strumming an acoustic guitar beside an evening campfire, soft embers floating up into starry twilight',
  'Potter gently shaping wet clay on a spinning wheel, hands smoothing the curves with water, earthy warm workshop lighting',
  'Pouring sparkling champagne into a crystal flute, carbonated bubbles rapidly rising to the surface, festive party glow',
];

/**
 * Natural motion prompts for Image to Video (animating user photos/portraits/scenes).
 */
const VIDEO_SURPRISE_PROMPTS_IMAGE = [
  'Gentle breeze blowing through hair and clothing, subtle natural breathing movement, camera slowly pushing in',
  'Soft natural blinking, gentle head turn towards camera with a warm subtle smile, background bokeh shifting softly',
  'Water surface rippling smoothly, clouds drifting across the sky, soft atmospheric lighting shift',
  'Steam gently rising from the cup, warm flickering firelight reflections dancing across the scene',
  'Leaves rustling softly in a gentle breeze, sunlight shifting through trees creating dancing shadows',
  'Smooth slow-motion push in towards the subject, cinematic depth of field defocusing the background',
  'Subtle 3D camera parallax effect, subject stays grounded while foreground and background softly shift',
  'Raindrops falling and splashing in slow motion, reflections shimmering on wet surfaces',
  'Gentle ocean waves washing in and out, seafoam fizzing on the shore, sunset reflections glowing',
  'Golden hour sunlight warming up the scene, lens flare sweeping gently across the frame',
  'Slow 180-degree orbit around the subject, keeping focal point locked in center, cinematic lighting',
  'City lights and neon signs shimmering and flickering in the background, gentle ambient motion',
];

const COPY = {
  text: {
    title: 'Text to Video',
    sub: 'Describe a scene and generate a video clip.',
    placeholder: 'Describe the scene and how it moves…',
    promptLabel: 'Prompt',
    examples: [
      ['Morning coffee', 'Pouring freshly brewed espresso over ice in a tall glass, milk swirling in slow motion, morning sunbeams streaming through window'],
      ['Food reel', 'Tossing freshly cooked pasta with garlic, olive oil, and cherry tomatoes in a smoking skillet, slow motion kitchen steam'],
      ['Product unbox', 'Unboxing a sleek matte-black tech gadget from minimalist packaging, slow studio track, clean white tabletop'],
      ['Sunset drive', 'Aerial drone tracking shot following a vintage car driving along a scenic ocean cliff highway during sunset'],
      ['Puppy play', 'Fluffy golden retriever puppy chasing soap bubbles in a sunlit backyard, ears flopping in slow motion, happy expression'],
      ['Rainy study', 'Cozy study desk with a warm desk lamp, raindrops sliding down the window pane outside, hands typing on laptop next to steaming tea'],
    ],
  },
  image: {
    title: 'Image to Video',
    sub: 'Choose a picture and describe how it should move.',
    placeholder: 'Describe how the picture should move…',
    promptLabel: 'Motion prompt',
    examples: [
      ['Gentle drift', 'Gentle breeze blowing through hair and clothing, subtle natural breathing movement, camera slowly pushing in'],
      ['Slow push-in', 'Smooth slow-motion push in towards the subject, cinematic depth of field defocusing the background'],
      ['Soft parallax', 'Subtle 3D camera parallax effect, subject stays grounded while foreground and background softly shift'],
      ['Water & light', 'Water surface rippling smoothly, clouds drifting across sky, soft golden hour lighting shift'],
    ],
  },
};

COPY.smart = {
  title: 'Smart Shot',
  sub: 'Pick the camera move, shot size and speed, then generate the shot.',
  placeholder: 'Describe the subject and the scene… the camera move is added for you.',
  promptLabel: 'Describe your shot',
  examples: [
    ['Runner at dawn', 'A runner crosses a misty bridge at dawn, breath visible in the cold air'],
    ['Vintage car', 'A vintage red convertible parked on a quiet seaside road at golden hour'],
    ['Sneaker hero', 'A glowing futuristic sneaker on a dark reflective floor, soft rim light'],
    ['Lone astronaut', 'A lone astronaut walks across a dusty red desert under a huge sky'],
  ],
};

const SOUND_BADGE = { always: 'With sound', toggle: 'Optional sound', 'sound-feature': 'Silent + effects' };
const PROMPT_STUDIO_TABS = [
  { view: 'video-text', label: 'Text to Video', icon: 'type' },
  { view: 'video-image', label: 'Image to Video', icon: 'image' },
];

function promptStudioTabs(active) {
  const selected = active === 'image' ? 'video-image' : 'video-text';
  return `
    <div class="vs-header-nav">
      <a href="/video" class="vs-back-btn" data-action="back-templates">
        ${icon('arrow-left', 14)} <span>Templates</span>
      </a>
      <nav class="vs-tabs" aria-label="Video generation mode">${PROMPT_STUDIO_TABS.map((tab) => `
        <button type="button" class="vs-tab${tab.view === selected ? ' is-on' : ''}" data-action="tab" data-view="${tab.view}"${tab.view === selected ? ' aria-current="page"' : ''}>
          ${icon(tab.icon, 14)}<span>${tab.label}</span>
        </button>`).join('')}
      </nav>
    </div>`;
}

function renderTemplateChipHtml(tpl) {
  if (!tpl) return '';
  return `
    <div class="vs-tpl-chip" id="vs-tpl-chip">
      <span class="vs-tpl-chip-badge">${icon('film', 12)} Template</span>
      <span class="vs-tpl-chip-title">${esc(tpl.title)}</span>
      <span class="vs-tpl-chip-cat">${esc(tpl.category)}</span>
      <button type="button" class="vs-tpl-chip-remove" data-action="remove-template" aria-label="Remove template reference" title="Remove template">
        ${icon('x', 12)}
      </button>
    </div>`;
}

const ASPECT_HINT = { '16:9': 'YouTube / Web', '9:16': 'Reels / Shorts', '1:1': 'Square' };

const STAGE_COPY = {
  queued:    'Queued — waiting for a render slot…',
  rendering: 'Rendering your video…',
  sound:     'Generating the sound-effect track…',
  merging:   'Mixing the sound onto your video…',
};

// Choices made on one visit are remembered for the next (this tab only).
const prefs = { modelId: 'kling-3-standard', withAudio: false };

/** @type {ReturnType<typeof newState>} */
let S = null;
let root = null;
let libraryEl = null;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function newState(page) {
  return {
    page,                          // 'text' | 'image' | 'smart' (which studio this is)
    mode: page === 'image' ? 'image' : 'text', // the PRICE mode: Smart Shot flips to 'image' when a start image is used
    camera: 'push-in',
    shot: 'medium',
    speed: 'natural',
    modelId: prefs.modelId,
    withAudio: prefs.withAudio,
    duration: null,
    resolution: null,
    aspect: '16:9',
    template: null,
    prompt: '',
    soundPrompt: '',
    soundTouched: false,
    pricing: 'loading',            // 'loading' | 'ready' | 'error'
    image: null,                   // image mode: see setImage*
    generating: false,
    stage: 'queued',
    startedAt: 0,
    timer: null,
    result: null,
    error: null,
    objectUrls: [],
    recent: [],                    // the user's latest finished videos
  };
}

// ── Data helpers (server table + display names) ─────────────────────────

const limits = () => getCachedVideoPricing()?.input || DEFAULT_LIMITS;
const model = (id = S.modelId) => videoModelPricing(id);
const displayName = (id) => model(id)?.label || VIDEO_MODEL_BY_ID[id]?.name || id;
const isOn = (id) => {
  const m = model(id);
  if (!m) return true; // unknown until pricing arrives
  return m.available?.[S.mode] !== false && (S.mode !== 'image' || !!m.prices?.image);
};
const needsSoundPrompt = () => model()?.audioMode === 'sound-feature' && S.withAudio;
const durLabel = (d) => `${d}s`;
const resLabel = (r) => (r ? String(r).toLowerCase() : '');
const opts = () => ({ duration: S.duration, resolution: S.resolution, withAudio: S.withAudio });
const price = (id = S.modelId, o = opts()) => videoCredits(id, S.mode, o);

/** Credits for modelId under current settings (or its fallback duration/resolution). */
function currentModelPrice(modelId) {
  const m = videoModelPricing(modelId);
  if (!m) return null;
  const d = m.durations?.includes(S.duration) ? S.duration : m.defaultDuration;
  const r = m.resolutions ? (m.resolutions.includes(S.resolution) ? S.resolution : m.defaultResolution) : null;
  const a = m.audioMode === 'always' ? true : S.withAudio;
  return videoCredits(modelId, S.mode, { duration: d, resolution: r, withAudio: a });
}

/** Keeps duration / resolution / aspect inside what the chosen model offers. */
function normalizeOptions() {
  const m = model();
  if (!m) return;
  if (!m.durations.includes(S.duration)) S.duration = m.defaultDuration;
  if (m.resolutions) { if (!m.resolutions.includes(S.resolution)) S.resolution = m.defaultResolution; } else S.resolution = null;
  if (!m.aspects.includes(S.aspect)) S.aspect = m.aspects[0];
}

function audioSummary() {
  const m = model();
  if (!m) return '';
  return S.withAudio ? 'With sound' : 'Without sound';
}

function summaryLine() {
  const m = model();
  if (!m) return '';
  const cam = S.page === 'smart' ? CAMERA_MOVES.find((c) => c.id === S.camera)?.label : '';
  return [displayName(S.modelId), cam, durLabel(S.duration), resLabel(S.resolution), audioSummary()].filter(Boolean).join(' · ');
}

function toast(type, title, message) {
  document.dispatchEvent(new CustomEvent('toast:show', { detail: { type, title, message } }));
}

// ── Rendering ───────────────────────────────────────────────────────────

function skeleton() {
  const c = COPY[S.page];
  const smart = S.page === 'smart';
  return `
    <div class="vs is-enter" id="vs-root" data-page="${S.page}">
      ${TEXT_TO_VIDEO_AVAILABLE ? '' : `<div class="studio-notice" role="status"><span class="studio-notice-icon">${icon('info', 16)}</span><p>${esc(VIDEO_UNAVAILABLE_NOTICE)}</p></div>`}

      <div class="vs-layout">
        <div class="vs-col">
        <div class="vs-panel vs-top vs-glass vs-reveal" style="--i:0">
          ${promptStudioTabs(S.page)}
          <div class="vs-model" id="vs-model"></div>

          ${S.page === 'image' || smart ? '<section class="vs-image" id="vs-image" aria-label="Start image"></section>' : ''}

          <section class="vs-prompt">
            <div class="vs-tpl-chip-wrap" id="vs-tpl-chip-wrap"${S.template ? '' : ' hidden'}>
              ${S.template ? renderTemplateChipHtml(S.template) : ''}
            </div>
            <div class="vs-prompt-head">
              <label class="vs-label" for="vs-prompt-input">${c.promptLabel}</label>
              <span class="vs-count" id="vs-count">${(S.prompt || '').length} / ${MAX_PROMPT}</span>
            </div>
            <div class="vs-pills" aria-label="Prompt helpers">
              <button type="button" class="vs-pill" data-action="surprise">${icon('sparkles', 13)} Surprise me</button>
              <button type="button" class="vs-pill" data-action="clear-prompt">${icon('x', 13)} Clear</button>
            </div>
            <textarea id="vs-prompt-input" class="vs-textarea" rows="5" maxlength="${MAX_PROMPT}" placeholder="${esc(c.placeholder)}">${esc(S.prompt || '')}</textarea>
            <div class="vs-examples" aria-label="Example prompts">
              <span class="vs-examples-label">Try</span>
              ${c.examples.map(([label], i) => `<button type="button" class="vs-example" data-action="example" data-i="${i}">${esc(label)}</button>`).join('')}
            </div>
          </section>

        </div>

        <div class="vs-panel vs-bottom vs-glass vs-reveal" style="--i:1">
          <section class="vs-settings" aria-label="Video settings">
            <div class="vs-opts" id="vs-opts"></div>
            <div class="vs-bar" id="vs-bar"></div>
            <p class="vs-note" id="vs-note" aria-live="polite"></p>
            <div class="vs-sound" id="vs-sound" hidden></div>
          </section>

          <div class="vs-genbar" id="vs-genbar"></div>
          <p class="vs-hint vs-keyhint">Ctrl + Enter to generate</p>
        </div>
        </div>

        <div class="vs-stage">
          <div class="vs-preview-head">
            <div class="vs-preview-head-left">
              <span><i aria-hidden="true"></i> PREVIEW STAGE</span>
              <span class="vs-stage-status-badge" id="vs-stage-status">STANDBY</span>
            </div>
            <small id="vs-stage-meta">${esc(summaryLine() || 'Review your render here')}</small>
          </div>
          <section class="vs-result vs-reveal" id="vs-result" style="--i:2" aria-live="polite"></section>
          <section class="vs-stage-gallery vs-reveal" id="vs-stage-gallery" style="--i:3" aria-label="Starter Inspirations"></section>
          <section class="vs-recent vs-reveal" id="vs-recent" style="--i:4" aria-label="Recent videos" hidden></section>
        </div>
      </div>
    </div>`;
}

/** Credits for one option tile: the current choices with just that one changed (a lookup, never a sum). */
function optionPrice(change) {
  const p = price(S.modelId, { ...opts(), ...change });
  return p == null ? '' : `${p} stars`;
}

function renderBar() {
  const bar = root.querySelector('#vs-bar');
  if (!bar) return;
  const m = model();
  const ready = S.pricing === 'ready' && !!m;
  const meta = VIDEO_MODEL_BY_ID[S.modelId];

  // ── model grid (left panel): all seven models, one tap to choose
  const modelEl = root.querySelector('#vs-model');
  if (modelEl) {
    const items = getCachedVideoPricing()?.models || [];
    // One selector row + a drop-down list (name, brief, stars), as in Kling /
    // OpenArt / Higgsfield, instead of a grid of seven big cards.
    const row = (mm) => {
      const info = items.find((x) => x.id === mm.id);
      const on = !info || isOn(mm.id);
      const curP = on ? currentModelPrice(mm.id) : null;
      const cost = !on ? 'Unavailable' : (curP != null ? `${curP} stars` : '');
      const sound = info ? SOUND_BADGE[info.audioMode] : '';
      return { mm, info, on, cost, sound };
    };
    modelEl.innerHTML = `
      <div class="vs-field-label vs-model-label">Model</div>
      <div class="vs-mchips" role="radiogroup" aria-label="Video model">
        ${VIDEO_MODELS.map((mm) => {
          const r = row(mm);
          const selected = mm.id === S.modelId;
          return `<button type="button" role="radio" aria-checked="${selected}" class="vs-mchip${selected ? ' is-on' : ''}${r.on ? '' : ' is-off'}" data-action="pick-model" data-id="${mm.id}"${r.on ? '' : ' disabled aria-disabled="true"'}>
            <span class="vs-mchip-name">${esc(mm.name)}</span>
            ${r.cost ? `<span class="vs-mchip-cost">${esc(r.cost)}</span>` : ''}
          </button>`;
        }).join('')}
      </div>
      <p class="vs-mchip-note"><strong>${esc((VIDEO_MODEL_BY_ID[S.modelId] || VIDEO_MODELS[0]).name)}</strong> · ${esc(meta?.blurb || '')}</p>`;
  }

  // ── sound (left panel: prominent segmented switch)
  if (ready) {
    let deltaBadge = '';
    let explainerNote = '';
    const audioMode = m.audioMode;

    if (audioMode === 'always') {
      deltaBadge = '<span class="vs-seg-tag">Included</span>';
      explainerNote = 'Sound is included with this model. “Without sound” mutes playback here; downloaded file includes the audio track.';
    } else if (audioMode === 'toggle') {
      const pOff = videoCredits(S.modelId, S.mode, { duration: S.duration, resolution: S.resolution, withAudio: false });
      const pOn  = videoCredits(S.modelId, S.mode, { duration: S.duration, resolution: S.resolution, withAudio: true });
      const delta = (pOn != null && pOff != null) ? (pOn - pOff) : 0;
      deltaBadge = delta > 0 ? `<span class="vs-seg-tag">+${delta} stars</span>` : '<span class="vs-seg-tag">Free</span>';
      explainerNote = delta > 0 ? `Native audio generated with video (+${delta} stars).` : 'Native audio generated with video.';
    } else if (audioMode === 'sound-feature') {
      const pOff = videoCredits(S.modelId, S.mode, { duration: S.duration, resolution: S.resolution, withAudio: false });
      const pOn  = videoCredits(S.modelId, S.mode, { duration: S.duration, resolution: S.resolution, withAudio: true });
      const delta = (pOn != null && pOff != null) ? (pOn - pOff) : 1;
      deltaBadge = `<span class="vs-seg-tag">+${delta} star${delta > 1 ? 's' : ''}</span>`;
      explainerNote = S.withAudio
        ? `Adds an AI sound-effect track mixed into the video (+${delta} star${delta > 1 ? 's' : ''}).`
        : 'Generates a silent video clip.';
    }

    bar.innerHTML = `
      <div class="vs-sound-control">
        <div class="vs-sound-head">
          <span class="vs-field-label">Sound</span>
          <span class="vs-sound-badge-mode">${esc(SOUND_BADGE[audioMode] || '')}</span>
        </div>
        <div class="vs-segmented vs-segmented--sound" role="radiogroup" aria-label="Audio mode">
          <button type="button" role="radio" aria-checked="${!S.withAudio}" class="vs-seg-btn${!S.withAudio ? ' is-on' : ''}" data-action="audio" data-value="0">
            ${icon('volume-x', 14)}
            <span>Without sound</span>
          </button>
          <button type="button" role="radio" aria-checked="${S.withAudio}" class="vs-seg-btn${S.withAudio ? ' is-on' : ''}" data-action="audio" data-value="1">
            ${icon('volume-2', 14)}
            <span>With sound</span>
            ${deltaBadge}
          </button>
        </div>
        <p class="vs-sound-explainer">${icon('info', 12)} <span>${esc(explainerNote)}</span></p>
      </div>`;
  } else {
    bar.innerHTML = '';
  }

  // ── output settings (stage): camera (Smart Shot), aspect, duration, resolution — big tiles, like the Image studio
  const optsEl = root.querySelector('#vs-opts');
  if (optsEl) {
    let html = '';
    if (S.page === 'smart') {
      html += `
        <div class="vs-opt-block">
          <div class="vs-opt-head"><span>Camera move</span><span>Motion rig</span></div>
          <div class="vs-cam-grid" role="radiogroup" aria-label="Camera move">
            ${CAMERA_MOVES.map((c) => `
              <button type="button" role="radio" aria-checked="${c.id === S.camera}" class="vs-cam${c.id === S.camera ? ' is-on' : ''}" data-action="camera" data-value="${c.id}">
                <span class="cam-glyph cam-glyph--${c.glyph}" aria-hidden="true"><i></i></span>
                <b>${esc(c.label)}</b>
              </button>`).join('')}
          </div>
          <div class="vs-opt-row vs-opt-row--chips">
            <div class="vs-group"><span class="vs-field-label">Shot size</span>
              <div class="vs-chips" role="radiogroup" aria-label="Shot size">${SHOT_SIZES.map((x) => `<button type="button" role="radio" aria-checked="${x.id === S.shot}" class="vs-chip${x.id === S.shot ? ' is-on' : ''}" data-action="shot" data-value="${x.id}">${esc(x.label)}</button>`).join('')}</div></div>
            <div class="vs-group"><span class="vs-field-label">Camera speed</span>
              <div class="vs-chips" role="radiogroup" aria-label="Camera speed">${SHOT_SPEEDS.map((x) => `<button type="button" role="radio" aria-checked="${x.id === S.speed}" class="vs-chip${x.id === S.speed ? ' is-on' : ''}${S.camera === 'static' ? ' is-dim' : ''}" data-action="speed" data-value="${x.id}">${esc(x.label)}</button>`).join('')}</div></div>
          </div>
        </div>`;
    }
    if (ready) {
      const ratioGlyph = (a) => { const [w, h] = a.split(':').map(Number); return `<i class="vs-ratio" style="--w:${w};--h:${h}" aria-hidden="true"></i>`; };
      if (S.mode === 'text' && m.aspects.length > 1) {
        html += `
          <div class="vs-opt-block">
            <div class="vs-opt-head"><span>Aspect ratio</span><span>Output canvas</span></div>
            <div class="vs-tiles vs-tiles--${Math.min(m.aspects.length, 3)}" role="radiogroup" aria-label="Aspect ratio">
              ${m.aspects.map((a) => `<button type="button" role="radio" aria-checked="${a === S.aspect}" class="vs-otile${a === S.aspect ? ' is-on' : ''}" data-action="aspect" data-value="${a}">${ratioGlyph(a)}<b>${a}</b><small>${esc(ASPECT_HINT[a] || '')}</small></button>`).join('')}
            </div>
          </div>`;
      } else if (S.mode === 'image') {
        html += `<div class="vs-opt-block"><div class="vs-opt-head"><span>Aspect ratio</span><span>Output canvas</span></div><p class="vs-static">The video keeps your image's own shape.</p></div>`;
      }
      const dur = m.durations.length > 1
        ? `<div class="vs-tiles vs-tiles--${Math.min(m.durations.length, 4)}" role="radiogroup" aria-label="Duration">${m.durations.map((d) => `<button type="button" role="radio" aria-checked="${d === S.duration}" class="vs-otile vs-otile--sm${d === S.duration ? ' is-on' : ''}" data-action="duration" data-value="${d}"><b>${durLabel(d)}</b><small>${esc(optionPrice({ duration: d }))}</small></button>`).join('')}</div>`
        : `<p class="vs-static">${durLabel(S.duration)} clips</p>`;
      const res = m.resolutions
        ? (m.resolutions.length > 1
          ? `<div class="vs-tiles vs-tiles--${Math.min(m.resolutions.length, 4)}" role="radiogroup" aria-label="Resolution">${m.resolutions.map((r) => `<button type="button" role="radio" aria-checked="${r === S.resolution}" class="vs-otile vs-otile--sm${r === S.resolution ? ' is-on' : ''}" data-action="resolution" data-value="${esc(r)}"><b>${resLabel(r)}</b><small>${esc(optionPrice({ resolution: r }))}</small></button>`).join('')}</div>`
          : `<p class="vs-static">${resLabel(S.resolution)}</p>`)
        : '';
      html += `
        <div class="vs-opt-row">
          <div class="vs-opt-block"><div class="vs-opt-head"><span>Duration</span><span>Clip length</span></div>${dur}</div>
          ${res ? `<div class="vs-opt-block"><div class="vs-opt-head"><span>Resolution</span><span>Sharpness</span></div>${res}</div>` : ''}
        </div>`;
    } else if (!html) {
      html = S.pricing === 'error'
        ? '<div class="vs-opt-err"><strong>Settings unavailable</strong><span>Prices and options could not be loaded.</span></div>'
        : '<div class="vs-opt-skel" aria-hidden="true"><span></span><span></span><span></span></div>';
    }
    optsEl.innerHTML = html;
  }

  const gen = root.querySelector('#vs-genbar');
  if (gen) gen.innerHTML = generateButtonHtml();
}

function generateLabel() {
  if (!TEXT_TO_VIDEO_AVAILABLE) return 'Unavailable';
  if (S.generating) return 'Generating…';
  if (S.pricing === 'loading') return 'Loading prices…';
  if (S.pricing === 'error') return 'Prices unavailable';
  if (!isOn(S.modelId)) return 'Model unavailable';
  const p = price();
  return p == null ? 'Unavailable' : `Generate · ${p} stars`;
}

function generateDisabled() {
  return !TEXT_TO_VIDEO_AVAILABLE || S.generating || S.pricing !== 'ready' || !isOn(S.modelId) || price() == null
    || (S.mode === 'image' && S.image?.status !== 'ready');
}

function generateButtonHtml() {
  return `<button type="button" class="vs-generate" id="vs-generate" data-action="generate"${generateDisabled() ? ' disabled' : ''}><span class="vs-generate-shine" aria-hidden="true"></span>${icon('film', 16)}<span>${esc(generateLabel())}</span></button>`;
}

function refreshGenerate() {
  const btn = root.querySelector('#vs-generate');
  if (!btn) return;
  btn.disabled = generateDisabled();
  btn.querySelector('span:last-child').textContent = generateLabel();
}

function renderNote() {
  const el = root.querySelector('#vs-note');
  if (!el) return;
  const m = model();
  let text = '';
  if (S.pricing === 'error') text = 'Prices could not be loaded, so generating is paused.';
  else if (m && !isOn(S.modelId)) text = 'This model is unavailable right now. Choose another.';
  else if (m?.audioMode === 'always' && !S.withAudio) text = 'This model always generates sound. “Without sound” plays the clip muted here; the downloaded file still includes the audio track.';
  else if (m?.audioMode === 'always' || (m?.audioMode === 'toggle' && S.withAudio)) text = 'Sound is generated together with the video.';
  else if (m?.audioMode === 'sound-feature' && S.withAudio) text = 'A sound-effect track is generated from the sound prompt below and mixed into the clip. Its cost is included in the price.';
  else if (m?.audioMode === 'sound-feature') text = 'This model makes silent clips.';
  el.textContent = text;
  el.classList.toggle('is-warn', S.pricing === 'error' || (!!m && !isOn(S.modelId)));
  if (S.pricing === 'error') {
    el.innerHTML = `${esc(text)} <button type="button" class="vs-link" data-action="retry-pricing">Retry</button>`;
  }
}

function renderSound() {
  const el = root.querySelector('#vs-sound');
  if (!el) return;
  const show = needsSoundPrompt() && isOn(S.modelId);
  el.hidden = !show;
  if (!show) return;
  if (!S.soundTouched) S.soundPrompt = S.prompt.slice(0, MAX_SOUND_PROMPT);
  const existing = el.querySelector('#vs-sound-input');
  if (existing) { if (!S.soundTouched) existing.value = S.soundPrompt; return; }
  el.innerHTML = `
    <label class="vs-label" for="vs-sound-input">Sound prompt</label>
    <textarea id="vs-sound-input" class="vs-textarea vs-textarea--sm" rows="2" maxlength="${MAX_SOUND_PROMPT}" placeholder="Describe what you want to hear — wind, footsteps, city ambience…">${esc(S.soundPrompt)}</textarea>
    <p class="vs-hint">Starts as a copy of your prompt. Edit it to describe only the sounds.</p>`;
}

// ── Image picker (Image to Video) ───────────────────────────────────────

function renderImage() {
  const el = root.querySelector('#vs-image');
  if (!el) return;
  const smart = S.page === 'smart';
  const useImage = S.page === 'image' || (smart && S.mode === 'image');
  const sourceSwitch = smart ? `
    <div class="vs-group"><span class="vs-field-label">Start from</span>
      <div class="vs-chips" role="radiogroup" aria-label="Start from">
        <button type="button" role="radio" aria-checked="${!useImage}" class="vs-chip${useImage ? '' : ' is-on'}" data-action="smart-source" data-value="text">${icon('type', 13)} Text only</button>
        <button type="button" role="radio" aria-checked="${useImage}" class="vs-chip${useImage ? ' is-on' : ''}" data-action="smart-source" data-value="image">${icon('image', 13)} A start image</button>
      </div>
    </div>` : '';
  if (!useImage) { el.innerHTML = sourceSwitch; return; }
  const im = S.image;
  const lim = limits();
  const hint = `JPG, PNG or WebP · up to ${Math.round(lim.maxBytes / 1048576)} MB · at least ${lim.minSide}px on each side`;
  if (!im) {
    el.innerHTML = `${sourceSwitch}
      <div class="vs-drop" id="vs-drop">
        <span class="vs-drop-icon" aria-hidden="true">${icon('image', 22)}</span>
        <div class="vs-drop-text">
          <strong>Start image</strong>
          <span>Drop a picture here, upload one, or pick from your library.</span>
          <span class="vs-hint">${hint}</span>
        </div>
        <div class="vs-drop-actions">
          <button type="button" class="vs-btn" data-action="upload">${icon('upload', 14)} Upload image</button>
          <button type="button" class="vs-btn" data-action="library">${icon('folder', 14)} From my library</button>
        </div>
        <input type="file" id="vs-file" accept="${lim.types.join(',')}" hidden>
      </div>`;
    return;
  }
  const status = im.status === 'uploading' ? 'Uploading…' : im.status === 'checking' ? 'Loading…' : '';
  el.innerHTML = `${sourceSwitch}
    <div class="vs-picked${im.status === 'error' ? ' is-error' : ''}">
      <div class="vs-thumb">${im.previewUrl ? `<img src="${esc(im.previewUrl)}" alt="Your start image">` : ''}</div>
      <div class="vs-picked-info">
        <strong>${esc(im.name || 'Your image')}</strong>
        <span>${im.width ? `${im.width}×${im.height}px` : ''}${im.size ? ` · ${fmtSize(im.size)}` : ''}${status ? ` · ${status}` : ''}</span>
        ${im.status === 'error' ? `<span class="vs-error-text">${esc(im.error)}</span>` : ''}
      </div>
      <div class="vs-picked-actions">
        <button type="button" class="vs-btn" data-action="upload">Replace</button>
        <button type="button" class="vs-btn" data-action="library">Library</button>
        <button type="button" class="vs-btn vs-btn--ghost" data-action="remove-image" aria-label="Remove image">${icon('x', 14)}</button>
      </div>
      <input type="file" id="vs-file" accept="${lim.types.join(',')}" hidden>
    </div>`;
}

const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

function revokeObjectUrls() {
  S.objectUrls.forEach((u) => URL.revokeObjectURL(u));
  S.objectUrls = [];
}

function imageSize(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('unreadable'));
    img.src = url;
  });
}

function checkImageRules(file, width, height) {
  const lim = limits();
  if (!lim.types.includes(file.type)) return 'Only JPG, PNG or WebP images can be used.';
  if (file.size > lim.maxBytes) return `That image is larger than ${Math.round(lim.maxBytes / 1048576)} MB. Choose a smaller file.`;
  if (width < lim.minSide || height < lim.minSide) return `That image is too small (${width}×${height}). Use one at least ${lim.minSide}px on each side.`;
  if (width > lim.maxSide || height > lim.maxSide) return `That image is too large (${width}×${height}). Use one no bigger than ${lim.maxSide}px on a side.`;
  return null;
}

async function useFile(file) {
  if (!file) return;
  // Cheap checks first, before decoding anything: wrong type or too big.
  const lim = limits();
  if (!lim.types.includes(file.type) || file.size > lim.maxBytes) {
    S.image = { status: 'error', previewUrl: null, name: file.name, size: file.size, error: checkImageRules(file, lim.minSide, lim.minSide) };
    renderImage(); refreshGenerate();
    return;
  }
  const previewUrl = URL.createObjectURL(file);
  S.objectUrls.push(previewUrl);
  S.image = { status: 'checking', previewUrl, name: file.name, size: file.size };
  renderImage(); refreshGenerate();
  let dims;
  try {
    dims = await imageSize(previewUrl);
  } catch {
    S.image = { status: 'error', previewUrl: null, name: file.name, size: file.size, error: 'That file could not be read as an image.' };
    renderImage(); refreshGenerate();
    return;
  }
  const problem = checkImageRules(file, dims.width, dims.height);
  S.image = { ...S.image, ...dims };
  if (problem) { S.image.status = 'error'; S.image.error = problem; renderImage(); refreshGenerate(); return; }

  S.image.status = 'uploading';
  renderImage(); refreshGenerate();
  const mine = S.image;
  try {
    const { url } = await uploadVideoInputImage(file);
    if (S.image !== mine) return; // replaced or removed meanwhile
    S.image = { ...mine, status: 'ready', url };
  } catch (err) {
    if (S.image !== mine) return;
    if (err?.needsAuth) document.dispatchEvent(new CustomEvent('auth:open'));
    S.image = { ...mine, status: 'error', error: err?.error || err?.message || 'The image could not be uploaded.' };
  }
  renderImage(); refreshGenerate();
}

/** An image that already lives in the user's storage (library, or "Animate this" from the Image section). */
async function useUrl(url, name = 'Your image') {
  S.image = { status: 'checking', previewUrl: url, name };
  renderImage(); refreshGenerate();
  let dims;
  try {
    dims = await imageSize(url);
  } catch {
    S.image = { status: 'error', previewUrl: null, name, error: 'That image could not be loaded.' };
    renderImage(); refreshGenerate();
    return;
  }
  const lim = limits();
  if (dims.width < lim.minSide || dims.height < lim.minSide || dims.width > lim.maxSide || dims.height > lim.maxSide) {
    S.image = { status: 'error', previewUrl: url, name, ...dims, error: `That image is ${dims.width}×${dims.height}. Use one between ${lim.minSide}px and ${lim.maxSide}px on each side.` };
    renderImage(); refreshGenerate();
    return;
  }
  if (url.includes(STORAGE_MARKER)) {
    S.image = { status: 'ready', previewUrl: url, url, name, ...dims };
    renderImage(); refreshGenerate();
    return;
  }
  // Not in our storage (a data: URL, or a result that was served from elsewhere): copy it in as an upload.
  try {
    const blob = await (await fetch(url)).blob();
    await useFile(new File([blob], name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.webp') ? name : `${name}.png`, { type: blob.type || 'image/png' }));
  } catch {
    S.image = { status: 'error', previewUrl: url, name, ...dims, error: 'That image can’t be used directly. Download it and upload it instead.' };
    renderImage(); refreshGenerate();
  }
}

async function openLibrary() {
  closeLibrary();
  libraryEl = document.createElement('div');
  libraryEl.className = 'vs-modal-backdrop';
  libraryEl.innerHTML = `
    <div class="vs-modal" role="dialog" aria-modal="true" aria-label="Your images">
      <div class="vs-modal-head">
        <h3>Your images</h3>
        <button type="button" class="vs-btn vs-btn--ghost" data-lib="close" aria-label="Close">${icon('x', 16)}</button>
      </div>
      <div class="vs-modal-body" id="vs-lib-body"><p class="vs-hint">Loading your images…</p></div>
    </div>`;
  document.body.appendChild(libraryEl);
  libraryEl.addEventListener('click', (e) => {
    if (e.target === libraryEl || e.target.closest('[data-lib="close"]')) { closeLibrary(); return; }
    const pick = e.target.closest('[data-lib-url]');
    if (pick) {
      const url = pick.dataset.libUrl;
      closeLibrary();
      useUrl(url, pick.dataset.libName || 'Library image');
    }
  });
  const body = libraryEl.querySelector('#vs-lib-body');
  try {
    const rows = await getMyGenerations();
    const images = rows.filter((g) => g.type === 'image' && g.status === 'complete' && g.output_url);
    if (!libraryEl) return;
    body.innerHTML = images.length
      ? `<div class="vs-lib-grid">${images.map((g) => `
          <button type="button" class="vs-lib-item" data-lib-url="${esc(g.output_url)}" data-lib-name="${esc((g.prompt || 'Library image').slice(0, 40))}" title="${esc((g.prompt || '').slice(0, 120))}">
            <img src="${esc(g.output_url)}" alt="" loading="lazy">
          </button>`).join('')}</div>`
      : '<p class="vs-hint">You have no images yet. Create one in the Image section, then come back.</p>';
  } catch (err) {
    if (!libraryEl) return;
    body.innerHTML = err?.needsAuth || /sign/i.test(String(err?.message))
      ? '<p class="vs-hint">Sign in to see your images.</p>'
      : '<p class="vs-hint">Your images could not be loaded. Close this and try again.</p>';
  }
}

function closeLibrary() {
  if (libraryEl) { libraryEl.remove(); libraryEl = null; }
}

// ── Result area ─────────────────────────────────────────────────────────

function ratioOf(r) {
  if (r.mode === 'image' && r.imageWidth && r.imageHeight) return { css: `${r.imageWidth} / ${r.imageHeight}`, n: r.imageWidth / r.imageHeight };
  return r.aspect === '9:16' ? { css: '9 / 16', n: 0.5625 } : { css: '16 / 9', n: 16 / 9 };
}

/** Shape of the stage: the chosen aspect (text) or the picture's own shape (image). */
function stageRatio() {
  if (S.mode === 'image' && S.image?.width && S.image?.height) return { css: `${S.image.width} / ${S.image.height}`, n: S.image.width / S.image.height };
  return S.aspect === '9:16' ? { css: '9 / 16', n: 0.5625 } : { css: '16 / 9', n: 16 / 9 };
}

function soundStepsOn() {
  return model()?.audioMode === 'sound-feature' && S.withAudio;
}

const STEP_LABEL = { queued: 'Queued', rendering: 'Rendering', sound: 'Sound effect', merging: 'Mixing' };

function renderResult() {
  const el = root.querySelector('#vs-result');
  if (!el) return;

  if (S.generating) {
    const ratio = stageRatio();
    const steps = ['queued', 'rendering', ...(soundStepsOn() ? ['sound', 'merging'] : [])];
    el.innerHTML = `
      <div class="vs-canvas vs-canvas--busy" style="--ar:${ratio.css};--ar-n:${ratio.n}">
        <span class="vs-scan" aria-hidden="true"></span>
        <div class="vs-busy">
          <span class="vs-orb" aria-hidden="true"></span>
          <p class="vs-progress-text" id="vs-progress-text">${STAGE_COPY.queued}</p>
          <div class="vs-progress-bar"><span id="vs-progress-fill" style="width:6%"></span></div>
          <ol class="vs-steps" id="vs-steps">${steps.map((k) => `<li data-step="${k}">${STEP_LABEL[k]}</li>`).join('')}</ol>
          <p class="vs-hint">Elapsed <span id="vs-elapsed">0s</span> · usually a few minutes. You can leave this page open. If it fails, your stars are refunded.</p>
        </div>
      </div>`;
    updateProgress();
    return;
  }
  if (S.error) {
    el.innerHTML = `
      <div class="vs-card vs-failed" role="alert">
        <span class="vs-failed-icon">${icon('alert-triangle', 20)}</span>
        <div>
          <strong>This video didn’t finish</strong>
          <p>${esc(S.error)}</p>
        </div>
        <button type="button" class="vs-btn" data-action="dismiss-error">Dismiss</button>
      </div>`;
    return;
  }
  if (S.result) {
    const r = S.result;
    const ratio = ratioOf(r);
    const notes = [];
    if (r.muted) notes.push('You chose “Without sound”, so this plays muted here. The downloaded file still contains the audio track.');
    if (r.audioError) notes.push(r.audioError);
    el.innerHTML = `
      <div class="vs-done">
        <div class="vs-canvas vs-canvas--done" id="vs-player" style="--ar:${ratio.css};--ar-n:${ratio.n}">
          <video id="vs-video" src="${esc(r.url)}" controls playsinline loop autoplay muted preload="auto"></video>
        </div>
        <div class="vs-done-row">
          <p class="vs-done-line">${esc(r.summary)}</p>
          <button type="button" class="vs-btn vs-btn--primary" data-action="download">${icon('download', 14)} ${r.muted ? 'Download (audio track included)' : 'Download'}</button>
        </div>
        ${notes.map((n) => `<p class="vs-note${n === r.audioError ? ' is-warn' : ''}">${esc(n)}</p>`).join('')}
      </div>`;
    const video = el.querySelector('#vs-video');
    // The clip's own shape wins over the expected one (a model may pick the nearest ratio).
    video.addEventListener('loadedmetadata', () => {
      if (video.videoWidth && video.videoHeight) {
        const player = el.querySelector('#vs-player');
        player.style.setProperty('--ar', `${video.videoWidth} / ${video.videoHeight}`);
        player.style.setProperty('--ar-n', String(video.videoWidth / video.videoHeight));
      }
    });
    if (r.muted) {
      video.muted = true;
      video.addEventListener('volumechange', () => { if (!video.muted) video.muted = true; });
    } else {
      // Autoplay needs it muted; the viewer turns sound on with the player's own control.
      video.muted = true;
    }
    video.play().catch(() => {});
    return;
  }
  updateStageHead();
  const ratio = stageRatio();
  if (S.template) {
    const tpl = S.template;
    el.innerHTML = `
      <div class="vs-canvas vs-canvas--template-active" style="--ar:${ratio.css};--ar-n:${ratio.n}">
        <div class="vs-tpl-media">
          <video src="${esc(tpl.clipUrl)}" poster="${esc(tpl.posterUrl)}" muted loop playsinline autoplay></video>
          <div class="vs-tpl-scrim"></div>
        </div>
        <div class="vs-hud-corner vs-hud-tl"></div>
        <div class="vs-hud-corner vs-hud-tr"></div>
        <div class="vs-hud-corner vs-hud-bl"></div>
        <div class="vs-hud-corner vs-hud-br"></div>
        <div class="vs-hud-top-meta">
          <span class="vs-hud-rec vs-hud-rec--ref"><i class="vs-rec-dot is-cyan"></i> REFERENCE PREVIEW</span>
          <span class="vs-hud-fmt">${esc(tpl.title)} · ${esc(tpl.ratio)}</span>
        </div>
        <div class="vs-tpl-meta-bottom">
          <div class="vs-tpl-tag"><span class="vs-badge-sparkle">${icon('sparkles', 12)}</span> <span>${esc(tpl.category)}</span></div>
          <strong class="vs-tpl-name">${esc(tpl.title)}</strong>
          <span class="vs-tpl-hint">Starter prompt & aspect ratio ready. Click <b>Generate</b> to render.</span>
        </div>
      </div>`;
    return;
  }
  el.innerHTML = `
    <div class="vs-canvas vs-canvas--standby" style="--ar:${ratio.css};--ar-n:${ratio.n}">
      <span class="vs-aurora vs-aurora--a" aria-hidden="true"></span>
      <span class="vs-aurora vs-aurora--b" aria-hidden="true"></span>
      <div class="vs-hud-corner vs-hud-tl"></div>
      <div class="vs-hud-corner vs-hud-tr"></div>
      <div class="vs-hud-corner vs-hud-bl"></div>
      <div class="vs-hud-corner vs-hud-br"></div>
      <div class="vs-hud-top-meta">
        <span class="vs-hud-rec"><i class="vs-rec-dot"></i> STANDBY</span>
        <span class="vs-hud-fmt">${esc(S.aspect)} · ${esc(durLabel(S.duration))}</span>
      </div>
      <div class="vs-empty-inner">
        <div class="vs-viewfinder-graphic">
          <span class="vs-viewfinder-ring"></span>
          <span class="vs-empty-icon" aria-hidden="true">${icon('video', 26)}</span>
        </div>
        <strong class="vs-empty-title">Cinema Viewport Ready</strong>
        <span class="vs-empty-sub">${esc(summaryLine() || 'Configure settings on the left or select an inspiration below.')}</span>
        <div class="vs-empty-actions">
          <button type="button" class="vs-btn-starter" data-action="surprise">${icon('sparkles', 13)} Try Starter Prompt</button>
        </div>
      </div>
      <div class="vs-hud-bottom-meta">
        <span>FPS: 24</span>
        <span>MODEL: ${esc(displayName(S.modelId))}</span>
      </div>
    </div>`;
}

function updateStageHead() {
  const statusEl = root?.querySelector('#vs-stage-status');
  if (statusEl) {
    const isReady = !!S.result;
    const isBusy = !!S.generating;
    const isRef = !!S.template;
    statusEl.textContent = isReady ? 'RENDER READY' : isBusy ? 'RENDERING' : isRef ? 'REFERENCE' : 'STANDBY';
    statusEl.className = `vs-stage-status-badge ${isReady ? 'is-done' : isBusy ? 'is-busy' : isRef ? 'is-ref' : 'is-standby'}`;
  }
  const metaEl = root?.querySelector('#vs-stage-meta');
  if (metaEl) {
    metaEl.textContent = summaryLine() || 'Review your render here';
  }
}

// ── Starter Inspirations gallery ─────────────────────────────────────────

function renderGallery() {
  const gal = root?.querySelector('#vs-stage-gallery');
  if (!gal) return;
  const items = VIDEO_TEMPLATES || [];
  if (!items.length) { gal.innerHTML = ''; return; }

  gal.innerHTML = `
    <div class="vs-gallery-bar">
      <div class="vs-gallery-title-wrap">
        <span class="vs-gallery-icon">${icon('sparkles', 14)}</span>
        <strong class="vs-gallery-heading">Starter Inspirations</strong>
        <span class="vs-gallery-badge">${items.length} clips</span>
      </div>
      <span class="vs-gallery-caption">Hover to play · Click to apply</span>
    </div>
    <div class="vs-gallery-strip" id="vs-gallery-strip">
      ${items.map((tpl) => `
        <button type="button" class="vs-gal-card${S.template?.id === tpl.id ? ' is-active' : ''}" data-action="apply-template" data-tpl="${tpl.id}" title="${esc(tpl.prompt)}">
          <div class="vs-gal-thumb">
            <video src="${esc(tpl.clipUrl)}" poster="${esc(tpl.posterUrl)}" muted loop playsinline preload="none"></video>
            <span class="vs-gal-badge">${esc(tpl.ratio)}</span>
            <span class="vs-gal-cat">${esc(tpl.category)}</span>
          </div>
          <div class="vs-gal-info">
            <strong class="vs-gal-name">${esc(tpl.title)}</strong>
            <span class="vs-gal-prompt">${esc(tpl.prompt)}</span>
          </div>
          <span class="vs-gal-action">${icon('plus', 12)} Apply</span>
        </button>
      `).join('')}
    </div>`;

  // Bind hover play to gallery videos
  const reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  gal.querySelectorAll('.vs-gal-card').forEach((card) => {
    const v = card.querySelector('video');
    if (!v) return;
    card.addEventListener('mouseenter', () => {
      if (reduce) return;
      gal.querySelectorAll('video').forEach((other) => { if (other !== v) { other.pause(); other.currentTime = 0; } });
      v.play().catch(() => {});
    });
    card.addEventListener('mouseleave', () => {
      v.pause();
      v.currentTime = 0;
    });
  });
}

/** Re-draws only the empty preview (its shape follows the aspect choice); never touches a running or finished job. */
function refreshStage() {
  updateStageHead();
  if (!S.generating && !S.result && !S.error) renderResult();
}

// ── Recent videos ───────────────────────────────────────────────────────

function renderRecent() {
  const el = root?.querySelector('#vs-recent');
  if (!el) return;
  const items = S.recent || [];
  el.hidden = items.length === 0;
  if (!items.length) { el.innerHTML = ''; return; }
  el.innerHTML = `
    <div class="vs-recent-head"><span class="vs-label">Recent videos</span></div>
    <div class="vs-recent-row">
      ${items.map((g, i) => `
        <button type="button" class="vs-recent-item" data-action="play-recent" data-i="${i}" title="${esc((g.prompt || '').slice(0, 120))}">
          <video src="${esc(g.output_url)}#t=0.1" muted loop playsinline preload="metadata" tabindex="-1" disablepictureinpicture disableremoteplayback controlslist="nodownload noremoteplayback nofullscreen"></video>
          <span class="vs-recent-cap">${esc((g.prompt || 'Video').slice(0, 48))}</span>
        </button>`).join('')}
    </div>`;
  const reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.querySelectorAll('.vs-recent-item').forEach((item) => {
    const v = item.querySelector('video');
    const play = () => {
      if (reduce) return;
      el.querySelectorAll('video').forEach((o) => { if (o !== v) o.pause(); }); // one preview at a time
      v.play().catch(() => {});
    };
    item.addEventListener('mouseenter', play);
    item.addEventListener('focus', play);
    item.addEventListener('mouseleave', () => v.pause());
    item.addEventListener('blur', () => v.pause());
  });
}

async function loadRecent() {
  const mine = S;
  try {
    const rows = await getMyGenerations();
    if (S !== mine) return;
    mine.recent = rows.filter((g) => g.type === 'video' && g.status === 'complete' && g.output_url).slice(0, 8);
  } catch {
    if (S !== mine) return;
    mine.recent = []; // signed out or offline: the strip simply stays hidden
  }
  renderRecent();
}

function updateProgress() {
  const text = root?.querySelector('#vs-progress-text');
  if (!text) return;
  const secs = Math.max(0, Math.floor((Date.now() - S.startedAt) / 1000));
  text.textContent = STAGE_COPY[S.stage] || STAGE_COPY.rendering;
  const elapsed = root.querySelector('#vs-elapsed');
  if (elapsed) elapsed.textContent = `${secs}s`;
  const stepEls = [...root.querySelectorAll('#vs-steps li')];
  const at = stepEls.findIndex((li) => li.dataset.step === S.stage);
  stepEls.forEach((li, i) => { li.classList.toggle('is-done', at > i); li.classList.toggle('is-now', at === i); });
  const fill = root.querySelector('#vs-progress-fill');
  if (fill) {
    const pct = S.stage === 'merging' ? 96 : S.stage === 'sound' ? 90 : S.stage === 'queued' ? Math.min(14, 6 + secs * 0.2) : Math.min(86, 14 + secs * 0.35);
    fill.style.width = `${pct}%`;
  }
}

async function downloadResult() {
  const r = S.result;
  if (!r?.url) return;
  try {
    const res = await fetch(r.url);
    if (!res.ok) throw new Error(String(res.status));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await res.blob());
    a.download = `yieno-video-${Date.now()}.mp4`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch {
    window.open(r.url, '_blank', 'noopener'); // cross-origin download blocked — let the browser save it
  }
}

// ── Actions ─────────────────────────────────────────────────────────────

function renderAll() {
  renderImage();
  renderBar();
  renderNote();
  renderSound();
  renderResult();
  renderGallery();
}

function renderSettings() {
  renderBar();
  renderNote();
  renderSound();
}

function selectModel(id) {
  if (!isOn(id)) {
    toast('info', 'Unavailable', `${displayName(id)} is switched off for now. Please choose another model.`);
    return;
  }
  S.modelId = id;
  prefs.modelId = id;
  normalizeOptions();
  renderSettings();
}

async function generate() {
  if (generateDisabled()) return;
  const typed = root.querySelector('#vs-prompt-input').value.trim();
  const prompt = S.page === 'smart' && typed ? composeSmartShotPrompt(typed, S) : typed;
  if (!typed) {
    toast('info', 'Enter a prompt', S.mode === 'image' && S.page === 'image' ? 'Describe how the picture should move.' : 'Describe the scene first.');
    root.querySelector('#vs-prompt-input').focus();
    return;
  }
  const m = model();
  const sound = needsSoundPrompt() ? (root.querySelector('#vs-sound-input')?.value.trim() || typed).slice(0, MAX_SOUND_PROMPT) : '';
  const snapshot = {
    modelId: S.modelId, mode: S.mode, duration: S.duration, resolution: S.resolution, withAudio: S.withAudio,
    aspect: S.aspect, prompt, imageWidth: S.image?.width, imageHeight: S.image?.height,
  };
  const summary = summaryLine();
  const mine = S;

  S.generating = true;
  S.error = null;
  S.result = null;
  S.stage = 'queued';
  S.startedAt = Date.now();
  renderSettings();
  renderResult();
  refreshGenerate();
  clearInterval(S.timer);
  S.timer = setInterval(updateProgress, 1000);
  root.querySelector('#vs-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  try {
    const out = await generateVideo({
      mode: snapshot.mode, prompt, model: snapshot.modelId,
      aspectRatio: snapshot.aspect, duration: snapshot.duration, resolution: snapshot.resolution,
      imageUrl: snapshot.mode === 'image' ? S.image.url : null,
      withAudio: snapshot.withAudio, soundPrompt: sound,
      onStage: (s) => { if (S === mine) mine.stage = s || mine.stage; },
      shouldContinue: () => S === mine && !!root && document.body.contains(root),
    });
    if (out && S === mine) {
      mine.result = { ...snapshot, url: out.videoUrl, muted: out.muted, audio: out.audio, audioError: out.audioError, summary };
      toast('success', 'Video ready', `${displayName(snapshot.modelId)} · ${out.credits_deducted ?? price(snapshot.modelId, snapshot)} stars used.`);
      if (out.audioError) toast('info', 'Sound not added', out.audioError);
    }
  } catch (err) {
    if (S !== mine) return;
    if (err?.needsAuth) document.dispatchEvent(new CustomEvent('auth:open'));
    else if (err?.status === 402) showOutOfCreditsModal();
    else if (err?.status === 429 || err?.timedOut) toast('info', err.timedOut ? 'Still working' : 'Please wait', err.error || 'Please wait before starting another video.');
    else {
      mine.error = err?.error || err?.message || 'Something went wrong. Any stars taken have been refunded.';
      toast('error', 'Generation failed', mine.error);
    }
  } finally {
    clearInterval(mine.timer);
    mine.timer = null;
    if (S === mine && root) {
      mine.generating = false;
      renderSettings();
      renderResult();
      refreshGenerate();
      refreshCredits();
      if (mine.result) loadRecent();
    }
  }
}

let modelMenuOpen = false;

function closeModelMenu() {
  if (!modelMenuOpen) return;
  modelMenuOpen = false;
  renderSettings();
}

function onClick(e) {
  // click anywhere outside the model selector closes its list
  if (modelMenuOpen && !e.target.closest('#vs-model')) closeModelMenu();
  const t = e.target.closest('[data-action]');
  if (!t || !root.contains(t)) return;
  const a = t.dataset.action;
  if (a === 'toggle-models') {
    modelMenuOpen = !modelMenuOpen;
    renderSettings();
    if (modelMenuOpen) {
      const onKey = (ev) => { if (ev.key === 'Escape') { closeModelMenu(); document.removeEventListener('keydown', onKey); } };
      document.addEventListener('keydown', onKey);
    }
  }
  else if (a === 'pick-model') { modelMenuOpen = false; selectModel(t.dataset.id); }
  else if (a === 'back-templates') {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'video' }));
  }
  else if (a === 'remove-template') {
    S.template = null;
    const wrap = root.querySelector('#vs-tpl-chip-wrap');
    if (wrap) {
      wrap.innerHTML = '';
      wrap.hidden = true;
    }
    const url = new URL(location.href);
    if (url.searchParams.has('template')) {
      url.searchParams.delete('template');
      history.replaceState({ ...history.state, template: undefined }, '', url.pathname + (url.search || ''));
    }
    root.querySelectorAll('.vs-gal-card').forEach((c) => c.classList.remove('is-active'));
    renderResult();
  }
  else if (a === 'apply-template') {
    const tpl = VIDEO_TEMPLATE_BY_ID[t.dataset.tpl];
    if (tpl) {
      S.template = tpl;
      S.prompt = tpl.prompt;
      if (tpl.ratio) S.aspect = tpl.ratio;
      normalizeOptions();
      const ta = root.querySelector('#vs-prompt-input');
      if (ta) ta.value = tpl.prompt;
      const count = root.querySelector('#vs-count');
      if (count) count.textContent = `${tpl.prompt.length} / ${MAX_PROMPT}`;
      const chipWrap = root.querySelector('#vs-tpl-chip-wrap');
      if (chipWrap) {
        chipWrap.innerHTML = renderTemplateChipHtml(tpl);
        chipWrap.hidden = false;
      }
      renderSettings();
      refreshGenerate();
      renderResult();
      root.querySelectorAll('.vs-gal-card').forEach((c) => {
        c.classList.toggle('is-active', c.dataset.tpl === tpl.id);
      });
      toast('info', 'Template Loaded', `Applied "${tpl.title}" prompt and ${tpl.ratio} ratio.`);
    }
  }
  else if (a === 'tab') {
    const targetView = t.dataset.view;
    const promptVal = root.querySelector('#vs-prompt-input')?.value || S.prompt;
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: {
        view: targetView,
        initialPrompt: promptVal,
        initialModel: S.modelId,
        initialAspect: S.aspect,
        initialTemplate: S.template?.id,
      }
    }));
  }
  else if (a === 'camera') { S.camera = t.dataset.value; renderBar(); refreshStage(); }
  else if (a === 'shot') { S.shot = t.dataset.value; renderBar(); }
  else if (a === 'speed') { S.speed = t.dataset.value; renderBar(); }
  else if (a === 'smart-source') {
    const next = t.dataset.value === 'image' ? 'image' : 'text';
    if (S.mode !== next) { S.mode = next; normalizeOptions(); renderAll(); }
  }
  else if (a === 'surprise') {
    const list = S.page === 'image'
      ? VIDEO_SURPRISE_PROMPTS_IMAGE
      : S.page === 'smart'
        ? COPY.smart.examples.map((x) => x[1])
        : VIDEO_SURPRISE_PROMPTS_TEXT;
    const current = (root.querySelector('#vs-prompt-input')?.value || S.prompt || '').trim();
    const pool = list.filter((p) => p !== current);
    const chosen = (pool.length ? pool : list)[Math.floor(Math.random() * (pool.length || list.length))];
    const ta = root.querySelector('#vs-prompt-input');
    if (ta) {
      ta.value = chosen;
      S.prompt = chosen;
      S.soundTouched = false;
      const count = root.querySelector('#vs-count');
      if (count) count.textContent = `${chosen.length} / ${MAX_PROMPT}`;
      renderSound();
      refreshGenerate();
      ta.focus();
    }
  }
  else if (a === 'clear-prompt') {
    const ta = root.querySelector('#vs-prompt-input');
    ta.value = ''; S.prompt = ''; S.soundTouched = false;
    root.querySelector('#vs-count').textContent = `0 / ${MAX_PROMPT}`;
    renderSound(); ta.focus();
  }
  else if (a === 'aspect') { S.aspect = t.dataset.value; renderBar(); refreshGenerate(); refreshStage(); }
  else if (a === 'duration') { S.duration = Number(t.dataset.value); renderSettings(); refreshStage(); }
  else if (a === 'resolution') { S.resolution = t.dataset.value; renderSettings(); refreshStage(); }
  else if (a === 'example') {
    const ex = COPY[S.page].examples[Number(t.dataset.i)];
    const ta = root.querySelector('#vs-prompt-input');
    if (ex && ta) {
      ta.value = ex[1]; S.prompt = ex[1]; S.soundTouched = false;
      root.querySelector('#vs-count').textContent = `${S.prompt.length} / ${MAX_PROMPT}`;
      renderSound();
      ta.focus();
    }
  }
  else if (a === 'play-recent') {
    const g = S.recent[Number(t.dataset.i)];
    if (g && !S.generating) {
      S.error = null;
      S.result = { url: g.output_url, mode: 'text', aspect: '16:9', muted: false, summary: (g.prompt || 'Video').slice(0, 140) };
      renderResult();
      root.querySelector('#vs-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
  else if (a === 'audio') {
    S.withAudio = t.dataset.value === '1';
    prefs.withAudio = S.withAudio;
    renderSettings();
  }
  else if (a === 'generate') generate();
  else if (a === 'retry-pricing') loadPricing();
  else if (a === 'dismiss-error') { S.error = null; renderResult(); }
  else if (a === 'download') downloadResult();
  else if (a === 'upload') root.querySelector('#vs-file')?.click();
  else if (a === 'library') openLibrary();
  else if (a === 'remove-image') { S.image = null; revokeObjectUrls(); renderImage(); refreshGenerate(); }
}

function onChange(e) {
  const t = e.target;
  if (t.matches?.('select[data-action="duration"]')) { S.duration = Number(t.value); renderSettings(); }
  else if (t.matches?.('select[data-action="resolution"]')) { S.resolution = t.value; renderSettings(); }
  else if (t.id === 'vs-file') { const f = t.files?.[0]; t.value = ''; useFile(f); }
}

function onInput(e) {
  if (e.target.id === 'vs-prompt-input') {
    S.prompt = e.target.value;
    root.querySelector('#vs-count').textContent = `${S.prompt.length} / ${MAX_PROMPT}`;
    if (needsSoundPrompt() && !S.soundTouched) renderSound();
  } else if (e.target.id === 'vs-sound-input') {
    S.soundPrompt = e.target.value;
    S.soundTouched = true;
  }
}

function onKeyDown(e) {
  // Model grid: arrow keys move between the cards (Enter / Space chooses one), like a radio group.
  if (e.target.matches?.('.vs-mcard') && ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
    const cards = [...root.querySelectorAll('.vs-mcard:not(:disabled)')];
    const i = cards.indexOf(e.target);
    const next = cards[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + cards.length) % cards.length];
    if (next) { e.preventDefault(); next.focus(); }
    return;
  }
  if (e.target.id === 'vs-prompt-input' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); generate(); }
  if (e.key === 'Escape') closeLibrary();
}

function bindDrop() {
  const area = root.querySelector('#vs-image');
  if (!area) return;
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
  ['dragenter', 'dragover'].forEach((ev) => area.addEventListener(ev, (e) => { stop(e); area.classList.add('is-drag'); }));
  ['dragleave', 'drop'].forEach((ev) => area.addEventListener(ev, (e) => { stop(e); area.classList.remove('is-drag'); }));
  area.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) useFile(f); });
}

function loadPricing() {
  S.pricing = 'loading';
  renderAll();
  const mine = S;
  return loadVideoPricing()
    .then(() => { if (S === mine) mine.pricing = 'ready'; })
    .catch(() => { if (S === mine) mine.pricing = 'error'; })
    .finally(() => {
      if (S !== mine || !root || !document.body.contains(root)) return;
      if (mine.pricing === 'ready') {
        // Move off a model that is switched off, then settle the options.
        if (!isOn(mine.modelId)) {
          const next = VIDEO_MODELS.find((m) => isOn(m.id));
          if (next) mine.modelId = next.id;
        }
        normalizeOptions();
      }
      renderAll();
    });
}

// ── Mount ───────────────────────────────────────────────────────────────

function mountStudio(container, page, options = {}) {
  if (S?.timer) clearInterval(S.timer);
  closeLibrary();
  if (S) revokeObjectUrls();
  S = newState(page);
  root = null;

  const tplId = options.template || options.initialTemplate;
  if (tplId && VIDEO_TEMPLATE_BY_ID[tplId]) {
    const tpl = VIDEO_TEMPLATE_BY_ID[tplId];
    S.template = tpl;
    S.prompt = tpl.prompt;
    if (tpl.ratio) S.aspect = tpl.ratio;
  }
  const modelIdParam = options.model || options.initialModel;
  if (modelIdParam && VIDEO_MODEL_BY_ID[modelIdParam]) {
    S.modelId = modelIdParam;
    prefs.modelId = modelIdParam;
  }
  if (options.initialCamera && CAMERA_MOVES.some((c) => c.id === options.initialCamera)) S.camera = options.initialCamera;
  if (options.initialAspect && !S.template) S.aspect = options.initialAspect;
  if (options.initialPrompt && !S.template) S.prompt = options.initialPrompt;

  const c = COPY[page];
  // "from N credits": the cheapest option on offer, read from the server's price table (never typed here).
  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video', title: c.title, sub: c.sub, bodyId: 'vs-body',
    metaLine: `Stars: <span class="js-video-cost-label">${videoCreditsFromLabel()}</span> · the exact price is on the Generate button`,
  });
  bindToolPageBack(container, 'video');
  container.querySelector('#vs-body').innerHTML = skeleton();
  root = container.querySelector('#vs-root');

  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('input', onInput);
  root.addEventListener('keydown', onKeyDown);
  document.addEventListener('keydown', onEscape);
  bindDrop();

  const ta = root.querySelector('#vs-prompt-input');
  if (ta && S.prompt) {
    ta.value = S.prompt;
    root.querySelector('#vs-count').textContent = `${S.prompt.length} / ${MAX_PROMPT}`;
  }

  renderAll();
  loadPricing();
  loadRecent();
  setTimeout(() => root?.classList.remove('is-enter'), 1200);
  if (page === 'image' && options.initialImageUrl) useUrl(options.initialImageUrl, options.initialImageName || 'Image from your library');
}

function onEscape(e) {
  if (!root || !document.body.contains(root)) { document.removeEventListener('keydown', onEscape); closeLibrary(); return; }
  if (e.key === 'Escape') closeLibrary();
}

/** /video/text */
export function mountVideoStudio(container, options = {}) {
  mountStudio(container, 'text', options);
}

/** /video/image */
export function mountImageToVideoStudio(container, options = {}) {
  mountStudio(container, 'image', options);
}

/** /video/smart-shot */
export function mountSmartShotStudio(container, options = {}) {
  mountStudio(container, 'smart', options);
}
