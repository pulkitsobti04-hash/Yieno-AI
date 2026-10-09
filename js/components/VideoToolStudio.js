/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoToolStudio.js — the four tools that start from the user's own clip:
//
//   Edit Video    clip + a prompt            → the same clip, changed as described
//   Motion Sync   character image + motion clip → the character moving like the clip
//   Lip Sync      clip + a voice/audio file  → the speaker's lips matched to the audio
//   Relight       clip + a lighting sphere   → the same clip under new light
//
// One module, one layout (the same look as the prompt studios in VideoStudio.js): files and prompt in
// the left panel, options and the preview stage on the right.
//
// Prices are per second of the user's clip. The browser uploads each file straight to storage, then asks
// the server what it REALLY found in it (length, size, shape): that length — rounded up — is what the
// server charges, and what the Generate button shows, read from the server's finished price table
// (js/services/videoPricing.js). Nothing is computed here.
//
// Relight: the model wants "a sphere render showing the target lighting". This page draws that sphere
// itself, on a canvas, from the light the user sets (direction by dragging, colour, intensity, softness)
// and uploads it with the clip.

import {
  generateVideoTool, uploadVideoToolFile, inspectVideoToolFile,
} from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import {
  loadVideoPricing, videoToolPricing, videoToolCredits, videoToolFromLabel, videoToolLimits,
} from '../services/videoPricing.js';
import { getMyGenerations } from '../services/generations.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const MAX_PROMPT = 500;

// What each tool shows. `slots` are the files it needs, in order.
const TOOLS = {
  'edit-video': {
    page: 'editVideo', view: 'video-edit', icon: 'scissors', short: 'Edit',
    title: 'Edit Video', sub: 'Change outfits, objects or the look of your clip with a prompt.',
    promptLabel: 'What should change?', placeholder: 'Describe the change, e.g. “Make her jacket dark red”…',
    slots: [{ kind: 'video', key: 'video', title: 'Your clip', hint: 'The clip you want to change' }],
    examples: [
      ['Red jacket', 'Make the jacket dark red'],
      ['Winter scene', 'Turn the scene into a snowy winter day'],
      ['Neon look', 'Give the whole clip a neon cyberpunk look at night'],
      ['Vintage film', 'Restyle the clip as an old 16mm film with warm colours and grain'],
    ],
    needsPrompt: true,
  },
  'motion-sync': {
    page: 'motionSync', view: 'video-motion', icon: 'move', short: 'Motion',
    title: 'Motion Sync', sub: 'Make your character move with the motion from a reference clip.',
    promptLabel: 'Describe the character (optional)', placeholder: 'e.g. “A woman in a red dress dancing in a studio”…',
    slots: [
      { kind: 'image', key: 'image', title: 'Character image', hint: 'A clear picture of the person or character' },
      { kind: 'video', key: 'video', title: 'Motion clip', hint: 'The clip whose movement you want to copy' },
    ],
    examples: [
      ['Dancer', 'A woman in a red dress dancing in a bright studio'],
      ['Street style', 'A man in a leather jacket walking confidently down a city street'],
    ],
    needsPrompt: false,
  },
  'lip-sync': {
    page: 'lipSync', view: 'video-lip-sync', icon: 'mic', short: 'Lip Sync',
    title: 'Lip Sync', sub: "Match a speaker's lips to your own audio track.",
    promptLabel: '', placeholder: '',
    slots: [
      { kind: 'video', key: 'video', title: 'Your clip', hint: 'A clip where the speaker’s face is clearly visible' },
      { kind: 'audio', key: 'audio', title: 'Voice / audio', hint: 'MP3, WAV or M4A — the speech to match' },
    ],
    examples: [],
    needsPrompt: false,
  },
  'relight': {
    page: 'relight', view: 'video-relight', icon: 'sun', short: 'Relight',
    title: 'Relight Video', sub: 'Re-light your clip: choose the direction, colour and softness of the light.',
    promptLabel: '', placeholder: '',
    slots: [{ kind: 'video', key: 'video', title: 'Your clip', hint: 'The clip you want to re-light' }],
    examples: [],
    needsPrompt: false,
  },
};
const TAB_ORDER = ['edit-video', 'motion-sync', 'lip-sync', 'relight'];
const STAGE_COPY = {
  uploading: 'Uploading your lighting reference…',
  queued: 'Queued — waiting for a render slot…',
  rendering: 'Working on your clip…',
};

const RELIGHT_PRESETS = [
  { id: 'golden', label: 'Golden hour', az: -60, el: 14, color: '#ffb14a', intensity: 1.7, softness: 0.4 },
  { id: 'moon', label: 'Moonlight', az: 50, el: 38, color: '#9ec5ff', intensity: 1.2, softness: 0.55 },
  { id: 'neon', label: 'Neon pink', az: -72, el: 8, color: '#ff3df0', intensity: 1.9, softness: 0.3 },
  { id: 'rim', label: 'Studio rim', az: 140, el: 22, color: '#ffffff', intensity: 1.5, softness: 0.2 },
  { id: 'top', label: 'Dramatic top', az: 0, el: 78, color: '#fff3d6', intensity: 1.8, softness: 0.25 },
  { id: 'soft', label: 'Soft window', az: -35, el: 20, color: '#f4f1ff', intensity: 1.2, softness: 0.85 },
];

let T = null;       // the tool being shown (TOOLS entry)
let S = null;
let root = null;
let libraryEl = null;

function newState(toolId) {
  const defaults = {};
  const pricing = videoToolPricing(toolId);
  for (const [k, v] of Object.entries(pricing?.options || {})) defaults[k] = v.default;
  return {
    toolId,
    files: {},                  // key -> { status, name, size, previewUrl, url, info, error }
    prompt: '',
    resolution: pricing?.defaultResolution || null,
    options: defaults,
    light: { ...RELIGHT_PRESETS[0] },
    pricing: 'loading',
    generating: false,
    stage: 'queued',
    startedAt: 0,
    timer: null,
    result: null,
    view: 'result',               // after a run: 'result' or 'source' (the user's own clip, to compare)
    error: null,
    recent: [],
    objectUrls: [],
  };
}

const pricingFor = () => videoToolPricing(S.toolId);
const enabled = () => pricingFor()?.available !== false;
const clip = () => S.files.video;
const clipReady = () => clip()?.status === 'ready';
const seconds = () => clip()?.info?.billedSeconds ?? null;
const priceOpts = (change = {}) => ({
  resolution: S.resolution, quality: S.options.quality || null, ...change,
});
const credits = (change) => (seconds() == null ? null : videoToolCredits(S.toolId, seconds(), priceOpts(change)));

function toast(type, title, message) {
  document.dispatchEvent(new CustomEvent('toast:show', { detail: { type, title, message } }));
}

// ── Layout ──────────────────────────────────────────────────────────────

function skeleton() {
  return `
    <div class="vs vt is-enter" id="vs-root" data-page="${S.toolId}">
      <div class="vs-layout">
        <div class="vs-col">
        <div class="vs-panel vs-top vs-glass vs-reveal" style="--i:0">
          <nav class="vs-tabs vs-tabs--4" aria-label="Video tools">
            ${TAB_ORDER.map((id) => `<button type="button" class="vs-tab${id === S.toolId ? ' is-on' : ''}" data-action="tab" data-view="${TOOLS[id].view}"${id === S.toolId ? ' aria-current="page"' : ''}>${icon(TOOLS[id].icon, 14)}<span>${TOOLS[id].short}</span></button>`).join('')}
          </nav>

          <div class="vt-slots" id="vt-slots"></div>

          ${T.needsPrompt || T.promptLabel ? `
          <section class="vs-prompt">
            <div class="vs-prompt-head">
              <label class="vs-label" for="vs-prompt-input">${esc(T.promptLabel)}</label>
              <span class="vs-count" id="vs-count">0 / ${MAX_PROMPT}</span>
            </div>
            <textarea id="vs-prompt-input" class="vs-textarea" rows="4" maxlength="${MAX_PROMPT}" placeholder="${esc(T.placeholder)}"></textarea>
            ${T.examples.length ? `<div class="vs-examples" aria-label="Examples"><span class="vs-examples-label">Try</span>${T.examples.map(([label], i) => `<button type="button" class="vs-example" data-action="example" data-i="${i}">${esc(label)}</button>`).join('')}</div>` : ''}
          </section>` : ''}
        </div>

        <div class="vs-panel vs-bottom vs-glass vs-reveal" style="--i:1">
          <p class="vs-note" id="vs-note" aria-live="polite"></p>
          <div class="vs-genbar" id="vs-genbar"></div>
          <p class="vs-hint vs-keyhint" id="vt-hint"></p>
        </div>
        </div>

        <div class="vs-stage">
          <div class="vs-preview-head"><span><i aria-hidden="true"></i> PREVIEW STAGE</span><small>Review your render here</small></div>
          <section class="vs-result vs-reveal" id="vs-result" style="--i:3" aria-live="polite"></section>
          <section class="vs-opts vs-reveal" id="vs-opts" style="--i:2" aria-label="Options"></section>
          <section class="vs-recent vs-reveal" id="vs-recent" style="--i:4" aria-label="Recent videos" hidden></section>
        </div>
      </div>
    </div>`;
}

// ── File slots ──────────────────────────────────────────────────────────

const ACCEPT = {
  video: () => videoToolLimits().videoTypes.join(','),
  audio: () => 'audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a',
  image: () => 'image/jpeg,image/png,image/webp',
};

function slotHtml(slot) {
  const f = S.files[slot.key];
  const lim = videoToolLimits();
  const limitText = slot.kind === 'video'
    ? `MP4 or MOV · ${lim.minSeconds}–${lim.maxSeconds} seconds · up to ${Math.round(lim.videoMaxBytes / 1048576)} MB`
    : slot.kind === 'audio'
      ? `MP3, WAV or M4A · up to ${Math.round(lim.audioMaxBytes / 1048576)} MB`
      : 'JPG, PNG or WebP · at least 300px on each side';
  const iconName = slot.kind === 'video' ? 'film' : slot.kind === 'audio' ? 'audio' : 'image';

  if (!f) {
    return `
      <div class="vt-slot" data-slot="${slot.key}">
        <div class="vt-drop" data-drop="${slot.key}">
          <span class="vt-drop-icon" aria-hidden="true">${icon(iconName, 22)}</span>
          <div class="vt-drop-text"><strong>${esc(slot.title)}</strong><span>${esc(slot.hint)}</span><span class="vs-hint">${limitText}</span></div>
          <div class="vt-drop-actions">
            <button type="button" class="vs-btn" data-action="pick" data-slot="${slot.key}">${icon('upload', 14)} Upload</button>
            ${slot.kind === 'image' ? `<button type="button" class="vs-btn" data-action="library" data-slot="${slot.key}">${icon('folder', 14)} Library</button>` : ''}
          </div>
          <input type="file" data-file="${slot.key}" accept="${ACCEPT[slot.kind]()}" hidden>
        </div>
      </div>`;
  }
  const busy = f.status === 'uploading' || f.status === 'checking';
  const info = f.info;
  const meta = [
    info?.seconds != null ? `${info.seconds.toFixed(1)}s` : '',
    info?.width ? `${info.width}×${info.height}` : '',
    f.size ? fmtSize(f.size) : '',
    f.status === 'uploading' ? 'Uploading…' : f.status === 'checking' ? 'Checking…' : '',
  ].filter(Boolean).join(' · ');
  let preview = `<span class="vt-file-icon">${icon(iconName, 22)}</span>`;
  if (slot.kind === 'video' && f.previewUrl) preview = `<video src="${esc(f.previewUrl)}#t=0.1" muted playsinline preload="metadata"></video>`;
  if (slot.kind === 'image' && f.previewUrl) preview = `<img src="${esc(f.previewUrl)}" alt="">`;
  if (slot.kind === 'audio' && f.previewUrl && f.status === 'ready') preview = `<span class="vt-file-icon">${icon('audio', 22)}</span>`;
  return `
    <div class="vt-slot" data-slot="${slot.key}">
      <div class="vt-file${f.status === 'error' ? ' is-error' : ''}${busy ? ' is-busy' : ''}">
        <div class="vt-file-thumb">${preview}${busy ? '<span class="vt-file-spin" aria-hidden="true"></span>' : ''}</div>
        <div class="vt-file-info">
          <b>${esc(slot.title)}</b>
          <span class="vt-file-name">${esc(f.name || '')}</span>
          <span class="vs-hint">${esc(meta)}</span>
          ${f.status === 'error' ? `<span class="vs-error-text">${esc(f.error)}</span>` : ''}
          ${slot.kind === 'audio' && f.status === 'ready' && f.previewUrl ? `<audio controls preload="none" src="${esc(f.previewUrl)}"></audio>` : ''}
        </div>
        <div class="vt-file-actions">
          <button type="button" class="vs-btn" data-action="pick" data-slot="${slot.key}">Replace</button>
          <button type="button" class="vs-btn vs-btn--ghost" data-action="remove" data-slot="${slot.key}" aria-label="Remove">${icon('x', 14)}</button>
        </div>
        <input type="file" data-file="${slot.key}" accept="${ACCEPT[slot.kind]()}" hidden>
      </div>
    </div>`;
}

function renderSlots() {
  const el = root.querySelector('#vt-slots');
  if (!el) return;
  el.innerHTML = T.slots.map(slotHtml).join('');
}

function revokeUrls() {
  S.objectUrls.forEach((u) => URL.revokeObjectURL(u));
  S.objectUrls = [];
}

async function handleFile(slotKey, file) {
  const slot = T.slots.find((x) => x.key === slotKey);
  if (!slot || !file) return;
  const lim = videoToolLimits();
  const fail = (message) => { S.files[slotKey] = { status: 'error', name: file.name, size: file.size, error: message }; renderSlots(); renderAll(); };

  if (slot.kind === 'video' && !lim.videoTypes.includes(file.type) && !/\.(mp4|mov)$/i.test(file.name)) return fail('Only MP4 or MOV videos can be used.');
  if (slot.kind === 'video' && file.size > lim.videoMaxBytes) return fail(`That video is larger than ${Math.round(lim.videoMaxBytes / 1048576)} MB.`);
  if (slot.kind === 'audio' && file.size > lim.audioMaxBytes) return fail(`That audio file is larger than ${Math.round(lim.audioMaxBytes / 1048576)} MB.`);
  if (slot.kind === 'image' && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return fail('Only JPG, PNG or WebP images can be used.');
  // Browsers report a .mov as video/quicktime and some report .mp4 as "" — the server decides from the real bytes.
  const sendType = slot.kind === 'video' ? (file.type === 'video/quicktime' || /\.mov$/i.test(file.name) ? 'video/quicktime' : 'video/mp4')
    : slot.kind === 'audio' ? (file.type || (/\.wav$/i.test(file.name) ? 'audio/wav' : /\.m4a$/i.test(file.name) ? 'audio/mp4' : 'audio/mpeg'))
      : file.type;
  const upload = sendType === file.type ? file : new File([file], file.name, { type: sendType });

  const previewUrl = URL.createObjectURL(file);
  S.objectUrls.push(previewUrl);
  S.files[slotKey] = { status: 'uploading', name: file.name, size: file.size, previewUrl };
  S.result = null; S.error = null;
  renderSlots(); renderAll();
  const mine = S;
  try {
    const { url } = await uploadVideoToolFile(upload, slot.kind);
    if (S !== mine) return;
    mine.files[slotKey] = { ...mine.files[slotKey], status: 'checking', url };
    renderSlots();
    const info = await inspectVideoToolFile(slot.kind, url);
    if (S !== mine) return;
    mine.files[slotKey] = { ...mine.files[slotKey], status: 'ready', info };
  } catch (err) {
    if (S !== mine) return;
    if (err?.needsAuth) document.dispatchEvent(new CustomEvent('auth:open'));
    mine.files[slotKey] = { ...mine.files[slotKey], status: 'error', error: err?.error || err?.message || 'The file could not be used. Please try another.' };
  }
  if (S !== mine) return;
  clampForOrientation();
  renderSlots(); renderAll();
}

/** Motion Sync with "match the image" accepts at most 10 s of reference video. */
function clampForOrientation() {
  const maxBy = pricingFor()?.maxSecondsByOrientation;
  const f = clip();
  if (!maxBy || !f?.info) return;
  const max = maxBy[S.options.orientation];
  if (max && f.info.billedSeconds > max) {
    S.options.orientation = 'video';
    toast('info', 'Orientation changed', `That clip is ${f.info.billedSeconds}s, longer than the ${max}s allowed when matching the image, so “Match the video” is used.`);
  }
}

// ── Library (image slots) ───────────────────────────────────────────────

async function openLibrary(slotKey) {
  closeLibrary();
  libraryEl = document.createElement('div');
  libraryEl.className = 'vs-modal-backdrop';
  libraryEl.innerHTML = `
    <div class="vs-modal" role="dialog" aria-modal="true" aria-label="Your images">
      <div class="vs-modal-head"><h3>Your images</h3><button type="button" class="vs-btn vs-btn--ghost" data-lib="close" aria-label="Close">${icon('x', 16)}</button></div>
      <div class="vs-modal-body" id="vs-lib-body"><p class="vs-hint">Loading your images…</p></div>
    </div>`;
  document.body.appendChild(libraryEl);
  libraryEl.addEventListener('click', async (e) => {
    if (e.target === libraryEl || e.target.closest('[data-lib="close"]')) { closeLibrary(); return; }
    const pick = e.target.closest('[data-lib-url]');
    if (!pick) return;
    const url = pick.dataset.libUrl;
    closeLibrary();
    try {
      const blob = await (await fetch(url)).blob();
      await handleFile(slotKey, new File([blob], 'library-image.png', { type: blob.type || 'image/png' }));
    } catch {
      toast('error', 'Could not load that image', 'Please try another one or upload it.');
    }
  });
  const body = libraryEl.querySelector('#vs-lib-body');
  try {
    const rows = await getMyGenerations();
    const images = rows.filter((g) => g.type === 'image' && g.status === 'complete' && g.output_url);
    if (!libraryEl) return;
    body.innerHTML = images.length
      ? `<div class="vs-lib-grid">${images.map((g) => `<button type="button" class="vs-lib-item" data-lib-url="${esc(g.output_url)}"><img src="${esc(g.output_url)}" alt="" loading="lazy"></button>`).join('')}</div>`
      : '<p class="vs-hint">You have no images yet. Create one in the Image section, then come back.</p>';
  } catch {
    if (libraryEl) body.innerHTML = '<p class="vs-hint">Your images could not be loaded. Close this and try again.</p>';
  }
}
function closeLibrary() { if (libraryEl) { libraryEl.remove(); libraryEl = null; } }

// ── Options (stage) ─────────────────────────────────────────────────────

function renderOptions() {
  const el = root.querySelector('#vs-opts');
  if (!el) return;
  const p = pricingFor();
  if (!p) { el.innerHTML = '<div class="vs-opt-skel" aria-hidden="true"><span></span><span></span><span></span></div>'; return; }
  const priceText = (change) => { const c = credits(change); return c == null ? 'per second' : `${c} credits`; };
  const block = (head, tail, inner) => `<div class="vs-opt-block"><div class="vs-opt-head"><span>${head}</span><span>${tail}</span></div>${inner}</div>`;
  let html = '';

  if (S.toolId === 'relight') html += relightDesigner();

  if (p.resolutions?.length > 1) {
    html += block('Resolution', 'Sharpness', `<div class="vs-tiles vs-tiles--${Math.min(p.resolutions.length, 4)}" role="radiogroup" aria-label="Resolution">
      ${p.resolutions.map((r) => `<button type="button" role="radio" aria-checked="${r === S.resolution}" class="vs-otile vs-otile--sm${r === S.resolution ? ' is-on' : ''}" data-action="resolution" data-value="${esc(r)}"><b>${esc(String(r).toLowerCase())}</b><small>${esc(priceText({ resolution: r }))}</small></button>`).join('')}</div>`);
  }
  if (p.options.quality) {
    const labels = { standard: 'Standard', pro: 'Pro' };
    html += block('Quality', 'Lip detail', `<div class="vs-tiles vs-tiles--2" role="radiogroup" aria-label="Quality">
      ${p.options.quality.values.map((q) => `<button type="button" role="radio" aria-checked="${q === S.options.quality}" class="vs-otile vs-otile--sm${q === S.options.quality ? ' is-on' : ''}" data-action="option" data-name="quality" data-value="${q}"><b>${labels[q] || q}</b><small>${esc(priceText({ quality: q }))}</small></button>`).join('')}</div>`);
  }
  if (p.options.syncMode) {
    const labels = { cut_off: 'Cut off', loop: 'Loop video', bounce: 'Bounce' };
    html += block('If the lengths differ', 'Audio vs clip', `<div class="vs-chips" role="radiogroup" aria-label="If the lengths differ">
      ${p.options.syncMode.values.map((v) => `<button type="button" role="radio" aria-checked="${v === S.options.syncMode}" class="vs-chip${v === S.options.syncMode ? ' is-on' : ''}" data-action="option" data-name="syncMode" data-value="${v}">${labels[v] || v}</button>`).join('')}</div>
      <p class="vs-hint">${S.options.syncMode === 'cut_off' ? 'The result ends when the shorter of the clip and the audio ends.' : S.options.syncMode === 'loop' ? 'The clip repeats until the audio ends.' : 'The clip plays forwards and backwards until the audio ends.'}</p>`);
  }
  if (p.options.orientation) {
    const max = p.maxSecondsByOrientation || {};
    const tooLong = (o) => !!max[o] && !!clip()?.info && clip().info.billedSeconds > max[o];
    html += block('Follow', 'Orientation', `<div class="vs-tiles vs-tiles--2" role="radiogroup" aria-label="Orientation">
      ${[['video', 'The motion clip', `Best for complex moves · up to ${max.video || 15}s`], ['image', 'Your image', `Best for camera moves · up to ${max.image || 10}s`]].map(([v, label, hint]) => `<button type="button" role="radio" aria-checked="${v === S.options.orientation}" class="vs-otile${v === S.options.orientation ? ' is-on' : ''}${tooLong(v) ? ' is-dim' : ''}" data-action="option" data-name="orientation" data-value="${v}"${tooLong(v) ? ' disabled' : ''}><b>${label}</b><small>${hint}</small></button>`).join('')}</div>
      <div class="vs-group vs-group--row"><span class="vs-field-label">Keep the clip's original sound</span>
        <button type="button" role="switch" aria-checked="${S.options.keepSound}" class="vs-switch${S.options.keepSound ? ' is-on' : ''}" data-action="keep-sound"><span class="vs-switch-text">${S.options.keepSound ? 'On' : 'Off'}</span><span class="vs-switch-track"><span class="vs-switch-knob"></span></span></button></div>`);
  }
  el.innerHTML = html;
  if (S.toolId === 'relight') drawLightPreview();
}

// ── Relight designer ────────────────────────────────────────────────────

function relightDesigner() {
  const L = S.light;
  return `
    <div class="vs-opt-block vt-light">
      <div class="vs-opt-head"><span>Lighting</span><span>Drag the sphere</span></div>
      <div class="vt-light-body">
        <canvas id="vt-sphere" class="vt-sphere" width="220" height="220" aria-label="Light direction: drag to move the light" role="img"></canvas>
        <div class="vt-light-controls">
          <div class="vs-chips">${RELIGHT_PRESETS.map((x) => `<button type="button" class="vs-chip${x.id === L.id ? ' is-on' : ''}" data-action="light-preset" data-id="${x.id}">${esc(x.label)}</button>`).join('')}</div>
          <label class="vt-slider"><span>Colour</span><input type="color" id="vt-color" value="${esc(L.color)}"></label>
          <label class="vt-slider"><span>Intensity <em id="vt-int-val">${L.intensity.toFixed(1)}</em></span><input type="range" id="vt-intensity" min="0.4" max="3" step="0.1" value="${L.intensity}"></label>
          <label class="vt-slider"><span>Softness <em id="vt-soft-val">${L.softness.toFixed(2)}</em></span><input type="range" id="vt-softness" min="0" max="1" step="0.05" value="${L.softness}"></label>
        </div>
      </div>
    </div>`;
}

const hexToRgb = (hex) => { const n = parseInt(String(hex).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** Draws the lit sphere into `canvas` at its own size. The same function makes the image that is sent to the model. */
function drawSphere(canvas, L) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const [lr, lg, lb] = hexToRgb(L.color).map((v) => v / 255);
  const az = (L.az * Math.PI) / 180;
  const el = (L.el * Math.PI) / 180;
  const dir = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const half = dir.map((v, i) => v + (i === 2 ? 1 : 0));
  const hl = Math.hypot(...half) || 1;
  const hv = half.map((v) => v / hl);
  const R = size * 0.46, c = size / 2;
  const ambient = 0.08;
  const shininess = 6 + (1 - L.softness) * 60;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x - c) / R, ny = -(y - c) / R;
      const r2 = nx * nx + ny * ny;
      const i = (y * size + x) * 4;
      if (r2 > 1) { img.data[i] = img.data[i + 1] = img.data[i + 2] = 12; img.data[i + 3] = 255; continue; }
      const nz = Math.sqrt(1 - r2);
      const ndl = nx * dir[0] + ny * dir[1] + nz * dir[2];
      const wrapped = Math.max(0, (ndl + L.softness) / (1 + L.softness));
      const diffuse = wrapped ** (1 + (1 - L.softness) * 0.6);
      const spec = Math.max(0, nx * hv[0] + ny * hv[1] + nz * hv[2]) ** shininess * 0.35 * (1 - L.softness * 0.6);
      const base = 0.78;
      const rgb = [lr, lg, lb].map((lc) => {
        const v = base * (ambient + L.intensity * diffuse * lc) + spec * L.intensity * lc;
        return Math.round(255 * ((1 - Math.exp(-v * 1.35)) ** (1 / 2.2)));
      });
      img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawLightPreview() {
  const canvas = root.querySelector('#vt-sphere');
  if (!canvas) return;
  drawSphere(canvas, S.light);
  // a small marker where the light comes from
  const ctx = canvas.getContext('2d');
  const R = canvas.width * 0.46, c = canvas.width / 2;
  const az = (S.light.az * Math.PI) / 180, el = (S.light.el * Math.PI) / 180;
  const mx = c + Math.sin(az) * Math.cos(el) * R * 1.0;
  const my = c - Math.sin(el) * R * 1.0;
  ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = S.light.color; ctx.stroke();
}

function bindSphere() {
  const canvas = root.querySelector('#vt-sphere');
  if (!canvas || canvas.dataset.bound) return;
  canvas.dataset.bound = '1';
  const set = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    const R = 0.46 * 2;
    const nx = Math.max(-1, Math.min(1, x / R)), ny = Math.max(-1, Math.min(1, y / R));
    S.light.el = Math.round(Math.asin(Math.max(-1, Math.min(1, ny))) * 180 / Math.PI);
    S.light.az = Math.round(Math.asin(Math.max(-1, Math.min(1, nx / Math.max(0.2, Math.cos((S.light.el * Math.PI) / 180))))) * 180 / Math.PI);
    S.light.id = 'custom';
    drawLightPreview();
  };
  let down = false;
  canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture(e.pointerId); set(e); });
  canvas.addEventListener('pointermove', (e) => { if (down) set(e); });
  canvas.addEventListener('pointerup', () => { down = false; root.querySelectorAll('[data-action="light-preset"]').forEach((b) => b.classList.remove('is-on')); });
}

/** The reference the model receives: 512×512 PNG of the lit sphere. */
function sphereFile() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 512;
  drawSphere(canvas, S.light);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(new File([b], 'light-sphere.png', { type: 'image/png' })) : reject(new Error('sphere'))), 'image/png'));
}

// ── Note, generate button, stage ────────────────────────────────────────

function missing() {
  const list = [];
  for (const slot of T.slots) {
    const f = S.files[slot.key];
    if (!f) list.push(slot.title.toLowerCase());
    else if (f.status !== 'ready') list.push(f.status === 'error' ? `a valid ${slot.title.toLowerCase()}` : `${slot.title.toLowerCase()} (still loading)`);
  }
  return list;
}

function generateLabel() {
  if (!enabled()) return 'Unavailable';
  if (S.generating) return 'Working…';
  if (S.pricing === 'loading') return 'Loading prices…';
  if (S.pricing === 'error') return 'Prices unavailable';
  const m = missing();
  if (m.length) return `Add ${m[0]}`;
  const c = credits();
  return c == null ? 'Unavailable' : `Generate · ${c} credits`;
}
const generateDisabled = () => !enabled() || S.generating || S.pricing !== 'ready' || missing().length > 0 || credits() == null
  || (T.needsPrompt && !S.prompt.trim());

function renderGenerate() {
  const gen = root.querySelector('#vs-genbar');
  if (!gen) return;
  const label = generateLabel();
  const btn = gen.querySelector('#vs-generate');
  if (btn) { btn.disabled = generateDisabled(); btn.querySelector('span:last-child').textContent = label; return; }
  gen.innerHTML = `<button type="button" class="vs-generate" id="vs-generate" data-action="generate"${generateDisabled() ? ' disabled' : ''}><span class="vs-generate-shine" aria-hidden="true"></span>${icon(T.icon, 16)}<span>${esc(label)}</span></button>`;
}

function renderNote() {
  const el = root.querySelector('#vs-note');
  const hint = root.querySelector('#vt-hint');
  if (!el) return;
  let text = '';
  const f = clip();
  if (S.pricing === 'error') text = 'Prices could not be loaded, so generating is paused.';
  else if (!enabled()) text = 'This tool is unavailable right now. Please try again later.';
  else if (f?.status === 'ready' && seconds() != null) text = `Your clip is ${f.info.seconds.toFixed(1)}s and is priced as ${seconds()}s. The exact credits are on the button; if it fails, they are refunded.`;
  else text = `Priced per second of your clip (${videoToolLimits().minSeconds}–${videoToolLimits().maxSeconds} seconds). Upload it to see the exact price.`;
  if (S.toolId === 'lip-sync') text += ' The face should be clear and facing the camera.';
  el.textContent = text;
  el.classList.toggle('is-warn', S.pricing === 'error' || !enabled());
  if (hint) hint.textContent = T.needsPrompt ? 'Ctrl + Enter to generate' : '';
}

function stageRatio() {
  const info = (S.toolId === 'motion-sync' ? S.files.image : clip())?.info;
  if (info?.width && info?.height) return { css: `${info.width} / ${info.height}`, n: info.width / info.height };
  return { css: '16 / 9', n: 16 / 9 };
}

function renderResult() {
  const el = root.querySelector('#vs-result');
  if (!el) return;
  const ratio = stageRatio();
  if (S.generating) {
    const steps = [['uploading', 'Preparing'], ['queued', 'Queued'], ['rendering', 'Working']];
    el.innerHTML = `
      <div class="vs-canvas vs-canvas--busy" style="--ar:${ratio.css};--ar-n:${ratio.n}">
        <span class="vs-scan" aria-hidden="true"></span>
        <div class="vs-busy">
          <span class="vs-orb" aria-hidden="true"></span>
          <p class="vs-progress-text" id="vs-progress-text">${STAGE_COPY.queued}</p>
          <div class="vs-progress-bar"><span id="vs-progress-fill" style="width:6%"></span></div>
          <ol class="vs-steps" id="vs-steps">${steps.map(([k, label]) => `<li data-step="${k}">${label}</li>`).join('')}</ol>
          <p class="vs-hint">Elapsed <span id="vs-elapsed">0s</span> · usually a few minutes. You can leave this page open. If it fails, your credits are refunded.</p>
        </div>
      </div>`;
    updateProgress();
    return;
  }
  if (S.error) {
    el.innerHTML = `
      <div class="vs-card vs-failed" role="alert">
        <span class="vs-failed-icon">${icon('alert-triangle', 20)}</span>
        <div><strong>This didn’t finish</strong><p>${esc(S.error)}</p></div>
        <button type="button" class="vs-btn" data-action="dismiss-error">Dismiss</button>
      </div>`;
    return;
  }
  if (S.result) {
    const r = S.result;
    const f = clip();
    const canCompare = !!f?.previewUrl && f.status !== 'error';
    const showing = S.view === 'source' && canCompare ? 'source' : 'result';
    el.innerHTML = `
      <div class="vs-done">
        ${canCompare ? `<div class="vt-compare" role="tablist" aria-label="Compare">
          <button type="button" role="tab" aria-selected="${showing === 'result'}" class="vt-compare-btn${showing === 'result' ? ' is-on' : ''}" data-action="view" data-value="result">Result</button>
          <button type="button" role="tab" aria-selected="${showing === 'source'}" class="vt-compare-btn${showing === 'source' ? ' is-on' : ''}" data-action="view" data-value="source">Your clip</button>
        </div>` : ''}
        <div class="vs-canvas vs-canvas--done" id="vs-player" style="--ar:${ratio.css};--ar-n:${ratio.n}">
          <video id="vs-video" src="${esc(showing === 'source' ? f.previewUrl : r.url)}" controls playsinline loop autoplay muted preload="auto" disablepictureinpicture></video>
        </div>
        <div class="vs-done-row">
          <p class="vs-done-line">${esc(r.summary)}</p>
          <button type="button" class="vs-btn vs-btn--primary" data-action="download">${icon('download', 14)} Download</button>
        </div>
      </div>`;
    const video = el.querySelector('#vs-video');
    video.addEventListener('loadedmetadata', () => {
      if (video.videoWidth && video.videoHeight) {
        const player = el.querySelector('#vs-player');
        player.style.setProperty('--ar', `${video.videoWidth} / ${video.videoHeight}`);
        player.style.setProperty('--ar-n', String(video.videoWidth / video.videoHeight));
      }
    });
    video.muted = true; // autoplay needs it muted; the viewer turns sound on with the player's own control
    video.play().catch(() => {});
    return;
  }
  // Before a result exists: the user's own clip (looping, muted) if there is one, else the animated empty state.
  const f = clip();
  if (f?.previewUrl && f.status !== 'error') {
    el.innerHTML = `
      <div class="vs-canvas vs-canvas--done vt-source" style="--ar:${ratio.css};--ar-n:${ratio.n}">
        <video src="${esc(f.previewUrl)}" muted loop autoplay playsinline controls></video>
        <span class="vt-source-tag">Your clip</span>
      </div>`;
    el.querySelector('video').play().catch(() => {});
    return;
  }
  el.innerHTML = `
    <div class="vs-canvas vs-canvas--empty" style="--ar:${ratio.css};--ar-n:${ratio.n}">
      <span class="vs-aurora vs-aurora--a" aria-hidden="true"></span><span class="vs-aurora vs-aurora--b" aria-hidden="true"></span>
      <span class="vs-film vs-film--1" aria-hidden="true"></span><span class="vs-film vs-film--2" aria-hidden="true"></span><span class="vs-film vs-film--3" aria-hidden="true"></span>
      <div class="vs-empty-inner">
        <span class="vs-empty-icon" aria-hidden="true">${icon(T.icon, 26)}</span>
        <strong>${esc(T.title)}</strong>
        <span>${esc(T.sub)}</span>
      </div>
    </div>`;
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
  if (fill) fill.style.width = `${S.stage === 'uploading' ? 8 : S.stage === 'queued' ? Math.min(16, 8 + secs * 0.2) : Math.min(90, 16 + secs * 0.4)}%`;
}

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
}

async function loadRecent() {
  const mine = S;
  try {
    const rows = await getMyGenerations();
    if (S !== mine) return;
    mine.recent = rows.filter((g) => g.type === 'video' && g.status === 'complete' && g.output_url).slice(0, 8);
  } catch {
    if (S !== mine) return;
    mine.recent = [];
  }
  renderRecent();
}

function renderAll() {
  renderOptions();
  bindSphere();
  renderNote();
  renderGenerate();
  renderResult();
}

// ── Generate ────────────────────────────────────────────────────────────

function currentOptions() {
  const o = { ...S.options };
  if (S.resolution) o.resolution = S.resolution;
  return o;
}

async function generate() {
  if (generateDisabled()) return;
  const mine = S;
  const prompt = (root.querySelector('#vs-prompt-input')?.value || '').trim();
  if (T.needsPrompt && !prompt) { toast('info', 'Describe the change', 'Tell the model what to change in your clip.'); root.querySelector('#vs-prompt-input')?.focus(); return; }

  const summary = `${T.title} · ${seconds()}s${S.resolution ? ` · ${String(S.resolution).toLowerCase()}` : ''}`;
  const spent = credits();
  S.generating = true; S.error = null; S.result = null; S.view = 'result'; S.stage = S.toolId === 'relight' ? 'uploading' : 'queued'; S.startedAt = Date.now();
  renderAll();
  clearInterval(S.timer);
  S.timer = setInterval(updateProgress, 1000);
  root.querySelector('#vs-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  try {
    let referenceImageUrl = null;
    if (S.toolId === 'relight') {
      const up = await uploadVideoToolFile(await sphereFile(), 'image');
      referenceImageUrl = up.url;
      if (S !== mine) return;
      mine.stage = 'queued';
    }
    const out = await generateVideoTool({
      tool: S.toolId, prompt,
      videoUrl: S.files.video?.url || null,
      imageUrl: S.files.image?.url || null,
      audioUrl: S.files.audio?.url || null,
      referenceImageUrl,
      options: currentOptions(),
      onStage: (s) => { if (S === mine) mine.stage = s || mine.stage; },
      shouldContinue: () => S === mine && !!root && document.body.contains(root),
    });
    if (out && S === mine) {
      mine.result = { url: out.videoUrl, summary };
      toast('success', 'Your clip is ready', `${T.title} · ${out.credits_deducted ?? spent} credits used.`);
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
      renderAll();
      refreshCredits();
      if (mine.result) loadRecent();
    }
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
    a.download = `yieno-${S.toolId}-${Date.now()}.mp4`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch {
    window.open(r.url, '_blank', 'noopener');
  }
}

// ── Events ──────────────────────────────────────────────────────────────

function onClick(e) {
  const t = e.target.closest('[data-action]');
  if (!t || !root.contains(t) || t.disabled) return;
  const a = t.dataset.action;
  if (a === 'tab') document.dispatchEvent(new CustomEvent('nav:navigate', { detail: t.dataset.view }));
  else if (a === 'pick') root.querySelector(`[data-file="${t.dataset.slot}"]`)?.click();
  else if (a === 'library') openLibrary(t.dataset.slot);
  else if (a === 'remove') { delete S.files[t.dataset.slot]; S.result = null; renderSlots(); renderAll(); }
  else if (a === 'resolution') { S.resolution = t.dataset.value; renderAll(); }
  else if (a === 'option') { S.options[t.dataset.name] = t.dataset.value; renderAll(); }
  else if (a === 'keep-sound') { S.options.keepSound = !S.options.keepSound; renderOptions(); }
  else if (a === 'light-preset') {
    const p = RELIGHT_PRESETS.find((x) => x.id === t.dataset.id);
    if (p) { S.light = { ...p }; renderOptions(); bindSphere(); }
  }
  else if (a === 'example') {
    const ex = T.examples[Number(t.dataset.i)];
    const ta = root.querySelector('#vs-prompt-input');
    if (ex && ta) { ta.value = ex[1]; S.prompt = ex[1]; root.querySelector('#vs-count').textContent = `${S.prompt.length} / ${MAX_PROMPT}`; renderGenerate(); ta.focus(); }
  }
  else if (a === 'generate') generate();
  else if (a === 'dismiss-error') { S.error = null; renderResult(); }
  else if (a === 'download') downloadResult();
  else if (a === 'view') { S.view = t.dataset.value; renderResult(); }
  else if (a === 'play-recent') {
    const g = S.recent[Number(t.dataset.i)];
    if (g && !S.generating) {
      S.error = null; S.result = { url: g.output_url, summary: (g.prompt || 'Video').slice(0, 140) };
      renderResult();
      root.querySelector('#vs-result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function onChange(e) {
  const t = e.target;
  if (t.dataset?.file !== undefined) { const f = t.files?.[0]; t.value = ''; handleFile(t.dataset.file, f); return; }
  if (t.id === 'vt-color') { S.light.color = t.value; S.light.id = 'custom'; drawLightPreview(); }
}

function onInput(e) {
  const t = e.target;
  if (t.id === 'vs-prompt-input') {
    S.prompt = t.value;
    root.querySelector('#vs-count').textContent = `${S.prompt.length} / ${MAX_PROMPT}`;
    renderGenerate();
  } else if (t.id === 'vt-intensity') {
    S.light.intensity = Number(t.value); S.light.id = 'custom';
    root.querySelector('#vt-int-val').textContent = S.light.intensity.toFixed(1); drawLightPreview();
  } else if (t.id === 'vt-softness') {
    S.light.softness = Number(t.value); S.light.id = 'custom';
    root.querySelector('#vt-soft-val').textContent = S.light.softness.toFixed(2); drawLightPreview();
  } else if (t.id === 'vt-color') {
    S.light.color = t.value; S.light.id = 'custom'; drawLightPreview();
  }
}

function onKeyDown(e) {
  if (e.target.id === 'vs-prompt-input' && (e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); generate(); }
}

function bindDrops() {
  root.addEventListener('dragover', (e) => { if (e.target.closest('[data-drop]')) { e.preventDefault(); e.target.closest('[data-drop]').classList.add('is-drag'); } });
  root.addEventListener('dragleave', (e) => { e.target.closest?.('[data-drop]')?.classList.remove('is-drag'); });
  root.addEventListener('drop', (e) => {
    const zone = e.target.closest('[data-drop]');
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove('is-drag');
    const f = e.dataTransfer?.files?.[0];
    if (f) handleFile(zone.dataset.drop, f);
  });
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
      const p = videoToolPricing(mine.toolId);
      if (p) {
        mine.resolution = mine.resolution || p.defaultResolution;
        for (const [k, v] of Object.entries(p.options || {})) if (mine.options[k] === undefined) mine.options[k] = v.default;
      }
      renderAll();
    });
}

// ── Mount ───────────────────────────────────────────────────────────────

/** /video/edit, /video/motion, /video/lip-sync, /video/relight — `tool` is the toolsConfig entry. */
export function mountVideoToolStudio(container, tool) {
  const id = tool?.videoTool;
  if (!TOOLS[id]) { container.innerHTML = '<p class="vs-hint">This tool is not available.</p>'; return; }
  if (S?.timer) clearInterval(S.timer);
  closeLibrary();
  if (S) revokeUrls();
  T = TOOLS[id];
  S = newState(id);
  root = null;

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video', title: T.title, sub: T.sub, bodyId: 'vs-body',
    metaLine: `Credits: <span class="js-tool-cost-label" data-tool="${id}">${esc(videoToolFromLabel(id))}</span> · priced per second of your clip`,
  });
  bindToolPageBack(container, 'video');
  container.querySelector('#vs-body').innerHTML = skeleton();
  root = container.querySelector('#vs-root');
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('input', onInput);
  root.addEventListener('keydown', onKeyDown);
  bindDrops();
  document.addEventListener('keydown', onEscape);
  renderSlots();
  renderAll();
  loadPricing();
  loadRecent();
  setTimeout(() => root?.classList.remove('is-enter'), 1200);
}

function onEscape(e) {
  if (!root || !document.body.contains(root)) { document.removeEventListener('keydown', onEscape); closeLibrary(); return; }
  if (e.key === 'Escape') closeLibrary();
}
