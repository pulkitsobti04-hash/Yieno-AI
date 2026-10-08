/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/LiveVideoToolPage.js — the six specialised video tool pages
// (Frame to Video, Smart Shot, Edit Video, Motion Sync, Lip Sync, Relight).
// Same workspace as Text to Video / Create Image: a sticky control rail
// (uploads, prompt, Generate) and an adaptive canvas. Uploads validate type and
// size and show a real preview (thumbnail / first frame / filename) with a
// remove button. While VIDEO_GENERATION_AVAILABLE is false, Generate stays
// disabled behind a notice. The clip on the canvas is a curated SAMPLE and is
// labelled as one.

import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { loadVideoPricing, videoCreditsFromLabel } from '../services/videoPricing.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { VIDEO_GENERATION_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE } from '../services/toolsConfig.js';
import { SHOWCASE_VIDEOS, videoPoster } from '../data/showcaseVideos.js';
import { synthesisHudHTML, startSynthesisTimer, stopSynthesisTimer } from '../services/synthesisHud.js';

const KINDS = {
  image: { accept: 'image/png,image/jpeg,image/webp', label: 'PNG, JPG or WebP', max: 10, test: (f) => /^image\/(png|jpeg|webp)$/.test(f.type) },
  video: { accept: 'video/mp4,video/quicktime,video/webm', label: 'MP4, MOV or WebM', max: 50, test: (f) => /^video\/(mp4|quicktime|webm)$/.test(f.type) },
  audio: { accept: 'audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a', label: 'MP3, WAV or M4A', max: 20, test: (f) => /^audio\/(mpeg|mp3|wav|x-wav|mp4|x-m4a|m4a)$/.test(f.type) },
};

// prompt: 'required' | 'optional' | 'none'. kinds lists every accepted kind for
// an input (e.g. lip sync takes a portrait image or a clip).
const TOOL_CONFIGS = {
  frameToVideo: {
    lede: 'Start from a still and describe how it moves.',
    inputs: [
      { id: 'start', label: 'Start frame', kinds: ['image'], required: true },
      { id: 'end', label: 'End frame', kinds: ['image'], required: false },
    ],
    prompt: 'required', promptLabel: 'Motion', placeholder: 'Describe how the scene moves…', aspect: true, camera: true,
    sample: 'video_03_cyberpunk_portrait',
    examples: [
      'Close-up portrait in rain, neon light flickering in the eyes, slow push-in, shallow depth of field',
      'Molten gold and obsidian cooling and fracturing, glowing embers drifting upward, macro slow motion',
    ],
  },
  smartShot: {
    lede: 'Describe a shot and let the camera move with it.',
    inputs: [],
    prompt: 'required', promptLabel: 'Shot', placeholder: 'Describe the shot, the subject and the camera move…', aspect: true, camera: true,
    sample: 'video_08_hypercar_drift',
    examples: [
      'Hypercar drifting around a wet mountain hairpin at sunset, tyre smoke and sparks, low tracking shot',
      'FPV drone diving through neon-lit streets at night, reflections on wet asphalt',
      'Macro pour of golden espresso into a crystal glass, crema forming, slow motion',
    ],
  },
  editVideo: {
    lede: 'Upload a clip and describe the change you want.',
    inputs: [{ id: 'source', label: 'Source clip', kinds: ['video'], required: true }],
    prompt: 'required', promptLabel: 'Change', placeholder: 'Describe what should change in the clip…', aspect: false, camera: false,
    sample: 'video_09_anime_samurai',
    examples: [
      'Restyle the scene as a cel-shaded anime with thunderstorm lightning and drifting cherry blossoms',
      'Turn the daytime scene into a rainy night with glowing neon signs',
    ],
  },
  motionSync: {
    lede: 'Move a subject the way a reference clip moves.',
    inputs: [
      { id: 'subject', label: 'Subject', kinds: ['image'], required: true },
      { id: 'reference', label: 'Motion reference', kinds: ['video'], required: true },
    ],
    prompt: 'optional', promptLabel: 'Notes', placeholder: 'Optional: anything to keep or avoid…', aspect: false, camera: false,
    sample: 'video_07_alpine_villa',
    examples: [],
  },
  lipSync: {
    lede: 'Match a face to a voice recording.',
    inputs: [
      { id: 'face', label: 'Face', kinds: ['image', 'video'], required: true },
      { id: 'audio', label: 'Voice recording', kinds: ['audio'], required: true },
    ],
    prompt: 'none', aspect: false, camera: false,
    sample: 'video_05_paris_runway',
    examples: [],
  },
  relight: {
    lede: 'Change the lighting of a clip or a still.',
    inputs: [{ id: 'source', label: 'Source', kinds: ['video', 'image'], required: true }],
    prompt: 'required', promptLabel: 'Lighting', placeholder: 'Describe the light you want…', aspect: false, camera: false,
    sample: 'video_02_sneaker_orbit',
    examples: [
      'Warm golden-hour sunlight from the left with long soft shadows',
      'Dual cyan and magenta rim lights on a dark background, light haze',
    ],
  },
};

const ASPECTS = [
  { id: '16:9', platform: 'YouTube / Web' },
  { id: '9:16', platform: 'Reels / Shorts' },
  { id: '1:1', platform: 'Post / Feed' },
];
const CAMERA_CHIPS = [
  { label: 'FPV drone', icon: 'plane', snippet: ', dynamic FPV drone forward flight' },
  { label: '360 orbit', icon: 'rotate-cw', snippet: ', 360 degree orbital camera sweep' },
  { label: 'Slow zoom', icon: 'zoom-in', snippet: ', slow dramatic zoom-in' },
  { label: 'Slow motion', icon: 'timer', snippet: ', ultra slow motion capture' },
  { label: 'Tracking pan', icon: 'move-horizontal', snippet: ', horizontal tracking pan' },
];

const arKey = (r) => r.replace(':', '-');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const kindOf = (file) => (file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'audio');

function acceptFor(inp) { return inp.kinds.map(k => KINDS[k].accept).join(','); }
function hintFor(inp) {
  const max = Math.max(...inp.kinds.map(k => KINDS[k].max));
  return `${inp.kinds.map(k => KINDS[k].label).join(' or ')} · up to ${max} MB`;
}

// Returns an error string, or '' when the file is acceptable for this input.
export function validateUpload(file, inp) {
  const kind = inp.kinds.find(k => KINDS[k].test(file));
  if (!kind) return `That file type is not supported. Use ${inp.kinds.map(k => KINDS[k].label).join(' or ')}.`;
  if (file.size > KINDS[kind].max * 1048576) return `That file is ${fmtSize(file.size)}. The limit is ${KINDS[kind].max} MB.`;
  if (file.size === 0) return 'That file is empty.';
  return '';
}

function uploadHTML(inp) {
  const iconName = inp.kinds.includes('audio') && inp.kinds.length === 1 ? 'mic' : inp.kinds[0] === 'video' ? 'film' : 'image';
  return `
    <div class="studio-group vup" data-input="${inp.id}">
      <div class="image-field-label-row">
        <span class="image-field-label">${inp.label}${inp.required ? '' : ' (optional)'}</span>
        <span class="image-field-hint">${inp.required ? 'Required' : 'Optional'}</span>
      </div>
      <label class="vup-drop" data-drop>
        <input type="file" class="vup-input" accept="${acceptFor(inp)}" aria-label="${inp.label}">
        <span class="vup-drop-icon">${icon(iconName, 20)}</span>
        <span class="vup-drop-title">Choose or drop a file</span>
        <span class="vup-drop-hint">${hintFor(inp)}</span>
      </label>
      <div class="vup-file" hidden>
        <span class="vup-thumb"></span>
        <span class="vup-meta"><span class="vup-name"></span><span class="vup-size"></span></span>
        <button type="button" class="vup-remove" aria-label="Remove ${inp.label}">${icon('trash', 15)}</button>
      </div>
      <p class="vup-error" role="alert" hidden></p>
    </div>`;
}

export function mountLiveVideoToolPage(container, tool) {
  const cfg = TOOL_CONFIGS[tool.id] || { inputs: [], prompt: 'required', promptLabel: 'Prompt', placeholder: 'Describe what you want…', aspect: true, camera: false, sample: SHOWCASE_VIDEOS[0].id, examples: [], lede: tool.desc };
  // Price comes from the server's per-model table (js/services/videoPricing.js);
  // nothing here is a hard-coded number. refreshCommand() re-renders the label
  // once the table has loaded.
  loadVideoPricing().then(() => refreshCommand()).catch(() => {});
  const clip = SHOWCASE_VIDEOS.find(v => v.id === cfg.sample) || SHOWCASE_VIDEOS[0];

  const files = {};        // inputId -> { file, url }
  let aspect = '16:9';
  let generating = false;
  let resultUrl = null;

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video',
    title: `${tool.title}.`,
    sub: cfg.lede,
    metaLine: `Credits per video: ${videoCreditsFromLabel()}`,
    bodyId: 'video-tool-workspace',
  });
  bindToolPageBack(container, 'video');

  const root = container.querySelector('#video-tool-workspace');
  const promptId = 'vt-prompt';

  root.innerHTML = `
    <div class="image-mode-wrap studio-layout">
      <div class="image-mode-controls nm-panel studio-rail vid-rail">
        ${cfg.inputs.length > 1 ? `<div class="vup-pair">${cfg.inputs.map(uploadHTML).join('')}</div>` : cfg.inputs.map(uploadHTML).join('')}

        ${cfg.prompt === 'none' ? '' : `
        <div class="image-prompt-field">
          <div class="image-field-label-row studio-prompt-head">
            <label class="image-field-label" for="${promptId}">${cfg.promptLabel}${cfg.prompt === 'optional' ? ' (optional)' : ''}</label>
            ${cfg.examples.length ? `
            <div class="studio-prompt-tools">
              <button type="button" class="btn-prompt-magic" id="vt-surprise" title="Fill in an example">${icon('sparkles', 12)} Example</button>
            </div>` : ''}
          </div>
          <textarea class="prompt-textarea" id="${promptId}" placeholder="${esc(cfg.placeholder)}" maxlength="2000"></textarea>
          ${cfg.camera ? `
          <div class="prompt-modifier-rail" aria-label="Camera movement">
            ${CAMERA_CHIPS.map(m => `<button type="button" class="prompt-modifier-chip" data-append="${esc(m.snippet)}">${icon(m.icon, 13)} ${m.label}</button>`).join('')}
          </div>` : ''}
        </div>`}

        ${VIDEO_GENERATION_AVAILABLE ? '' : `
        <div class="studio-notice" role="status">
          <span class="studio-notice-icon">${icon('info', 16)}</span>
          <p>${VIDEO_UNAVAILABLE_NOTICE}</p>
        </div>`}

        <div class="studio-command">
          <button class="nm-generate" id="vt-generate" type="button"${VIDEO_GENERATION_AVAILABLE ? '' : ' disabled aria-disabled="true"'}>
            <span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} <span id="vt-generate-label"></span>
          </button>
          <p class="studio-hint" id="vt-missing" hidden></p>
        </div>

        ${cfg.aspect ? `
        <div class="studio-group">
          <div class="image-field-label-row">
            <span class="image-field-label" id="vt-lbl-aspect">Aspect ratio</span>
            <span class="image-field-hint">5 second clip</span>
          </div>
          <div class="aspect-picker-grid vid-aspect-grid" id="vt-aspect" role="radiogroup" aria-labelledby="vt-lbl-aspect">
            ${ASPECTS.map(a => `
              <button class="aspect-chip${a.id === aspect ? ' active' : ''}" data-aspect="${a.id}" type="button" role="radio" aria-checked="${a.id === aspect}">
                <div class="aspect-chip-box aspect-box--${arKey(a.id)}"></div>
                <span class="aspect-chip-ratio">${a.id}</span>
                <span class="aspect-chip-sub">${a.platform}</span>
              </button>`).join('')}
          </div>
        </div>` : ''}
      </div>

      <div class="image-results-area nm-panel studio-canvas" id="vt-canvas" aria-live="polite"></div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const ta = $(`#${promptId}`);

  // ── Requirements → button label / hint ────────────────────────────────
  function missingInputs() {
    return cfg.inputs.filter(i => i.required && !files[i.id]).map(i => i.label.toLowerCase());
  }
  function missingReason() {
    const m = missingInputs();
    if (m.length) return `Add ${m.join(' and ')} to continue.`;
    if (cfg.prompt === 'required' && !(ta?.value || '').trim()) return 'Describe what you want to continue.';
    return '';
  }
  function refreshCommand() {
    const label = $('#vt-generate-label');
    if (label) label.textContent = generating ? 'Generating…' : `Generate video · ${videoCreditsFromLabel()}`;
    const hint = $('#vt-missing');
    const reason = VIDEO_GENERATION_AVAILABLE ? missingReason() : '';
    if (hint) { hint.hidden = !reason; hint.textContent = reason; }
    const btn = $('#vt-generate');
    if (btn && VIDEO_GENERATION_AVAILABLE) btn.disabled = generating || !!missingReason();
  }

  // ── Canvas ────────────────────────────────────────────────────────────
  function cancelGeneration() {
    generating = false;
    stopSynthesisTimer();
    refreshCommand();
    renderCanvas();
  }
  function renderCanvas() {
    const area = $('#vt-canvas');
    if (!area) return;
    if (generating) {
      area.innerHTML = synthesisHudHTML('video');
      startSynthesisTimer(area, () => generating, cancelGeneration, 'video');
      return;
    }
    if (resultUrl) {
      area.innerHTML = `
        <figure class="vid-stage vid-stage--${arKey(aspect)}">
          <video src="${resultUrl}" controls playsinline loop autoplay muted></video>
          <figcaption class="vid-stage-tag">Your video</figcaption>
        </figure>
        <div class="vid-stage-actions"><a class="btn btn-secondary btn-md" href="${resultUrl}" download target="_blank" rel="noopener noreferrer">${icon('download', 14)} Download</a></div>`;
      return;
    }
    area.innerHTML = `
      <figure class="vid-stage vid-stage--${arKey(clip.aspectRatio)}">
        <video src="${clip.videoUrl}" poster="${videoPoster(clip)}" controls playsinline loop preload="none" disablepictureinpicture></video>
        <figcaption class="vid-stage-tag">Sample clip</figcaption>
      </figure>
      <div class="vid-stage-meta">
        <div class="vid-stage-copy">
          <span class="vid-eyebrow">Sample inspiration</span>
          <h3>${esc(clip.title)}</h3>
          <p class="vid-stage-note">A sample clip for reference. It was not made with this tool, and your result will appear here.</p>
        </div>
      </div>`;
  }

  // ── Uploads ───────────────────────────────────────────────────────────
  function thumbFor(file, url) {
    const kind = kindOf(file);
    if (kind === 'image') return `<img src="${url}" alt="">`;
    if (kind === 'video') return `<video src="${url}#t=0.1" muted playsinline preload="metadata"></video>`;
    return icon('file-audio', 22);
  }
  function showError(block, msg) {
    const el = block.querySelector('.vup-error');
    el.textContent = msg;
    el.hidden = !msg;
  }
  function clearFile(id, block) {
    const cur = files[id];
    if (cur) { URL.revokeObjectURL(cur.url); delete files[id]; }
    block.querySelector('.vup-file').hidden = true;
    block.querySelector('[data-drop]').hidden = false;
    block.querySelector('.vup-input').value = '';
    showError(block, '');
    refreshCommand();
  }
  function acceptFile(inp, block, file) {
    const err = validateUpload(file, inp);
    if (err) { showError(block, err); block.querySelector('.vup-input').value = ''; return; }
    showError(block, '');
    const prev = files[inp.id];
    if (prev) { URL.revokeObjectURL(prev.url); }
    const url = URL.createObjectURL(file);
    files[inp.id] = { file, url };
    block.querySelector('.vup-thumb').innerHTML = thumbFor(file, url);
    block.querySelector('.vup-name').textContent = file.name;
    block.querySelector('.vup-size').textContent = fmtSize(file.size);
    block.querySelector('.vup-file').hidden = false;
    block.querySelector('[data-drop]').hidden = true;
    refreshCommand();
  }

  cfg.inputs.forEach(inp => {
    const block = $(`.vup[data-input="${inp.id}"]`);
    const input = block.querySelector('.vup-input');
    const drop = block.querySelector('[data-drop]');
    input.addEventListener('change', () => { if (input.files[0]) acceptFile(inp, block, input.files[0]); });
    block.querySelector('.vup-remove').addEventListener('click', () => clearFile(inp.id, block));
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
    drop.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) acceptFile(inp, block, f); });
  });

  // ── Prompt, chips, aspect ─────────────────────────────────────────────
  ta?.addEventListener('input', refreshCommand);
  ta?.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); generate(); } });
  let exampleIdx = 0;
  $('#vt-surprise')?.addEventListener('click', () => {
    if (!ta) return;
    ta.value = cfg.examples[exampleIdx++ % cfg.examples.length];
    ta.focus();
    refreshCommand();
    animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
  });
  root.querySelectorAll('[data-append]').forEach(btn => btn.addEventListener('click', () => {
    const snippet = btn.dataset.append;
    if (!ta || ta.value.includes(snippet.trim())) return;
    ta.value = (ta.value.trim() + snippet).replace(/^,\s*/, '');
    ta.focus();
    refreshCommand();
  }));
  root.querySelectorAll('#vt-aspect .aspect-chip').forEach(btn => btn.addEventListener('click', () => {
    aspect = btn.dataset.aspect;
    root.querySelectorAll('#vt-aspect .aspect-chip').forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-checked', String(b === btn)); });
  }));

  // ── Generate (only reachable once VIDEO_GENERATION_AVAILABLE is true) ──
  const toDataUrl = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });

  async function generate() {
    if (!VIDEO_GENERATION_AVAILABLE || generating || missingReason()) return;
    generating = true;
    refreshCommand();
    renderCanvas();
    if (window.matchMedia?.('(max-width: 960px)').matches) $('#vt-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const opts = { aspectRatio: aspect, duration: 5, tool: tool.id };
      if (files.start) opts.startFrame = await toDataUrl(files.start.file);
      if (files.end) opts.endFrame = await toDataUrl(files.end.file);
      const res = await generateVideo({ prompt: (ta?.value || '').trim(), ...opts });
      resultUrl = res?.videoUrl || res?.outputUrl || null;
      if (resultUrl) document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'success', title: 'Video ready', message: 'Credits have been used.' } }));
    } catch (err) {
      if (err?.needsAuth) document.dispatchEvent(new CustomEvent('auth:open'));
      else if (err?.status === 402) showOutOfCreditsModal();
      else document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'error', title: 'Generation failed', message: err?.error || err?.message || 'Something went wrong. Your credits were refunded.' } }));
    } finally {
      generating = false;
      stopSynthesisTimer();
      refreshCommand();
      renderCanvas();
      refreshCredits();
    }
  }
  $('#vt-generate')?.addEventListener('click', generate);

  refreshCommand();
  renderCanvas();
  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });

}
