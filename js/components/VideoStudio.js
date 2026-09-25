/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the /video/text page (Text to Video).
// Same workspace structure as Create Image: a sticky control rail (prompt,
// Generate, aspect ratio) and an adaptive canvas. Generation is backed by
// /api/video + /api/video-status server-side; while VIDEO_GENERATION_AVAILABLE
// is false the page shows a notice and keeps Generate disabled. The clips on
// the page are curated SAMPLES (see data/showcaseVideos.js) and are always
// labelled as such — never presented as output of this studio.

import { animate } from '../motion.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { VIDEO_GENERATION_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE, TOOLS } from '../services/toolsConfig.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { SHOWCASE_VIDEOS, VIDEO_CATEGORIES, videoPoster } from '../data/showcaseVideos.js';

const VIDEO_COST = TOOLS.textToVideo.credits;
const MAX_CHARS = 2000;

const ASPECTS = [
  { id: '16:9', name: 'Landscape', platform: 'YouTube / Web' },
  { id: '9:16', name: 'Vertical', platform: 'Reels / Shorts' },
  { id: '1:1', name: 'Square', platform: 'Post / Feed' },
];

const CAMERA_MOVEMENTS = [
  { label: 'FPV drone', icon: 'plane', snippet: ', dynamic FPV drone sweeping forward through the scene, smooth cinematic gimbal' },
  { label: '360 orbit', icon: 'rotate-cw', snippet: ', seamless 360 degree orbital camera sweep around the focal subject' },
  { label: 'Slow zoom', icon: 'zoom-in', snippet: ', continuous slow dramatic zoom into the focal subject, 35mm lens' },
  { label: 'Hyperlapse', icon: 'gauge', snippet: ', high-speed motion blur hyperlapse, volumetric lighting changes' },
  { label: 'Slow motion', icon: 'timer', snippet: ', ultra slow motion capture, fluid particle motion' },
  { label: 'Tracking pan', icon: 'move-horizontal', snippet: ', slow cinematic horizontal tracking pan with shallow depth of field' },
];

const SURPRISE_PROMPTS = [
  { prompt: 'Cinematic FPV drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt', aspect: '16:9' },
  { prompt: 'Slow orbit around a futuristic holographic sneaker hovering over mirror-dark glass, studio lighting', aspect: '1:1' },
  { prompt: 'Close-up cinematic portrait of a wanderer in rain, neon light in the eyes, shallow depth of field, anamorphic bokeh', aspect: '9:16' },
  { prompt: 'Ultra-macro slow motion of molten gold and obsidian lava cooling and fracturing, glowing embers', aspect: '16:9' },
  { prompt: 'Haute couture runway show in a grand palace, models in flowing iridescent silk, strobe lighting, slow motion', aspect: '9:16' },
  { prompt: 'Architectural drone sweep over a minimalist glass villa on a snowy cliff at golden hour', aspect: '16:9' },
  { prompt: 'Cinematic macro of golden espresso pouring into a crystal glass, crema forming, cafe commercial style', aspect: '1:1' },
  { prompt: 'Bioluminescent jellyfish drifting through a crystal coral reef at midnight, glowing cyan and violet particles', aspect: '16:9' },
];

let pageEl = null;
let videoPrompt = '';
let videoAspect = '16:9';
let generating = false;
let generatedUrl = null;      // the user's own result, once generation is real
let previewClip = SHOWCASE_VIDEOS[0];
let activeCategory = 'All';
let genTimer = null;
let genStartedAt = 0;

const arKey = (r) => r.replace(':', '-');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function generateLabel() {
  return `Generate video · ${VIDEO_COST} credits`;
}

function buildRail() {
  const available = VIDEO_GENERATION_AVAILABLE;
  return `
    <div class="image-mode-controls nm-panel studio-rail vid-rail">
      <div class="image-prompt-field">
        <div class="image-field-label-row studio-prompt-head">
          <label class="image-field-label" for="video-prompt-input">Your prompt</label>
          <div class="studio-prompt-tools">
            <button type="button" class="btn-prompt-magic" id="btn-video-surprise" title="Fill in a random cinematic prompt">
              ${icon('sparkles', 12)} Surprise me
            </button>
            <span class="image-keyboard-badge studio-kbd" title="Press Ctrl+Enter or Cmd+Enter to generate">⌘/Ctrl + ↵</span>
          </div>
        </div>
        <textarea class="prompt-textarea" id="video-prompt-input" placeholder="Describe the scene, the motion and the camera…" maxlength="${MAX_CHARS}">${esc(videoPrompt)}</textarea>
        <div class="prompt-modifier-rail" aria-label="Camera movement">
          ${CAMERA_MOVEMENTS.map(m => `
            <button type="button" class="prompt-modifier-chip" data-append-camera="${esc(m.snippet)}">
              ${icon(m.icon, 13)} ${m.label}
            </button>`).join('')}
        </div>
      </div>

      ${available ? '' : `
      <div class="studio-notice" role="status">
        <span class="studio-notice-icon">${icon('info', 16)}</span>
        <p>${VIDEO_UNAVAILABLE_NOTICE}</p>
      </div>`}

      <div class="studio-command">
        <button class="nm-generate" id="btn-video-generate" type="button"${available ? '' : ' disabled aria-disabled="true"'}>
          <span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} ${generateLabel()}
        </button>
      </div>

      <div class="studio-group">
        <div class="image-field-label-row">
          <span class="image-field-label" id="lbl-vaspect">Aspect ratio</span>
          <span class="image-field-hint">5 second clip</span>
        </div>
        <div class="aspect-picker-grid vid-aspect-grid" id="video-aspect-picker" role="radiogroup" aria-labelledby="lbl-vaspect">
          ${ASPECTS.map(a => `
            <button class="aspect-chip${a.id === videoAspect ? ' active' : ''}" data-aspect="${a.id}" type="button" role="radio" aria-checked="${a.id === videoAspect}">
              <div class="aspect-chip-box aspect-box--${arKey(a.id)}"></div>
              <span class="aspect-chip-ratio">${a.id}</span>
              <span class="aspect-chip-sub">${a.platform}</span>
            </button>`).join('')}
        </div>
      </div>
    </div>`;
}

function stageHTML(src, poster, ratio, label) {
  return `
    <figure class="vid-stage vid-stage--${arKey(ratio)}">
      <video id="video-stage-player" src="${src}" poster="${poster}" controls playsinline loop preload="none" disablepictureinpicture></video>
      <figcaption class="vid-stage-tag">${label}</figcaption>
    </figure>`;
}

function renderCanvas() {
  const area = pageEl?.querySelector('#video-canvas');
  if (!area) return;

  if (generating) {
    area.innerHTML = `
      <div class="vid-stage vid-stage--${arKey(videoAspect)}"><div class="studio-skel vid-skel"></div></div>
      <div class="studio-gen-status">
        <span class="studio-gen-dot" aria-hidden="true"></span>
        <span>Generating your video…</span>
        <span class="studio-gen-elapsed" id="studio-gen-elapsed">0s</span>
      </div>`;
    updateElapsed();
    return;
  }

  if (generatedUrl) {
    area.innerHTML = `
      ${stageHTML(generatedUrl, '', videoAspect, 'Your video').replace('preload="none"', 'preload="auto" autoplay muted')}
      <div class="vid-stage-actions">
        <a class="btn btn-secondary btn-md" href="${generatedUrl}" download target="_blank" rel="noopener noreferrer">${icon('download', 14)} Download</a>
      </div>`;
    return;
  }

  const c = previewClip;
  area.innerHTML = `
    ${stageHTML(c.videoUrl, videoPoster(c), c.aspectRatio, 'Sample clip')}
    <div class="vid-stage-meta">
      <div class="vid-stage-copy">
        <span class="vid-eyebrow">Sample inspiration · ${esc(c.category)}</span>
        <h3>${esc(c.title)}</h3>
        <p>&ldquo;${esc(c.prompt)}&rdquo;</p>
        <p class="vid-stage-note">A sample to show the kind of scene you can describe. It was not generated from your prompt.</p>
      </div>
      <button type="button" class="btn btn-secondary btn-md" id="btn-use-preview-prompt">${icon('wand', 14)} Use this prompt</button>
    </div>`;
  area.querySelector('#btn-use-preview-prompt')?.addEventListener('click', () => applyPrompt(c.prompt, c.aspectRatio));
}

function updateElapsed() {
  const s = genStartedAt ? Math.max(0, Math.floor((Date.now() - genStartedAt) / 1000)) : 0;
  const el = pageEl?.querySelector('#studio-gen-elapsed');
  if (el) el.textContent = `${s}s`;
}

function sampleTilesHTML() {
  const list = activeCategory === 'All' ? SHOWCASE_VIDEOS : SHOWCASE_VIDEOS.filter(v => v.category === activeCategory);
  return list.map(v => `
    <article class="vid-tile vid-tile--${arKey(v.aspectRatio)}" data-clip="${v.id}">
      <button type="button" class="vid-tile-media" data-preview-clip="${v.id}" aria-label="Preview sample: ${esc(v.title)}">
        <video src="${v.videoUrl}" poster="${videoPoster(v)}" muted loop playsinline preload="none" aria-hidden="true"></video>
        <span class="vid-tile-play">${icon('play', 16)}</span>
        <span class="vid-tile-tag">Sample</span>
      </button>
      <div class="vid-tile-cap">
        <div class="vid-tile-text">
          <span class="vid-tile-cat">${esc(v.category)} · ${v.aspectRatio}</span>
          <span class="vid-tile-title">${esc(v.title)}</span>
        </div>
        <button type="button" class="vid-tile-use" data-use-clip="${v.id}" title="Use this prompt" aria-label="Use the prompt from ${esc(v.title)}">${icon('wand', 14)}</button>
      </div>
    </article>`).join('');
}

function buildWorkspace() {
  return `
    <div class="image-mode-wrap studio-layout">
      ${buildRail()}
      <div class="image-results-area nm-panel studio-canvas" id="video-canvas" aria-live="polite"></div>
    </div>

    <section class="hub-section studio-templates vid-samples">
      <div class="hub-section-head">
        <div>
          <span class="section-eyebrow">SAMPLE INSPIRATION</span>
          <h2>Curated sample clips</h2>
        </div>
        <p class="vid-samples-note">Reference clips to spark ideas — not output from this studio. Tap one to preview it, or use its prompt.</p>
      </div>
      <div class="vid-filters" id="video-category-filters" role="tablist" aria-label="Sample categories">
        ${VIDEO_CATEGORIES.map(cat => `<button type="button" class="vid-filter${cat === activeCategory ? ' active' : ''}" data-cat="${cat}" role="tab" aria-selected="${cat === activeCategory}">${cat}</button>`).join('')}
      </div>
      <div class="vid-masonry" id="video-samples">${sampleTilesHTML()}</div>
    </section>`;
}

function applyPrompt(prompt, ratio) {
  const ta = pageEl?.querySelector('#video-prompt-input');
  if (!ta || !prompt) return;
  ta.value = prompt;
  videoPrompt = prompt;
  if (ratio) setAspect(ratio);
  ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(ta.value.length, ta.value.length);
  animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
}

function setAspect(ratio) {
  if (!ASPECTS.some(a => a.id === ratio)) return;
  videoAspect = ratio;
  pageEl?.querySelectorAll('#video-aspect-picker .aspect-chip').forEach(b => {
    const on = b.dataset.aspect === ratio;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  });
}

function setButtonState(state) {
  const btn = pageEl?.querySelector('#btn-video-generate');
  if (!btn || !VIDEO_GENERATION_AVAILABLE) return;
  btn.disabled = state === 'generating';
  btn.innerHTML = state === 'generating'
    ? `<span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} Generating…`
    : `<span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} ${generateLabel()}`;
}

async function triggerVideoGenerate() {
  if (!VIDEO_GENERATION_AVAILABLE || generating) return;
  const prompt = pageEl?.querySelector('#video-prompt-input')?.value?.trim();
  if (!prompt) return;

  generating = true;
  genStartedAt = Date.now();
  genTimer = setInterval(updateElapsed, 1000);
  setButtonState('generating');
  renderCanvas();
  if (window.matchMedia?.('(max-width: 960px)').matches) {
    pageEl?.querySelector('#video-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  try {
    const { videoUrl } = await generateVideo(prompt, { aspectRatio: videoAspect, duration: 5, onProgress: () => {} });
    generatedUrl = videoUrl;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Video ready', message: `${VIDEO_COST} credits used.` },
    }));
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || 'Something went wrong. Your credits were refunded.' },
      }));
    }
  } finally {
    generating = false;
    clearInterval(genTimer); genTimer = null;
    setButtonState('idle');
    renderCanvas();
    refreshCredits();
  }
}

function bindWorkspace() {
  const ta = pageEl.querySelector('#video-prompt-input');
  ta?.addEventListener('input', () => { videoPrompt = ta.value; });
  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); triggerVideoGenerate(); }
  });

  pageEl.querySelector('#btn-video-surprise')?.addEventListener('click', () => {
    const pool = SURPRISE_PROMPTS.filter(p => p.prompt !== ta?.value);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!ta || !pick) return;
    ta.value = pick.prompt;
    videoPrompt = pick.prompt;
    setAspect(pick.aspect);
    ta.focus();
    animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
  });

  pageEl.querySelector('#btn-video-generate')?.addEventListener('click', triggerVideoGenerate);

  pageEl.querySelectorAll('#video-aspect-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => setAspect(btn.dataset.aspect));
  });

  pageEl.querySelectorAll('[data-append-camera]').forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.dataset.appendCamera;
      if (!ta || !snippet || ta.value.includes(snippet.trim())) return;
      ta.value = (ta.value.trim() + snippet).replace(/^,\s*/, '');
      videoPrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });

  bindSamples();
}

function bindSamples() {
  const root = pageEl.querySelector('#video-samples');
  if (!root) return;
  const finePointer = window.matchMedia?.('(hover: hover)').matches;

  root.querySelectorAll('.vid-tile').forEach(tile => {
    const v = tile.querySelector('video');
    if (finePointer && v) {
      tile.addEventListener('mouseenter', () => { v.play().catch(() => {}); });
      tile.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
    }
  });

  root.querySelectorAll('[data-preview-clip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const clip = SHOWCASE_VIDEOS.find(c => c.id === btn.dataset.previewClip);
      if (!clip) return;
      previewClip = clip;
      generatedUrl = null;
      renderCanvas();
      pageEl.querySelector('#video-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      pageEl.querySelector('#video-stage-player')?.play().catch(() => {});
    });
  });

  root.querySelectorAll('[data-use-clip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const clip = SHOWCASE_VIDEOS.find(c => c.id === btn.dataset.useClip);
      if (clip) applyPrompt(clip.prompt, clip.aspectRatio);
    });
  });

  pageEl.querySelectorAll('#video-category-filters .vid-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      pageEl.querySelectorAll('#video-category-filters .vid-filter').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      root.innerHTML = sampleTilesHTML();
      bindSamples();
    });
  });
}

/**
 * Mount the /video/text page.
 * @param {HTMLElement} container
 * @param {{ initialPrompt?: string, initialAspect?: string }} options
 */
export function mountVideoStudio(container, options = {}) {
  pageEl = container;
  generating = false;
  generatedUrl = null;
  clearInterval(genTimer); genTimer = null;

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video',
    title: 'Create a video.',
    sub: 'Describe a scene and a camera move, then pick a shape.',
    metaLine: `5 second clips  ·  ${VIDEO_COST} credits per video`,
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'video');

  container.querySelector('#mode-workspace').innerHTML = buildWorkspace();
  bindWorkspace();
  renderCanvas();

  if (options.initialPrompt) {
    const ta = container.querySelector('#video-prompt-input');
    videoPrompt = options.initialPrompt;
    if (ta) { ta.value = options.initialPrompt; ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
  if (options.initialAspect) setAspect(options.initialAspect);

  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
