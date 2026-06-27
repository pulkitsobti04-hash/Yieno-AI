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
import { mountTimeline, startRendering, resetTimeline } from './ParallelTimeline.js';
import { t } from '../services/i18n.js';
import { generateSceneBreakdown } from '../services/aiService.js';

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
let timelineEl      = null;
let charCount       = 0;
let currentPreset   = PRESETS[0];
let currentRatio    = '16:9';
let currentDuration = 30;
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

      <div class="studio-preview-card">
        <img src="https://picsum.photos/seed/studio-preview/520/320" alt="Generated preview" />
        <div class="studio-preview-overlay">
          <span>Live preview</span>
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

      <!-- Duration Slider -->
      <div class="param-section">
        <div class="param-label">${t('creator.duration')}</div>
        <div class="slider-wrap">
          <div class="slider-label-row">
            <span class="slider-label">${t('creator.duration.label')}</span>
            <span class="slider-value" id="dur-value">${currentDuration}s</span>
          </div>
          <input class="range-input" type="range" id="dur-slider" min="10" max="50" step="5" value="${currentDuration}" />
          <div class="slider-steps">
            <span class="slider-step">10s</span>
            <span class="slider-step">20s</span>
            <span class="slider-step">30s</span>
            <span class="slider-step">40s</span>
            <span class="slider-step">50s</span>
          </div>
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

      <!-- Credit cost estimate -->
      <div class="credit-estimate-card">
        <div class="estimate-label">${t('creator.cost.label')}</div>
        <div class="estimate-row">
          <span>Advanced Video (${currentDuration}s)</span>
          <strong id="credit-estimate">${Math.ceil(currentDuration / 10) * 15} ${t('creator.cost.unit')}</strong>
        </div>
      </div>
    </div>`;
}

function buildAiPanel() {
  return `
    <div class="ai-script-panel" id="ai-script-panel" style="display:none">
      <div class="ai-script-header">
        <div class="ai-script-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m12 3-1.9 5.8L4 10.7l6.1 1.9L12 19l1.9-6.4 6.1-1.9-6.1-1.9z"/><path d="M5 3v4"/><path d="M3 5h4"/><path d="M19 17v4"/><path d="M17 19h4"/></svg>
        </div>
        <div>
          <h3 class="ai-script-title" id="ai-script-title">${t('creator.ai.title')}</h3>
          <p class="ai-script-sub" id="ai-script-sub">${t('creator.ai.sub')}</p>
        </div>
      </div>
      <div class="ai-script-segments" id="ai-script-segments"></div>
    </div>`;
}

function buildTimeline() {
  return `<div class="timeline-wrap" id="timeline-section"></div>`;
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

      ${buildAiPanel()}
      ${buildTimeline()}
    </div>`;
}

// ---------------------------------------------------------------- Interactions

function updateCharCount() {
  const ta      = canvasEl?.querySelector('#prompt-input');
  const counter = canvasEl?.querySelector('#char-count');
  if (!ta || !counter) return;
  charCount = ta.value.length;
  counter.textContent = `${charCount} / ${MAX_CHARS}`;

  // Live color: green → amber → red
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

function updateCreditEstimate() {
  const el = canvasEl?.querySelector('#credit-estimate');
  if (!el) return;
  el.textContent = `${Math.ceil(currentDuration / 10) * 15} ${t('creator.cost.unit')}`;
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

function renderAiScript(result) {
  const panel = canvasEl?.querySelector('#ai-script-panel');
  const segs  = canvasEl?.querySelector('#ai-script-segments');
  if (!panel || !segs) return;

  const modelEl = panel.querySelector('#ai-script-sub');
  if (modelEl) modelEl.textContent = `${t('creator.ai.model')}: ${result.model} — ${t('creator.ai.sub').split('—')[1]?.trim() ?? ''}`;

  segs.innerHTML = result.segments.map((seg, i) => `
    <div class="ai-seg-card" style="animation-delay:${i * 0.07}s">
      <div class="ai-seg-num">${seg.id}</div>
      <div class="ai-seg-body">
        <div class="ai-seg-label">${seg.label}</div>
        <div class="ai-seg-script">${seg.script}</div>
        ${seg.visual    ? `<div class="ai-seg-meta">🎬 ${seg.visual}</div>` : ''}
        ${seg.bgMusic   ? `<div class="ai-seg-meta">🎵 ${seg.bgMusic}</div>` : ''}
        ${seg.voiceover ? `<div class="ai-seg-vo">"${seg.voiceover}"</div>` : ''}
      </div>
      <div class="ai-seg-dur">${seg.duration}s</div>
    </div>`).join('');

  panel.style.display = 'block';
  animate(panel, { opacity: [0, 1], y: [14, 0] }, { duration: 0.4, easing: [0.16, 1, 0.3, 1] });
}

async function triggerGenerate() {
  const prompt = canvasEl?.querySelector('#prompt-input')?.value?.trim();
  if (!prompt || generating) return;
  generating = true;

  const btn = canvasEl?.querySelector('#btn-generate');
  if (btn) {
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
    animate(btn, { scale: [1, 0.97, 1] }, { duration: 0.25, easing: 'ease-in-out' });
  }

  document.dispatchEvent(new CustomEvent('toast:show', {
    detail: { type: 'info', title: t('toast.generating'), message: t('toast.generating.msg') },
  }));

  try {
    const result = await generateSceneBreakdown(prompt, {
      duration: currentDuration,
      preset:   currentPreset,
      ratio:    currentRatio,
    });
    renderAiScript(result);
  } catch (err) {
    console.error('[NovaMorph] AI generation error:', err);
  }

  // Start timeline after AI panel appears
  setTimeout(() => {
    const section = canvasEl?.querySelector('#timeline-section');
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      startRendering();
    }
  }, 600);

  // Re-enable generate after render completes
  setTimeout(() => {
    generating = false;
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        ${t('creator.generateAgain')}`;
    }
  }, 9500);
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
    resetTimeline();
    const aiPanel = canvasEl.querySelector('#ai-script-panel');
    if (aiPanel) aiPanel.style.display = 'none';
    generating = false;
    const btn = canvasEl.querySelector('#btn-generate');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>${t('creator.generate')}`;
    }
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
}

/**
 * Mount the Creator Canvas into the given container.
 * @param {HTMLElement} container
 * @param {{ preset?: string }} options
 */
export function mountCreatorCanvas(container, options = {}) {
  canvasEl = container;
  container.innerHTML = buildPage();

  // Mount timeline into its section
  timelineEl = container.querySelector('#timeline-section');
  if (timelineEl) mountTimeline(timelineEl);

  // Load preset if provided
  if (options.preset) {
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
  animate(container.querySelectorAll('.creator-command-hero, .creator-panel'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}


