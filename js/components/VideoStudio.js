/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the two live video studios: /video/text (Text to
// Video) and /video/image (Image to Video). One module, one layout:
//
//   title → [image picker, image mode only] → prompt → compact settings bar → result
//
// The settings bar is a single row that summarises the whole job: Model (opens a
// picker of the seven models), Aspect (text mode), Duration, Resolution, Sound and
// the Generate button, which always shows the total credits. Duration and
// resolution appear only for models that really offer a choice.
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

import { generateVideo, uploadVideoInputImage } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { TEXT_TO_VIDEO_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE } from '../services/toolsConfig.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { VIDEO_MODELS, VIDEO_MODEL_BY_ID } from '../data/videoModels.js';
import {
  loadVideoPricing, videoModelPricing, videoCredits, getCachedVideoPricing, videoCreditsFromLabel,
} from '../services/videoPricing.js';
import { getMyGenerations } from '../services/generations.js';

const MAX_PROMPT = 2000;
const MAX_SOUND_PROMPT = 300;
const STORAGE_MARKER = '/storage/v1/object/public/generations/';
const DEFAULT_LIMITS = { maxBytes: 10 * 1024 * 1024, minSide: 300, maxSide: 6000, types: ['image/jpeg', 'image/png', 'image/webp'] };

const COPY = {
  text: {
    title: 'Text to Video',
    sub: 'Describe a scene and generate a video clip.',
    placeholder: 'Describe the scene and how it moves…',
    promptLabel: 'Prompt',
  },
  image: {
    title: 'Image to Video',
    sub: 'Choose a picture and describe how it should move.',
    placeholder: 'Describe how the picture should move…',
    promptLabel: 'Motion prompt',
  },
};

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

function newState(mode) {
  return {
    mode,
    modelId: prefs.modelId,
    withAudio: prefs.withAudio,
    duration: null,
    resolution: null,
    aspect: '16:9',
    prompt: '',
    soundPrompt: '',
    soundTouched: false,
    pickerOpen: false,
    pricing: 'loading',            // 'loading' | 'ready' | 'error'
    image: null,                   // image mode: see setImage*
    generating: false,
    stage: 'queued',
    startedAt: 0,
    timer: null,
    result: null,
    error: null,
    objectUrls: [],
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
  return [displayName(S.modelId), durLabel(S.duration), resLabel(S.resolution), audioSummary()].filter(Boolean).join(' · ');
}

function toast(type, title, message) {
  document.dispatchEvent(new CustomEvent('toast:show', { detail: { type, title, message } }));
}

// ── Rendering ───────────────────────────────────────────────────────────

function skeleton() {
  const c = COPY[S.mode];
  return `
    <div class="vs" id="vs-root" data-mode="${S.mode}">
      ${TEXT_TO_VIDEO_AVAILABLE ? '' : `<div class="studio-notice" role="status"><span class="studio-notice-icon">${icon('info', 16)}</span><p>${esc(VIDEO_UNAVAILABLE_NOTICE)}</p></div>`}

      ${S.mode === 'image' ? '<section class="vs-image" id="vs-image" aria-label="Start image"></section>' : ''}

      <section class="vs-prompt">
        <div class="vs-prompt-head">
          <label class="vs-label" for="vs-prompt-input">${c.promptLabel}</label>
          <span class="vs-count" id="vs-count">0 / ${MAX_PROMPT}</span>
        </div>
        <textarea id="vs-prompt-input" class="vs-textarea" rows="4" maxlength="${MAX_PROMPT}" placeholder="${esc(c.placeholder)}"></textarea>
      </section>

      <section class="vs-settings" aria-label="Video settings">
        <div class="vs-bar" id="vs-bar"></div>
        <p class="vs-note" id="vs-note" aria-live="polite"></p>
        <div class="vs-picker" id="vs-picker" hidden></div>
        <div class="vs-sound" id="vs-sound" hidden></div>
      </section>

      <section class="vs-result" id="vs-result" aria-live="polite"></section>
    </div>`;
}

function renderBar() {
  const bar = root.querySelector('#vs-bar');
  if (!bar) return;
  const m = model();
  const ready = S.pricing === 'ready' && !!m;
  const nameHtml = `<span class="vs-model-name">${esc(displayName(S.modelId))}</span>${m?.tier ? `<span class="vs-model-tier">${esc(m.tier)}</span>` : ''}`;

  const field = (label, inner, cls = '') => `<div class="vs-field ${cls}"><span class="vs-field-label">${label}</span>${inner}</div>`;
  const select = (action, values, current, fmt) => `
    <select class="vs-select" data-action="${action}" aria-label="${action === 'duration' ? 'Duration' : 'Resolution'}">
      ${values.map((v) => `<option value="${esc(v)}"${v === current ? ' selected' : ''}>${esc(fmt(v))}</option>`).join('')}
    </select>`;

  let parts = `
    <button type="button" class="vs-field vs-model-btn" data-action="toggle-picker" aria-expanded="${S.pickerOpen}" aria-controls="vs-picker">
      <span class="vs-field-label">Model</span>
      <span class="vs-model-main">${nameHtml}</span>
      <span class="vs-chev" aria-hidden="true">${icon('chevron-down', 14)}</span>
    </button>`;

  if (ready && S.mode === 'text' && m.aspects.length > 1) {
    parts += field('Aspect', `
      <div class="vs-seg" role="radiogroup" aria-label="Aspect ratio">
        ${m.aspects.map((a) => `<button type="button" role="radio" aria-checked="${a === S.aspect}" class="vs-seg-btn${a === S.aspect ? ' is-on' : ''}" data-action="aspect" data-value="${a}">${a}</button>`).join('')}
      </div>`, 'vs-field--aspect');
  } else if (ready && S.mode === 'image') {
    parts += field('Aspect', '<span class="vs-static">From your image</span>', 'vs-field--aspect');
  }

  if (ready) {
    parts += m.durations.length > 1
      ? field('Duration', select('duration', m.durations, S.duration, durLabel))
      : field('Duration', `<span class="vs-static">${durLabel(S.duration)}</span>`);
    if (m.resolutions) {
      parts += m.resolutions.length > 1
        ? field('Resolution', select('resolution', m.resolutions, S.resolution, resLabel))
        : field('Resolution', `<span class="vs-static">${resLabel(S.resolution)}</span>`);
    }
    parts += field('Sound', `
      <div class="vs-seg" role="radiogroup" aria-label="Sound">
        <button type="button" role="radio" aria-checked="${!S.withAudio}" class="vs-seg-btn${S.withAudio ? '' : ' is-on'}" data-action="audio" data-value="0">Without sound</button>
        <button type="button" role="radio" aria-checked="${S.withAudio}" class="vs-seg-btn${S.withAudio ? ' is-on' : ''}" data-action="audio" data-value="1">With sound</button>
      </div>`, 'vs-field--sound');
  }

  bar.innerHTML = `<div class="vs-bar-fields">${parts}</div>${generateButtonHtml()}`;
}

function generateLabel() {
  if (!TEXT_TO_VIDEO_AVAILABLE) return 'Unavailable';
  if (S.generating) return 'Generating…';
  if (S.pricing === 'loading') return 'Loading prices…';
  if (S.pricing === 'error') return 'Prices unavailable';
  if (!isOn(S.modelId)) return 'Model unavailable';
  const p = price();
  return p == null ? 'Unavailable' : `Generate · ${p} credits`;
}

function generateDisabled() {
  return !TEXT_TO_VIDEO_AVAILABLE || S.generating || S.pricing !== 'ready' || !isOn(S.modelId) || price() == null
    || (S.mode === 'image' && S.image?.status !== 'ready');
}

function generateButtonHtml() {
  return `<button type="button" class="vs-generate" id="vs-generate" data-action="generate"${generateDisabled() ? ' disabled' : ''}>${icon('film', 16)}<span>${esc(generateLabel())}</span></button>`;
}

function refreshGenerate() {
  const btn = root.querySelector('#vs-generate');
  if (!btn) return;
  btn.disabled = generateDisabled();
  btn.querySelector('span').textContent = generateLabel();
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

function audioTag(m) {
  if (m.audioMode === 'always') return 'Sound included';
  if (m.audioMode === 'toggle') return 'Optional sound';
  return 'Sound effects add-on';
}

function renderPicker() {
  const el = root.querySelector('#vs-picker');
  if (!el) return;
  el.hidden = !S.pickerOpen;
  if (!S.pickerOpen) return;
  const items = getCachedVideoPricing()?.models || [];
  el.innerHTML = `
    <div class="vs-picker-grid" role="radiogroup" aria-label="Video model">
      ${VIDEO_MODELS.map((meta) => {
        const m = items.find((x) => x.id === meta.id);
        const on = !!m && isOn(meta.id);
        const selected = meta.id === S.modelId;
        // Price at this model's own default length/resolution, with the current sound choice.
        const p = m ? price(meta.id, { duration: m.defaultDuration, resolution: m.defaultResolution, withAudio: S.withAudio }) : null;
        return `
          <button type="button" role="radio" aria-checked="${selected}" class="vs-tile${selected ? ' is-on' : ''}${on ? '' : ' is-off'}" data-action="pick-model" data-id="${meta.id}"${on ? '' : ' aria-disabled="true"'}>
            <span class="vs-tile-top">
              <span class="vs-tile-name">${esc(m?.label || meta.name)}${m?.tier ? `<span class="vs-model-tier">${esc(m.tier)}</span>` : ''}</span>
              <span class="vs-tile-price">${on ? (p == null ? '' : `${p} credits`) : 'Unavailable'}</span>
            </span>
            <span class="vs-tile-blurb">${esc(meta.blurb)}</span>
            ${m ? `<span class="vs-tile-tag">${audioTag(m)}${on && m ? ` · ${durLabel(m.defaultDuration)}${m.defaultResolution ? ` · ${resLabel(m.defaultResolution)}` : ''}` : ''}</span>` : ''}
          </button>`;
      }).join('')}
    </div>`;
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
  const im = S.image;
  const lim = limits();
  const hint = `JPG, PNG or WebP · up to ${Math.round(lim.maxBytes / 1048576)} MB · at least ${lim.minSide}px on each side`;
  if (!im) {
    el.innerHTML = `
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
  el.innerHTML = `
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

function renderResult() {
  const el = root.querySelector('#vs-result');
  if (!el) return;

  if (S.generating) {
    el.innerHTML = `
      <div class="vs-card vs-progress">
        <div class="vs-progress-bar"><span id="vs-progress-fill" style="width:6%"></span></div>
        <p class="vs-progress-text" id="vs-progress-text">${STAGE_COPY.queued}</p>
        <p class="vs-hint">Elapsed <span id="vs-elapsed">0s</span> · This usually takes a few minutes and you can leave this page open. If it fails, your credits are refunded.</p>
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
      <div class="vs-card vs-done">
        <div class="vs-player" id="vs-player" style="--ar:${ratio.css};--ar-n:${ratio.n}">
          <video id="vs-video" src="${esc(r.url)}" controls playsinline loop autoplay muted preload="auto"></video>
        </div>
        <div class="vs-done-row">
          <p class="vs-done-line">${esc(r.summary)}</p>
          <button type="button" class="vs-btn" data-action="download">${icon('download', 14)} ${r.muted ? 'Download (audio track included)' : 'Download'}</button>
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
  el.innerHTML = `<div class="vs-card vs-empty"><span aria-hidden="true">${icon('film', 22)}</span><p>Your video will appear here.</p></div>`;
}

function updateProgress() {
  const text = root?.querySelector('#vs-progress-text');
  if (!text) return;
  const secs = Math.max(0, Math.floor((Date.now() - S.startedAt) / 1000));
  text.textContent = STAGE_COPY[S.stage] || STAGE_COPY.rendering;
  const elapsed = root.querySelector('#vs-elapsed');
  if (elapsed) elapsed.textContent = `${secs}s`;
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
  renderPicker();
  renderSound();
  renderResult();
}

function renderSettings() {
  renderBar();
  renderNote();
  renderPicker();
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
  S.pickerOpen = false;
  renderSettings();
}

async function generate() {
  if (generateDisabled()) return;
  const prompt = root.querySelector('#vs-prompt-input').value.trim();
  if (!prompt) {
    toast('info', 'Enter a prompt', S.mode === 'image' ? 'Describe how the picture should move.' : 'Describe the scene first.');
    root.querySelector('#vs-prompt-input').focus();
    return;
  }
  const m = model();
  const sound = needsSoundPrompt() ? (root.querySelector('#vs-sound-input')?.value.trim() || prompt).slice(0, MAX_SOUND_PROMPT) : '';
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
  S.pickerOpen = false;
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
      toast('success', 'Video ready', `${displayName(snapshot.modelId)} · ${out.credits_deducted ?? price(snapshot.modelId, snapshot)} credits used.`);
      if (out.audioError) toast('info', 'Sound not added', out.audioError);
    }
  } catch (err) {
    if (S !== mine) return;
    if (err?.needsAuth) document.dispatchEvent(new CustomEvent('auth:open'));
    else if (err?.status === 402) showOutOfCreditsModal();
    else if (err?.status === 429 || err?.timedOut) toast('info', err.timedOut ? 'Still working' : 'Please wait', err.error || 'Please wait before starting another video.');
    else {
      mine.error = err?.error || err?.message || 'Something went wrong. Any credits taken have been refunded.';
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
    }
  }
}

function onClick(e) {
  const t = e.target.closest('[data-action]');
  if (!t || !root.contains(t)) return;
  const a = t.dataset.action;
  if (a === 'toggle-picker') { S.pickerOpen = !S.pickerOpen; renderBar(); renderPicker(); }
  else if (a === 'pick-model') selectModel(t.dataset.id);
  else if (a === 'aspect') { S.aspect = t.dataset.value; renderBar(); refreshGenerate(); }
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
  if (e.target.id === 'vs-prompt-input' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); generate(); }
  if (e.key === 'Escape') { closeLibrary(); if (S.pickerOpen) { S.pickerOpen = false; renderBar(); renderPicker(); } }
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

function mountStudio(container, mode, options = {}) {
  if (S?.timer) clearInterval(S.timer);
  closeLibrary();
  if (S) revokeObjectUrls();
  S = newState(mode);
  root = null;

  const c = COPY[mode];
  // "from N credits": the cheapest option on offer, read from the server's price table (never typed here).
  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video', title: c.title, sub: c.sub, bodyId: 'vs-body',
    metaLine: `Credits: <span class="js-video-cost-label">${videoCreditsFromLabel()}</span> · the exact price is on the Generate button`,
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

  if (options.initialModel && VIDEO_MODEL_BY_ID[options.initialModel]) { S.modelId = options.initialModel; prefs.modelId = options.initialModel; }
  if (options.initialAspect === '9:16' || options.initialAspect === '16:9') S.aspect = options.initialAspect;
  const ta = root.querySelector('#vs-prompt-input');
  if (options.initialPrompt) { S.prompt = options.initialPrompt; ta.value = options.initialPrompt; root.querySelector('#vs-count').textContent = `${S.prompt.length} / ${MAX_PROMPT}`; }

  renderAll();
  loadPricing();
  if (mode === 'image' && options.initialImageUrl) useUrl(options.initialImageUrl, options.initialImageName || 'Image from your library');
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
