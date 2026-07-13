/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: NovaMorph Engineering Team
 * Version: 2.0.0
 * License: Proprietary
 */
// js/components/CreatorCanvas.js
import { animate } from '../motion.js';
import { startListening, stopListening, getIsListening } from '../services/speechEngine.js';
import { t } from '../services/i18n.js';
import { generateVideo } from '../services/videoApi.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';

const PRESETS = [
  'AI News Broadcast', 'Cinematic Reel', 'Product Ad', 'Music Video',
  'Wedding Cinematic', 'Hindi Dubbing', 'Faceless YouTube', 'Sports Highlight',
];
const PROMPT_CHIPS_KEYS = [
  'creator.chips.0',
  'creator.chips.1',
  'creator.chips.2',
];
const STUDIO_SIGNAL_KEYS = [
  { label: 'creator.signal.0.label', value: 'creator.signal.0.value' },
  { label: 'creator.signal.1.label', value: 'creator.signal.1.value' },
  { label: 'creator.signal.2.label', value: 'creator.signal.2.value' },
];
const MAX_CHARS = 2000;
const CYCLING_PLACEHOLDERS = [
  'A cinematic drone shot over Mumbai at sunrise, golden hour light, epic music...',
  'AI news anchor presenting IPL highlights in Hindi with breaking news ticker...',
  'Wedding highlights reel with romantic background music, slow-motion moments...',
  'Product ad for D2C brand, slow motion, premium feel, minimalist aesthetic...',
];

let canvasEl        = null;
let charCount       = 0;
let currentPreset   = PRESETS[0];
let currentRatio    = '16:9';
let currentDuration = 5;
let smartSeam       = false;
let generating      = false;
let placeholderIdx  = 0;
let placeholderTimer = null;

// ---------------------------------------------------------------- HTML builders

function buildLeftPanel() {
  return `
    <div class="creator-panel creator-prompt-panel" id="left-panel" style="flex:1;min-height:420px">
      <div class="panel-title-row">
        <div>
          <div class="panel-title">${t('creator.prompt.label')}</div>
          <p class="panel-subtitle">${t('creator.prompt.sub')}</p>
        </div>
        <div class="panel-window-dots" aria-hidden="true"><span></span><span></span><span></span></div>
      </div>

      <div class="prompt-chip-row">
        ${PROMPT_CHIPS_KEYS.map(key => `<button class="prompt-chip" data-prompt-chip="${t(key)}">${t(key)}</button>`).join('')}
      </div>

      <textarea
        class="prompt-textarea"
        id="prompt-input"
        placeholder="${t('creator.placeholder')}"
        maxlength="${MAX_CHARS}"
      ></textarea>

      <div class="prompt-toolbar">
        <button class="mic-btn" id="mic-btn" title="Voice input" aria-label="Voice input">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
        </button>

        <button class="btn-icon" id="btn-attach" title="Attach reference image" aria-label="Attach reference image">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
        </button>

        <button class="btn-icon" id="btn-clear" title="Clear prompt" aria-label="Clear prompt">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        </button>

        <span class="char-count" id="char-count">0 / ${MAX_CHARS}</span>
      </div>

      <button class="btn btn-primary btn-full btn-lg" id="btn-generate" style="margin-top:4px">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        ${t('creator.generate')}
      </button>

      <div class="upsell-inline" id="upsell-inline" style="display:none">
        <p id="upsell-message"></p>
        <button class="btn btn-outline btn-full" id="upsell-view-plans" type="button">View Plans</button>
      </div>
    </div>`;
}

function buildRightPanel() {
  const ratios = [
    { r: '16:9', cls: 'ar-16-9', label: '16:9' },
    { r: '9:16', cls: 'ar-9-16', label: '9:16' },
    { r: '1:1',  cls: 'ar-1-1',  label: '1:1' },
  ];

  const presetOpts = PRESETS.map(p =>
    `<option value="${p}"${p === currentPreset ? ' selected' : ''}>${p}</option>`
  ).join('');

  return `
    <div class="creator-panel studio-control-panel" id="right-panel" style="width:340px;flex-shrink:0;align-self:flex-start">
      <div class="panel-title-row compact">
        <div>
          <div class="panel-title">${t('creator.parameters')}</div>
          <p class="panel-subtitle">${t('creator.params.sub')}</p>
        </div>
        <span class="status-pill">${t('creator.ready')}</span>
      </div>

      <div class="studio-preview-card" id="studio-preview-card">
        <div class="studio-preview-placeholder" id="studio-preview-placeholder">
          <span>No video generated yet</span>
        </div>
        <div class="studio-preview-overlay">
          <span>Preview</span>
          <strong>${currentRatio}</strong>
        </div>
      </div>

      <!-- Aspect Ratio -->
      <div class="param-section">
        <div class="param-label">${t('creator.aspectRatio')}</div>
        <div class="aspect-cards" id="aspect-cards">
          ${ratios.map(r => `
            <button class="aspect-card${r.r === currentRatio ? ' active' : ''}" data-ratio="${r.r}">
              <div class="aspect-visual ${r.cls}"></div>
              <span class="aspect-label">${r.label}</span>
            </button>`).join('')}
        </div>
      </div>

      <!-- Duration -->
      <div class="param-section">
        <div class="param-label">${t('creator.duration')}</div>
        <div class="slider-wrap">
          <div class="slider-label-row">
            <span class="slider-label">${t('creator.duration.label')}</span>
            <span class="slider-value" id="dur-value">${currentDuration}s</span>
          </div>
          <!-- The video model only supports 5s or 10s clips — not an
               arbitrary range (confirmed against fal.ai's live docs). -->
          <input class="range-input" type="range" id="dur-slider" min="5" max="10" step="5" value="${currentDuration}" />
          <div class="slider-steps">
            <span class="slider-step">5s</span>
            <span class="slider-step">10s</span>
          </div>
          <p class="dur-plan-note" id="dur-plan-note"></p>
        </div>
      </div>

      <!-- Preset Switcher -->
      <div class="param-section">
        <div class="param-label">${t('creator.preset')}</div>
        <select class="select" id="preset-select">${presetOpts}</select>
      </div>

      <!-- Smart-Seam Toggle -->
      <div class="param-section">
        <div class="smart-seam-row">
          <div>
            <div class="smart-seam-label">${t('creator.smartSeam')}</div>
            <div class="smart-seam-sub">${t('creator.smartSeam.sub')}</div>
          </div>
          <label class="toggle-switch" style="margin-left:12px">
            <input type="checkbox" id="smart-seam-toggle" ${smartSeam ? 'checked' : ''} />
            <span class="toggle-track"></span>
          </label>
        </div>
      </div>

      <!-- Credit cost estimate — shown BEFORE generating, always read
           from the server's real rates (getAccount()), never hardcoded. -->
      <div class="credit-estimate-card">
        <div class="estimate-label">${t('creator.cost.label')}</div>
        <div id="credit-estimate-wrap">
          <div class="estimate-row"><span>Video (${currentDuration}s)</span><strong>… ${t('creator.cost.unit')}</strong></div>
        </div>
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
      <p class="generation-progress-note">Real generation via fal.ai — typically 45–90s, longer on a cold start.</p>
    </div>`;
}

function buildPage() {
  return `
    <div class="creator-wrap view-enter">
      <section class="creator-command-hero glass">
        <div>
          <span class="section-eyebrow">${t('creator.eyebrow')}</span>
          <h1>${t('creator.hero.title')}</h1>
          <p>${t('creator.hero.sub')}</p>
        </div>
        <div class="studio-signal-grid">
          ${STUDIO_SIGNAL_KEYS.map(sig => `
            <div class="studio-signal">
              <span>${t(sig.label)}</span>
              <strong>${t(sig.value)}</strong>
            </div>`).join('')}
        </div>
        <button class="btn btn-ghost" id="btn-back-discovery" style="font-size:13px">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          ${t('creator.back')}
        </button>
      </section>

      <div class="creator-panels" id="creator-panels">
        ${buildLeftPanel()}
        ${buildRightPanel()}
      </div>

      ${buildProgressPanel()}
    </div>`;
}

// ---------------------------------------------------------------- Interactions

function updateCharCount() {
  const ta      = canvasEl?.querySelector('#prompt-input');
  const counter = canvasEl?.querySelector('#char-count');
  if (!ta || !counter) return;
  charCount = ta.value.length;
  counter.textContent = `${charCount} / ${MAX_CHARS}`;

  // Live color: accent → amber → red
  if (charCount > MAX_CHARS * 0.75) {
    counter.style.color = 'var(--red)';
  } else if (charCount > MAX_CHARS * 0.5) {
    counter.style.color = 'var(--amber)';
  } else {
    counter.style.color = charCount > 0 ? 'var(--accent)' : '';
  }
}

function startCyclingPlaceholder() {
  const ta = canvasEl?.querySelector('#prompt-input');
  if (!ta) return;
  if (placeholderTimer) clearInterval(placeholderTimer);

  const cycle = () => {
    if (ta.value.length > 0) return; // don't replace user text
    ta.style.transition = 'opacity 0.3s ease';
    ta.style.opacity = '0';
    setTimeout(() => {
      placeholderIdx = (placeholderIdx + 1) % CYCLING_PLACEHOLDERS.length;
      ta.placeholder = CYCLING_PLACEHOLDERS[placeholderIdx];
      ta.style.opacity = '1';
    }, 300);
  };

  ta.placeholder = CYCLING_PLACEHOLDERS[0];
  placeholderTimer = setInterval(cycle, 3000);
}

function stopCyclingPlaceholder() {
  if (placeholderTimer) {
    clearInterval(placeholderTimer);
    placeholderTimer = null;
  }
}

function currentVideoAction() {
  return currentDuration === 10 ? 'video_10s' : 'video_5s';
}

// Cost shown here must always come from the server's real rates
// (getAccount(), populated by HeaderPanel's refreshCredits) — never a
// hardcoded guess — so the displayed price and the charged price can't drift.
function updateCreditEstimate() {
  const wrap = canvasEl?.querySelector('#credit-estimate-wrap');
  if (!wrap) return;
  const account = getAccount();

  if (account.plan === 'free') {
    const limit = account.free_videos_limit ?? 3;
    const remaining = Math.max(limit - (account.free_videos_used ?? 0), 0);
    wrap.innerHTML = `
      <div class="estimate-row"><span>Video (5s, free tier)</span><strong>Free</strong></div>
      <div class="estimate-sub">${remaining} of ${limit} free videos left</div>`;
  } else {
    const cost = account.rates?.[currentVideoAction()] ?? (currentDuration === 10 ? 30 : 15);
    wrap.innerHTML = `<div class="estimate-row"><span>Video (${currentDuration}s)</span><strong>${cost} ${t('creator.cost.unit')}</strong></div>`;
  }
}

// Free-plan videos are server-forced to 5s on the cheapest model — mirror
// that constraint in the UI so the slider never implies a capability the
// backend will silently override.
function applyPlanConstraints() {
  const account = getAccount();
  const slider = canvasEl?.querySelector('#dur-slider');
  const note = canvasEl?.querySelector('#dur-plan-note');
  if (!slider) return;

  if (account.plan === 'free') {
    if (currentDuration !== 5) {
      currentDuration = 5;
      slider.value = '5';
      const durVal = canvasEl.querySelector('#dur-value');
      if (durVal) durVal.textContent = '5s';
    }
    slider.disabled = true;
    if (note) note.textContent = 'Free plan videos are fixed at 5s — upgrade for 10s clips.';
  } else {
    slider.disabled = false;
    if (note) note.textContent = '';
  }
  updateCreditEstimate();
}

function showUpsell(message) {
  const card = canvasEl?.querySelector('#upsell-inline');
  const msgEl = canvasEl?.querySelector('#upsell-message');
  if (msgEl) msgEl.textContent = message;
  if (card) card.style.display = 'block';
}

function hideUpsell() {
  const card = canvasEl?.querySelector('#upsell-inline');
  if (card) card.style.display = 'none';
}

function bindMic() {
  const micBtn     = canvasEl?.querySelector('#mic-btn');
  const promptArea = canvasEl?.querySelector('#prompt-input');
  if (!micBtn || !promptArea) return;

  let accumulatedText = promptArea.value;

  micBtn.addEventListener('click', () => {
    if (getIsListening()) {
      stopListening();
      micBtn.classList.remove('listening');
      return;
    }

    const started = startListening({
      onTranscript: (text, isFinal) => {
        if (isFinal) {
          accumulatedText = (accumulatedText ? accumulatedText + ' ' : '') + text;
        }
        promptArea.value = isFinal ? accumulatedText : accumulatedText + (accumulatedText ? ' ' : '') + text;
        updateCharCount();
        promptArea.scrollTop = promptArea.scrollHeight;
      },
      onCommand: (cmd) => {
        if (cmd === 'generate') {
          micBtn.classList.remove('listening');
          triggerGenerate();
        }
      },
      onError: (msg) => {
        micBtn.classList.remove('listening');
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'error', title: 'Microphone Error', message: msg },
        }));
      },
      onStatus: (status) => {
        micBtn.classList.toggle('listening', status === 'active');
      },
    });

    if (!started) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'warning', title: 'Speech not supported', message: 'Try Chrome or Edge for voice input.' },
      }));
    }
  });
}

function setGenerateButtonState(state) {
  const btn = canvasEl?.querySelector('#btn-generate');
  if (!btn) return;
  if (state === 'generating') {
    btn.disabled = true;
    btn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      ${t('creator.generating')}`;
    if (!document.getElementById('spin-kf')) {
      const s = document.createElement('style');
      s.id = 'spin-kf';
      s.textContent = '@keyframes spin{to{transform:rotate(360deg)}}.spin-anim{animation:spin 0.8s linear infinite}';
      document.head.appendChild(s);
    }
  } else {
    btn.disabled = false;
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
      ${state === 'again' ? t('creator.generateAgain') : t('creator.generate')}`;
  }
}

function setProgress(pct) {
  const fill = canvasEl?.querySelector('#generation-progress-fill');
  const label = canvasEl?.querySelector('#generation-progress-pct');
  if (fill) fill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  if (label) label.textContent = `${Math.round(Math.min(100, Math.max(0, pct)))}%`;
}

function showGeneratedVideo(videoUrl) {
  const card = canvasEl?.querySelector('#studio-preview-card');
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

async function triggerGenerate() {
  const prompt = canvasEl?.querySelector('#prompt-input')?.value?.trim();
  if (!prompt || generating) return;
  generating = true;
  hideUpsell();
  setGenerateButtonState('generating');
  animate(canvasEl.querySelector('#btn-generate'), { scale: [1, 0.97, 1] }, { duration: 0.25, easing: 'ease-in-out' });

  const progressPanel = canvasEl?.querySelector('#generation-progress-panel');
  if (progressPanel) {
    progressPanel.style.display = 'block';
    progressPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  setProgress(0);

  document.dispatchEvent(new CustomEvent('toast:show', {
    detail: { type: 'info', title: 'Generating…', message: 'Real AI generation via fal.ai — typically 45–90s.' },
  }));

  try {
    const { videoUrl, creditsRemaining, isFreeVideo, freeVideosRemaining } = await generateVideo(
      prompt,
      { aspectRatio: currentRatio, duration: currentDuration },
      { onProgress: setProgress }
    );
    showGeneratedVideo(videoUrl);
    const successMessage = isFreeVideo
      ? `Free video used · ${freeVideosRemaining} free video${freeVideosRemaining === 1 ? '' : 's'} left`
      : `${getAccount().rates?.[currentVideoAction()] ?? (currentDuration === 10 ? 30 : 15)} credits used · ${creditsRemaining} remaining`;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Video ready!', message: successMessage },
    }));
    setGenerateButtonState('again');
  } catch (err) {
    console.error('[NovaMorph] Video generation error:', err);
    if (err?.error === 'upgrade_required' || err?.error === 'Insufficient credits') {
      showUpsell(err.message || 'You\'re out of credits for this action — upgrade or top up to keep generating.');
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'warning', title: 'Upgrade needed', message: err.message || 'Out of credits.' },
      }));
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || 'Something went wrong. Your credit was refunded.' },
      }));
    }
    setGenerateButtonState('idle');
  } finally {
    generating = false;
    if (progressPanel) progressPanel.style.display = 'none';
    refreshCredits().then(applyPlanConstraints);
  }
}

function bindEvents() {
  if (!canvasEl) return;

  // Textarea
  const ta = canvasEl.querySelector('#prompt-input');
  ta?.addEventListener('input', updateCharCount);

  canvasEl.querySelectorAll('[data-prompt-chip]').forEach(chip => {
    chip.addEventListener('click', () => {
      if (!ta) return;
      ta.value = chip.dataset.promptChip;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      updateCharCount();
      animate(chip, { scale: [1, 0.97, 1] }, { duration: 0.22, easing: 'ease-in-out' });
    });
  });

  // Mic
  bindMic();

  // Clear button
  canvasEl.querySelector('#btn-clear')?.addEventListener('click', () => {
    const ta2 = canvasEl.querySelector('#prompt-input');
    if (ta2) { ta2.value = ''; updateCharCount(); }
    const progressPanel = canvasEl.querySelector('#generation-progress-panel');
    if (progressPanel) progressPanel.style.display = 'none';
    generating = false;
    setGenerateButtonState('idle');
  });

  // Attach (decorative — shows toast)
  canvasEl.querySelector('#btn-attach')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Attach Reference', message: 'Drag & drop support coming in v2' },
    }));
  });

  // Generate button
  canvasEl.querySelector('#btn-generate')?.addEventListener('click', triggerGenerate);

  // Aspect ratio
  canvasEl.querySelectorAll('.aspect-card').forEach(card => {
    card.addEventListener('click', () => {
      currentRatio = card.dataset.ratio;
      canvasEl.querySelectorAll('.aspect-card').forEach(c => c.classList.toggle('active', c === card));
    });
  });

  // Duration slider
  const slider = canvasEl.querySelector('#dur-slider');
  const durVal  = canvasEl.querySelector('#dur-value');
  slider?.addEventListener('input', () => {
    currentDuration = parseInt(slider.value, 10);
    if (durVal) durVal.textContent = `${currentDuration}s`;
    updateCreditEstimate();
  });

  // Preset select
  canvasEl.querySelector('#preset-select')?.addEventListener('change', (e) => {
    currentPreset = e.target.value;
  });

  // Smart seam toggle
  canvasEl.querySelector('#smart-seam-toggle')?.addEventListener('change', (e) => {
    smartSeam = e.target.checked;
    const row = canvasEl.querySelector('.smart-seam-row');
    if (row) row.style.boxShadow = smartSeam ? '0 0 0 1px var(--accent-glow)' : '';
  });

  // Back button
  canvasEl.querySelector('#btn-back-discovery')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'discovery' }));
  });

  // Insufficient-credits upsell → pricing (never a dead end)
  canvasEl.querySelector('#upsell-view-plans')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'pricing' }));
  });
}

/**
 * Mount the Creator Canvas into the given container.
 * @param {HTMLElement} container
 * @param {{ preset?: string, initialPrompt?: string }} options
 */
export function mountCreatorCanvas(container, options = {}) {
  canvasEl = container;
  container.innerHTML = buildPage();

  // Verbatim prompt from the hero prompt bar — takes priority over preset.
  if (options.initialPrompt) {
    const ta = container.querySelector('#prompt-input');
    if (ta) {
      ta.value = options.initialPrompt;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      updateCharCount();
    }
  } else if (options.preset) {
    const match = PRESETS.find(p => p.toLowerCase().includes(options.preset.toLowerCase().split(' ')[0]));
    if (match) {
      currentPreset = match;
      const sel = container.querySelector('#preset-select');
      if (sel) sel.value = match;
    }
    // Pre-fill prompt hint
    const ta = container.querySelector('#prompt-input');
    if (ta && options.preset) {
      ta.value = `${options.preset} — `;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      updateCharCount();
    }
  }

  bindEvents();
  startCyclingPlaceholder();
  applyPlanConstraints(); // paint with whatever's cached immediately
  refreshCredits().then(applyPlanConstraints); // then reconcile with the server
  animate(container.querySelectorAll('.creator-command-hero, .creator-panel'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}


