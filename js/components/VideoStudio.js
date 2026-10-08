/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the /video/text page (Text to Video Studio).
//
// Seven real models, each a tile showing its name, clip length, resolution and
// credit price, with a "Without audio / With audio" toggle that changes the
// price before you generate. Everything numeric (price, duration, resolution,
// how audio works) comes from the server's VIDEO_MODELS table through
// js/services/videoPricing.js — nothing here is a hard-coded price. Display
// copy (names, blurbs, thumbnails) lives in js/data/videoModels.js.
//
// Audio comes in three kinds (audioMode, from the server):
//   toggle         Kling, Veo   — the model has a real audio switch.
//   always         Seedance, Grok — audio is generated with the video at the
//                  same price. "Without audio" only mutes THIS player; the
//                  downloaded file still contains the audio track, and the
//                  Download button says so.
//   sound-feature  MiniMax H3, Wan 3.0 — the video is silent; "With audio"
//                  generates a sound-effect clip from the sound prompt and
//                  merges it on (+1 credit).
//
// The curated sample clips below are decoration and are labelled "Sample";
// they are never presented as a generation result.

import { animate } from '../motion.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { TEXT_TO_VIDEO_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE } from '../services/toolsConfig.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { SHOWCASE_VIDEOS, VIDEO_CATEGORIES, videoPoster } from '../data/showcaseVideos.js';
import { VIDEO_MODELS, VIDEO_MODEL_BY_ID } from '../data/videoModels.js';
import { loadVideoPricing, videoModelPricing, videoCredits } from '../services/videoPricing.js';

const MAX_CHARS = 2000;
const MAX_SOUND_CHARS = 300;

let selectedModelId = 'kling-3-standard';
const audioByModel = {};            // modelId -> true when "With audio" is chosen

const ASPECTS = [
  { id: '16:9', name: 'Landscape', platform: 'YouTube / Web' },
  { id: '9:16', name: 'Vertical', platform: 'Reels / Shorts' },
];

const CAMERA_MOVEMENTS = [
  { label: 'FPV drone', icon: 'plane', snippet: ', dynamic FPV drone sweeping forward through the scene, smooth cinematic gimbal' },
  { label: '360 orbit', icon: 'rotate-cw', snippet: ', seamless 360 degree orbital camera sweep around the focal subject' },
  { label: 'Slow zoom', icon: 'zoom-in', snippet: ', continuous slow dramatic zoom into the focal subject, 35mm lens' },
  { label: 'Hyperlapse', icon: 'gauge', snippet: ', high-speed motion blur hyperlapse, volumetric lighting changes' },
  { label: 'Slow motion', icon: 'timer', snippet: ', ultra slow motion capture, fluid particle motion' },
  { label: 'Tracking pan', icon: 'move-horizontal', snippet: ', slow cinematic horizontal tracking pan with shallow depth of field' },
];

const OPTICS_PRESETS = [
  { id: 'anamorphic-35', label: '35mm Anamorphic', snippet: ', 35mm anamorphic cinema lens, horizontal flare, oval bokeh' },
  { id: 'prime-50', label: '50mm Prime f/1.2', snippet: ', 50mm f/1.2 cinema prime lens, natural perspective, shallow depth of field' },
  { id: 'wide-18', label: '18mm Ultra-Wide', snippet: ', 18mm ultra-wide cine lens, expansive perspective, dramatic parallax' },
  { id: 'tele-85', label: '85mm Portrait', snippet: ', 85mm portrait telephoto lens, compressed background, buttery soft bokeh' },
  { id: 'noir-haze', label: 'Neo-Noir Haze', snippet: ', volumetric atmospheric haze, subtle film grain, dramatic chiaroscuro lighting' },
  { id: 'golden-hour', label: 'Golden Hour Flare', snippet: ', warm golden hour sun flare, natural light ray dispersion, radiant atmosphere' },
];

// Shown while a real job runs; the stage comes from /api/video-status.
const STAGE_COPY = {
  queued:    'Queued — waiting for a render slot…',
  rendering: 'Rendering your video…',
  sound:     'Generating the sound-effect track…',
  merging:   'Mixing the sound onto your video…',
};

const SURPRISE_PROMPTS = [
  { prompt: 'Cinematic FPV drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt', aspect: '16:9' },
  { prompt: 'Slow orbit around a futuristic holographic sneaker hovering over mirror-dark glass, studio lighting', aspect: '16:9' },
  { prompt: 'Close-up cinematic portrait of a wanderer in rain, neon light in the eyes, shallow depth of field, anamorphic bokeh', aspect: '9:16' },
  { prompt: 'Ultra-macro slow motion of molten gold and obsidian lava cooling and fracturing, glowing embers', aspect: '16:9' },
  { prompt: 'Haute couture runway show in a grand palace, models in flowing iridescent silk, strobe lighting, slow motion', aspect: '9:16' },
  { prompt: 'Architectural drone sweep over a minimalist glass villa on a snowy cliff at golden hour', aspect: '16:9' },
  { prompt: 'Cinematic macro of golden espresso pouring into a crystal glass, crema forming, cafe commercial style', aspect: '16:9' },
  { prompt: 'Bioluminescent jellyfish drifting through a crystal coral reef at midnight, glowing cyan and violet particles', aspect: '16:9' },
];

let pageEl = null;
let videoPrompt = '';
let videoAspect = '16:9';
let soundPrompt = '';
let soundPromptTouched = false;
let generating = false;
let genStage = 'queued';
let genStartedAt = 0;
let genTimer = null;
let result = null;                  // { url, muted, audio, audioError, modelId, prompt }
let errorMessage = null;            // set when a job failed (credits already refunded)
let pricingState = 'loading';       // 'loading' | 'ready' | 'error'
let previewClip = SHOWCASE_VIDEOS[0];
let activeCategory = 'All';
let isStageMuted = true;

const arKey = (r) => r.replace(':', '-');
const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// ── Model helpers (display metadata + server pricing) ───────────────────

const activeMeta = () => VIDEO_MODEL_BY_ID[selectedModelId] || VIDEO_MODELS[0];
const activePricing = () => videoModelPricing(selectedModelId);
const wantsAudio = (id = selectedModelId) => !!audioByModel[id];
const activeCost = () => videoCredits(selectedModelId, wantsAudio());
const resLabel = (r) => (!r || r === 'auto' ? '' : String(r).toLowerCase());
const specLine = (p) => [p.duration ? `${p.duration}s` : '', resLabel(p.resolution)].filter(Boolean).join(' · ');
// A model the server has switched off (VIDEO_DISABLED_MODELS) reports available:false.
// Before pricing loads nothing is known, so nothing is greyed out yet.
const isAvailable = (id) => videoModelPricing(id)?.available !== false;
const needsSoundPrompt = () => activePricing()?.audioMode === 'sound-feature' && wantsAudio();

function toast(type, title, message) {
  document.dispatchEvent(new CustomEvent('toast:show', { detail: { type, title, message } }));
}

function audioNote(m, p) {
  if (!p) return '';
  if (p.audioMode === 'always') {
    return wantsAudio(m.id)
      ? 'Audio is generated with the video.'
      : 'Audio is included in the file. Plays muted here.';
  }
  if (p.audioMode === 'sound-feature') {
    return wantsAudio(m.id) ? 'Adds a generated sound-effect track.' : 'Silent video.';
  }
  return wantsAudio(m.id) ? 'Native audio on.' : 'Native audio off.';
}

function tileHTML(m) {
  const p = videoModelPricing(m.id);
  const on = wantsAudio(m.id);
  const cost = videoCredits(m.id, on);
  const available = isAvailable(m.id);
  const selected = m.id === selectedModelId && available;
  return `
    <div class="vm-tile${selected ? ' active' : ''}${available ? '' : ' is-unavailable'}" data-model="${m.id}" role="radio" aria-checked="${selected}" aria-disabled="${!available}" tabindex="${available ? 0 : -1}">
      <div class="vm-tile-thumb">
        <img src="${m.thumb}" alt="" loading="lazy">
        <span class="vm-tile-badge">${esc(m.badge)}</span>
        ${p?.audioMode === 'always' ? `<span class="vm-tile-audio-chip">${icon('volume-2', 11)} Audio included</span>` : ''}
      </div>
      <div class="vm-tile-body">
        <div class="vm-tile-name">${esc(m.name)}</div>
        <div class="vm-tile-meta">${p ? esc(specLine(p)) : '&nbsp;'}</div>
        <div class="vm-audio-toggle" role="group" aria-label="Audio for ${esc(m.name)}">
          <button type="button" class="vm-audio-opt${on ? '' : ' active'}" data-audio="0" aria-pressed="${!on}"${available ? '' : ' disabled'}>Without audio</button>
          <button type="button" class="vm-audio-opt${on ? ' active' : ''}" data-audio="1" aria-pressed="${on}"${available ? '' : ' disabled'}>With audio</button>
        </div>
        <div class="vm-tile-note">${available ? esc(audioNote(m, p)) : 'Currently unavailable'}</div>
        <div class="vm-tile-cost">${!available ? '&nbsp;' : cost != null ? `<strong>${cost}</strong> credits` : '<span class="vm-tile-cost-pending">Loading price…</span>'}</div>
      </div>
    </div>`;
}

function modelsSectionHTML() {
  return `
    <section class="vm-models" id="vm-models" aria-labelledby="vm-models-title">
      <div class="vm-models-head">
        <div>
          <h2 id="vm-models-title">Choose a model</h2>
          <p>Each clip is billed per model. The price on a tile is exactly what Generate will charge.</p>
        </div>
        ${pricingState === 'error' ? `<button type="button" class="btn btn-secondary btn-md" id="vm-retry-pricing">${icon('rotate-cw', 14)} Retry loading prices</button>` : ''}
      </div>
      ${pricingState === 'error' ? `<p class="vm-models-error" role="alert">Prices could not be loaded, so generating is paused. Check your connection and retry.</p>` : ''}
      <div class="vm-model-grid" id="vm-model-grid" role="radiogroup" aria-label="Video model">
        ${VIDEO_MODELS.map(tileHTML).join('')}
      </div>
    </section>`;
}

// ── Rail ────────────────────────────────────────────────────────────────

function summaryText() {
  const p = activePricing();
  if (!p) return '';
  const bits = [activeMeta().name, specLine(p)];
  if (p.audioMode === 'sound-feature') bits.push(wantsAudio() ? 'with sound effects' : 'silent');
  else if (p.audioMode === 'always') bits.push(wantsAudio() ? 'audio generated' : 'audio included · plays muted');
  else bits.push(wantsAudio() ? 'with audio' : 'without audio');
  return bits.filter(Boolean).join(' · ');
}

function generateLabel() {
  if (!TEXT_TO_VIDEO_AVAILABLE) return 'Unavailable';
  if (pricingState === 'loading') return 'Loading prices…';
  if (pricingState === 'error') return 'Prices unavailable';
  if (!isAvailable(selectedModelId)) return 'Model unavailable';
  return `Generate video · ${activeCost()} credits`;
}

function buildRail() {
  return `
    <div class="image-mode-controls nm-panel studio-rail vid-rail">
      <div class="hg-video-header-nav">
        <div class="hg-tab-item active" data-vtab="create">Create Video</div>
        <div class="hg-tab-item" data-vtab="edit">Edit Video</div>
        <div class="hg-tab-item" data-vtab="motion">Motion Control</div>
      </div>

      <!-- Motion & Scene Prompt -->
      <div class="image-prompt-field">
        <div class="image-field-label-row studio-prompt-head">
          <label class="image-field-label" for="video-prompt-input">Motion &amp; Scene Prompt</label>
          <div class="studio-prompt-tools" style="display:flex;align-items:center;gap:10px">
            <button type="button" class="btn-prompt-magic" id="btn-video-surprise" title="Fill in a random cinematic prompt">
              ${icon('sparkles', 12)} Surprise me
            </button>
            <span class="image-keyboard-badge studio-kbd" title="Press Ctrl+Enter or Cmd+Enter to generate">⌘/Ctrl + ↵</span>
          </div>
        </div>
        <textarea class="prompt-textarea" id="video-prompt-input" placeholder="Describe the scene, the motion dynamics and the camera move…" maxlength="${MAX_CHARS}">${esc(videoPrompt)}</textarea>
        <div class="prompt-modifier-rail" aria-label="Camera movement">
          ${CAMERA_MOVEMENTS.map(m => `
            <button type="button" class="prompt-modifier-chip" data-append-camera="${esc(m.snippet)}">
              ${icon(m.icon, 13)} ${m.label}
            </button>`).join('')}
        </div>

        <div style="margin-top:14px">
          <div class="image-field-label-row" style="margin-bottom:6px">
            <span class="image-field-label" style="font-size:12px;color:rgba(255,255,255,0.7)">Optics &amp; Atmosphere</span>
            <span class="image-field-hint">Physical Cine Lenses</span>
          </div>
          <div class="yn-optics-grid">
            ${OPTICS_PRESETS.map(opt => `
              <button type="button" class="yn-optics-chip" data-append-optics="${esc(opt.snippet)}">
                ${icon('disc', 11)} ${esc(opt.label)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Sound prompt: only for models whose sound is a separate add-on (MiniMax H3, Wan 3.0) when "With audio" is chosen -->
      <div class="vm-sound-field" id="vm-sound-field" hidden>
        <div class="image-field-label-row">
          <label class="image-field-label" for="video-sound-input">Sound effects prompt</label>
          <span class="image-field-hint" id="vm-sound-hint">Included in the price</span>
        </div>
        <textarea class="prompt-textarea vm-sound-input" id="video-sound-input" rows="2" maxlength="${MAX_SOUND_CHARS}" placeholder="Describe the sounds to add — wind, footsteps, city ambience…">${esc(soundPrompt)}</textarea>
        <p class="vm-sound-note">Starts as a copy of your video prompt. Edit it to describe only what you want to <em>hear</em>.</p>
      </div>

      <div class="studio-group" style="margin-top:4px">
        <div class="image-field-label-row">
          <span class="image-field-label" id="lbl-vaspect">Aspect ratio</span>
          <span class="image-field-hint" id="vm-aspect-hint"></span>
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

      ${TEXT_TO_VIDEO_AVAILABLE ? '' : `
      <div class="studio-notice" role="status">
        <span class="studio-notice-icon">${icon('info', 16)}</span>
        <p>${VIDEO_UNAVAILABLE_NOTICE}</p>
      </div>`}

      <!-- Sticky Command: cost summary + Generate -->
      <div class="studio-command">
        <div class="vm-cost-summary" id="vm-cost-summary" aria-live="polite"></div>
        <button class="nm-generate btn-primary vm-generate" id="btn-video-generate" type="button">
          <span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} <span id="btn-video-gen-text">${generateLabel()}</span>
        </button>
      </div>
    </div>`;
}

// ── Stage / canvas ──────────────────────────────────────────────────────

function stageHTML({ src, poster, ratio, label, isSample, muteLocked, noAudio, telemetry }) {
  const soundBtn = noAudio ? '' : `
    <button type="button" class="yn-stage-action-pill" id="btn-stage-sound-toggle" title="${muteLocked ? 'Without audio is selected, so this plays muted. The downloaded file includes the audio track.' : 'Toggle sound'}"${muteLocked ? ' disabled' : ''}>
      ${icon(isStageMuted || muteLocked ? 'volume-x' : 'volume-2', 13)} <span id="yn-sound-label">${isStageMuted || muteLocked ? 'Muted' : 'Sound On'}</span>
    </button>`;
  return `
    <figure class="vid-stage vid-stage--${arKey(ratio)}" id="yn-stage-figure">
      <div class="yn-stage-video-wrap">
        <video id="video-stage-player" src="${src}" ${poster ? `poster="${poster}"` : ''} autoplay loop muted playsinline preload="auto" disablepictureinpicture></video>
        <div class="yn-stage-overlay">
          <div class="yn-stage-top-bar">
            <span class="yn-stage-status-badge${isSample ? ' is-sample' : ''}">
              <span class="yn-stage-rec-dot"></span> ${esc(label)}
            </span>
            <div style="display:flex;align-items:center;gap:8px">
              ${telemetry ? `<div class="yn-stage-telemetry-pill"><span class="yn-telemetry-item">${esc(telemetry)}</span></div>` : ''}
              ${soundBtn}
            </div>
          </div>
          <button type="button" class="yn-stage-center-btn" id="btn-stage-play-toggle" aria-label="Play or Pause video">${icon('play', 22)}</button>
          <div class="yn-stage-bottom-bar">
            <div class="yn-stage-timeline-track" id="yn-stage-timeline" title="Click to scrub playback">
              <div class="yn-stage-timeline-fill" id="yn-stage-timeline-fill" style="width:0%"></div>
            </div>
          </div>
        </div>
      </div>
    </figure>`;
}

function progressFor(stage, elapsedSec) {
  if (stage === 'merging') return 96;
  if (stage === 'sound') return 90;
  if (stage === 'queued') return Math.min(14, 6 + elapsedSec * 0.2);
  return Math.min(86, 14 + elapsedSec * 0.35);
}

function generatingHTML() {
  const meta = activeMeta();
  return `
    <div class="vid-stage vid-stage--${arKey(videoAspect)}">
      <div class="studio-skel vid-skel" style="position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:360px">
        <div class="yn-gen-steps-box" style="width:90%;max-width:540px;margin:0 auto">
          <div class="yn-cinema-eyebrow" style="margin-bottom:12px;display:flex;align-items:center;gap:8px">
            <span class="yn-cinema-pulse-dot"></span>
            RENDERING · ${esc(meta.name.toUpperCase())}
          </div>
          <div class="yn-gen-progress-track"><div class="yn-gen-progress-bar" id="yn-gen-progress-bar" style="width:6%"></div></div>
          <div class="yn-gen-phase-text" id="yn-gen-phase-text">${STAGE_COPY.queued}</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.55);font-family:var(--font-mono);margin-top:14px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <span>Elapsed: <span id="studio-gen-elapsed" style="color:var(--text-primary);font-weight:700">0s</span></span>
            <span>This usually takes a few minutes. You can leave this page open.</span>
          </div>
        </div>
      </div>
    </div>
    <div class="studio-gen-status">
      <span class="studio-gen-dot" aria-hidden="true"></span>
      <span>${esc(activeMeta().name)} is generating your clip. If it fails, your credits are refunded automatically.</span>
    </div>`;
}

function errorHTML() {
  return `
    <div class="vm-error-panel" role="alert">
      <span class="vm-error-icon">${icon('alert-triangle', 22)}</span>
      <h3>Generation didn't complete</h3>
      <p>${esc(errorMessage)}</p>
      <button type="button" class="btn btn-secondary btn-md" id="btn-error-dismiss">${icon('rotate-cw', 14)} Back to studio</button>
    </div>`;
}

function resultMetaHTML() {
  const meta = VIDEO_MODEL_BY_ID[result.modelId] || activeMeta();
  const p = videoModelPricing(result.modelId);
  const downloadLabel = result.muted ? 'Download (audio track included)' : 'Download';
  const notes = [];
  if (result.muted) notes.push('You chose “Without audio”, so this plays muted here. The downloaded file still contains the audio track.');
  if (result.audio === 'none' && p?.audioMode === 'sound-feature') notes.push('This clip is silent.');
  if (result.audioError) notes.push(result.audioError);
  return `
    <div class="vid-stage-meta" style="margin-bottom:12px">
      <div class="vid-stage-copy">
        <span class="vid-eyebrow">Your video · ${esc(meta.name)}${p ? ` · ${esc(specLine(p))}` : ''}</span>
        <h3>Ready</h3>
        <p>&ldquo;${esc(result.prompt)}&rdquo;</p>
      </div>
      <button type="button" class="btn btn-primary btn-md" id="btn-download-result">${icon('download', 14)} ${downloadLabel}</button>
    </div>
    ${notes.map(n => `<p class="vm-result-note${n === result.audioError ? ' is-warning' : ''}">${icon('info', 13)} ${esc(n)}</p>`).join('')}`;
}

function samplesGridHTML() {
  return `
    <div style="margin-top:20px;border-top:1px solid rgba(255,255,255,0.08);padding-top:20px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div>
          <h4 style="font-size:15px;font-weight:700;margin:0 0 2px 0;color:var(--text-primary)">Sample motion clips</h4>
          <span style="font-size:12px;color:var(--text-muted)">Examples to spark ideas — not generated for you. Hover to preview, click Recreate to load the prompt.</span>
        </div>
      </div>
      <div class="hg-motion-grid">
        ${SHOWCASE_VIDEOS.slice(0, 6).map(v => `
          <div class="hg-motion-card${v.aspectRatio === '16:9' ? ' hg-motion-card--wide' : ''}" data-recreate-id="${v.id}">
            <video class="hg-motion-video" src="${v.videoUrl}" poster="${videoPoster(v)}" muted loop playsinline preload="metadata"></video>
            <span class="hg-motion-tag"><span class="yn-pulse-mini"></span> ${esc(v.cameraMotion)}</span>
            <span class="hg-motion-likes">Sample</span>
            <button type="button" class="hg-btn-recreate" data-recreate-btn="${v.id}" title="Use this prompt">
              ${icon('zap', 11)} Recreate
            </button>
          </div>`).join('')}
      </div>
    </div>`;
}

function renderCanvas() {
  const area = pageEl?.querySelector('#video-canvas');
  if (!area) return;

  if (generating) {
    area.innerHTML = generatingHTML();
    updateElapsed();
    return;
  }
  if (errorMessage) {
    area.innerHTML = errorHTML();
    area.querySelector('#btn-error-dismiss')?.addEventListener('click', () => { errorMessage = null; renderCanvas(); });
    return;
  }

  const showingResult = !!result;
  const c = previewClip;
  const p = showingResult ? videoModelPricing(result.modelId) : null;
  const stage = showingResult
    ? stageHTML({
        src: result.url, poster: '', ratio: result.aspect, label: 'Your video', isSample: false,
        muteLocked: result.muted, noAudio: result.audio === 'none',
        telemetry: [VIDEO_MODEL_BY_ID[result.modelId]?.shortName, p ? specLine(p) : ''].filter(Boolean).join(' · '),
      })
    : stageHTML({ src: c.videoUrl, poster: videoPoster(c), ratio: videoAspect, label: 'Sample clip', isSample: true, muteLocked: false, noAudio: false, telemetry: '' });

  area.innerHTML = `
    <div class="hg-motion-library-head">
      <div class="hg-subnav-pills">
        <button type="button" class="hg-subnav-pill active" id="pill-motion-library">${icon('film', 13)} ${showingResult ? 'Your video' : 'Sample clips'}</button>
      </div>
      ${showingResult ? `<button type="button" class="hg-subnav-pill" id="btn-back-to-samples">${icon('arrow-left', 13)} Back to samples</button>` : ''}
    </div>

    ${stage}

    ${showingResult ? resultMetaHTML() : `
    <div class="vid-stage-meta" style="margin-bottom:24px">
      <div class="vid-stage-copy">
        <span class="vid-eyebrow">Sample · ${esc(c.category)}</span>
        <h3>${esc(c.title)}</h3>
        <p>&ldquo;${esc(c.prompt)}&rdquo;</p>
      </div>
      <button type="button" class="btn btn-secondary btn-md" id="btn-use-preview-prompt">${icon('wand', 14)} Use this prompt</button>
    </div>`}

    ${samplesGridHTML()}
  `;

  const stagePlayer = area.querySelector('#video-stage-player');
  const playToggleBtn = area.querySelector('#btn-stage-play-toggle');
  const soundToggleBtn = area.querySelector('#btn-stage-sound-toggle');

  if (stagePlayer) {
    stagePlayer.muted = isStageMuted || (showingResult && result.muted);
    stagePlayer.play().catch(() => {});

    stagePlayer.addEventListener('timeupdate', () => {
      const fill = area.querySelector('#yn-stage-timeline-fill');
      if (fill && stagePlayer.duration) fill.style.width = `${(stagePlayer.currentTime / stagePlayer.duration) * 100}%`;
    });
    const track = area.querySelector('#yn-stage-timeline');
    track?.addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = track.getBoundingClientRect();
      if (stagePlayer.duration) stagePlayer.currentTime = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * stagePlayer.duration;
    });
    stagePlayer.addEventListener('play', () => { if (playToggleBtn) playToggleBtn.innerHTML = icon('pause', 22); });
    stagePlayer.addEventListener('pause', () => { if (playToggleBtn) playToggleBtn.innerHTML = icon('play', 22); });
    const toggle = () => { if (stagePlayer.paused) stagePlayer.play().catch(() => {}); else stagePlayer.pause(); };
    playToggleBtn?.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    stagePlayer.addEventListener('click', toggle);

    soundToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      isStageMuted = !isStageMuted;
      stagePlayer.muted = isStageMuted;
      soundToggleBtn.innerHTML = `${icon(isStageMuted ? 'volume-x' : 'volume-2', 13)} <span id="yn-sound-label">${isStageMuted ? 'Muted' : 'Sound On'}</span>`;
    });
  }

  area.querySelector('#btn-use-preview-prompt')?.addEventListener('click', () => applyPrompt(c.prompt, c.aspectRatio));
  area.querySelector('#btn-back-to-samples')?.addEventListener('click', () => { result = null; renderCanvas(); });
  area.querySelector('#btn-download-result')?.addEventListener('click', downloadResult);

  area.querySelectorAll('.hg-motion-card').forEach(card => {
    const vid = card.querySelector('video');
    card.addEventListener('mouseenter', () => { vid?.play().catch(() => {}); });
    card.addEventListener('mouseleave', () => { vid?.pause(); if (vid) vid.currentTime = 0; });
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-recreate-btn]')) return;
      const clip = SHOWCASE_VIDEOS.find(v => v.id === card.dataset.recreateId);
      if (!clip) return;
      previewClip = clip;
      result = null;
      renderCanvas();
    });
  });
  area.querySelectorAll('[data-recreate-btn]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const clip = SHOWCASE_VIDEOS.find(v => v.id === btn.dataset.recreateBtn);
      if (!clip) return;
      previewClip = clip;
      result = null;
      applyPrompt(clip.prompt, clip.aspectRatio);
      renderCanvas();
      toast('success', 'Prompt loaded', `Applied “${clip.title}”`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

async function downloadResult() {
  if (!result?.url) return;
  const name = `yieno-video-${Date.now()}.mp4`;
  try {
    const res = await fetch(result.url);
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch {
    // Cross-origin download blocked — open the file so the user can save it.
    window.open(result.url, '_blank', 'noopener');
  }
}

function updateElapsed() {
  const s = genStartedAt ? Math.max(0, Math.floor((Date.now() - genStartedAt) / 1000)) : 0;
  const el = pageEl?.querySelector('#studio-gen-elapsed');
  if (el) el.textContent = `${s}s`;
  const phaseEl = pageEl?.querySelector('#yn-gen-phase-text');
  if (phaseEl) phaseEl.textContent = STAGE_COPY[genStage] || STAGE_COPY.rendering;
  const barEl = pageEl?.querySelector('#yn-gen-progress-bar');
  if (barEl) barEl.style.width = `${progressFor(genStage, s)}%`;
}

// ── Samples gallery (below the studio) ──────────────────────────────────

function sampleTilesHTML() {
  const list = activeCategory === 'All' ? SHOWCASE_VIDEOS : SHOWCASE_VIDEOS.filter(v => v.category === activeCategory);
  return list.map(v => `
    <article class="vid-tile vid-tile--${arKey(v.aspectRatio)}" data-clip="${v.id}">
      <button type="button" class="vid-tile-media" data-preview-clip="${v.id}" aria-label="Preview sample: ${esc(v.title)}">
        <video src="${v.videoUrl}" poster="${videoPoster(v)}" muted loop playsinline preload="metadata" aria-hidden="true"></video>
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
    <div style="max-width:1520px;margin:0 auto">${modelsSectionHTML()}</div>

    <div class="image-mode-wrap studio-layout" style="max-width:1520px;margin:0 auto">
      ${buildRail()}
      <div class="image-results-area nm-panel studio-canvas" id="video-canvas" aria-live="polite"></div>
    </div>

    <section class="hub-section studio-templates vid-samples" style="max-width:1520px;margin:0 auto">
      <div class="hub-section-head">
        <div>
          <span class="section-eyebrow">SAMPLE INSPIRATION</span>
          <h2>Curated sample clips</h2>
        </div>
        <p class="vid-samples-note">Reference clips to spark ideas. Tap one to preview it in the player stage, or use its prompt.</p>
      </div>
      <div class="vid-filters" id="video-category-filters" role="tablist" aria-label="Sample categories">
        ${VIDEO_CATEGORIES.map(cat => `<button type="button" class="vid-filter${cat === activeCategory ? ' active' : ''}" data-cat="${cat}" role="tab" aria-selected="${cat === activeCategory}">${cat}</button>`).join('')}
      </div>
      <div class="vid-masonry" id="video-samples">${sampleTilesHTML()}</div>
    </section>`;
}

// ── Live UI updates ─────────────────────────────────────────────────────

function renderModelGrid() {
  const grid = pageEl?.querySelector('#vm-model-grid');
  if (grid) grid.innerHTML = VIDEO_MODELS.map(tileHTML).join('');
}

/** Re-syncs everything that depends on the chosen model / audio option / pricing. */
function refreshSelectionUI() {
  renderModelGrid();

  const summary = pageEl?.querySelector('#vm-cost-summary');
  if (summary) {
    const cost = isAvailable(selectedModelId) ? activeCost() : null;
    summary.innerHTML = cost == null ? '' : `<span>${esc(summaryText())}</span><strong>${cost} credits</strong>`;
  }
  const hint = pageEl?.querySelector('#vm-aspect-hint');
  const p = activePricing();
  if (hint) hint.textContent = p ? `${p.duration} second clip` : '';

  const soundField = pageEl?.querySelector('#vm-sound-field');
  if (soundField) {
    const show = needsSoundPrompt();
    soundField.hidden = !show;
    if (show) {
      const ta = soundField.querySelector('#video-sound-input');
      if (ta && !soundPromptTouched) { soundPrompt = videoPrompt.slice(0, MAX_SOUND_CHARS); ta.value = soundPrompt; }
    }
  }

  const label = pageEl?.querySelector('#btn-video-gen-text');
  if (label) label.textContent = generateLabel();
  const btn = pageEl?.querySelector('#btn-video-generate');
  if (btn) btn.disabled = generating || !TEXT_TO_VIDEO_AVAILABLE || pricingState !== 'ready' || !isAvailable(selectedModelId);
}

function selectModel(id, { announce = false } = {}) {
  if (!VIDEO_MODEL_BY_ID[id]) return;
  if (!isAvailable(id)) { toast('info', 'Currently unavailable', `${VIDEO_MODEL_BY_ID[id].name} is switched off for now. Please choose another model.`); return; }
  selectedModelId = id;
  refreshSelectionUI();
  if (announce) toast('success', 'Model selected', `${VIDEO_MODEL_BY_ID[id].name} · ${activeCost() ?? '…'} credits`);
}

function applyPrompt(prompt, ratio) {
  const ta = pageEl?.querySelector('#video-prompt-input');
  if (!ta || !prompt) return;
  ta.value = prompt;
  videoPrompt = prompt;
  if (ratio) setAspect(ratio);
  refreshSelectionUI();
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
  if (!btn) return;
  btn.disabled = state === 'generating' || !TEXT_TO_VIDEO_AVAILABLE || pricingState !== 'ready' || !isAvailable(selectedModelId);
  btn.innerHTML = state === 'generating'
    ? `<span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} Generating…`
    : `<span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} <span id="btn-video-gen-text">${generateLabel()}</span>`;
}

// ── Generate ────────────────────────────────────────────────────────────

async function triggerVideoGenerate() {
  if (generating) return;
  if (!TEXT_TO_VIDEO_AVAILABLE || pricingState !== 'ready' || !isAvailable(selectedModelId)) return;
  const prompt = pageEl?.querySelector('#video-prompt-input')?.value?.trim();
  if (!prompt) {
    toast('info', 'Enter a prompt', 'Describe the motion or camera scene first.');
    return;
  }

  const modelId = selectedModelId;
  const withAudio = wantsAudio(modelId);
  const sound = needsSoundPrompt()
    ? (pageEl?.querySelector('#video-sound-input')?.value?.trim() || prompt).slice(0, MAX_SOUND_CHARS)
    : '';
  const aspect = videoAspect;

  generating = true;
  errorMessage = null;
  result = null;
  genStage = 'queued';
  genStartedAt = Date.now();
  setButtonState('generating');
  renderCanvas();
  clearInterval(genTimer);
  genTimer = setInterval(updateElapsed, 1000);
  if (window.matchMedia?.('(max-width: 960px)').matches) {
    pageEl?.querySelector('#video-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  try {
    const out = await generateVideo({
      prompt, model: modelId, aspectRatio: aspect, withAudio, soundPrompt: sound,
      onStage: (s) => { genStage = s || genStage; },
      shouldContinue: () => generating && !!pageEl && document.body.contains(pageEl),
    });
    if (out) {
      result = { url: out.videoUrl, muted: out.muted, audio: out.audio, audioError: out.audioError, modelId, prompt, aspect };
      isStageMuted = true; // autoplay needs muted; the player's Sound button turns it on
      toast('success', 'Video ready!', `${VIDEO_MODEL_BY_ID[modelId].name} · ${out.credits_deducted ?? videoCredits(modelId, withAudio)} credits used.`);
      if (out.audioError) toast('info', 'Sound not added', out.audioError);
    }
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else if (err?.status === 429 || err?.timedOut) {
      toast('info', err.timedOut ? 'Still working' : 'Slow down', err.error || 'Please wait before starting another video.');
    } else {
      errorMessage = err?.error || err?.message || 'Something went wrong. Any credits taken have been refunded.';
      toast('error', 'Generation failed', errorMessage);
    }
  } finally {
    generating = false;
    clearInterval(genTimer);
    genTimer = null;
    setButtonState('idle');
    renderCanvas();
    refreshCredits();
  }
}

// ── Wiring ──────────────────────────────────────────────────────────────

function bindWorkspace() {
  const ta = pageEl.querySelector('#video-prompt-input');
  ta?.addEventListener('input', () => {
    videoPrompt = ta.value;
    if (needsSoundPrompt() && !soundPromptTouched) {
      const st = pageEl.querySelector('#video-sound-input');
      soundPrompt = videoPrompt.slice(0, MAX_SOUND_CHARS);
      if (st) st.value = soundPrompt;
    }
  });
  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); triggerVideoGenerate(); }
  });

  const soundTa = pageEl.querySelector('#video-sound-input');
  soundTa?.addEventListener('input', () => { soundPrompt = soundTa.value; soundPromptTouched = true; });

  pageEl.querySelectorAll('[data-vtab]').forEach(tab => {
    tab.addEventListener('click', () => {
      pageEl.querySelectorAll('[data-vtab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const tabName = tab.dataset.vtab;
      if (tabName === 'edit') document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'video-edit' }));
      else if (tabName === 'motion') document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'video-motion' }));
    });
  });

  pageEl.querySelector('#btn-video-surprise')?.addEventListener('click', () => {
    const pool = SURPRISE_PROMPTS.filter(p => p.prompt !== ta?.value);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!ta || !pick) return;
    ta.value = pick.prompt;
    videoPrompt = pick.prompt;
    setAspect(pick.aspect);
    refreshSelectionUI();
    ta.focus();
    animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
  });

  pageEl.querySelector('#btn-video-generate')?.addEventListener('click', triggerVideoGenerate);
  pageEl.querySelectorAll('#video-aspect-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => setAspect(btn.dataset.aspect));
  });

  const appender = (attr) => pageEl.querySelectorAll(`[${attr}]`).forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.getAttribute(attr);
      if (!ta || !snippet || ta.value.includes(snippet.trim())) return;
      ta.value = (ta.value.trim() + snippet).replace(/^,\s*/, '');
      videoPrompt = ta.value;
      ta.dispatchEvent(new Event('input'));
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });
  appender('data-append-camera');
  appender('data-append-optics');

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
      result = null;
      renderCanvas();
      pageEl.querySelector('#video-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

function rerenderModelsSection() {
  const root = pageEl?.querySelector('#vm-models');
  if (root) root.outerHTML = modelsSectionHTML();
  bindModelsRoot();
  refreshSelectionUI();
}

function loadPricing() {
  pricingState = 'loading';
  rerenderModelsSection();
  return loadVideoPricing()
    .then(() => {
      pricingState = 'ready';
      if (!isAvailable(selectedModelId)) {
        const next = VIDEO_MODELS.find((m) => isAvailable(m.id));
        if (next) selectedModelId = next.id;
      }
    })
    .catch(() => { pricingState = 'error'; })
    .finally(() => {
      if (pageEl && document.body.contains(pageEl)) rerenderModelsSection();
    });
}
// The models section is re-created on a pricing retry, so its delegated
// listeners are attached by a function that can run again.
function bindModelsRoot() {
  const modelsRoot = pageEl?.querySelector('#vm-models');
  if (!modelsRoot || modelsRoot.dataset.bound) return;
  modelsRoot.dataset.bound = '1';
  modelsRoot.addEventListener('click', (e) => {
    if (e.target.closest('#vm-retry-pricing')) { loadPricing(); return; }
    const tile = e.target.closest('.vm-tile');
    if (!tile) return;
    const id = tile.dataset.model;
    const opt = e.target.closest('.vm-audio-opt');
    if (opt) audioByModel[id] = opt.dataset.audio === '1';
    selectModel(id);
  });
  modelsRoot.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('vm-tile')) {
      e.preventDefault();
      selectModel(e.target.dataset.model);
    }
  });
}

/**
 * Mount the /video/text page.
 * @param {HTMLElement} container
 * @param {{ initialPrompt?: string, initialAspect?: string, initialModel?: string }} options
 */
export function mountVideoStudio(container, options = {}) {
  pageEl = container;
  generating = false;
  result = null;
  errorMessage = null;
  clearInterval(genTimer);
  genTimer = null;
  soundPromptTouched = false;
  soundPrompt = '';
  pricingState = 'loading';

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video Studio',
    title: 'Direct Neural Cinema',
    sub: 'Pick a model, choose whether it has sound, and generate a short clip from a prompt.',
    metaLine: 'Seven video models · price shown before you generate',
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'video');

  container.querySelector('#mode-workspace').innerHTML = buildWorkspace();
  bindWorkspace();
  bindModelsRoot();
  renderCanvas();

  if (options.initialPrompt) {
    const ta = container.querySelector('#video-prompt-input');
    videoPrompt = options.initialPrompt;
    if (ta) { ta.value = options.initialPrompt; ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
  if (options.initialAspect) setAspect(options.initialAspect);

  const urlModel = new URLSearchParams(window.location.search).get('model');
  const targetModel = options.initialModel || urlModel;
  if (targetModel && VIDEO_MODEL_BY_ID[targetModel]) selectedModelId = targetModel;

  refreshSelectionUI();
  loadPricing();
}
