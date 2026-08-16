/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the /video/text page (Text to Video). Built
// completely (prompt, aspect + duration controls, Generate, result player)
// but gated behind TOOLS.textToVideo.status in toolsConfig.js. While not
// live, the workspace still looks and behaves like a normal tool — real
// inputs, a normally-styled Generate button, a sample clip already sitting
// in the preview pane — the only "not live yet" signal is the small pill in
// the header. Clicking Generate while gated reveals a compact inline
// "notify me" field (see GatedToolPage.js's quietNotifyBlock/bindQuietNotify,
// shared here so both pages use the identical quiet pattern) instead of
// calling the API. The only work left to actually launch video is flipping
// that one status flag + wiring api/video.js to a real provider — this page
// does not need to be redesigned or rebuilt when that happens.
import { animate } from '../motion.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { isLive, TOOLS } from '../services/toolsConfig.js';
import { quietNotifyBlock, bindQuietNotify } from './GatedToolPage.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';

// Real clips, clearly labelled as samples — never presented as something
// Yieno AI generated.
const VIDEO_SAMPLE_CLIPS = [
  '/videos/show1/01.mp4',
  '/videos/show1/04.mp4',
  '/videos/show1/13.mp4',
];

const ASPECTS = [
  { r: '16:9', cls: 'ar-16-9', label: '16:9' },
  { r: '9:16', cls: 'ar-9-16', label: '9:16' },
  { r: '1:1',  cls: 'ar-1-1',  label: '1:1' },
];

// Flat rate once live — see api/_lib/credits.js; video has no rate there yet
// because it isn't sold. No 5s/10s split, no free-tier videos: one price.
const VIDEO_COST = 15;

let pageEl          = null;
let videoPrompt     = '';
let videoAspect     = '16:9';
let videoDuration   = 5;
let generating      = false;

function liveGate() {
  return isLive('textToVideo');
}

const VIDEO_PROMPT_SUGGESTIONS = [
  'Cinematic drone hyperlapse over Tokyo at night, glowing neon traffic ribbons, 4k',
  'Slow motion close-up of water splashing on glowing hot lava rock, macro lens',
  'FPV drone racing through a lush misty redwood forest at sunrise, cinematic lighting',
  'Futuristic cybernetic spacecraft entering hyperspace, star streaks and particle nebula',
  'A lone traveler walking across a windswept sand dune in the Sahara, golden hour',
  'Hyperrealistic fashion model walking a futuristic neon runway in Paris, 8k film still',
];

const CAMERA_MOVEMENTS = [
  { label: '🚁 FPV Drone', snippet: ', dynamic FPV drone sweeping through scene, smooth cinematic gimbal' },
  { label: '🎥 Pan Right', snippet: ', slow cinematic horizontal pan from left to right' },
  { label: '🔍 Zoom In', snippet: ', continuous slow dramatic zoom into focal subject, 35mm lens' },
  { label: '⚡ Hyperlapse', snippet: ', high-speed motion blur hyperlapse, volumetric lighting changes' },
  { label: '🌊 120fps Slow-Mo', snippet: ', ultra slow motion 120fps capture, fluid particle motion' },
  { label: '📐 Orbit 360', snippet: ', seamless 360 degree orbital camera sweep around central subject' },
];

function buildLeftPanel(disabled) {
  return `
    <div class="creator-panel creator-prompt-panel" id="left-panel">
      <div class="panel-title-row">
        <div>
          <div class="panel-title">Your prompt</div>
          <p class="panel-subtitle">Describe the scene, motion, and mood.</p>
        </div>
        <button type="button" class="btn-prompt-magic" id="btn-video-surprise-prompt" title="Randomize a cinematic video prompt">
          ${icon('sparkles', 12)} Surprise me
        </button>
      </div>

      <textarea
        class="prompt-textarea"
        id="video-prompt-input"
        placeholder="A cinematic drone shot over a neon-lit city at night… (Press Ctrl+Enter to generate)"
        maxlength="2000"
      >${videoPrompt}</textarea>

      <!-- Quick Camera Movement Chips -->
      <div class="prompt-modifier-rail">
        ${CAMERA_MOVEMENTS.map(m => `
          <button type="button" class="prompt-modifier-chip" data-append-camera="${m.snippet.replace(/"/g, '&quot;')}">
            ${m.label}
          </button>
        `).join('')}
      </div>

      <div class="prompt-toolbar">
        <span class="image-keyboard-badge">⌘/Ctrl + ↵</span>
        <span class="char-count" id="video-char-count">0 / 2000</span>
      </div>

      <button class="btn btn-primary btn-full btn-lg" id="btn-video-generate" type="button" style="margin-top:4px">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        Generate Video
      </button>
      ${disabled ? quietNotifyBlock() : ''}
    </div>`;
}

function buildRightPanel(disabled) {
  return `
    <div class="creator-panel studio-control-panel" id="right-panel">
      <div class="panel-title-row compact">
        <div>
          <div class="panel-title">Parameters</div>
          <p class="panel-subtitle">Aspect, length, and cost.</p>
        </div>
        <span class="status-pill">Ready</span>
      </div>

      <div class="studio-preview-card" id="studio-preview-card">
        ${disabled
          ? `<video src="${VIDEO_SAMPLE_CLIPS[0]}" muted loop playsinline autoplay preload="metadata" disablepictureinpicture disableremoteplayback></video><span class="nm-example-tag">Example</span>`
          : `<div class="studio-preview-placeholder" id="studio-preview-placeholder"><span>No video generated yet</span></div>`}
        <div class="studio-preview-overlay">
          <span>Preview</span>
          <strong>${videoAspect}</strong>
        </div>
      </div>

      <div class="param-section">
        <div class="param-label">Aspect Ratio</div>
        <div class="aspect-cards" id="aspect-cards">
          ${ASPECTS.map(a => `
            <button class="aspect-card${a.r === videoAspect ? ' active' : ''}" data-ratio="${a.r}">
              <div class="aspect-visual ${a.cls}"></div>
              <span class="aspect-label">${a.label}</span>
            </button>`).join('')}
        </div>
      </div>

      <div class="param-section">
        <div class="param-label">Duration</div>
        <div class="count-picker count-picker--full" id="video-dur-picker">
          <button class="count-btn count-btn--wide${videoDuration === 5 ? ' active' : ''}" data-dur="5" type="button">5s Standard</button>
          <button class="count-btn count-btn--wide${videoDuration === 10 ? ' active' : ''}" data-dur="10" type="button">10s Extended (Pro)</button>
        </div>
      </div>

      <div class="credit-estimate-card">
        <div class="estimate-label">Render Specifications</div>
        <div class="estimate-row"><span>Resolution</span><strong>1080p Full HD</strong></div>
        <div class="estimate-row"><span>Framerate</span><strong>24 FPS Cinema</strong></div>
        <div class="estimate-row"><span>Cost</span><strong>${VIDEO_COST} credits</strong></div>
      </div>
    </div>`;
}

function buildProgressPanel() {
  return `
    <div class="generation-progress-panel" id="generation-progress-panel" style="display:none">
      <div class="generation-progress-row">
        <span id="generation-progress-label">Generating your video…</span>
        <span id="generation-progress-pct">0%</span>
      </div>
      <div class="generation-progress-track">
        <div class="generation-progress-fill" id="generation-progress-fill" style="width:0%"></div>
      </div>
      <p class="generation-progress-note">Typically 45–90s, longer on a cold start.</p>
    </div>`;
}

function buildWorkspace() {
  const disabled = !liveGate();
  return `
    <div class="nm-video-workspace">
      <div class="creator-panels" id="creator-panels">
        ${buildLeftPanel(disabled)}
        ${buildRightPanel(disabled)}
      </div>
    </div>
    ${buildProgressPanel()}
    
    <div class="studio-inspiration-section">
      <div class="studio-inspiration-header">
        <div>
          <span class="studio-inspiration-eyebrow">CINEMATIC INSPIRATION</span>
          <h2 class="studio-inspiration-title">Video Scene Prompts</h2>
        </div>
      </div>
      <div class="studio-prompt-cards-grid">
        ${VIDEO_PROMPT_SUGGESTIONS.map(text => `
          <button class="studio-prompt-card" type="button" data-fill-video-prompt="${text.replace(/"/g, '&quot;')}">
            <div class="studio-prompt-card-top">
              <span class="studio-prompt-card-badge">${icon('video', 12)} Motion</span>
              <span class="studio-prompt-card-arrow">${icon('arrow-up-right', 13)}</span>
            </div>
            <p class="studio-prompt-card-text">&ldquo;${text}&rdquo;</p>
          </button>
        `).join('')}
      </div>
    </div>`;
}

function updateCharCount() {
  const ta = pageEl?.querySelector('#video-prompt-input');
  const counter = pageEl?.querySelector('#video-char-count');
  if (!ta || !counter) return;
  counter.textContent = `${ta.value.length} / 2000`;
}

function setGenerateButtonState(state) {
  const btn = pageEl?.querySelector('#btn-video-generate');
  if (!btn) return;
  if (state === 'generating') {
    btn.disabled = true;
    btn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      Generating…`;
    btn.insertAdjacentHTML('afterbegin', '<span class="nm-surge" aria-hidden="true"></span>');
    ensureSpinKeyframes();
  } else {
    btn.disabled = false;
    btn.classList.remove('is-charging');
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
      ${state === 'again' ? 'Generate again' : 'Generate Video'}`;
  }
}

function ensureSpinKeyframes() {
  if (!document.getElementById('spin-kf')) {
    const s = document.createElement('style');
    s.id = 'spin-kf';
    s.textContent = '@keyframes spin{to{transform:rotate(360deg)}}.spin-anim{animation:spin 0.8s linear infinite}';
    document.head.appendChild(s);
  }
}

function setProgress(pct) {
  const fill = pageEl?.querySelector('#generation-progress-fill');
  const label = pageEl?.querySelector('#generation-progress-pct');
  if (fill) fill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  if (label) label.textContent = `${Math.round(Math.min(100, Math.max(0, pct)))}%`;
}

function showGeneratedVideo(videoUrl) {
  const card = pageEl?.querySelector('#studio-preview-card');
  if (!card) return;
  card.querySelector('#studio-preview-placeholder')?.remove();
  card.querySelector('video')?.remove();
  const video = document.createElement('video');
  video.src = videoUrl;
  video.controls = true;
  video.loop = true;
  video.playsInline = true;
  video.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:inherit';
  card.insertBefore(video, card.firstChild);
}

// Guarded by liveGate() even though bindWorkspace() only wires this handler
// up when live — belt-and-suspenders so a stray programmatic call can never
// fire a real request against the stubbed API while status is 'soon'.
async function triggerVideoGenerate() {
  if (!liveGate() || generating) return;
  const prompt = pageEl?.querySelector('#video-prompt-input')?.value?.trim();
  if (!prompt) return;

  generating = true;
  setGenerateButtonState('generating');

  const progressPanel = pageEl?.querySelector('#generation-progress-panel');
  if (progressPanel) {
    progressPanel.style.display = 'block';
    progressPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  setProgress(0);

  try {
    const { videoUrl } = await generateVideo(prompt, { aspectRatio: videoAspect, duration: videoDuration });
    showGeneratedVideo(videoUrl);
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Video ready!', message: `${VIDEO_COST} credits used.` },
    }));
    setGenerateButtonState('again');
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || 'Something went wrong. Your credit was refunded.' },
      }));
    }
    setGenerateButtonState('idle');
  } finally {
    generating = false;
    if (progressPanel) progressPanel.style.display = 'none';
    refreshCredits();
  }
}

function bindWorkspace() {
  const ta = pageEl.querySelector('#video-prompt-input');
  ta?.addEventListener('input', () => { videoPrompt = ta.value; updateCharCount(); });

  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const generateBtn = pageEl.querySelector('#btn-video-generate');
      generateBtn?.click();
    }
  });

  pageEl.querySelector('#btn-video-surprise-prompt')?.addEventListener('click', () => {
    const chosen = VIDEO_PROMPT_SUGGESTIONS[Math.floor(Math.random() * VIDEO_PROMPT_SUGGESTIONS.length)];
    if (ta) {
      ta.value = chosen;
      videoPrompt = chosen;
      updateCharCount();
      ta.focus();
      animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
    }
  });

  pageEl.querySelectorAll('[data-fill-video-prompt]').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.dataset.fillVideoPrompt;
      if (ta && prompt) {
        ta.value = prompt;
        videoPrompt = prompt;
        updateCharCount();
        ta.focus();
        animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
      }
    });
  });

  const generateBtn = pageEl.querySelector('#btn-video-generate');
  if (liveGate()) {
    generateBtn?.addEventListener('click', triggerVideoGenerate);
  } else {
    bindQuietNotify(pageEl, generateBtn, TOOLS.textToVideo);
  }

  pageEl.querySelectorAll('.aspect-card').forEach(card => {
    card.addEventListener('click', () => {
      videoAspect = card.dataset.ratio;
      pageEl.querySelectorAll('.aspect-card').forEach(c => c.classList.toggle('active', c === card));
      const overlay = pageEl.querySelector('.studio-preview-overlay strong');
      if (overlay) overlay.textContent = videoAspect;
    });
  });

  pageEl.querySelectorAll('[data-append-camera]').forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.dataset.appendCamera;
      if (!ta || !snippet) return;
      if (!ta.value.includes(snippet.trim())) {
        ta.value = (ta.value.trim() + snippet).trim();
        videoPrompt = ta.value;
        updateCharCount();
        ta.focus();
        animate(ta, { scale: [0.99, 1] }, { duration: 0.18 });
      }
    });
  });

  pageEl.querySelectorAll('#video-dur-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      videoDuration = parseInt(btn.dataset.dur, 10);
      pageEl.querySelectorAll('#video-dur-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
}

/**
 * Mount the /video/text page into the given container.
 * @param {HTMLElement} container
 */
export function mountVideoStudio(container) {
  pageEl = container;
  const disabled = !liveGate();

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video',
    title: 'Create a video.',
    sub: 'Describe the scene, pick aspect and length, and generate.',
    metaLine: disabled
      ? 'Cinematic AI video generation'
      : `Cinematic AI video generation  ·  Cost: ${VIDEO_COST} credits`,
    pill: disabled ? 'Soon' : null,
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'video');

  const workspace = container.querySelector('#mode-workspace');
  workspace.innerHTML = buildWorkspace();
  bindWorkspace();
  workspace.querySelectorAll('video').forEach(v => v.play().catch(() => {}));

  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
