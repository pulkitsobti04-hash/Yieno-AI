/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of Yieno AI. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: Yieno AI Engineering Team
 * Version: 3.0.0
 * License: Proprietary
 */
// js/components/CreatorCanvas.js — Creator Studio: Image / Video / Chat, one
// mode at a time. Image is the primary, fully-working mode (Cloudflare
// Workers AI via /api/image). Video reuses the existing Railway/fal.ai
// backend (videoApi.js) — not a second, parallel video pipeline — gated
// behind VIDEO_LIVE until that billing is funded. Chat embeds the existing
// ChatPanel component as-is.
import { animate } from '../motion.js';
import { startListening, stopListening, getIsListening } from '../services/speechEngine.js';
import { t } from '../services/i18n.js';
import { generateVideo } from '../services/videoApi.js';
import { generateImage, notifyVideoWaitlist } from '../services/novaApi.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';
import { mountChat } from './ChatPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { icon } from '../services/icons.js';

// Flip to true once the fal.ai/Kling billing (see videoApi.js) is funded —
// this is the ONLY thing gating video mode; the backend itself (Railway,
// CORS + Upstash Redis credits) is already wired and working.
const VIDEO_LIVE = false;

const MODE_KEY = 'nm_create_mode';

const PRESETS = [
  'AI News Broadcast', 'Cinematic Reel', 'Product Ad', 'Music Video',
  'Wedding Cinematic', 'Hindi Dubbing', 'Faceless YouTube', 'Sports Highlight',
];
const PROMPT_CHIPS_KEYS = [
  'creator.chips.0',
  'creator.chips.1',
  'creator.chips.2',
];
// Hero stat pills, per mode — these used to be one static (video-only) set
// ("48s render", "Video + Voice + Image") that stayed on screen no matter
// which tab was open, which was flatly wrong once Image became the default
// mode (Cloudflare image gen takes ~3s, not 48s, and there's no "Voice"
// anywhere in this app). Each mode now shows its own real numbers.
const MODE_SIGNALS = {
  image: [
    { label: 'Model',  value: 'Flux Schnell (Cloudflare)' },
    { label: 'Speed',  value: '~3s per image' },
    { label: 'Output', value: 'PNG · instant download' },
  ],
  video: [
    { label: 'Model',    value: 'Kling (fal.ai)' },
    { label: 'Duration', value: '5–10s clips' },
    { label: 'Output',   value: 'MP4 · stored permanently' },
  ],
  chat: [
    { label: 'Model', value: 'Llama 3 (Groq)' },
    { label: 'Cost',  value: 'Free — 0 credits' },
    { label: 'Speed', value: 'Streamed replies' },
  ],
};
const MAX_CHARS = 2000;
const CYCLING_PLACEHOLDERS = [
  'A cinematic drone shot over Mumbai at sunrise, golden hour light, epic music...',
  'AI news anchor presenting IPL highlights in Hindi with breaking news ticker...',
  'Wedding highlights reel with romantic background music, slow-motion moments...',
  'Product ad for D2C brand, slow motion, premium feel, minimalist aesthetic...',
];

// Style presets are prompt-engineering, not a model parameter — Cloudflare's
// flux-1-schnell only accepts { prompt, steps }, confirmed against its own
// docs (see api/_lib/cloudflare.js). A fake "aspect ratio" dropdown that the
// model can't actually honor isn't something this app does anywhere else,
// so there isn't one here either — only options that actually do something.
const IMAGE_STYLES = [
  { id: '',         label: 'No style',   suffix: '' },
  { id: 'photo',    label: 'Photo',      suffix: ', photorealistic, DSLR photo, sharp focus' },
  { id: 'art',      label: 'Art',        suffix: ', digital painting, concept art, detailed brushwork' },
  { id: '3d',       label: '3D',         suffix: ', 3D render, octane render, studio lighting' },
  { id: 'anime',    label: 'Anime',      suffix: ', anime style, cel shaded, vibrant' },
  { id: 'product',  label: 'Product',    suffix: ', studio product photography, softbox lighting, white background' },
];
const IMAGE_PROMPT_SUGGESTIONS = [
  'Cinematic product shot of a sneaker floating in mist',
  'Cyberpunk city street at night, neon reflections in rain',
  'Cozy cabin interior, warm light, snow outside the window',
  'Studio portrait, dramatic rim lighting, shallow depth of field',
];
const VIDEO_SAMPLE_CLIPS = [
  '/videos/show1/01.mp4',
  '/videos/show1/04.mp4',
  '/videos/show1/13.mp4',
];

let canvasEl        = null;
let currentMode      = 'image'; // 'image' | 'video' | 'chat'
let modeIndicatorResizeBound = false;
let customSelectGlobalBound = false;

// ---- Video mode state (unchanged behavior, just relocated under a tab) ----
let charCount       = 0;
let currentPreset   = PRESETS[0];
let currentRatio    = '16:9';
let currentDuration = 5;
let smartSeam       = false;
let generating      = false;
let placeholderIdx  = 0;
let placeholderTimer = null;

// ---- Image mode state ----
let imagePrompt      = '';
let imageStyle       = '';
let imageCount       = 1;
// UI state only — Cloudflare's flux-1-schnell backend (see api/_lib/cloudflare.js)
// only accepts { prompt, steps }, no size/ratio param, so this isn't sent to
// generateImage() yet. Tracked now so the control is real/interactive and
// ready to wire once backend support for it exists.
let imageAspect      = '1:1';
let imageGenerating  = false;
let imageResults     = []; // [{ url, prompt }]

const IMAGE_ASPECT_RATIOS = ['1:1', '4:5', '16:9'];

function loadMode() {
  try {
    const m = localStorage.getItem(MODE_KEY);
    return (m === 'video' || m === 'chat' || m === 'image') ? m : 'image';
  } catch { return 'image'; }
}
function saveMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* private browsing etc — non-fatal */ }
}

// ---------------------------------------------------------------- Mode switcher

function buildModeSwitcher() {
  const tabs = [
    { id: 'image', label: t('creator.mode.image') },
    { id: 'video', label: t('creator.mode.video'), pill: VIDEO_LIVE ? null : t('creator.mode.comingSoon') },
    { id: 'chat',  label: t('creator.mode.chat') },
  ];
  return `
    <div class="mode-switcher" id="mode-switcher" role="tablist">
      <span class="mode-tab-indicator" id="mode-tab-indicator" aria-hidden="true"></span>
      ${tabs.map(tb => `
        <button class="mode-tab${tb.id === currentMode ? ' active' : ''}" data-mode="${tb.id}" role="tab" aria-selected="${tb.id === currentMode}">
          <span>${tb.label}</span>${tb.pill ? `<span class="mode-tab-pill">${tb.pill}</span>` : ''}
        </button>`).join('')}
    </div>`;
}

// Moves the shared accent-fill indicator behind the active tab instead of
// toggling each tab's own background — gives the switcher one continuous
// element to slide (200ms) rather than an instant color swap per tab.
function positionModeIndicator() {
  const switcher = canvasEl?.querySelector('#mode-switcher');
  const indicator = canvasEl?.querySelector('#mode-tab-indicator');
  const activeTab = canvasEl?.querySelector('.mode-tab.active');
  if (!switcher || !indicator || !activeTab) return;
  indicator.style.width = `${activeTab.offsetWidth}px`;
  indicator.style.transform = `translateX(${activeTab.offsetLeft}px)`;
}

function bindModeSwitcher() {
  positionModeIndicator();
  canvasEl.querySelectorAll('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if (mode === currentMode) return;
      currentMode = mode;
      saveMode(mode);
      canvasEl.querySelectorAll('.mode-tab').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      positionModeIndicator();
      const metaLine = canvasEl.querySelector('#studio-meta-line');
      if (metaLine) metaLine.textContent = buildModeMetaLine();
      const heading = buildModeHeading();
      const titleEl = canvasEl.querySelector('#studio-heading-title');
      const subEl = canvasEl.querySelector('#studio-heading-sub');
      if (titleEl) titleEl.textContent = heading.title;
      if (subEl) subEl.textContent = heading.sub;
      renderModeWorkspace();
    });
  });

  if (!modeIndicatorResizeBound) {
    modeIndicatorResizeBound = true;
    window.addEventListener('resize', () => positionModeIndicator());
  }
}

function renderModeWorkspace() {
  const workspace = canvasEl?.querySelector('#mode-workspace');
  if (!workspace) return;
  stopCyclingPlaceholder();

  if (currentMode === 'image') {
    workspace.innerHTML = buildImageMode();
    bindImageModeEvents();
    renderImageResults();
  } else if (currentMode === 'video') {
    if (VIDEO_LIVE) {
      workspace.innerHTML = buildVideoMode();
      bindVideoModeEvents();
      startCyclingPlaceholder();
      applyPlanConstraints();
      refreshCredits().then(applyPlanConstraints);
    } else {
      workspace.innerHTML = buildVideoComingSoon();
      bindVideoComingSoonEvents();
    }
  } else if (currentMode === 'chat') {
    workspace.innerHTML = '<div class="mode-chat-wrap" id="mode-chat-wrap"></div>';
    const chatWrap = workspace.querySelector('#mode-chat-wrap');
    mountChat(chatWrap);
    // ChatPanel.js is shared with the standalone /chat route, which has its
    // own full-page treatment — added here instead of in that file so the
    // matching-panel look stays specific to Chat-as-a-mode.
    chatWrap.querySelector('.nm-chat-page')?.classList.add('nm-panel');
  }
}

// ---------------------------------------------------------------- Image mode

function imageCostLabel() {
  return imageCount > 1
    ? `${t('creator.generate')} ${imageCount} — ${imageCount} ${t('creator.cost.unit')}`
    : `${t('creator.generate')} — 1 ${t('creator.cost.unit').replace(/s$/, '')}`;
}

function imageCostHint() {
  const unit = t('creator.cost.unit').replace(/s$/, '');
  return imageCount > 1 ? `${imageCount} ${unit}s` : `1 ${unit}`;
}

function buildImageMode() {
  const activeStyle = IMAGE_STYLES.find(s => s.id === imageStyle) || IMAGE_STYLES[0];
  return `
    <div class="image-mode-wrap">
      <div class="image-mode-controls nm-panel">
        <div class="image-prompt-field">
          <div class="image-field-label-row">
            <label class="image-field-label">Your prompt</label>
            <span class="image-field-hint" id="image-cost-hint">${imageCostHint()}</span>
          </div>
          <textarea class="prompt-textarea" id="image-prompt-input" placeholder="Describe the image you want…" maxlength="${MAX_CHARS}">${imagePrompt}</textarea>
        </div>

        <div class="image-mode-divider"></div>

        <div class="field-inline">
          <label class="image-field-label">Style</label>
          <div class="custom-select" id="image-style-select">
            <button type="button" class="custom-select-trigger" aria-haspopup="listbox" aria-expanded="false">
              <span class="custom-select-value">${activeStyle.label}</span>
              ${icon('chevron-down', 14)}
            </button>
            <ul class="custom-select-menu" role="listbox" hidden>
              ${IMAGE_STYLES.map(s => `<li class="custom-select-option${s.id === imageStyle ? ' selected' : ''}" role="option" data-value="${s.id}" aria-selected="${s.id === imageStyle}">${s.label}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="image-mode-options">
          <div class="field-inline">
            <label class="image-field-label">Aspect</label>
            <div class="count-picker" id="aspect-picker">
              ${IMAGE_ASPECT_RATIOS.map(r => `<button class="count-btn count-btn--wide${r === imageAspect ? ' active' : ''}" data-aspect="${r}" type="button">${r}</button>`).join('')}
            </div>
          </div>
          <div class="field-inline">
            <label class="image-field-label">Images</label>
            <div class="count-picker" id="count-picker">
              ${[1, 2, 4].map(n => `<button class="count-btn${n === imageCount ? ' active' : ''}" data-count="${n}" type="button">${n}</button>`).join('')}
            </div>
          </div>
        </div>

        <div class="image-mode-divider"></div>

        <div class="image-mode-actions">
          <button class="nm-generate" id="btn-image-generate">
            ${icon('zap', 16)}${imageCostLabel()}
          </button>
          <a class="image-template-link" href="/templates" data-view="templates">Use a template →</a>
        </div>
      </div>

      <div class="image-results-area nm-panel" id="image-results-area"></div>
    </div>`;
}

function setImageButtonState(state) {
  const btn = canvasEl?.querySelector('#btn-image-generate');
  if (!btn) return;
  if (state === 'generating') {
    btn.disabled = true;
    btn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      Generating…`;
    ensureSpinKeyframes();
  } else {
    btn.disabled = false;
    btn.innerHTML = `${icon('zap', 16)}${imageCostLabel()}`;
  }
}

function renderImageResults() {
  const area = canvasEl?.querySelector('#image-results-area');
  if (!area) return;

  if (imageGenerating) {
    area.innerHTML = Array.from({ length: imageCount }).map(() =>
      '<div class="image-result-card image-result-skeleton nm-shimmer"></div>'
    ).join('');
    return;
  }

  if (!imageResults.length) {
    area.innerHTML = `
      <div class="image-results-empty">
        ${icon('image', 28)}
        <p class="image-results-empty-title">Your images will appear here</p>
        <p class="image-results-empty-caption">Or start from an idea:</p>
        <div class="image-empty-chips">
          ${IMAGE_PROMPT_SUGGESTIONS.map(s => `<button class="prompt-chip" data-fill-prompt="${s.replace(/"/g, '&quot;')}">${s}</button>`).join('')}
        </div>
      </div>`;
    bindEmptyChips();
    return;
  }

  area.innerHTML = imageResults.map((r, i) => `
    <div class="image-result-card">
      <img src="${r.url}" alt="${r.prompt.replace(/"/g, '&quot;')}" loading="lazy" />
      <div class="image-result-actions">
        <a href="${r.url}" download target="_blank" rel="noopener noreferrer" class="btn-icon" title="Download">${icon('download', 15)}</a>
        <button class="btn-icon" data-regen-index="${i}" title="Regenerate">${icon('refresh-cw', 15)}</button>
        <button class="btn-icon" data-copy-index="${i}" title="Copy prompt">${icon('copy', 15)}</button>
      </div>
      <p class="image-result-prompt">${r.prompt}</p>
    </div>`).join('');
  bindResultActions();
}

async function triggerImageGenerate() {
  const ta = canvasEl?.querySelector('#image-prompt-input');
  const prompt = ta?.value?.trim();
  if (!prompt || imageGenerating) return;
  imagePrompt = prompt;
  imageGenerating = true;
  setImageButtonState('generating');
  renderImageResults();

  const styleSuffix = IMAGE_STYLES.find(s => s.id === imageStyle)?.suffix || '';
  const finalPrompt = prompt + styleSuffix;

  try {
    const settled = await Promise.allSettled(
      Array.from({ length: imageCount }, () => generateImage(finalPrompt))
    );
    const succeeded = settled.filter(s => s.status === 'fulfilled').map(s => s.value);
    imageResults = [...succeeded.map(s => ({ url: s.imageUrl, prompt })), ...imageResults].slice(0, 12);

    if (succeeded.length) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type: 'success', title: 'Image ready!',
          message: succeeded.length < imageCount
            ? `${succeeded.length}/${imageCount} generated — the rest failed and were refunded`
            : `${succeeded.length} credit${succeeded.length > 1 ? 's' : ''} used`,
        },
      }));
    }
    if (!succeeded.length) {
      throw settled.find(s => s.status === 'rejected')?.reason;
    }
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || 'Something went wrong. Credits were refunded.' },
      }));
    }
  } finally {
    imageGenerating = false;
    setImageButtonState('idle');
    renderImageResults();
    refreshCredits();
  }
}

// A themed dropdown standing in for <select> — native selects can't be
// styled (browser-drawn option list), which is the whole point of this
// pass, so it's rebuilt as a trigger + option list instead.
function bindCustomSelect(root, onChange) {
  if (!root) return;
  const trigger = root.querySelector('.custom-select-trigger');
  const menu = root.querySelector('.custom-select-menu');
  const valueEl = root.querySelector('.custom-select-value');

  const close = () => { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); root.classList.remove('open'); };
  const open = () => { closeAllCustomSelects(); menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); root.classList.add('open'); };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu.hidden) open(); else close();
  });

  menu.querySelectorAll('.custom-select-option').forEach(opt => {
    opt.addEventListener('click', () => {
      menu.querySelectorAll('.custom-select-option').forEach(o => {
        o.classList.toggle('selected', o === opt);
        o.setAttribute('aria-selected', String(o === opt));
      });
      valueEl.textContent = opt.textContent;
      close();
      onChange(opt.dataset.value);
    });
  });

  root._closeCustomSelect = close;
}

function closeAllCustomSelects() {
  canvasEl?.querySelectorAll('.custom-select.open').forEach(root => root._closeCustomSelect?.());
}

function bindImageModeEvents() {
  const ta = canvasEl.querySelector('#image-prompt-input');
  ta?.addEventListener('input', () => { imagePrompt = ta.value; });

  bindCustomSelect(canvasEl.querySelector('#image-style-select'), (value) => { imageStyle = value; });

  if (!customSelectGlobalBound) {
    customSelectGlobalBound = true;
    document.addEventListener('click', () => closeAllCustomSelects());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllCustomSelects(); });
  }

  canvasEl.querySelectorAll('#count-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      imageCount = parseInt(btn.dataset.count, 10);
      canvasEl.querySelectorAll('#count-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
      setImageButtonState('idle');
      const hint = canvasEl.querySelector('#image-cost-hint');
      if (hint) hint.textContent = imageCostHint();
    });
  });

  canvasEl.querySelectorAll('#aspect-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      imageAspect = btn.dataset.aspect;
      canvasEl.querySelectorAll('#aspect-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  canvasEl.querySelector('#btn-image-generate')?.addEventListener('click', triggerImageGenerate);
}

function bindEmptyChips() {
  canvasEl.querySelectorAll('[data-fill-prompt]').forEach(chip => {
    chip.addEventListener('click', () => {
      const ta = canvasEl.querySelector('#image-prompt-input');
      if (!ta) return;
      ta.value = chip.dataset.fillPrompt;
      imagePrompt = ta.value;
      ta.focus();
    });
  });
}

function bindResultActions() {
  canvasEl.querySelectorAll('[data-copy-index]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const item = imageResults[parseInt(btn.dataset.copyIndex, 10)];
      if (!item) return;
      try {
        await navigator.clipboard.writeText(item.prompt);
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Prompt copied', message: 'Ready to paste.' },
        }));
      } catch {
        // Clipboard API can be blocked (permissions, insecure context) —
        // non-fatal, just skip the confirmation toast.
      }
    });
  });

  canvasEl.querySelectorAll('[data-regen-index]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (imageGenerating) return;
      const idx = parseInt(btn.dataset.regenIndex, 10);
      const item = imageResults[idx];
      if (!item) return;

      imageGenerating = true;
      renderImageResults();
      try {
        const { imageUrl } = await generateImage(item.prompt);
        imageResults = [{ url: imageUrl, prompt: item.prompt }, ...imageResults].slice(0, 12);
      } catch (err) {
        if (err?.needsAuth) {
          document.dispatchEvent(new CustomEvent('auth:open'));
        } else if (err?.status === 402) {
          showOutOfCreditsModal();
        } else {
          document.dispatchEvent(new CustomEvent('toast:show', {
            detail: { type: 'error', title: 'Regenerate failed', message: err?.error || 'Something went wrong.' },
          }));
        }
      } finally {
        imageGenerating = false;
        renderImageResults();
        refreshCredits();
      }
    });
  });
}

// ---------------------------------------------------------------- Video mode (coming soon)

function buildVideoComingSoon() {
  return `
    <div class="video-coming-soon nm-panel">
      <div class="video-coming-soon-inner">
        <span class="video-coming-soon-eyebrow">Coming soon</span>
        <h3>Video generation, almost ready.</h3>
        <p>We're finishing up the video pipeline — leave your email and we'll let you know the moment it's live.</p>
        <form class="video-notify-form" id="video-notify-form">
          <input class="input" type="email" id="video-notify-email" placeholder="you@example.com" required />
          <button class="btn btn-primary" type="submit">Notify me</button>
        </form>
        <div class="video-sample-row">
          ${VIDEO_SAMPLE_CLIPS.map(src => `
            <div class="video-sample-card">
              <span class="video-sample-tag">Sample</span>
              <video src="${src}" muted loop playsinline autoplay preload="none" disablepictureinpicture disableremoteplayback></video>
            </div>`).join('')}
        </div>
        <p class="video-sample-caption">Sample clips — not generated by Yieno AI.</p>
      </div>
    </div>`;
}

function bindVideoComingSoonEvents() {
  const form = canvasEl.querySelector('#video-notify-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = canvasEl.querySelector('#video-notify-email')?.value?.trim();
    if (!email) return;
    const btn = form.querySelector('button');
    btn.disabled = true;
    try {
      await notifyVideoWaitlist(email);
      form.innerHTML = '<p class="video-notify-done">You\'re on the list — we\'ll email you.</p>';
    } catch (err) {
      btn.disabled = false;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Could not join waitlist', message: err?.error || 'Try again shortly.' },
      }));
    }
  });
}

// ---------------------------------------------------------------- Video mode (live studio — unchanged logic)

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

function buildVideoMode() {
  return `
    <div class="creator-panels" id="creator-panels">
      ${buildLeftPanel()}
      ${buildRightPanel()}
    </div>
    ${buildProgressPanel()}`;
}

function updateCharCount() {
  const ta      = canvasEl?.querySelector('#prompt-input');
  const counter = canvasEl?.querySelector('#char-count');
  if (!ta || !counter) return;
  charCount = ta.value.length;
  counter.textContent = `${charCount} / ${MAX_CHARS}`;

  if (charCount > MAX_CHARS * 0.75) {
    counter.style.color = 'var(--red)';
  } else if (charCount > MAX_CHARS * 0.5) {
    counter.style.color = 'var(--amber)';
  } else {
    counter.style.color = charCount > 0 ? 'var(--accent)' : '';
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
          triggerVideoGenerate();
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
    ensureSpinKeyframes();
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

async function triggerVideoGenerate() {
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
    console.error('[Yieno AI] Video generation error:', err);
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

function bindVideoModeEvents() {
  if (!canvasEl) return;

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

  bindMic();

  canvasEl.querySelector('#btn-clear')?.addEventListener('click', () => {
    const ta2 = canvasEl.querySelector('#prompt-input');
    if (ta2) { ta2.value = ''; updateCharCount(); }
    const progressPanel = canvasEl.querySelector('#generation-progress-panel');
    if (progressPanel) progressPanel.style.display = 'none';
    generating = false;
    setGenerateButtonState('idle');
  });

  canvasEl.querySelector('#btn-attach')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Attach Reference', message: 'Drag & drop support coming in v2' },
    }));
  });

  canvasEl.querySelector('#btn-generate')?.addEventListener('click', triggerVideoGenerate);

  canvasEl.querySelectorAll('.aspect-card').forEach(card => {
    card.addEventListener('click', () => {
      currentRatio = card.dataset.ratio;
      canvasEl.querySelectorAll('.aspect-card').forEach(c => c.classList.toggle('active', c === card));
    });
  });

  const slider = canvasEl.querySelector('#dur-slider');
  const durVal  = canvasEl.querySelector('#dur-value');
  slider?.addEventListener('input', () => {
    currentDuration = parseInt(slider.value, 10);
    if (durVal) durVal.textContent = `${currentDuration}s`;
    updateCreditEstimate();
  });

  canvasEl.querySelector('#preset-select')?.addEventListener('change', (e) => {
    currentPreset = e.target.value;
  });

  canvasEl.querySelector('#smart-seam-toggle')?.addEventListener('change', (e) => {
    smartSeam = e.target.checked;
    const row = canvasEl.querySelector('.smart-seam-row');
    if (row) row.style.boxShadow = smartSeam ? '0 0 0 1px var(--accent-glow)' : '';
  });

  canvasEl.querySelector('#upsell-view-plans')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'pricing' }));
  });
}

// ---------------------------------------------------------------- Page shell

// A compact single line ("Model · Speed · Output") instead of the three
// bordered stat cards this used to render — real per-mode numbers, just
// given the visual weight of a caption rather than a hero element.
function buildModeMetaLine() {
  return (MODE_SIGNALS[currentMode] || MODE_SIGNALS.image).map(sig => `${sig.label}: ${sig.value}`).join('  ·  ');
}

const MODE_COPY_KEYS = {
  image: { title: 'creator.mode.image.title', sub: 'creator.mode.image.sub' },
  video: { title: 'creator.mode.video.title', sub: 'creator.mode.video.sub' },
  chat:  { title: 'creator.mode.chat.title',  sub: 'creator.mode.chat.sub' },
};
function buildModeHeading() {
  const keys = MODE_COPY_KEYS[currentMode] || MODE_COPY_KEYS.image;
  return { title: t(keys.title), sub: t(keys.sub) };
}

function buildPage() {
  const heading = buildModeHeading();
  return `
    <div class="creator-wrap view-enter">
      <div class="studio-header">
        <div class="studio-header-text">
          <span class="section-eyebrow">${t('creator.eyebrow')}</span>
          <h1 id="studio-heading-title">${heading.title}</h1>
          <p id="studio-heading-sub">${heading.sub}</p>
        </div>
        <button class="studio-header-back" id="btn-back-discovery" type="button">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          ${t('creator.back')}
        </button>
      </div>
      <p class="studio-meta-line" id="studio-meta-line">${buildModeMetaLine()}</p>

      ${buildModeSwitcher()}

      <div id="mode-workspace"></div>
    </div>`;
}

/**
 * Mount the Creator Studio into the given container.
 * @param {HTMLElement} container
 * @param {{ preset?: string, initialPrompt?: string, tool?: string }} options
 */
export function mountCreatorCanvas(container, options = {}) {
  canvasEl = container;
  currentMode = loadMode();

  // Coming in with explicit intent overrides the remembered mode.
  if (options.tool === 'video' && VIDEO_LIVE) {
    currentMode = 'video';
  } else if (options.initialPrompt) {
    // 'character'/'audio' tools have no dedicated mode yet — Image is the
    // one fully-working generative mode, so that's where a carried-over
    // prompt lands rather than a dead end.
    currentMode = 'image';
  }

  container.innerHTML = buildPage();
  bindModeSwitcher();

  if (options.initialPrompt) {
    if (currentMode === 'image') {
      imagePrompt = options.initialPrompt;
    }
  } else if (options.preset && currentMode === 'video') {
    const match = PRESETS.find(p => p.toLowerCase().includes(options.preset.toLowerCase().split(' ')[0]));
    if (match) currentPreset = match;
  }

  renderModeWorkspace();

  if (currentMode === 'image' && options.initialPrompt) {
    const ta = container.querySelector('#image-prompt-input');
    if (ta) { ta.value = options.initialPrompt; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  } else if (currentMode === 'video' && VIDEO_LIVE && options.preset) {
    const ta = container.querySelector('#prompt-input');
    if (ta) {
      ta.value = `${options.preset} — `;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      updateCharCount();
    }
  }

  canvasEl.querySelector('#btn-back-discovery')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'discovery' }));
  });

  animate(container.querySelectorAll('.studio-header, .mode-switcher'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
