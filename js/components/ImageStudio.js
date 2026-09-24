/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/ImageStudio.js — the /image page: composer (prompt, style,
// aspect, count, Generate) + result area. Backed by /api/image server-side —
// this file has no provider-specific logic, so switching AI providers never
// requires a change here.
import { animate } from '../motion.js';
import { generateImage, getImageQualityPricing, isRefinableImageUrl } from '../services/novaApi.js';
import { getAccount, refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { icon } from '../services/icons.js';
import { synthesisHudHTML, startSynthesisTimer, stopSynthesisTimer } from '../services/synthesisHud.js';
import { TEMPLATES } from '../data/templates.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';

// A small, hand-picked spread across categories (same picks as the landing
// page's hero/showcase — see DiscoveryFeed.js) so a new user can generate
// in seconds without leaving the composer.
const FEATURED_TEMPLATE_IDS = [
  'product-sneaker-studio', 'portrait-cinematic-closeup', 'social-flatlay',
  'art-cyberpunk-city', 'food-burger-closeup', 'fashion-editorial-pose',
];
const FEATURED_TEMPLATES = FEATURED_TEMPLATE_IDS
  .map(id => TEMPLATES.find(t => t.id === id))
  .filter(Boolean);

const MAX_CHARS = 2000;

// Style presets are prompt-engineering suffixes, not provider-specific.
const IMAGE_STYLES = [
  { id: '',          label: 'No style',   suffix: '' },
  { id: 'photo',     label: 'Photo',      suffix: ', photorealistic, DSLR photo, sharp focus', thumb: '/template-previews/portrait-golden-hour.jpg' },
  { id: 'art',       label: 'Art',        suffix: ', digital painting, concept art, detailed brushwork', thumb: '/template-previews/art-watercolor-landscape.jpg' },
  { id: '3d',        label: '3D',         suffix: ', 3D render, octane render, studio lighting', thumb: '/template-previews/3d-product-pedestal.jpg' },
  { id: 'anime',     label: 'Anime',      suffix: ', anime style, cel shaded, vibrant', thumb: '/template-previews/art-anime-character.jpg' },
  { id: 'product',   label: 'Product',    suffix: ', studio product photography, softbox lighting, white background', thumb: '/template-previews/product-sneaker-studio.jpg' },
  { id: 'cinematic', label: 'Cinematic',  suffix: ', cinematic lighting, film still, dramatic composition', thumb: '/template-previews/cinematic-city-dusk.jpg' },
];
const IMAGE_PROMPT_SUGGESTIONS = [
  { tag: 'Product', icon: 'package', text: 'Cinematic product shot of a sneaker floating in mist, neon studio rim light' },
  { tag: 'Cyberpunk', icon: 'zap', text: 'Cyberpunk city street at night, neon reflections in rain, cinematic composition' },
  { tag: 'Architecture', icon: 'home', text: 'Cozy cabin interior with fireplace, warm ambient glow, snow falling outside' },
  { tag: 'Portrait', icon: 'user', text: 'Studio portrait, dramatic rim lighting, shallow depth of field, 85mm lens' },
  { tag: 'Branding', icon: 'feather', text: 'Minimalist logo mark, single color, clean geometric lines, premium vector feel' },
  { tag: 'Art', icon: 'image', text: 'Watercolor painting of rolling hills at golden hour, soft pastel tones and texture' },
  { tag: 'Culinary', icon: 'coffee', text: 'Gourmet artisan burger close-up, melting cheese, dramatic side lighting' },
  { tag: 'Anime', icon: 'sparkles', text: 'Anime character portrait, cel-shaded, expressive eyes, vibrant background' },
  { tag: 'Aesthetic', icon: 'layout', text: 'Flat lay of coffee cup and leather notebook on a white marble desk' },
  { tag: 'Luxury', icon: 'watch', text: 'Luxury chronograph watch macro shot, dark moody background, sapphire reflection' },
];
// Explicit quality-tier selector so a user consciously picks their pricing
// tier before generating — never silently defaults to a premium model. `id`
// must match a key in api/image.js's QUALITY_TIERS. `label` deliberately
// shows the real model brand name now (explicit product decision) — the
// underlying provider (fal.ai) and raw endpoint strings still never appear
// here, only the brand name. `fallbackCost` is only shown until the real,
// server-configured price loads (see getImageQualityPricing() in
// novaApi.js) — imageTierCost() below always prefers the fetched real
// number once available, so a stale/wrong guess here can never be what a
// user is actually charged.
const QUALITY_TIERS = [
  { id: 'standard', label: 'Nano Banana 2',  fallbackCost: 1 },
  { id: 'premium',  label: 'Nano Banana Pro', fallbackCost: 4 },
  { id: 'sharp',    label: 'GPT Image 2',    fallbackCost: 6 },
  { id: 'creative', label: 'Grok Imagine',   fallbackCost: 1 },
  { id: 'studio',   label: 'FLUX.2 Pro',     fallbackCost: 1 },
];

const IMAGE_ASPECT_RATIOS = [
  { id: '1:1',  label: '1:1',  name: 'Square',         platform: 'Post / Feed',  suffix: ', 1:1 square ratio, centered composition' },
  { id: '9:16', label: '9:16', name: 'Stories & Reels', platform: 'Reels / Shorts', suffix: ', vertical portrait orientation, 9:16 aspect ratio, full height composition' },
  { id: '16:9', label: '16:9', name: 'Landscape',      platform: 'YouTube / Web', suffix: ', wide landscape orientation, 16:9 aspect ratio, widescreen cinematic shot' },
  { id: '4:5',  label: '4:5',  name: 'Portrait',       platform: 'Instagram',     suffix: ', 4:5 vertical portrait composition, instagram feed framed' },
  { id: '3:4',  label: '3:4',  name: 'Vertical',       platform: 'Pinterest',     suffix: ', 3:4 portrait orientation, aesthetic vertical framing' },
  { id: '21:9', label: '21:9', name: 'Cinematic',      platform: 'Ultrawide',     suffix: ', 21:9 ultra-widescreen cinematic panoramic ratio, anamorphic lens shot' },
];

// A different, wider spread than the "start from a template" chip row above
// (FEATURED_TEMPLATES) — this is a pure showcase strip, not another set of
// quick-fill shortcuts, so it deliberately doesn't reuse the same six.
const EXAMPLE_STRIP_IDS = [
  'art-cyberpunk-city', 'product-perfume-bottle', 'portrait-studio-headshot', 'interior-cozy-cafe',
  'food-dessert-plating', 'fashion-streetwear', 'logo-emblem-badge', 'social-story-bg',
];
const EXAMPLE_STRIP = EXAMPLE_STRIP_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

let pageEl           = null;
let imagePrompt      = '';
let imageStyle       = '';
let imageCount       = 1;
let imageAspect      = '1:1';
let imageQuality     = 'standard';
let imageQualityPricing = null; // real server-fetched { standard, premium, sharp, creative } once loaded
let imageGenerating  = false;
let imageResults     = []; // [{ url, prompt }]
let customSelectGlobalBound = false;

// Real cost for one image at the given tier — prefers the server-fetched
// price (see getImageQualityPricing()) and only falls back to the
// hand-written QUALITY_TIERS estimate before that fetch resolves.
function imageTierCost(tierId) {
  const real = imageQualityPricing?.[tierId];
  if (typeof real === 'number') return real;
  return QUALITY_TIERS.find(t => t.id === tierId)?.fallbackCost ?? 1;
}

function imageCostLabel() {
  const total = imageTierCost(imageQuality) * imageCount;
  return imageCount > 1
    ? ` Generate ${imageCount} — ${total} credits`
    : ` Generate — ${total} credit${total > 1 ? 's' : ''}`;
}

function imageCostHint() {
  const total = imageTierCost(imageQuality) * imageCount;
  return `${total} credit${total > 1 ? 's' : ''}`;
}

const STYLE_MODIFIERS = [
  { label: '📸 8K Photoreal', snippet: ', 8k resolution, ultra-detailed, photorealistic, cinematic lighting, sharp focus' },
  { label: '🎬 Cinematic 35mm', snippet: ', shot on 35mm film, anamorphic lens, shallow depth of field, color graded' },
  { label: '🌆 Cyberpunk', snippet: ', futuristic cyberpunk aesthetics, neon glow, reflective surfaces, atmospheric fog' },
  { label: '✨ Studio Portrait', snippet: ', professional studio portrait, 85mm portrait lens, soft rim lighting, natural skin texture' },
  { label: '👟 Product Hero', snippet: ', commercial studio product photography, clean backdrop, sharp reflections, high contrast' },
  { label: '🎨 Anime Cel', snippet: ', anime key visual style, cel-shaded, expressive character design, dynamic lighting' },
  { label: '💎 3D Octane', snippet: ', 3D octane render, raytracing reflections, subsurface scattering, dramatic studio lighting' },
];

function buildImageMode() {
  const activeStyle = IMAGE_STYLES.find(s => s.id === imageStyle) || IMAGE_STYLES[0];
  return `
    <div class="image-mode-wrap">
      <div class="image-mode-controls nm-panel">
        <div class="image-prompt-field">
          <div class="image-field-label-row">
            <div class="image-field-label-left" style="display: flex; align-items: center; gap: 8px;">
              <label class="image-field-label">Your prompt</label>
              <button type="button" class="btn-prompt-magic" id="btn-surprise-prompt" title="Randomize a creative prompt">
                ${icon('sparkles', 12)} Surprise me
              </button>
            </div>
            <div class="image-field-label-right" style="display: flex; align-items: center; gap: 8px;">
              <span class="image-keyboard-badge" title="Press Ctrl+Enter or Cmd+Enter to generate">⌘/Ctrl + ↵</span>
              <span class="image-field-hint" id="image-cost-hint">${imageCostHint()}</span>
            </div>
          </div>
          <textarea class="prompt-textarea" id="image-prompt-input" placeholder="Describe the image you want… (Press Ctrl+Enter to generate)" maxlength="${MAX_CHARS}">${imagePrompt}</textarea>
          
          <!-- Quick Aesthetic Modifiers Rail -->
          <div class="prompt-modifier-rail">
            ${STYLE_MODIFIERS.map(m => `
              <button type="button" class="prompt-modifier-chip" data-append-modifier="${m.snippet.replace(/"/g, '&quot;')}">
                ${m.label}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="image-mode-divider"></div>

        <div class="image-style-thumbs" id="image-style-thumbs" role="radiogroup" aria-label="Style">
          ${IMAGE_STYLES.map(s => `
            <button class="image-style-thumb${s.id === imageStyle ? ' active' : ''}" type="button" data-style="${s.id}" role="radio" aria-checked="${s.id === imageStyle}">
              ${s.thumb ? `<img src="${s.thumb}" alt="" loading="lazy">` : `<span class="image-style-thumb-blank">${icon('wand', 15)}</span>`}
              <em>${s.label}</em>
            </button>`).join('')}
        </div>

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

        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Aspect Ratio</label>
            <span class="image-field-hint">Optimized for social platforms</span>
          </div>
          <div class="aspect-picker-grid" id="aspect-picker" role="radiogroup" aria-label="Aspect ratio">
            ${IMAGE_ASPECT_RATIOS.map(r => `
              <button class="aspect-chip${r.id === imageAspect ? ' active' : ''}" data-aspect="${r.id}" type="button" role="radio" aria-checked="${r.id === imageAspect}">
                <div class="aspect-chip-box aspect-box--${r.id.replace(':', '-')}"></div>
                <span class="aspect-chip-ratio">${r.label}</span>
                <span class="aspect-chip-sub">${r.platform}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Quality</label>
            <span class="image-field-hint">Pick a tier before generating</span>
          </div>
          <div class="aspect-picker-grid" id="quality-picker" role="radiogroup" aria-label="Quality tier">
            ${QUALITY_TIERS.map(t => `
              <button class="aspect-chip${t.id === imageQuality ? ' active' : ''}" data-quality="${t.id}" type="button" role="radio" aria-checked="${t.id === imageQuality}">
                <span class="aspect-chip-ratio">${t.label}</span>
                <span class="aspect-chip-sub" data-quality-cost="${t.id}">${imageTierCost(t.id)} credit${imageTierCost(t.id) > 1 ? 's' : ''}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Number of Images</label>
            <span class="image-field-hint" id="image-batch-hint">${imageCount} render${imageCount > 1 ? 's' : ''}</span>
          </div>
          <div class="count-picker count-picker--full" id="count-picker">
            ${[1, 2, 4].map(n => `<button class="count-btn count-btn--wide${n === imageCount ? ' active' : ''}" data-count="${n}" type="button">${n} Image${n > 1 ? 's' : ''}</button>`).join('')}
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
    <div class="studio-inspiration-section">
      <div class="studio-inspiration-header">
        <div>
          <span class="studio-inspiration-eyebrow">CREATIVE INSPIRATION</span>
          <h2 class="studio-inspiration-title">Starter Templates & Visual Prompts</h2>
        </div>
        <a class="studio-browse-all-link" href="/templates" data-view="templates">
          Explore all templates ${icon('arrow-right', 13)}
        </a>
      </div>

      <!-- Quick Template Rail -->
      <div class="studio-template-rail">
        ${FEATURED_TEMPLATES.map(t => `
          <button class="studio-template-card" type="button" data-featured-tpl="${t.id}" title="${t.title}">
            <div class="studio-template-thumb">
              <img src="${t.preview}" alt="${t.title}" loading="lazy" />
              <span class="studio-template-tag">${t.category}</span>
            </div>
            <div class="studio-template-info">
              <span class="studio-template-name">${t.title}</span>
              <span class="studio-template-action">${icon('plus', 12)} Use prompt</span>
            </div>
          </button>
        `).join('')}
      </div>

      <!-- Curated Prompt Cards Grid -->
      <div class="studio-prompt-grid-wrap">
        <div class="studio-prompt-grid-header">
          <span class="studio-prompt-grid-label">${icon('sparkles', 13)} Quick prompt starters (click to insert)</span>
        </div>
        <div class="studio-prompt-cards-grid">
          ${IMAGE_PROMPT_SUGGESTIONS.map(s => `
            <button class="studio-prompt-card" type="button" data-fill-prompt="${s.text.replace(/"/g, '&quot;')}">
              <div class="studio-prompt-card-top">
                <span class="studio-prompt-card-badge">${icon(s.icon || 'sparkles', 12)} ${s.tag}</span>
                <span class="studio-prompt-card-arrow">${icon('arrow-up-right', 13)}</span>
              </div>
              <p class="studio-prompt-card-text">&ldquo;${s.text}&rdquo;</p>
            </button>
          `).join('')}
        </div>
      </div>
    </div>

    <section class="image-examples-strip">
      <div class="studio-inspiration-header" style="margin-bottom:16px">
        <div>
          <span class="studio-inspiration-eyebrow">COMMUNITY SPOTLIGHT</span>
          <h2 class="studio-inspiration-title">What creators are generating</h2>
        </div>
      </div>
      <div class="nm-img-examples-grid">
        ${EXAMPLE_STRIP.map(t => `
          <button class="nm-img-example-tile" type="button" data-example-tile="${t.id}" aria-label="${t.title} — use this prompt">
            <img src="${t.preview}" alt="${t.title}" loading="lazy">
            <span class="nm-img-example-overlay"><em>${t.prompt}</em></span>
          </button>`).join('')}
      </div>
    </section>`;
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

const DASHBOARD_STARTERS = [
  { id: '1', title: 'Cyberpunk Cyberware', tag: 'Sci-Fi', prompt: 'Cyberpunk cyberware character portrait, neon glow, reflective chrome, 8k', img: '/template-previews/art-cyberpunk-city.jpg' },
  { id: '2', title: 'Studio Product Shot', tag: 'E-Commerce', prompt: 'Matte black luxury sneaker floating on pedestal, studio rim lighting, 4k', img: '/template-previews/product-sneaker-studio.jpg' },
  { id: '3', title: 'Cinematic Drone Pan', tag: 'Cinematic', prompt: 'Cinematic mountain landscape at golden hour, misty valley, 35mm film', img: '/template-previews/cinematic-city-dusk.jpg' },
];

// Synthesis loading HUD (radar spinner + elapsed timer + step pills) now
// lives in ../services/synthesisHud.js, shared with LiveImageToolPage.js —
// see that module for the timer/stepper logic previously duplicated here.

function renderImageResults(errorState = null) {
  const area = pageEl?.querySelector('#image-results-area');
  if (!area) return;

  if (imageGenerating) {
    area.innerHTML = synthesisHudHTML();
    return;
  }

  if (errorState) {
    area.innerHTML = `
      <div class="nm-error-recovery-box">
        <h4>Synthesis Interrupted</h4>
        <p>${errorState.message || 'The network connection was momentarily interrupted. Your credits were not deducted.'}</p>
        <button class="nm-retry-btn" type="button" id="btn-image-retry">
          ${icon('zap', 13)} Retry Generation
        </button>
      </div>`;
    area.querySelector('#btn-image-retry')?.addEventListener('click', triggerImageGenerate);
    return;
  }

  if (!imageResults.length) {
    area.innerHTML = `
      <div class="nm-empty-dashboard-wrap">
        <h3 class="nm-empty-dashboard-title">No creations yet</h3>
        <p class="nm-empty-dashboard-sub">Select a community preset below to run your first render instantly:</p>
        <div class="nm-starter-presets-grid">
          ${DASHBOARD_STARTERS.map(preset => `
            <div class="nm-starter-preset-card" data-starter-prompt="${preset.prompt.replace(/"/g, '&quot;')}">
              <img class="nm-starter-preset-thumb" src="${preset.img}" alt="${preset.title}" loading="lazy" />
              <div class="nm-starter-preset-info">
                <span class="nm-starter-preset-tag">${preset.tag}</span>
                <span class="nm-starter-preset-name">${preset.title}</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;

    area.querySelectorAll('.nm-starter-preset-card').forEach(card => {
      card.addEventListener('click', () => {
        const p = card.dataset.starterPrompt;
        const ta = pageEl?.querySelector('#image-prompt-input');
        if (ta && p) {
          ta.value = p;
          imagePrompt = p;
          triggerImageGenerate();
        }
      });
    });
    return;
  }

  area.innerHTML = imageResults.map((r, i) => {
    const itemAspect = r.aspect || '1:1';
    const ratioCss = itemAspect.replace(':', ' / ');
    return `
      <div class="image-result-card image-result--${itemAspect.replace(':', '-')}" style="--item-aspect: ${ratioCss};">
        <div class="image-result-media-wrap" style="aspect-ratio: ${ratioCss};">
          <img src="${r.url}" alt="${r.prompt.replace(/"/g, '&quot;')}" loading="lazy" style="aspect-ratio: ${ratioCss};" />
          <div class="image-result-badge">${itemAspect}</div>
        </div>
        <div class="image-result-actions">
          <a href="${r.url}" download="yieno-${itemAspect.replace(':', '-')}-${Date.now()}.png" target="_blank" rel="noopener noreferrer" class="btn-icon" title="Download" aria-label="Download">${icon('download', 15)}</a>
          <button class="btn-icon" data-regen-index="${i}" title="Regenerate" aria-label="Regenerate">${icon('refresh-cw', 15)}</button>
          <button class="btn-icon" data-copy-index="${i}" title="Copy prompt" aria-label="Copy prompt">${icon('copy', 15)}</button>
          ${isRefinableImageUrl(r.url) ? `<button class="btn-icon image-refine-btn" data-refine-index="${i}" title="Refine this image — describe a change and edit it" aria-label="Refine this image">${icon('edit-3', 15)}<span>Refine</span></button>` : ''}
        </div>
        <p class="image-result-prompt">${r.prompt}</p>
      </div>`;
  }).join('');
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
  startSynthesisTimer(pageEl, () => imageGenerating, () => {
    imageGenerating = false;
    setImageButtonState('idle');
    renderImageResults();
  });

  const styleSuffix = IMAGE_STYLES.find(s => s.id === imageStyle)?.suffix || '';
  const aspectSuffix = IMAGE_ASPECT_RATIOS.find(r => r.id === imageAspect)?.suffix || '';
  const finalPrompt = prompt + styleSuffix + aspectSuffix;
  const currentAspect = imageAspect;

  const results = [];
  try {
    for (let i = 0; i < imageCount; i++) {
      try {
        const res = await generateImage(finalPrompt, { aspectRatio: currentAspect, style: imageStyle, quality: imageQuality });
        if (res && res.imageUrl) {
          results.push({ url: res.imageUrl, prompt, aspect: currentAspect });
        }
      } catch (genErr) {
        console.error(`Generation attempt ${i + 1} error:`, genErr);
        if (genErr?.needsAuth || genErr?.status === 402) {
          throw genErr; // propagate immediately
        }
      }
    }

    if (results.length > 0) {
      imageResults = [...results, ...imageResults].slice(0, 24);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type: 'success',
          title: results.length === 1 ? 'Image ready!' : `${results.length} images ready!`,
          message: results.length < imageCount
            ? `${results.length}/${imageCount} generated (${currentAspect}) — remaining refunded`
            : `${results.length} credit${results.length > 1 ? 's' : ''} used (${currentAspect})`,
        },
      }));
    } else {
      throw new Error('Image generation failed. Credits were refunded.');
    }
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || err?.message || 'Something went wrong. Credits were refunded.' },
      }));
      renderImageResults({ message: err?.error || err?.message || 'Generation timed out. Please try again.' });
      return;
    }
  } finally {
    imageGenerating = false;
    stopSynthesisTimer();
    setImageButtonState('idle');
    const area = pageEl?.querySelector('#image-results-area');
    if (!area?.querySelector('.nm-error-recovery-box')) {
      renderImageResults();
    }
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

  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      triggerImageGenerate();
    }
  });

  pageEl.querySelector('#btn-surprise-prompt')?.addEventListener('click', () => {
    const pool = [
      ...IMAGE_PROMPT_SUGGESTIONS,
      'Cinematic anime warrior standing at the edge of a rain-soaked neon skyscraper, 8k',
      'High-end perfume bottle resting on black volcanic stone, red liquid reflections, studio rim light',
      'Ultra-realistic portrait of an astronaut floating above Earth, reflective gold visor, sunrise glow',
      'Cozy coffee shop in Tokyo during autumn, warm ambient fairy lights, bokeh, cinematic depth',
      'Futuristic hypercar racing along a seaside cliff road at sunset, motion blur, golden hour reflections',
      'Minimalist 3D isometric room with plants, pastel palette, octane render, soft clay textures',
      'Dramatic macro shot of a mechanical watch movement, tourbillon gears, titanium finish',
      'Epic fantasy castle carved into a snow-covered mountain peak, aurora borealis in starry night sky',
    ];
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    if (ta) {
      ta.value = chosen;
      imagePrompt = chosen;
      ta.focus();
      animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
    }
  });

  bindCustomSelect(pageEl.querySelector('#image-style-select'), (value) => {
    imageStyle = value;
    pageEl.querySelectorAll('.image-style-thumb').forEach(b => {
      const active = b.dataset.style === value;
      b.classList.toggle('active', active);
      b.setAttribute('aria-checked', String(active));
    });
  });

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
      const batchHint = pageEl.querySelector('#image-batch-hint');
      if (batchHint) batchHint.textContent = `${imageCount} render${imageCount > 1 ? 's' : ''}`;
    });
  });

  pageEl.querySelectorAll('#quality-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      imageQuality = btn.dataset.quality;
      pageEl.querySelectorAll('#quality-picker .aspect-chip').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-checked', String(active));
      });
      setImageButtonState('idle');
      const hint = pageEl.querySelector('#image-cost-hint');
      if (hint) hint.textContent = imageCostHint();
    });
  });

  pageEl.querySelectorAll('#aspect-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      imageAspect = btn.dataset.aspect;
      pageEl.querySelectorAll('#aspect-picker .aspect-chip').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-checked', String(active));
      });
    });
  });

  pageEl.querySelector('#btn-image-generate')?.addEventListener('click', triggerImageGenerate);
  bindFeaturedTemplatesStrip();
  bindImageStyleThumbs();
  bindPromptIdeaChips();
  bindExampleStripTiles();
  bindPromptModifiers();
  bindHorizontalScrollRails();
}

function bindPromptModifiers() {
  pageEl.querySelectorAll('[data-append-modifier]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const ta = pageEl.querySelector('#image-prompt-input');
      if (!ta) return;
      const snippet = btn.dataset.appendModifier;
      if (!snippet) return;

      const current = ta.value.trim();
      if (!current) {
        ta.value = snippet.replace(/^,\s*/, '');
      } else if (!current.includes(snippet.trim())) {
        ta.value = current + snippet;
      }
      imagePrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);

      btn.classList.add('active');
      setTimeout(() => btn.classList.remove('active'), 500);

      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Modifier added', message: snippet.replace(/^,\s*/, '') },
      }));
    });
  });
}

function bindHorizontalScrollRails() {
  const rail = pageEl?.querySelector('.prompt-modifier-rail');
  if (!rail) return;

  // Mouse wheel horizontal scroll
  rail.addEventListener('wheel', (e) => {
    if (e.deltaY !== 0) {
      e.preventDefault();
      rail.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  // Click & drag scroll
  let isDown = false;
  let startX;
  let scrollLeft;
  let hasMoved = false;

  rail.addEventListener('mousedown', (e) => {
    isDown = true;
    hasMoved = false;
    startX = e.pageX - rail.offsetLeft;
    scrollLeft = rail.scrollLeft;
  });
  rail.addEventListener('mouseleave', () => { isDown = false; });
  rail.addEventListener('mouseup', () => { isDown = false; });
  rail.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const x = e.pageX - rail.offsetLeft;
    const walk = (x - startX) * 1.5;
    if (Math.abs(walk) > 3) hasMoved = true;
    rail.scrollLeft = scrollLeft - walk;
  });
}

// The visual thumbnail row and the "Style" dropdown both drive the same
// `imageStyle` state (see IMAGE_STYLES) — picking one keeps the other in
// sync rather than leaving two controls silently disagreeing.
function bindImageStyleThumbs() {
  const thumbs = pageEl.querySelectorAll('.image-style-thumb');
  thumbs.forEach(btn => {
    btn.addEventListener('click', () => {
      imageStyle = btn.dataset.style;
      thumbs.forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-checked', String(b === btn)); });

      const style = IMAGE_STYLES.find(s => s.id === imageStyle) || IMAGE_STYLES[0];
      const select = pageEl.querySelector('#image-style-select');
      select?.querySelector('.custom-select-value')?.replaceChildren(document.createTextNode(style.label));
      select?.querySelectorAll('.custom-select-option').forEach(opt => {
        const selected = opt.dataset.value === imageStyle;
        opt.classList.toggle('selected', selected);
        opt.setAttribute('aria-selected', String(selected));
      });
    });
  });
}

function bindPromptIdeaChips() {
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

function bindExampleStripTiles() {
  pageEl.querySelectorAll('[data-example-tile]').forEach(tile => {
    tile.addEventListener('click', () => {
      const tmpl = EXAMPLE_STRIP.find(t => t.id === tile.dataset.exampleTile);
      const ta = pageEl.querySelector('#image-prompt-input');
      if (!tmpl || !ta) return;
      ta.value = tmpl.prompt;
      imagePrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });
}

function bindResultActions() {
  // "Refine this image": opens Edit Image with this result already loaded as
  // the source (passed as a URL — no re-upload, full resolution). The follow-up
  // is a normal Edit Image generation, priced by whichever tier is picked there.
  pageEl.querySelectorAll('[data-refine-index]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = imageResults[parseInt(btn.dataset.refineIndex, 10)];
      if (!item?.url) return;
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-edit', sourceImageUrl: item.url } }));
    });
  });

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
        const { imageUrl } = await generateImage(item.prompt, { quality: imageQuality });
        imageResults = [{ url: imageUrl, prompt: item.prompt, aspect: item.aspect || imageAspect }, ...imageResults].slice(0, 24);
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

  // Real per-tier credit costs load async (server round-trip) — the chips
  // render first with the hand-written fallback estimate above so the UI
  // isn't blank, then patch in the confirmed real numbers once fetched.
  // Never fabricated/hardcoded as the final source of truth.
  getImageQualityPricing().then((pricing) => {
    if (pageEl !== container) return; // navigated away before this resolved
    imageQualityPricing = pricing;
    pageEl.querySelectorAll('#quality-picker [data-quality-cost]').forEach(el => {
      const cost = imageTierCost(el.dataset.qualityCost);
      el.textContent = `${cost} credit${cost > 1 ? 's' : ''}`;
    });
    const hint = pageEl.querySelector('#image-cost-hint');
    if (hint) hint.textContent = imageCostHint();
    if (!imageGenerating) setImageButtonState('idle');
  }).catch((err) => {
    console.warn('Could not load real quality-tier pricing, using fallback estimates:', err?.message || err);
  });
}
