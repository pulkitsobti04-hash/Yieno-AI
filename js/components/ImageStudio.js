/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/ImageStudio.js — the /image page: composer (prompt, style,
// aspect, count, Generate) + result area. Cloudflare Workers AI (Flux
// Schnell) backed via /api/image, real generation, no polling. Split out of
// the old tabbed /create page — Image is a real, standalone destination now,
// not one mode among several sharing a page.
import { animate } from '../motion.js';
import { generateImage } from '../services/novaApi.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { icon } from '../services/icons.js';
import { TEMPLATES } from '../data/templates.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';

// A small, hand-picked spread across categories (same picks as the landing
// page's hero/showcase — see DiscoveryFeed.js) so a new user can generate
// in seconds without leaving the composer. Real Cloudflare-rendered
// previews, never stock photography.
const FEATURED_TEMPLATE_IDS = [
  'product-sneaker-studio', 'portrait-cinematic-closeup', 'social-flatlay',
  'art-cyberpunk-city', 'food-burger-closeup', 'fashion-editorial-pose',
];
const FEATURED_TEMPLATES = FEATURED_TEMPLATE_IDS
  .map(id => TEMPLATES.find(t => t.id === id))
  .filter(Boolean);

const MAX_CHARS = 2000;

// Style presets are prompt-engineering, not a model parameter — Cloudflare's
// flux-1-schnell only accepts { prompt, steps }, confirmed against its own
// docs (see api/_lib/cloudflare.js). A fake "aspect ratio" dropdown the model
// can't actually honor isn't something this app does anywhere else, so
// there isn't one here either — only options that actually do something.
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
const IMAGE_ASPECT_RATIOS = ['1:1', '4:5', '16:9'];

let pageEl           = null;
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
let customSelectGlobalBound = false;

function imageCostLabel() {
  return imageCount > 1
    ? `Generate ${imageCount} — ${imageCount} credits`
    : `Generate — 1 credit`;
}

function imageCostHint() {
  return imageCount > 1 ? `${imageCount} credits` : '1 credit';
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
            <span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)}${imageCostLabel()}
          </button>
          <a class="image-template-link" href="/templates" data-view="templates">Use a template →</a>
        </div>
      </div>

      <div class="image-results-area nm-panel" id="image-results-area"></div>
    </div>
    <div class="nm-hero-templates" style="max-width:none;margin-top:16px">
      <span class="nm-hero-templates-label">Or start from a template:</span>
      <div class="nm-hero-templates-row">
        ${FEATURED_TEMPLATES.map(t => `
          <button class="nm-hero-tpl-chip" type="button" data-featured-tpl="${t.id}" title="${t.title}">
            <img src="${t.preview}" alt="" loading="lazy" />
            <span>${t.title}</span>
          </button>`).join('')}
        <a class="nm-hero-tpl-more" href="/templates" data-view="templates">Browse all ${icon('arrow-right', 12)}</a>
      </div>
    </div>`;
}

function bindFeaturedTemplatesStrip() {
  pageEl.querySelectorAll('[data-featured-tpl]').forEach(chip => {
    chip.addEventListener('click', () => {
      const tmpl = FEATURED_TEMPLATES.find(t => t.id === chip.dataset.featuredTpl);
      const ta = pageEl.querySelector('#image-prompt-input');
      if (!tmpl || !ta) return;
      ta.value = tmpl.prompt;
      imagePrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });
  pageEl.querySelector('.nm-hero-tpl-more')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'templates' }));
  });
}

function setImageButtonState(state) {
  const btn = pageEl?.querySelector('#btn-image-generate');
  if (!btn) return;
  if (state === 'generating') {
    btn.disabled = true;
    btn.classList.add('is-charging');
    btn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      Generating…`;
    btn.insertAdjacentHTML('afterbegin', '<span class="nm-surge" aria-hidden="true"></span>');
    ensureSpinKeyframes();
  } else {
    btn.disabled = false;
    btn.classList.remove('is-charging');
    btn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)}${imageCostLabel()}`;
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

function renderImageResults() {
  const area = pageEl?.querySelector('#image-results-area');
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
        <a href="${r.url}" download target="_blank" rel="noopener noreferrer" class="btn-icon" title="Download" aria-label="Download">${icon('download', 15)}</a>
        <button class="btn-icon" data-regen-index="${i}" title="Regenerate" aria-label="Regenerate">${icon('refresh-cw', 15)}</button>
        <button class="btn-icon" data-copy-index="${i}" title="Copy prompt" aria-label="Copy prompt">${icon('copy', 15)}</button>
      </div>
      <p class="image-result-prompt">${r.prompt}</p>
    </div>`).join('');
  bindResultActions();
}

async function triggerImageGenerate() {
  const ta = pageEl?.querySelector('#image-prompt-input');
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
  pageEl?.querySelectorAll('.custom-select.open').forEach(root => root._closeCustomSelect?.());
}

function bindImageModeEvents() {
  const ta = pageEl.querySelector('#image-prompt-input');
  ta?.addEventListener('input', () => { imagePrompt = ta.value; });

  bindCustomSelect(pageEl.querySelector('#image-style-select'), (value) => { imageStyle = value; });

  if (!customSelectGlobalBound) {
    customSelectGlobalBound = true;
    document.addEventListener('click', () => closeAllCustomSelects());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllCustomSelects(); });
  }

  pageEl.querySelectorAll('#count-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      imageCount = parseInt(btn.dataset.count, 10);
      pageEl.querySelectorAll('#count-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
      setImageButtonState('idle');
      const hint = pageEl.querySelector('#image-cost-hint');
      if (hint) hint.textContent = imageCostHint();
    });
  });

  pageEl.querySelectorAll('#aspect-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      imageAspect = btn.dataset.aspect;
      pageEl.querySelectorAll('#aspect-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  pageEl.querySelector('#btn-image-generate')?.addEventListener('click', triggerImageGenerate);
  bindFeaturedTemplatesStrip();
}

function bindEmptyChips() {
  pageEl.querySelectorAll('[data-fill-prompt]').forEach(chip => {
    chip.addEventListener('click', () => {
      const ta = pageEl.querySelector('#image-prompt-input');
      if (!ta) return;
      ta.value = chip.dataset.fillPrompt;
      imagePrompt = ta.value;
      ta.focus();
    });
  });
}

function bindResultActions() {
  pageEl.querySelectorAll('[data-copy-index]').forEach(btn => {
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

  pageEl.querySelectorAll('[data-regen-index]').forEach(btn => {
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

/**
 * Mount the /image page into the given container.
 * @param {HTMLElement} container
 * @param {{ initialPrompt?: string }} options
 */
export function mountImageStudio(container, options = {}) {
  pageEl = container;

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Image',
    title: 'Create an image.',
    sub: 'Describe it, pick a style, and generate.',
    metaLine: 'Fast AI image generation  ·  Speed: ~3s per image  ·  Output: PNG · instant download',
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'image');

  const workspace = container.querySelector('#mode-workspace');
  workspace.innerHTML = buildImageMode();
  bindImageModeEvents();

  if (options.initialPrompt) {
    imagePrompt = options.initialPrompt;
    const ta = container.querySelector('#image-prompt-input');
    if (ta) { ta.value = options.initialPrompt; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }

  renderImageResults();

  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
