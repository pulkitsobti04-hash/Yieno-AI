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
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { icon } from '../services/icons.js';
import { TEMPLATES } from '../data/templates.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { synthesisHudHTML, startSynthesisTimer, stopSynthesisTimer } from '../services/synthesisHud.js';
import { IMAGE_PROMPT_MAX, promptMaxlengthAttr, promptCounterHTML, bindPromptCounter, wouldExceedPromptLimit } from '../services/promptCounter.js';

// Starter templates shown as one masonry below the workspace. Tile shapes cycle
// so the columns stay uneven (the point of a masonry). Clicking one fills the
// prompt box — see bindTemplateTiles().
const STUDIO_TEMPLATE_IDS = [
  'product-sneaker-studio', 'portrait-cinematic-closeup', 'social-flatlay', 'art-cyberpunk-city',
  'food-burger-closeup', 'fashion-editorial-pose', 'interior-cozy-cafe', '3d-product-pedestal',
];
const STUDIO_TEMPLATE_SHAPES = ['tall', 'square', 'wide', 'tall', 'square', 'wide', 'tall', 'square'];
const STUDIO_TEMPLATES = STUDIO_TEMPLATE_IDS.map(id => TEMPLATES.find(t => t.id === id)).filter(Boolean);

const MAX_CHARS = IMAGE_PROMPT_MAX;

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
  { id: '4:5',  label: '4:5',  name: 'Portrait',       platform: 'Instagram',     suffix: ', 4:5 vertical portrait composition' },
  { id: '3:4',  label: '3:4',  name: 'Vertical',       platform: 'Pinterest',     suffix: ', 3:4 portrait orientation, aesthetic vertical framing' },
  { id: '21:9', label: '21:9', name: 'Cinematic',      platform: 'Ultrawide',     suffix: ', 21:9 ultra-widescreen cinematic panoramic ratio, anamorphic lens shot' },
];

let pageEl           = null;
let imagePrompt      = '';
let imageStyle       = '';
let imageCount       = 1;
let imageAspect      = '1:1';
let imageQuality     = 'standard';
let imageQualityPricing = null; // real server-fetched { standard, premium, sharp, creative } once loaded
let imageGenerating  = false;
let imageResults     = []; // [{ url, prompt, aspect, batch }]
let imageBatchCounter = 0;   // increments per finished generation run; results carry their batch id
let activeBatch      = null; // batch shown on the canvas (null = newest)
let engineOpen       = false; // quality + count panel folded by default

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

const STYLE_MODIFIERS = [
  { label: '📸 8K Photoreal', snippet: ', 8k resolution, ultra-detailed, photorealistic, cinematic lighting, sharp focus' },
  { label: '🎬 Cinematic 35mm', snippet: ', shot on 35mm film, anamorphic lens, shallow depth of field, color graded' },
  { label: '🌆 Cyberpunk', snippet: ', futuristic cyberpunk aesthetics, neon glow, reflective surfaces, atmospheric fog' },
  { label: '✨ Studio Portrait', snippet: ', professional studio portrait, 85mm portrait lens, soft rim lighting, natural skin texture' },
  { label: '👟 Product Hero', snippet: ', commercial studio product photography, clean backdrop, sharp reflections, high contrast' },
  { label: '🎨 Anime Cel', snippet: ', anime key visual style, cel-shaded, expressive character design, dynamic lighting' },
  { label: '💎 3D Octane', snippet: ', 3D octane render, raytracing reflections, subsurface scattering, dramatic studio lighting' },
];

// ── Workspace ────────────────────────────────────────────────────────────
// Left: a sticky control rail ordered by importance — prompt, then Generate
// (so the primary action is always in the first screen), then Style + Aspect
// ("look"), then Engine (quality + count) folded behind a one-line summary.
// Right: a canvas that lays results out for the size of the batch (1 large,
// 2 side by side, 4 as 2x2), shows sized skeleton tiles while generating, and
// keeps earlier batches in a history strip instead of stacking them.

const engineTierLabel = () => QUALITY_TIERS.find(t => t.id === imageQuality)?.label || '';
const engineSummaryText = () => `${engineTierLabel()} · ${imageCount} image${imageCount > 1 ? 's' : ''}`;
const activeStyleLabel = () => (IMAGE_STYLES.find(s => s.id === imageStyle) || IMAGE_STYLES[0]).label;

function buildImageMode() {
  return `
    <div class="image-mode-wrap studio-layout nm-tool-wrap">
      <div class="image-mode-controls nm-panel studio-rail nm-tool-rail">
        <div class="image-prompt-field">
          <div class="image-field-label-row studio-prompt-head">
            <label class="image-field-label" for="image-prompt-input">Your prompt</label>
            <div class="studio-prompt-tools">
              <button type="button" class="btn-prompt-magic" id="btn-surprise-prompt" title="Randomize a creative prompt">
                ${icon('sparkles', 12)} Surprise me
              </button>
              <span class="image-keyboard-badge studio-kbd" title="Press Ctrl+Enter or Cmd+Enter to generate">⌘/Ctrl + ↵</span>
            </div>
          </div>
          <textarea class="prompt-textarea" id="image-prompt-input" placeholder="Describe the image you want…" ${promptMaxlengthAttr()}>${imagePrompt}</textarea>
          ${promptCounterHTML('image-char-count')}
          <div class="prompt-modifier-rail">
            ${STYLE_MODIFIERS.map(m => `
              <button type="button" class="prompt-modifier-chip" data-append-modifier="${m.snippet.replace(/"/g, '&quot;')}">
                ${m.label}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="studio-command">
          <button class="nm-generate" id="btn-image-generate">
            <span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)}${imageCostLabel()}
          </button>
        </div>

        <div class="studio-group">
          <div class="image-field-label-row">
            <span class="image-field-label" id="lbl-style">Style</span>
            <span class="image-field-hint" id="image-style-name">${activeStyleLabel()}</span>
          </div>
          <div class="image-style-thumbs" id="image-style-thumbs" role="radiogroup" aria-labelledby="lbl-style">
            ${IMAGE_STYLES.map(s => `
              <button class="image-style-thumb${s.id === imageStyle ? ' active' : ''}" type="button" data-style="${s.id}" role="radio" aria-checked="${s.id === imageStyle}">
                ${s.thumb ? `<img src="${s.thumb}" alt="" loading="lazy">` : `<span class="image-style-thumb-blank">${icon('wand', 15)}</span>`}
                <em>${s.label}</em>
              </button>`).join('')}
          </div>
        </div>

        <div class="studio-group">
          <div class="image-field-label-row">
            <span class="image-field-label" id="lbl-aspect">Aspect ratio</span>
            <span class="image-field-hint">For social platforms</span>
          </div>
          <div class="aspect-picker-grid" id="aspect-picker" role="radiogroup" aria-labelledby="lbl-aspect">
            ${IMAGE_ASPECT_RATIOS.map(r => `
              <button class="aspect-chip${r.id === imageAspect ? ' active' : ''}" data-aspect="${r.id}" type="button" role="radio" aria-checked="${r.id === imageAspect}">
                <div class="aspect-chip-box aspect-box--${r.id.replace(':', '-')}"></div>
                <span class="aspect-chip-ratio">${r.label}</span>
                <span class="aspect-chip-sub">${r.platform}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="studio-engine${engineOpen ? ' is-open' : ''}" id="studio-engine">
          <button type="button" class="studio-engine-summary" id="btn-engine-toggle" aria-expanded="${engineOpen}" aria-controls="studio-engine-panel">
            <span class="image-field-label">Engine</span>
            <span class="studio-engine-text" id="engine-summary-text">${engineSummaryText()}</span>
            <span class="studio-engine-chevron">${icon('chevron-down', 14)}</span>
          </button>
          <div class="studio-engine-panel" id="studio-engine-panel"${engineOpen ? '' : ' hidden'}>
            <div class="studio-group">
              <div class="image-field-label-row">
                <span class="image-field-label" id="lbl-quality">Quality</span>
                <span class="image-field-hint">Pick a tier before generating</span>
              </div>
              <div class="aspect-picker-grid" id="quality-picker" role="radiogroup" aria-labelledby="lbl-quality">
                ${QUALITY_TIERS.map(t => `
                  <button class="aspect-chip${t.id === imageQuality ? ' active' : ''}" data-quality="${t.id}" type="button" role="radio" aria-checked="${t.id === imageQuality}">
                    <span class="aspect-chip-ratio">${t.label}</span>
                    <span class="aspect-chip-sub" data-quality-cost="${t.id}">${imageTierCost(t.id)} credit${imageTierCost(t.id) > 1 ? 's' : ''}</span>
                  </button>`).join('')}
              </div>
            </div>
            <div class="studio-group">
              <div class="image-field-label-row">
                <span class="image-field-label" id="lbl-count">Number of images</span>
                <span class="image-field-hint" id="image-batch-hint">${imageCount} render${imageCount > 1 ? 's' : ''}</span>
              </div>
              <div class="count-picker count-picker--full" id="count-picker" role="radiogroup" aria-labelledby="lbl-count">
                ${[1, 2, 4].map(n => `<button class="count-btn count-btn--wide${n === imageCount ? ' active' : ''}" data-count="${n}" type="button">${n} Image${n > 1 ? 's' : ''}</button>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="image-results-area nm-panel studio-canvas" id="image-results-area" aria-live="polite"></div>
    </div>

    <section class="hub-section studio-templates">
      <div class="hub-section-head">
        <div>
          <span class="section-eyebrow">TEMPLATES</span>
          <h2>Start from a template</h2>
        </div>
        <a class="hub-link" href="/templates" data-view="templates">Browse all ${TEMPLATES.length} templates ${icon('arrow-right', 13)}</a>
      </div>
      <div class="hub-masonry hub-masonry--grid">
        ${STUDIO_TEMPLATES.map((t, i) => `
          <button class="hub-tpl hub-tpl--${STUDIO_TEMPLATE_SHAPES[i % STUDIO_TEMPLATE_SHAPES.length]}" type="button" data-fill-tpl="${t.id}" aria-label="${t.title} — use this prompt">
            <img src="${t.preview}" alt="" loading="lazy">
            <span class="hub-tpl-cap">
              <span class="hub-tpl-cat">${t.category}</span>
              <span class="hub-tpl-title">${t.title}</span>
              <span class="hub-tpl-use">Use this prompt ${icon('arrow-right', 12)}</span>
            </span>
          </button>`).join('')}
      </div>
    </section>`;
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

// A few real starters for the empty canvas. Clicking one fills the prompt box —
// it never spends credits on its own; the user still presses Generate.
const CANVAS_STARTERS = [
  { title: 'Cyberpunk Cyberware', tag: 'Sci-Fi', prompt: 'Cyberpunk cyberware character portrait, neon glow, reflective chrome, 8k', img: '/template-previews/art-cyberpunk-city.jpg' },
  { title: 'Studio Product Shot', tag: 'E-Commerce', prompt: 'Matte black luxury sneaker floating on pedestal, studio rim lighting, 4k', img: '/template-previews/product-sneaker-studio.jpg' },
  { title: 'Cinematic Skyline', tag: 'Cinematic', prompt: 'Cinematic mountain landscape at golden hour, misty valley, 35mm film', img: '/template-previews/cinematic-city-dusk.jpg' },
];

// ── Generating screen: the shared 3-step HUD (js/services/synthesisHud.js) ──
const stopGenTimer = stopSynthesisTimer;
function cancelGeneration() {
  // Only resets this page — an in-flight request still finishes server-side.
  imageGenerating = false;
  stopGenTimer();
  setImageButtonState('idle');
  renderImageResults();
}

// On phones/tablets the canvas sits below the form, so without this the user
// taps Generate and sees nothing happen. (Side by side on desktop: no-op.)
function revealCanvasIfStacked() {
  if (!window.matchMedia?.('(max-width: 960px)').matches) return;
  pageEl?.querySelector('#image-results-area')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function aspectRatioCss(aspectId) {
  const [w, h] = String(aspectId).split(':').map(Number);
  return { css: `${w || 1} / ${h || 1}`, num: (w || 1) / (h || 1) };
}
const gridClassFor = (n) => (n <= 1 ? 'is-one' : n === 2 ? 'is-two' : 'is-many');

function resultCardHTML(r, i) {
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
}

// The card box is first sized from the ratio the user asked for, but a model
// can return a slightly different shape (e.g. 3:4 for a 4:5 request), and
// object-fit:cover then crops the picture. Once each image has loaded, resize
// its box to the image's real dimensions so the whole picture is always shown.
function fitCardsToImages(area) {
  const grid = area.querySelector('.studio-canvas-grid');
  area.querySelectorAll('.image-result-media-wrap img').forEach((img, i) => {
    const apply = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      const ratio = `${img.naturalWidth} / ${img.naturalHeight}`;
      img.style.aspectRatio = ratio;
      img.parentElement.style.aspectRatio = ratio;
      if (i === 0 && grid) grid.style.setProperty('--ratio', String(img.naturalWidth / img.naturalHeight));
    };
    if (img.complete) apply(); else img.addEventListener('load', apply, { once: true });
  });
}

function renderImageResults(errorState = null) {
  const area = pageEl?.querySelector('#image-results-area');
  if (!area) return;

  if (imageGenerating) {
    area.innerHTML = synthesisHudHTML('image');
    startSynthesisTimer(area, () => imageGenerating, cancelGeneration, 'image');
    return;
  }

  if (errorState) {
    area.innerHTML = `
      <div class="nm-error-recovery-box">
        <h4>Generation failed</h4>
        <p>${errorState.message || 'The network connection was momentarily interrupted. Your credits were not deducted.'}</p>
        <button class="nm-retry-btn" type="button" id="btn-image-retry">
          ${icon('zap', 13)} Try again
        </button>
      </div>`;
    area.querySelector('#btn-image-retry')?.addEventListener('click', triggerImageGenerate);
    return;
  }

  if (!imageResults.length) {
    area.innerHTML = `
      <div class="studio-empty">
        <div class="studio-empty-icon">${icon('image', 26)}</div>
        <h3>Your images will appear here</h3>
        <p>Describe what you want on the left, or start from one of these:</p>
        <div class="studio-empty-starters">
          ${CANVAS_STARTERS.map(s => `
            <button type="button" class="studio-starter" data-starter-prompt="${s.prompt.replace(/"/g, '&quot;')}">
              <img src="${s.img}" alt="" loading="lazy">
              <span class="studio-starter-tag">${s.tag}</span>
              <span class="studio-starter-name">${s.title}</span>
            </button>`).join('')}
        </div>
      </div>`;
    area.querySelectorAll('.studio-starter').forEach(card => {
      card.addEventListener('click', () => {
        const ta = pageEl?.querySelector('#image-prompt-input');
        if (!ta) return;
        ta.value = card.dataset.starterPrompt;
        imagePrompt = ta.value;
        ta.dispatchEvent(new Event('input'));
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      });
    });
    return;
  }

  // Newest batch is the canvas; every batch (newest first) gets a history thumb.
  const batches = [...new Set(imageResults.map(r => r.batch))].sort((a, b) => b - a);
  const current = batches.includes(activeBatch) ? activeBatch : batches[0];
  const items = imageResults.map((r, i) => ({ r, i })).filter(x => x.r.batch === current);
  const { num } = aspectRatioCss(items[0]?.r.aspect || '1:1');

  area.innerHTML = `
    <div class="studio-canvas-grid ${gridClassFor(items.length)}" style="--ratio:${num}">
      ${items.map(({ r, i }) => resultCardHTML(r, i)).join('')}
    </div>
    ${batches.length > 1 ? `
      <div class="studio-history">
        <span class="studio-history-label">Earlier this session</span>
        <div class="studio-history-row">
          ${batches.map(bn => {
            const first = imageResults.find(r => r.batch === bn);
            const count = imageResults.filter(r => r.batch === bn).length;
            return `<button type="button" class="studio-history-thumb${bn === current ? ' active' : ''}" data-batch="${bn}" aria-label="Show ${count} image${count > 1 ? 's' : ''} from this batch" aria-pressed="${bn === current}">
              <img src="${first.url}" alt="" loading="lazy">${count > 1 ? `<span class="studio-history-count">${count}</span>` : ''}
            </button>`;
          }).join('')}
        </div>
      </div>` : ''}`;
  area.querySelectorAll('.studio-history-thumb').forEach(btn => {
    btn.addEventListener('click', () => { activeBatch = parseInt(btn.dataset.batch, 10); renderImageResults(); });
  });
  fitCardsToImages(area);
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
  revealCanvasIfStacked();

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
      const batch = ++imageBatchCounter;
      activeBatch = null; // show the newest batch
      imageResults = [...results.map(r => ({ ...r, batch })), ...imageResults].slice(0, 24);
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
      imageGenerating = false;
      stopGenTimer();
      setImageButtonState('idle');
      renderImageResults({ message: err?.error || err?.message || 'Generation timed out. Please try again.' });
      refreshCredits();
      return;
    }
  } finally {
    imageGenerating = false;
    stopGenTimer();
    setImageButtonState('idle');
    if (!pageEl?.querySelector('.nm-error-recovery-box')) renderImageResults();
    refreshCredits();
  }
}

// Engine summary line + the Generate button + cost stay in step whenever the
// quality tier or image count changes.
function refreshEngineUi() {
  const text = pageEl?.querySelector('#engine-summary-text');
  if (text) text.textContent = engineSummaryText();
  const batchHint = pageEl?.querySelector('#image-batch-hint');
  if (batchHint) batchHint.textContent = `${imageCount} render${imageCount > 1 ? 's' : ''}`;
  setImageButtonState('idle');
}

function bindImageModeEvents() {
  const ta = pageEl.querySelector('#image-prompt-input');
  ta?.addEventListener('input', () => { imagePrompt = ta.value; });
  bindPromptCounter(ta, pageEl.querySelector('#image-char-count'));

  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      triggerImageGenerate();
    }
  });

  pageEl.querySelector('#btn-surprise-prompt')?.addEventListener('click', () => {
    const pool = [
      ...IMAGE_PROMPT_SUGGESTIONS.map(s => s.text),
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
      ta.dispatchEvent(new Event('input'));
      ta.focus();
      animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
    }
  });

  // Engine (quality + count) folds behind a one-line summary.
  const engineBtn = pageEl.querySelector('#btn-engine-toggle');
  engineBtn?.addEventListener('click', () => {
    engineOpen = !engineOpen;
    engineBtn.setAttribute('aria-expanded', String(engineOpen));
    pageEl.querySelector('#studio-engine')?.classList.toggle('is-open', engineOpen);
    const panel = pageEl.querySelector('#studio-engine-panel');
    if (panel) panel.hidden = !engineOpen;
  });

  pageEl.querySelectorAll('#count-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      imageCount = parseInt(btn.dataset.count, 10);
      pageEl.querySelectorAll('#count-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
      refreshEngineUi();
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
      refreshEngineUi();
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
  bindTemplateTiles();
  bindImageStyleThumbs();
  bindPromptModifiers();
  bindHorizontalScrollRails();
}

// Template tiles fill the prompt box (they never generate on their own).
function bindTemplateTiles() {
  pageEl.querySelectorAll('[data-fill-tpl]').forEach(tile => {
    tile.addEventListener('click', () => {
      const tmpl = TEMPLATES.find(t => t.id === tile.dataset.fillTpl);
      const ta = pageEl.querySelector('#image-prompt-input');
      if (!tmpl || !ta) return;
      ta.value = tmpl.prompt;
      imagePrompt = ta.value;
      ta.dispatchEvent(new Event('input'));
      ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });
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
      if (wouldExceedPromptLimit(current, snippet)) {
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'error', title: 'Prompt is at its limit', message: `Prompts can be up to ${IMAGE_PROMPT_MAX.toLocaleString('en-US')} characters.` },
        }));
        return;
      }
      if (!current) {
        ta.value = snippet.replace(/^,\s*/, '');
      } else if (!current.includes(snippet.trim())) {
        ta.value = current + snippet;
      }
      imagePrompt = ta.value;
      ta.dispatchEvent(new Event('input'));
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

// Style is a single thumbnail row (a duplicate dropdown used to mirror it).
function bindImageStyleThumbs() {
  const thumbs = pageEl.querySelectorAll('.image-style-thumb');
  thumbs.forEach(btn => {
    btn.addEventListener('click', () => {
      imageStyle = btn.dataset.style;
      thumbs.forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-checked', String(b === btn)); });
      const name = pageEl.querySelector('#image-style-name');
      if (name) name.textContent = (IMAGE_STYLES.find(s => s.id === imageStyle) || IMAGE_STYLES[0]).label;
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
        activeBatch = null;
        imageResults = [{ url: imageUrl, prompt: item.prompt, aspect: item.aspect || imageAspect, batch: ++imageBatchCounter }, ...imageResults].slice(0, 24);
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
        stopGenTimer();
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
    if (ta) { ta.value = options.initialPrompt.slice(0, IMAGE_PROMPT_MAX); ta.dispatchEvent(new Event('input')); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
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
    if (!imageGenerating) setImageButtonState('idle');
  }).catch((err) => {
    console.warn('Could not load real quality-tier pricing, using fallback estimates:', err?.message || err);
  });
}
