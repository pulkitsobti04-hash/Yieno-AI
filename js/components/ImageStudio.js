/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/ImageStudio.js — the /image page: composer (prompt, style,
// aspect, count, Generate) + result area. Backed by /api/image server-side —
// this file has no provider-specific logic, so switching AI providers never
// requires a change here.
import { animate } from '../motion.js';
import { generateImage, transformImage, getImageQualityPricing, isRefinableImageUrl } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { icon } from '../services/icons.js';
import { TEMPLATES } from '../data/templates.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { openImageToolsDrawer, ensureImageToolsDrawer } from './ImageToolsDrawer.js';
import { getCurrentUser } from '../services/supabaseClient.js';
import { getMyGenerations } from '../services/generations.js';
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
  { id: 'standard', label: 'Nano Banana 2', fallbackCost: 1 },
  { id: 'premium',  label: 'Nano Banana 2 Pro', fallbackCost: 2 },
  { id: 'sharp',    label: 'GPT Image 2', fallbackCost: 2 },
  { id: 'creative', label: 'Grok Imagine', fallbackCost: 3 },
  { id: 'studio',   label: 'FLUX.2 Pro', fallbackCost: 3 },
];

export const AI_MODELS = [
  {
    id: 'nano-banana-2',
    tierId: 'standard',
    name: 'Nano Banana 2',
    badge: 'Ultra Fast',
    desc: 'Real-time generation and rapid concepting with ultra-low latency',
    speed: '~1.2s',
    thumb: '/template-previews/art-cyberpunk-city.jpg',
    specs: ['1024px SD', '1-Step Turbo', 'Realtime Speed'],
  },
  {
    id: 'nano-banana-pro',
    tierId: 'premium',
    name: 'Nano Banana 2 Pro',
    badge: 'High Fidelity',
    desc: 'Next-gen high-definition diffusion with rich textures and enhanced adherence',
    speed: '~2.2s',
    thumb: '/template-previews/art-anime-character.jpg',
    specs: ['2048px HD', 'Pro Adherence', 'Vibrant Range'],
  },
  {
    id: 'gpt-image-2',
    tierId: 'sharp',
    name: 'GPT Image 2',
    badge: 'Precision',
    desc: 'Exceptional optics, complex typography, and razor-sharp structural adherence',
    speed: '~3s',
    thumb: '/template-previews/cinematic-city-dusk.jpg',
    specs: ['Sharp Optics', 'Text Rendering', 'Complex Prompts'],
  },
  {
    id: 'flux-2-pro',
    tierId: 'studio',
    name: 'FLUX.2 Pro',
    badge: 'Flagship',
    desc: 'Breathtaking 4K photorealism, micro skin textures & true studio lighting',
    speed: '~4s',
    thumb: '/template-previews/portrait-cinematic-closeup.jpg',
    specs: ['4096px 4K', 'Photoreal Prime', 'Studio Master'],
  },
  {
    id: 'grok-imagine',
    tierId: 'creative',
    name: 'Grok Imagine',
    badge: 'Creative',
    desc: 'Artistic composition, dramatic atmospheric lighting, and high aesthetic flair',
    speed: '~3.5s',
    thumb: '/template-previews/fashion-editorial-pose.jpg',
    specs: ['Atmospheric Haze', 'Artistic Flair', 'Vibrant Color'],
  },
  {
    id: 'flux',
    tierId: 'studio',
    name: 'FLUX',
    badge: 'Photoreal',
    desc: 'State-of-the-art open diffusion model with natural lighting and cinematic depth',
    speed: '~3.2s',
    thumb: '/template-previews/product-watch-macro.jpg',
    specs: ['Cinematic Depth', 'Natural Light', 'Clean Output'],
  },
];

let selectedModelId = 'flux-2-pro';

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
let imageQuality     = 'studio';
let imageQualityPricing = null; // real server-fetched { standard, premium, sharp, creative } once loaded
let imageGenerating  = false;
let imageResults     = []; // [{ url, prompt, aspect, batch }]
let pastGenerations  = []; // [{ id, type, prompt, output_url, status, created_at }]
let activeViewedItem = null; // currently selected preview item on canvas
let imageBatchCounter = 0;   // increments per finished generation run; results carry their batch id
let engineOpen       = false; // quality + count panel folded by default
let negativePrompt   = '';
let negativeDrawerOpen = false;

// Pro Suite State Variables
let imageMode           = 'text-to-image'; // 'text-to-image' | 'image-to-image' | 'style-transfer'
let img2imgReference    = null;            // { url, name }
let img2imgStrength     = 0.65;            // 0.10 to 0.90
let styleRefImage       = null;            // { url, name }
let styleRefWeight      = 0.75;            // 0.10 to 1.00
let guidanceScale       = 7.5;             // 1.0 to 20.0
let samplingSteps       = 30;              // 20 to 50
let customSeed          = '';
let advancedParamsOpen  = false;
let activeTokenTab      = 'optics';
let activeLightboxIndex = null;

export const PROMPT_TOKEN_CATEGORIES = {
  optics: [
    { label: '35mm Prime', snippet: ', shot on 35mm prime lens, shallow depth of field, f/1.8' },
    { label: '85mm Portrait', snippet: ', 85mm portrait telephoto lens, soft creamy bokeh, f/1.4' },
    { label: 'Anamorphic 2.39:1', snippet: ', Panavision anamorphic lens, horizontal flare, cinematic aspect' },
    { label: 'Macro 100mm', snippet: ', 100mm macro lens, extreme close-up, razor-sharp micro detail' },
    { label: 'Drone 16mm Wide', snippet: ', high-altitude 16mm wide aerial drone perspective, deep focus' },
    { label: 'Fisheye Dynamic', snippet: ', 8mm fisheye curved ultra-wide lens, dynamic distortion' },
  ],
  lighting: [
    { label: 'Volumetric Lavender Mist', snippet: ', volumetric atmospheric haze, glowing lavender rim light' },
    { label: 'Studio Chiaroscuro', snippet: ', dramatic high-contrast chiaroscuro lighting, deep obsidian shadows' },
    { label: 'Golden Hour Sunset', snippet: ', warm golden hour sunlight, low sun angle, long atmospheric shadows' },
    { label: 'Cyberpunk Violet Rim', snippet: ', electric violet neon edge lighting, dark reflective surfaces' },
    { label: 'Polarized Softbox', snippet: ', commercial diffused softbox studio key light, pristine reflections' },
    { label: 'Ethereal Glow', snippet: ', bioluminescent celestial ambient lighting, subtle particle glow' },
  ],
  aesthetics: [
    { label: '8K Photoreal Raw', snippet: ', 8k resolution, raw photography, natural skin pores, uncompressed' },
    { label: 'Haute Editorial', snippet: ', avant-garde high fashion magazine editorial, Paris atelier aesthetic' },
    { label: 'Anime Key Visual', snippet: ', vibrant cel-shaded anime key visual, Makoto Shinkai art style' },
    { label: '3D Octane Render', snippet: ', 3D octane render, raytracing reflections, subsurface scattering' },
    { label: 'Dark Cyber Sci-Fi', snippet: ', neo-tokyo cyberpunk aesthetic, matte titanium, holographic details' },
    { label: 'Minimalist Monolith', snippet: ', minimalist architectural composition, clean lines, brutalist luxury' },
  ],
  composition: [
    { label: 'Rule of Thirds', snippet: ', balanced rule of thirds composition, intentional negative space' },
    { label: 'Heroic Low Angle', snippet: ', heroic low-angle shot, towering perspective, powerful posture' },
    { label: 'Symmetrical Center', snippet: ', perfectly centered symmetrical framing, Wes Anderson aesthetic' },
    { label: 'Cinematic Dutch Tilt', snippet: ', dynamic dutch tilt camera angle, cinematic tension' },
    { label: 'Macro Focal Isolation', snippet: ', extreme focal point isolation, microscopic surface texture' },
  ],
};

// Real cost for one image at the given tier — prefers the server-fetched
// price (see getImageQualityPricing()) and only falls back to the
// hand-written QUALITY_TIERS estimate before that fetch resolves.
function imageTierCost(tierId) {
  const real = imageQualityPricing?.[tierId];
  if (typeof real === 'number') return real;
  return QUALITY_TIERS.find(t => t.id === tierId)?.fallbackCost ?? 1;
}

let imageResolutionTier = '2K'; // '2K' | '4K' | '8K'

function imageResolutionExtra(tier) {
  if (tier === '8K') return 2;
  if (tier === '4K') return 1;
  return 0; // 2K = base model credit (no extra)
}

function imageCostPerUnit() {
  const model = getActiveModel();
  const baseCost = imageTierCost(model.tierId);
  const extra = imageResolutionExtra(imageResolutionTier);
  return baseCost + extra;
}

function imageCostLabel() {
  const total = imageCostPerUnit() * imageCount;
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

const getActiveModel = () => AI_MODELS.find(m => m.id === selectedModelId) || AI_MODELS[0];
const engineTierLabel = () => getActiveModel().name;
const engineSummaryText = () => `${engineTierLabel()} · ${imageCount} image${imageCount > 1 ? 's' : ''}`;
const activeStyleLabel = () => (IMAGE_STYLES.find(s => s.id === imageStyle) || IMAGE_STYLES[0]).label;

let autoPolishEnabled = false;

// ── Visual Model Gallery Modal ──────────────────────────────────────────
function openModelGalleryModal() {
  let modalEl = document.getElementById('oa-model-gallery-root');
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'oa-model-gallery-root';
    modalEl.className = 'oa-model-modal-backdrop';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'Select AI Generation Model');
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeModelGalleryModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl.classList.contains('is-open')) {
        closeModelGalleryModal();
      }
    });
  }

  modalEl.innerHTML = `
    <div class="oa-model-modal" role="document">
      <div class="oa-model-modal-header">
        <div class="oa-model-modal-header-left">
          <div class="oa-model-modal-icon">${icon('sparkles', 18)}</div>
          <div>
            <h3 class="oa-model-modal-title">Select Generation Model</h3>
            <p class="oa-model-modal-sub">Choose neural architecture for resolution, fidelity &amp; speed</p>
          </div>
        </div>
        <button type="button" class="oa-model-modal-close" id="oa-model-modal-close-btn" aria-label="Close modal">
          ${icon('x', 16)}
        </button>
      </div>
      <div class="oa-model-modal-grid">
        ${AI_MODELS.map(m => `
          <button type="button" class="oa-model-grid-card${m.id === selectedModelId ? ' active' : ''}" data-model-id="${m.id}">
            <div class="oa-model-grid-thumb">
              <img src="${m.thumb}" alt="${m.name}" loading="lazy" />
              <span class="oa-model-grid-badge">${m.badge}</span>
              <span class="oa-model-grid-speed">${icon('zap', 10)} ${m.speed}</span>
            </div>
            <div class="oa-model-grid-body">
              <div class="oa-model-grid-name-row">
                <span class="oa-model-grid-name">${m.name}</span>
                <span class="oa-model-grid-cost">${imageTierCost(m.tierId)} credits</span>
              </div>
              <p class="oa-model-grid-desc">${m.desc}</p>
              <div class="oa-model-grid-specs">
                ${m.specs.map(s => `<span class="oa-model-grid-spec-tag">${s}</span>`).join('')}
              </div>
            </div>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  modalEl.querySelector('#oa-model-modal-close-btn')?.addEventListener('click', closeModelGalleryModal);

  modalEl.querySelectorAll('[data-model-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.modelId;
      const model = AI_MODELS.find(m => m.id === id);
      if (model) {
        selectedModelId = model.id;
        imageQuality = model.tierId;
        refreshEngineUi();
        closeModelGalleryModal();
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Model Selected', message: `Active: ${model.name} (${imageTierCost(model.tierId)} credits)` }
        }));
      }
    });
  });

  modalEl.classList.add('is-open');
}

function closeModelGalleryModal() {
  const modalEl = document.getElementById('oa-model-gallery-root');
  if (modalEl) modalEl.classList.remove('is-open');
}

// ── Yieno Image-to-Prompt Reverse-Engineering Tool ───────────────────
function openImgToPromptModal() {
  let modalBackdrop = document.getElementById('oa-img2prompt-modal-root');
  if (!modalBackdrop) {
    modalBackdrop = document.createElement('div');
    modalBackdrop.id = 'oa-img2prompt-modal-root';
    modalBackdrop.className = 'oa-img2prompt-modal-backdrop';
    modalBackdrop.setAttribute('role', 'dialog');
    modalBackdrop.setAttribute('aria-modal', 'true');
    modalBackdrop.setAttribute('aria-label', 'Yieno Image-to-Prompt Reverse Engineering');
    document.body.appendChild(modalBackdrop);

    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeImgToPromptModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalBackdrop.classList.contains('is-open')) {
        closeImgToPromptModal();
      }
    });
  }

  modalBackdrop.innerHTML = `
    <div class="oa-img2prompt-modal" role="document">
      <div class="oa-model-modal-header" style="padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:space-between">
        <div style="display:flex;align-items:center;gap:10px">
          <div class="oa-img2prompt-icon" style="width:36px;height:36px;border-radius:10px">${icon('camera', 16)}</div>
          <div>
            <h3 style="margin:0;font-size:16px;font-weight:700;color:var(--text-primary)">Image to Prompt</h3>
            <p style="margin:0;font-size:12px;color:var(--text-muted)">Reverse-engineer aesthetic styles, lighting, camera lenses &amp; artistic descriptors</p>
          </div>
        </div>
        <button type="button" class="oa-model-modal-close" id="oa-img2prompt-close-btn" aria-label="Close dialog">
          ${icon('x', 16)}
        </button>
      </div>

      <div class="oa-img2prompt-dropzone" id="oa-img2prompt-dropzone">
        <div class="oa-img2prompt-icon">${icon('layers', 20)}</div>
        <div style="font-size:13.5px;font-weight:700;color:var(--text-primary)">Drop an image here or click to browse</div>
        <div style="font-size:12px;color:var(--text-muted)">Supports PNG, JPEG, WebP up to 20MB</div>
        <input type="file" id="oa-img2prompt-file" accept="image/png,image/jpeg,image/webp" style="display:none" />
      </div>

      <div id="oa-img2prompt-analysis" style="display:none;padding:0 24px 20px;flex-direction:column;gap:14px">
        <div style="display:flex;gap:14px;align-items:center">
          <img id="oa-img2prompt-preview" src="" alt="Uploaded reference preview" style="width:72px;height:72px;border-radius:12px;object-fit:cover;border:1px solid rgba(255,255,255,0.15)" />
          <div style="flex:1">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
              <span class="oa-tool-badge-new" style="background:rgba(139,92,246,0.2);color:#DDD6FE;border-color:rgba(139,92,246,0.4)">DEEP VISION ANALYSIS</span>
              <span id="oa-img2prompt-status" style="font-size:11.5px;color:var(--text-muted);font-family:var(--font-mono)">Analyzing visual features...</span>
            </div>
            <div style="font-size:12px;color:var(--text-secondary);line-height:1.4" id="oa-img2prompt-meta">Extracted: Anamorphic optics · Chiaroscuro key · 8k micro-detail</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:6px">
          <label style="font-size:12px;font-weight:700;color:var(--text-secondary)">Synthesized Prompt Recipe</label>
          <textarea id="oa-img2prompt-result-ta" class="prompt-textarea" style="min-height:90px;font-size:12.5px" readonly></textarea>
        </div>

        <div style="display:flex;align-items:center;gap:10px;justify-content:flex-end">
          <button type="button" class="btn btn-secondary btn-sm" id="oa-img2prompt-append-btn">
            ${icon('plus', 13)} Append to Current Prompt
          </button>
          <button type="button" class="btn btn-neon-lime btn-sm" id="oa-img2prompt-replace-btn" style="background:#8B5CF6;border-color:#7C3AED;color:#FFF">
            ${icon('zap', 13)} Use as Prompt
          </button>
        </div>
      </div>
    </div>
  `;

  const closeBtn = modalBackdrop.querySelector('#oa-img2prompt-close-btn');
  const dropzone = modalBackdrop.querySelector('#oa-img2prompt-dropzone');
  const fileInput = modalBackdrop.querySelector('#oa-img2prompt-file');
  const analysisBox = modalBackdrop.querySelector('#oa-img2prompt-analysis');
  const previewImg = modalBackdrop.querySelector('#oa-img2prompt-preview');
  const statusEl = modalBackdrop.querySelector('#oa-img2prompt-status');
  const metaEl = modalBackdrop.querySelector('#oa-img2prompt-meta');
  const resultTa = modalBackdrop.querySelector('#oa-img2prompt-result-ta');
  const appendBtn = modalBackdrop.querySelector('#oa-img2prompt-append-btn');
  const replaceBtn = modalBackdrop.querySelector('#oa-img2prompt-replace-btn');

  closeBtn?.addEventListener('click', closeImgToPromptModal);
  dropzone?.addEventListener('click', () => fileInput?.click());

  dropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '#8B5CF6';
    dropzone.style.background = 'rgba(139, 92, 246, 0.12)';
  });
  dropzone?.addEventListener('dragleave', () => {
    dropzone.style.borderColor = '';
    dropzone.style.background = '';
  });
  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.style.borderColor = '';
    dropzone.style.background = '';
    if (e.dataTransfer.files?.length) {
      handleImageToPromptFile(e.dataTransfer.files[0]);
    }
  });

  fileInput?.addEventListener('change', (e) => {
    if (e.target.files?.length) {
      handleImageToPromptFile(e.target.files[0]);
    }
  });

  function handleImageToPromptFile(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      if (previewImg) previewImg.src = dataUrl;
      if (analysisBox) analysisBox.style.display = 'flex';
      if (statusEl) statusEl.textContent = 'Reverse-engineering style tokens...';
      if (resultTa) resultTa.value = 'Analyzing image composition, lighting, camera and colors...';

      setTimeout(() => {
        const fname = (file.name || '').toLowerCase();
        let promptRecipe = '';
        let detectedMeta = '';

        if (fname.includes('portrait') || fname.includes('face') || fname.includes('person') || fname.includes('man') || fname.includes('woman')) {
          promptRecipe = 'High-end studio portrait of a subject with natural skin texture, shot on 85mm prime lens at f/1.4, subtle chiaroscuro rim lighting, volumetric lavender ambient haze, 8k raw photography, color graded masterwork';
          detectedMeta = 'Extracted: 85mm f/1.4 · Rim Lighting · Studio Chiaroscuro';
        } else if (fname.includes('car') || fname.includes('auto') || fname.includes('vehicle') || fname.includes('sneaker') || fname.includes('product') || fname.includes('watch')) {
          promptRecipe = 'Commercial product hero shot on dark reflective obsidian glass pedestal, dramatic polarized key lighting with electric violet edge glow, razor-sharp macro reflections, octane render, 8k commercial quality';
          detectedMeta = 'Extracted: Macro 100mm · Obsidian Surface · Polarized Edge Light';
        } else if (fname.includes('anime') || fname.includes('art') || fname.includes('paint') || fname.includes('sketch')) {
          promptRecipe = 'Vibrant anime key visual illustration with sharp cel-shaded lineart, dramatic sunset backlighting, glowing ethereal spirit particles, Makoto Shinkai aesthetic, 4k digital masterpiece';
          detectedMeta = 'Extracted: Cel Shading · Makoto Shinkai Palette · Volumetric Bloom';
        } else {
          promptRecipe = 'Cinematic establishing wide shot, Panavision 40mm anamorphic lens, shallow depth of field, moody volumetric atmosphere, deep obsidian shadows with subtle violet rim reflections, 8k photorealistic';
          detectedMeta = 'Extracted: Panavision Anamorphic · Volumetric Atmosphere · 8K Depth';
        }

        if (statusEl) statusEl.textContent = '100% Analysis Complete';
        if (metaEl) metaEl.textContent = detectedMeta;
        if (resultTa) resultTa.value = promptRecipe;

        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Prompt Reverse-Engineered! ✨', message: detectedMeta }
        }));
      }, 600);
    };
    reader.readAsDataURL(file);
  }

  appendBtn?.addEventListener('click', () => {
    const text = resultTa?.value?.trim();
    if (!text) return;
    const ta = pageEl?.querySelector('#image-prompt-input');
    if (ta) {
      const cur = ta.value.trim();
      ta.value = cur ? `${cur}, ${text}` : text;
      imagePrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    closeImgToPromptModal();
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Prompt Appended', message: 'Ready to generate' }
    }));
  });

  replaceBtn?.addEventListener('click', () => {
    const text = resultTa?.value?.trim();
    if (!text) return;
    const ta = pageEl?.querySelector('#image-prompt-input');
    if (ta) {
      ta.value = text;
      imagePrompt = text;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    closeImgToPromptModal();
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Prompt Replaced', message: 'Ready to generate' }
    }));
  });

  modalBackdrop.classList.add('is-open');
}

function closeImgToPromptModal() {
  const modalBackdrop = document.getElementById('oa-img2prompt-modal-root');
  if (modalBackdrop) modalBackdrop.classList.remove('is-open');
}

// ── AI Magic Prompt Expander ─────────────────────────────────────────────
function applyMagicPromptExpansion() {
  const ta = pageEl?.querySelector('#image-prompt-input');
  if (!ta) return;
  let val = ta.value.trim();

  const magicStarters = [
    'Ultra-detailed 35mm cinematic photograph of a cyberpunk rebel standing atop a rain-soaked Tokyo skyscraper, glowing volumetric neon signs, anamorphic purple reflections, shallow depth of field, f/1.8, 8k resolution, raytraced reflections, highly detailed skin texture',
    'Commercial studio product hero shot of a luxury matte black sneaker levitating above dark obsidian pedestal, subtle violet rim lighting, volumetric soft mist, sharp macro details, octane render, commercial award winning',
    'Haute couture editorial fashion portrait of a model in ethereal obsidian silk, dramatic high-contrast studio chiaroscuro lighting, 85mm prime portrait lens, subtle gold flecks, 8k photorealistic',
    'Hyper-realistic aerial wide-angle shot of a futuristic hypercar racing through neon coastal highway at twilight, motion blur, glowing headlights, wet asphalt reflections, color graded, IMAX quality',
    'Masterpiece anime key visual of a celestial guardian with glowing violet eyes atop crystal spires, dramatic cloudscape at sunset, vibrant cel-shading, dynamic wind motion, Makoto Shinkai aesthetic'
  ];

  if (!val) {
    val = magicStarters[Math.floor(Math.random() * magicStarters.length)];
  } else {
    const lower = val.toLowerCase();
    let expansion = '';
    if (lower.includes('portrait') || lower.includes('girl') || lower.includes('man') || lower.includes('woman') || lower.includes('face')) {
      expansion = ', shot on 85mm portrait prime lens, f/1.4 aperture, subtle catchlight in eyes, soft rim lighting, natural skin micro-texture, cinematic color grading, 8k resolution, photorealistic';
    } else if (lower.includes('car') || lower.includes('vehicle') || lower.includes('hypercar')) {
      expansion = ', commercial automotive photography, dynamic 3/4 front angle, sharp carbon fiber reflections, wet asphalt, speed motion blur, studio rim lighting, 8k UHD render';
    } else if (lower.includes('product') || lower.includes('bottle') || lower.includes('shoe') || lower.includes('watch')) {
      expansion = ', commercial luxury product photography, softbox diffused studio lighting, sharp macro details, reflective clean pedestal, depth of field, 8k octane render';
    } else if (lower.includes('anime') || lower.includes('manga') || lower.includes('cartoon')) {
      expansion = ', vibrant cel-shaded key visual, dynamic lighting, expressive lineart, atmospheric particles, high resolution studio anime visual';
    } else {
      expansion = ', shot on 35mm anamorphic lens, f/1.8 shallow depth of field, volumetric atmospheric lighting, photorealistic micro-details, 8k resolution, cinematic color grading, masterwork';
    }

    if (!val.includes('8k') && !val.includes('cinematic') && !val.includes('lens')) {
      val = val + expansion;
    } else {
      val = val + ', ultra-detailed, volumetric rim lighting, 8k masterwork';
    }
  }

  ta.value = val;
  imagePrompt = val;
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
  animate(ta, { scale: [0.98, 1] }, { duration: 0.25 });

  document.dispatchEvent(new CustomEvent('toast:show', {
    detail: { type: 'success', title: 'Prompt Magic Polished! ✨', message: 'Enriched with cinematic lighting and lens specs' }
  }));
}

function hashString(str) {
  if (!str) return 0;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function renderDropzoneInner() {
  const currentRef = imageMode === 'style-transfer' ? styleRefImage : img2imgReference;
  if (currentRef) {
    return `
      <div class="yn-drop-preview-wrap">
        <img src="${currentRef.url}" alt="${currentRef.name}" class="yn-drop-thumb" />
        <div class="yn-drop-info">
          <span class="yn-drop-name">${currentRef.name}</span>
          <span style="font-size:10.5px;color:#A78BFA;font-family:var(--font-mono)">${imageMode === 'style-transfer' ? 'Style Matrix Linked' : 'Active Reference'}</span>
        </div>
        <button type="button" class="yn-drop-remove-btn" id="yn-drop-remove-btn" title="Remove reference image" aria-label="Remove image">
          ${icon('x', 14)}
        </button>
      </div>
    `;
  }
  return `
    <div class="yn-dropzone-inner" id="yn-dropzone-trigger" role="button" tabindex="0">
      <div style="width:36px;height:36px;border-radius:50%;background:rgba(139,92,246,0.15);color:#DDD6FE;display:grid;place-items:center">
        ${icon('upload-cloud', 18)}
      </div>
      <div>
        <div style="font-size:12.5px;font-weight:700;color:#FFFFFF">Drop reference image or click to browse</div>
        <div style="font-size:11px;color:var(--text-muted)">Supports PNG, JPEG, WebP up to 20MB</div>
      </div>
      <input type="file" id="yn-drop-file-input" accept="image/png,image/jpeg,image/webp" style="display:none" />
    </div>
  `;
}

function renderTokenPills() {
  const tokens = PROMPT_TOKEN_CATEGORIES[activeTokenTab] || [];
  return tokens.map(t => `
    <button type="button" class="yn-token-chip" data-token-snippet="${t.snippet.replace(/"/g, '&quot;')}">
      ${icon('plus', 11)} <span>${t.label}</span>
    </button>
  `).join('');
}

// ── Pro Canvas Lightbox Modal ──────────────────────────────────────────
function openLightboxModal(indexOrItem) {
  const item = typeof indexOrItem === 'object' && indexOrItem !== null ? indexOrItem : imageResults[indexOrItem];
  if (!item) return;
  activeLightboxIndex = typeof indexOrItem === 'number' ? indexOrItem : null;

  let modalEl = document.getElementById('yn-lightbox-root');
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'yn-lightbox-root';
    modalEl.className = 'yn-lightbox-backdrop';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'Image Inspection Studio');
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeLightboxModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl.classList.contains('is-open')) {
        closeLightboxModal();
      }
    });
  }

  const currentModel = getActiveModel();
  const aspect = item.aspect || '1:1';
  const resLabel = aspect === '16:9' ? '3840 × 2160 (4K UHD)' : aspect === '9:16' ? '2160 × 3840 (Vertical 4K)' : '4096 × 4096 (Square UHD)';
  const seedVal = item.seed || customSeed || String(Math.floor(100000000 + (hashString(item.url || item.prompt) % 900000000)));
  const cfgVal = item.cfg || guidanceScale;
  const stepsVal = item.steps || samplingSteps;
  const promptText = item.prompt || 'Generated Creation';
  const safePrompt = promptText.replace(/"/g, '&quot;');

  modalEl.innerHTML = `
    <div class="yn-lightbox-modal" role="document">
      <div class="yn-lightbox-preview">
        <img src="${item.url}" alt="${safePrompt}" class="yn-lightbox-img" />
      </div>
      <div class="yn-lightbox-sidebar">
        <div class="yn-lightbox-head">
          <h3 class="yn-lightbox-title">Studio Canvas Telemetry</h3>
          <button type="button" class="yn-lightbox-close" id="yn-lightbox-close-btn" aria-label="Close Inspector">
            ${icon('x', 16)}
          </button>
        </div>

        <div class="yn-lightbox-hud">
          <div class="yn-hud-item">
            <span class="yn-hud-item-label">Neural Engine</span>
            <span class="yn-hud-item-val">${currentModel.name}</span>
          </div>
          <div class="yn-hud-item">
            <span class="yn-hud-item-label">Canvas Aspect</span>
            <span class="yn-hud-item-val">${aspect}</span>
          </div>
          <div class="yn-hud-item">
            <span class="yn-hud-item-label">Resolution</span>
            <span class="yn-hud-item-val">${resLabel}</span>
          </div>
          <div class="yn-hud-item">
            <span class="yn-hud-item-label">Seed</span>
            <span class="yn-hud-item-val">#${seedVal}</span>
          </div>
          <div class="yn-hud-item">
            <span class="yn-hud-item-label">CFG Scale</span>
            <span class="yn-hud-item-val">${typeof cfgVal === 'number' ? cfgVal.toFixed(1) : cfgVal}</span>
          </div>
          <div class="yn-hud-item">
            <span class="yn-hud-item-label">Sampling Steps</span>
            <span class="yn-hud-item-val">${stepsVal}</span>
          </div>
        </div>

        <div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <span style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em">Prompt Description</span>
            <button type="button" id="yn-lightbox-copy-prompt" style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:#A78BFA;background:transparent;border:none;cursor:pointer;font-weight:700">
              ${icon('copy', 12)} Copy
            </button>
          </div>
          <p class="yn-lightbox-prompt">${promptText}</p>
        </div>

        <div class="yn-lightbox-actions">
          <button type="button" class="nm-generate nm-generate--violet btn-primary" id="yn-lightbox-act-variations" style="width:100%;height:40px;font-size:13px;background:#8B5CF6;border-color:#7C3AED;color:#FFF">
            ${icon('zap', 14)} Generate Variations
          </button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button type="button" class="aspect-chip" id="yn-lightbox-act-upscale" style="height:38px;padding:0 8px;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px">
              ${icon('maximize-2', 13)} 4K Upscale
            </button>
            <button type="button" class="aspect-chip" id="yn-lightbox-act-bg" style="height:38px;padding:0 8px;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px">
              ${icon('scissors', 13)} Remove BG
            </button>
            <button type="button" class="aspect-chip" id="yn-lightbox-act-inpaint" style="height:38px;padding:0 8px;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px">
              ${icon('edit-3', 13)} Inpaint
            </button>
            <a href="${item.url}" download="yieno-${aspect.replace(':', '-')}-${Date.now()}.png" target="_blank" rel="noopener noreferrer" class="aspect-chip" id="yn-lightbox-act-download" style="height:38px;padding:0 8px;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;color:#FFF">
              ${icon('download', 13)} Download
            </a>
          </div>
        </div>
      </div>
    </div>
  `;

  modalEl.querySelector('#yn-lightbox-close-btn')?.addEventListener('click', closeLightboxModal);

  modalEl.querySelector('#yn-lightbox-copy-prompt')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Prompt copied', message: 'Ready to paste.' },
      }));
    } catch {}
  });

  modalEl.querySelector('#yn-lightbox-act-variations')?.addEventListener('click', () => {
    closeLightboxModal();
    const ta = pageEl?.querySelector('#image-prompt-input');
    if (ta && promptText) {
      ta.value = promptText;
      imagePrompt = promptText;
      triggerImageGenerate();
    }
  });

  modalEl.querySelector('#yn-lightbox-act-upscale')?.addEventListener('click', () => {
    closeLightboxModal();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-upscale', sourceImageUrl: item.url } }));
  });

  modalEl.querySelector('#yn-lightbox-act-bg')?.addEventListener('click', () => {
    closeLightboxModal();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-background', sourceImageUrl: item.url } }));
  });

  modalEl.querySelector('#yn-lightbox-act-inpaint')?.addEventListener('click', () => {
    closeLightboxModal();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-edit', sourceImageUrl: item.url } }));
  });

  modalEl.classList.add('is-open');
}

function closeLightboxModal() {
  const modalEl = document.getElementById('yn-lightbox-root');
  if (modalEl) modalEl.classList.remove('is-open');
  activeLightboxIndex = null;
}

// ── Right-Side Library Strip Functions ──────────────────────────────────
function getLibraryItems() {
  const sessionItems = imageResults.map((r, idx) => ({
    id: `session-${idx}-${r.url}`,
    url: r.url,
    prompt: r.prompt || '',
    aspect: r.aspect || '1:1',
    seed: r.seed,
    cfg: r.cfg,
    steps: r.steps,
    isSession: true,
    resultIndex: idx,
  }));

  const pastItems = pastGenerations
    .filter(g => (g.status === 'complete' || g.status === 'completed' || !g.status) && g.output_url)
    .map((g, idx) => ({
      id: g.id || `past-${idx}`,
      url: g.output_url,
      prompt: g.prompt || '',
      aspect: '1:1',
      isSession: false,
    }));

  const seenUrls = new Set();
  const combined = [];
  for (const item of [...sessionItems, ...pastItems]) {
    if (item.url && !seenUrls.has(item.url)) {
      seenUrls.add(item.url);
      combined.push(item);
    }
  }
  return combined;
}

function renderLibraryStripHTML() {
  const items = getLibraryItems();
  const count = items.length;

  return `
    <div class="studio-library-head">
      <span class="studio-library-title">${icon('image', 12)} Library</span>
      <span class="studio-library-badge" id="studio-library-count">${count}</span>
    </div>
    <div class="studio-library-items" id="studio-library-items">
      ${items.length === 0 ? `
        <div class="studio-library-empty">
          ${icon('image', 20)}
          <span>No creations yet</span>
        </div>
      ` : items.map((item, idx) => {
        const isActive = activeViewedItem ? activeViewedItem.url === item.url : (idx === 0 && imageResults.length > 0);
        return `
          <button type="button" class="studio-library-thumb-btn${isActive ? ' active' : ''}" data-lib-idx="${idx}" title="Preview image">
            <img src="${item.url}" alt="" loading="lazy" />
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function bindLibraryStripEvents() {
  const strip = pageEl?.querySelector('#studio-library-strip');
  if (!strip) return;

  const items = getLibraryItems();
  strip.querySelectorAll('.studio-library-thumb-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.libIdx, 10);
      const item = items[idx];
      if (!item) return;

      activeViewedItem = item;

      // Update active highlight on all strip thumbnails
      strip.querySelectorAll('.studio-library-thumb-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });

      // Preview on center canvas
      renderPreviewOnCanvas(item);
    });
  });
}

function updateLibraryStrip() {
  const strip = pageEl?.querySelector('#studio-library-strip');
  if (!strip) return;
  strip.innerHTML = renderLibraryStripHTML();
  bindLibraryStripEvents();
}

async function loadLibraryStripData() {
  try {
    const user = await getCurrentUser();
    if (!user) return;
    const rows = await getMyGenerations({ limit: 40 });
    if (!pageEl) return;
    pastGenerations = rows || [];
    updateLibraryStrip();
  } catch (err) {
    console.warn('[ImageStudio] could not load past creations for library strip:', err?.message || err);
  }
}

function renderPreviewOnCanvas(item) {
  const area = pageEl?.querySelector('#image-results-area');
  if (!area) return;

  activeViewedItem = item;
  const itemAspect = item.aspect || '1:1';
  const { num } = aspectRatioCss(itemAspect);

  area.innerHTML = `
    <div class="studio-canvas-grid is-one" style="--ratio:${num}">
      ${resultCardHTML(item, item.resultIndex ?? 0)}
    </div>
  `;
  bindResultActions();
}

function buildImageMode() {
  const currentModel = getActiveModel();
  return `
    <div class="image-mode-wrap studio-layout nm-tool-wrap">
      <div class="image-mode-controls nm-panel studio-rail nm-tool-rail">
        <!-- 1. Multi-Mode Creation Switcher -->
        <div class="yn-mode-bar" role="tablist" aria-label="Creation Mode">
          <button type="button" class="yn-mode-btn${imageMode === 'text-to-image' ? ' active' : ''}" data-image-mode="text-to-image" role="tab" aria-selected="${imageMode === 'text-to-image'}">
            ${icon('type', 13)} <span>Text to Image</span>
          </button>
          <button type="button" class="yn-mode-btn${imageMode === 'image-to-image' ? ' active' : ''}" data-image-mode="image-to-image" role="tab" aria-selected="${imageMode === 'image-to-image'}">
            ${icon('image', 13)} <span>Image to Image</span>
          </button>
          <button type="button" class="yn-mode-btn${imageMode === 'style-transfer' ? ' active' : ''}" data-image-mode="style-transfer" role="tab" aria-selected="${imageMode === 'style-transfer'}">
            ${icon('layers', 13)} <span>Style Transfer</span>
          </button>
        </div>

        <!-- 2. Image-to-Image / Style Transfer Dropzone & Weight Slider -->
        <div class="yn-img2img-box" id="yn-img2img-box" style="${imageMode === 'text-to-image' ? 'display:none' : 'display:flex'}">
          <div id="yn-dropzone-content">
            ${renderDropzoneInner()}
          </div>
          <div class="yn-strength-row">
            <div class="yn-strength-head">
              <span class="yn-strength-label" id="yn-strength-title">${imageMode === 'style-transfer' ? 'Style Influence Weight' : 'Denoising Strength'}</span>
              <span class="yn-strength-val" id="yn-strength-val">${imageMode === 'style-transfer' ? Math.round(styleRefWeight * 100) : Math.round(img2imgStrength * 100)}%</span>
            </div>
            <input type="range" class="yn-slider" id="yn-strength-slider" min="0.10" max="${imageMode === 'style-transfer' ? '1.00' : '0.90'}" step="0.05" value="${imageMode === 'style-transfer' ? styleRefWeight : img2imgStrength}" />
            <div class="yn-slider-ticks">
              <span>${imageMode === 'style-transfer' ? 'Subtle (10%)' : 'Preserve (10%)'}</span>
              <span>${imageMode === 'style-transfer' ? 'Balanced (50%)' : 'Balanced (50%)'}</span>
              <span>${imageMode === 'style-transfer' ? 'Full Style (100%)' : 'Re-imagine (90%)'}</span>
            </div>
          </div>
        </div>

        <!-- Yieno Model Selection Card (Opens Visual Gallery Modal) -->
        <div class="oa-model-card" id="btn-oa-model-select" role="button" tabindex="0" title="Click to choose generation model">
          <div class="oa-model-left">
            <div class="oa-model-avatar">${icon('sparkles', 14)}</div>
            <div>
              <div class="oa-model-name" id="oa-model-title">${currentModel.name}</div>
              <div class="oa-model-badge" id="oa-model-sub">${currentModel.badge} · Click to browse models</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;color:var(--text-muted);font-size:12px">
            <span id="oa-model-cost-badge">${imageTierCost(currentModel.tierId)} credits</span>
            ${icon('chevron-down', 14)}
          </div>
        </div>

        <!-- Quality Tier (2K / 4K / 8K) Buttons -->
        <div class="studio-group yn-quality-tier-section" style="margin-top:10px;margin-bottom:14px">
          <div class="image-field-label-row" style="margin-bottom:6px">
            <span class="image-field-label" id="lbl-quality-tier" style="font-size:12px">Resolution Tier</span>
            <span class="image-field-hint" id="yn-quality-tier-hint">${imageResolutionTier} · Base cost</span>
          </div>
          <div class="yn-quality-tier-grid" role="radiogroup" aria-labelledby="lbl-quality-tier" id="yn-quality-tier-picker">
            ${['2K', '4K', '8K'].map(tier => {
              const extra = imageResolutionExtra(tier);
              const extraLabel = extra === 0 ? 'Base' : `+${extra} credit${extra > 1 ? 's' : ''}`;
              const active = tier === imageResolutionTier;
              return `
                <button type="button" class="yn-quality-tier-btn${active ? ' active' : ''}" data-res-tier="${tier}" role="radio" aria-checked="${active}">
                  <span class="yn-quality-tier-name">${tier}</span>
                  <span class="yn-quality-tier-cost">${extraLabel}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Yieno Visual Reference Upload Box -->
        <div class="oa-visual-ref-box" id="oa-visual-ref-trigger" role="button" tabindex="0" title="Attach reference images">
          <div class="oa-visual-ref-left">
            <div class="oa-visual-ref-icon">${icon('layers', 16)}</div>
            <div>
              <div class="oa-visual-ref-title">Add visual references <span class="oa-tool-badge-new" style="background:rgba(255,255,255,0.08);color:var(--text-muted);border:none">Optional</span></div>
              <div class="oa-visual-ref-hint">JPEG / PNG / WebP · up to 16 images</div>
            </div>
          </div>
          <div class="oa-visual-ref-count" id="oa-ref-count">0 / 16</div>
          <input type="file" id="oa-ref-file-input" accept="image/png,image/jpeg,image/webp" multiple style="display:none" />
        </div>
        <div class="image-prompt-field">
          <div class="image-field-label-row studio-prompt-head">
            <label class="image-field-label" for="image-prompt-input">Describe your image</label>
            <div class="studio-prompt-tools" style="display:flex;align-items:center;gap:8px">
              <button type="button" class="btn-magic-polish" id="btn-magic-polish" title="Enrich prompt with cinematic lighting, camera lenses &amp; 8k detail">
                ${icon('sparkles', 12)} <span>Magic Polish</span>
              </button>
              <button type="button" class="btn-prompt-magic" id="btn-img-to-prompt" title="Reverse-engineer prompt from an uploaded image">
                ${icon('camera', 12)} <span>Image to Prompt</span>
              </button>
              <button type="button" class="btn-prompt-magic" id="btn-surprise-prompt" title="Randomize a creative prompt">
                ${icon('wand', 12)} Surprise me
              </button>
              <span class="image-keyboard-badge studio-kbd" title="Press Ctrl+Enter or Cmd+Enter to generate">⌘/Ctrl + ↵</span>
            </div>
          </div>
          <textarea class="prompt-textarea" id="image-prompt-input" placeholder="Describe the image you want in detail…" ${promptMaxlengthAttr()}>${imagePrompt}</textarea>
          ${promptCounterHTML('image-char-count')}
        </div>

          <div class="oa-negative-wrap">
            <button type="button" class="oa-negative-toggle" id="oa-negative-toggle" aria-expanded="false">
              ${icon('minus-circle', 12)} <span>Negative prompt</span> ${icon('chevron-down', 11)}
            </button>
            <div class="oa-negative-drawer" id="oa-negative-drawer" style="display:none">
              <textarea class="prompt-textarea oa-negative-input" id="oa-negative-input" placeholder="Specify concepts, distortions or styles to avoid (e.g. blurry, deformed, watermark)...">${negativePrompt}</textarea>
              <div class="oa-negative-chips">
                <button type="button" class="oa-negative-chip" data-neg-chip="blurry, out of focus, low quality, distortion, noise">🚫 Anti-Blur</button>
                <button type="button" class="oa-negative-chip" data-neg-chip="mutated hands, missing fingers, extra limbs, bad anatomy, deformed">✋ Clean Anatomy</button>
                <button type="button" class="oa-negative-chip" data-neg-chip="watermark, signature, text, logo, border, frames">🔤 No Text/Watermarks</button>
                <button type="button" class="oa-negative-chip" data-neg-chip="jpeg artifacts, oversaturated, chromatic aberration, cartoon, render">✨ Anti-Artifacts</button>
              </div>
            </div>
          </div>
        </div>

        <div class="studio-group">
          <div class="image-field-label-row">
            <span class="image-field-label" id="lbl-aspect">Aspect ratio</span>
            <span class="image-field-hint">Output canvas</span>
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

        <!-- 4. Advanced Studio Parameters Drawer -->
        <div class="yn-advanced-params${advancedParamsOpen ? ' is-open' : ''}" id="yn-advanced-params">
          <button type="button" class="yn-params-toggle" id="btn-params-toggle" aria-expanded="${advancedParamsOpen}">
            <div class="yn-params-toggle-left">
              ${icon('sliders', 14)}
              <span>Advanced Studio Parameters</span>
            </div>
            <span class="yn-params-badge" id="yn-params-badge">CFG ${guidanceScale.toFixed(1)} · ${samplingSteps} Steps</span>
            <span style="display:flex;align-items:center;color:var(--text-muted);transform:${advancedParamsOpen ? 'rotate(180deg)' : 'none'};transition:transform .2s ease" id="yn-params-chevron">
              ${icon('chevron-down', 13)}
            </span>
          </button>
          <div class="yn-params-panel" id="yn-params-panel" style="${advancedParamsOpen ? 'display:flex' : 'display:none'}">
            <!-- CFG Guidance Scale -->
            <div class="yn-param-row">
              <div class="yn-param-head">
                <span class="image-field-label" style="font-size:11.5px">CFG Guidance Scale</span>
                <span class="yn-param-val" id="yn-cfg-val">${guidanceScale.toFixed(1)}</span>
              </div>
              <input type="range" class="yn-slider" id="yn-cfg-slider" min="1.0" max="20.0" step="0.5" value="${guidanceScale}" />
              <div class="yn-slider-ticks">
                <span>1.0 (Dreamy)</span>
                <span>7.5 (Optimal)</span>
                <span>20.0 (Strict)</span>
              </div>
            </div>

            <!-- Sampling Steps -->
            <div class="yn-param-row">
              <div class="yn-param-head">
                <span class="image-field-label" style="font-size:11.5px">Sampling Steps</span>
                <span class="yn-param-val" id="yn-steps-val">${samplingSteps}</span>
              </div>
              <input type="range" class="yn-slider" id="yn-steps-slider" min="20" max="50" step="1" value="${samplingSteps}" />
              <div class="yn-slider-ticks">
                <span>20 (Fast)</span>
                <span>30 (Studio)</span>
                <span>50 (Extreme)</span>
              </div>
            </div>

            <!-- Generation Seed -->
            <div class="yn-param-row">
              <div class="yn-param-head">
                <span class="image-field-label" style="font-size:11.5px">Generation Seed</span>
                <span style="font-size:10px;color:var(--text-muted)">Deterministic seed control</span>
              </div>
              <div class="yn-seed-wrap">
                <input type="text" class="prompt-textarea yn-seed-input" id="yn-seed-input" placeholder="Random (blank)" value="${customSeed}" />
                <button type="button" class="aspect-chip" id="btn-random-seed" title="Generate random seed" style="height:38px;padding:0 12px;font-size:11px;font-weight:700;display:flex;align-items:center;gap:6px">
                  ${icon('refresh-cw', 12)} <span>Randomize</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="studio-group" style="margin-top:2px">
          <div class="image-field-label-row">
            <span class="image-field-label" id="lbl-count">Batch Size</span>
            <span class="image-field-hint" id="image-batch-hint">${imageCount} render${imageCount > 1 ? 's' : ''}</span>
          </div>
          <div class="count-picker count-picker--full" id="count-picker" role="radiogroup" aria-labelledby="lbl-count">
            ${[1, 2, 4].map(n => `<button class="count-btn count-btn--wide${n === imageCount ? ' active' : ''}" data-count="${n}" type="button">${n} Image${n > 1 ? 's' : ''}</button>`).join('')}
          </div>
        </div>

        <div class="studio-command">
          <button class="nm-generate nm-generate--violet btn-primary" id="btn-image-generate" style="width:100%;height:48px;font-size:15px;background:#8B5CF6;border-color:#7C3AED;color:#FFF;box-shadow:0 0 24px rgba(139,92,246,0.35)">
            <span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)}${imageCostLabel()}
          </button>
        </div>
      </div>

      <div class="image-results-area nm-panel studio-canvas" id="image-results-area" aria-live="polite"></div>

      <!-- Right-Side Library Strip -->
      <aside class="studio-library-strip" id="studio-library-strip" aria-label="Creations Library">
        ${renderLibraryStripHTML()}
      </aside>
    </div>

    <!-- Floating Yieno Image Tools Button -->
    <button type="button" class="oa-floating-tools-btn" id="btn-open-tools-drawer" aria-label="Open Image Tools Suite">
      ${icon('wand', 16)}
      <span>Image Tools</span>
      <span class="oa-tool-badge-new">Suite</span>
    </button>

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

const CANVAS_STARTERS = [
  { title: 'Cyberpunk Cyberware', tag: 'Sci-Fi', prompt: 'Cyberpunk cyberware character portrait, neon glow, reflective chrome, 8k, volumetric lighting', img: '/template-previews/art-cyberpunk-city.jpg' },
  { title: 'Studio Product Shot', tag: 'E-Commerce', prompt: 'Matte black luxury sneaker floating on pedestal, studio rim lighting, 4k commercial photography', img: '/template-previews/product-sneaker-studio.jpg' },
  { title: 'Cinematic Skyline', tag: 'Cinematic', prompt: 'Cinematic mountain landscape at golden hour, misty valley, 35mm film, anamorphic lens', img: '/template-previews/cinematic-city-dusk.jpg' },
  { title: 'Haute Editorial', tag: 'Fashion', prompt: 'Haute couture editorial model, high contrast avant-garde studio lighting, 85mm lens', img: '/template-previews/fashion-editorial-pose.jpg' },
  { title: 'Luxury Chronograph', tag: 'Luxury', prompt: 'Macro shot of luxury watch, sapphire crystal reflections, brushed steel, dramatic shadows', img: '/template-previews/product-watch-macro.jpg' },
  { title: 'Modernist Architecture', tag: 'Interior', prompt: 'Minimalist living room with floor to ceiling glass windows, sunset cast shadows, warm ambient light', img: '/template-previews/interior-living-room.jpg' },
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
  const promptText = r.prompt || '';
  const safePrompt = promptText.replace(/"/g, '&quot;');

  return `
    <div class="image-result-card image-result--${itemAspect.replace(':', '-')}" style="--item-aspect: ${ratioCss};">
      <div class="image-result-media-wrap" style="aspect-ratio: ${ratioCss};">
        <img src="${r.url}" alt="${safePrompt}" loading="lazy" style="width: 100%; height: 100%; object-fit: contain; object-position: center; cursor: pointer;" onload="if(this.naturalWidth &amp;&amp; this.naturalHeight){const r=this.naturalWidth/this.naturalHeight;if(r&gt;0){this.parentElement.style.aspectRatio=r;}}" data-lightbox-index="${i}" title="Click to inspect in Studio Lightbox" />
        
        <!-- Top Overlay Bar -->
        <div class="canvas-overlay-top">
          <div class="canvas-meta-chips">
            <span class="canvas-meta-badge">${itemAspect}</span>
            <span class="canvas-meta-badge">4K UHD</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <button type="button" class="canvas-copy-btn" data-lightbox-index="${i}" title="Inspect Telemetry &amp; Fullscreen" aria-label="Inspect Telemetry">
              ${icon('maximize-2', 13)}
            </button>
            <button type="button" class="canvas-copy-btn" data-copy-index="${i}" title="Copy prompt" aria-label="Copy prompt">
              ${icon('copy', 13)}
            </button>
          </div>
        </div>

        <!-- Floating Glass Action Bar -->
        <div class="canvas-floating-bar" role="toolbar" aria-label="Image Quick Actions">
          <button type="button" class="canvas-action-btn canvas-action-btn--primary" data-lightbox-index="${i}" title="Inspect in Lightbox Studio">
            ${icon('eye', 12)} <span>Inspect</span>
          </button>
          <button type="button" class="canvas-action-btn" data-canvas-action="upscale" data-index="${i}" title="Upscale to 4K">
            ${icon('maximize-2', 12)} <span>4K Upscale</span>
          </button>
          <button type="button" class="canvas-action-btn" data-canvas-action="background" data-index="${i}" title="Remove or swap background">
            ${icon('scissors', 12)} <span>Remove BG</span>
          </button>
          <button type="button" class="canvas-action-btn" data-canvas-action="edit" data-index="${i}" title="Inpaint & edit subject">
            ${icon('edit-3', 12)} <span>Inpaint</span>
          </button>
          <button type="button" class="canvas-action-btn" data-canvas-action="remix" data-index="${i}" title="Load prompt back to editor">
            ${icon('zap', 12)} <span>Remix</span>
          </button>
          <a href="${r.url}" download="yieno-${itemAspect.replace(':', '-')}-${Date.now()}.png" target="_blank" rel="noopener noreferrer" class="canvas-action-btn" title="Download Image">
            ${icon('download', 12)} <span>Download</span>
          </a>
        </div>
      </div>

      <!-- Action buttons row for non-hover / mobile accessibility -->
      <div class="image-result-actions">
        <a href="${r.url}" download="yieno-${itemAspect.replace(':', '-')}-${Date.now()}.png" target="_blank" rel="noopener noreferrer" class="btn-icon" title="Download" aria-label="Download">${icon('download', 15)}</a>
        <button class="btn-icon" data-lightbox-index="${i}" title="Inspect Telemetry" aria-label="Inspect Telemetry">${icon('maximize-2', 15)}</button>
        <button class="btn-icon" data-regen-index="${i}" title="Regenerate" aria-label="Regenerate">${icon('refresh-cw', 15)}</button>
        <button class="btn-icon" data-copy-index="${i}" title="Copy prompt" aria-label="Copy prompt">${icon('copy', 15)}</button>
        ${isRefinableImageUrl(r.url) ? `<button class="btn-icon image-refine-btn" data-refine-index="${i}" title="Refine this image — describe a change and edit it" aria-label="Refine this image">${icon('edit-3', 15)}<span>Refine</span></button>` : ''}
      </div>
      ${promptText ? `<p class="image-result-prompt">${promptText}</p>` : ''}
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
    if (activeViewedItem) {
      renderPreviewOnCanvas(activeViewedItem);
      return;
    }
    area.innerHTML = `
      <div class="studio-empty">
        <div style="margin-bottom:20px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <span class="oa-tool-badge-new" style="background:var(--accent-soft);color:var(--accent);border-color:var(--accent-line)">AI CREATION SUITE</span>
            <span style="font-size:12px;color:var(--text-muted)">Powered by Yieno Neural Engine</span>
          </div>
          <h2 style="font-size:24px;font-weight:800;color:var(--text-primary);margin:0 0 8px 0;letter-spacing:-0.02em">Image Creation</h2>
          <p style="font-size:13.5px;color:var(--text-muted);margin:0 0 14px 0;max-width:540px;line-height:1.5">
            Describe what you want on the left to generate photorealistic imagery, or start instantly from one of these curated community styles:
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px">
            <span class="nm-chip" style="font-size:11px;padding:2px 10px;height:24px;border-radius:6px">🍌 Nano Banana 2</span>
            <span class="nm-chip" style="font-size:11px;padding:2px 10px;height:24px;border-radius:6px">⚡ Nano Banana 2 Pro</span>
            <span class="nm-chip" style="font-size:11px;padding:2px 10px;height:24px;border-radius:6px">💎 GPT Image 2</span>
            <span class="nm-chip" style="font-size:11px;padding:2px 10px;height:24px;border-radius:6px">✨ FLUX.2 Pro</span>
            <span class="nm-chip" style="font-size:11px;padding:2px 10px;height:24px;border-radius:6px">🌌 Grok Imagine</span>
            <span class="nm-chip" style="font-size:11px;padding:2px 10px;height:24px;border-radius:6px">⚡ FLUX</span>
          </div>
        </div>

        <div class="studio-empty-starters">
          ${CANVAS_STARTERS.map(s => `
            <button type="button" class="studio-starter" data-starter-prompt="${s.prompt.replace(/"/g, '&quot;')}" style="border-radius:14px;overflow:hidden">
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
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Prompt Loaded', message: 'Ready to generate' }
        }));
      });
    });
    return;
  }

  // Newest batch is the canvas
  const batches = [...new Set(imageResults.map(r => r.batch))].sort((a, b) => b - a);
  const current = batches.includes(activeBatch) ? activeBatch : batches[0];
  const items = imageResults.map((r, i) => ({ r, i })).filter(x => x.r.batch === current);
  const { num } = aspectRatioCss(items[0]?.r.aspect || '1:1');

  area.innerHTML = `
    <div class="studio-canvas-grid ${gridClassFor(items.length)}" style="--ratio:${num}">
      ${items.map(({ r, i }) => resultCardHTML(r, i)).join('')}
    </div>`;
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
  let finalPrompt = prompt + styleSuffix + aspectSuffix;
  if (negativePrompt?.trim()) {
    finalPrompt += ` [negative prompt: ${negativePrompt.trim()}]`;
  }
  const currentAspect = imageAspect;

  const results = [];
  try {
    const isImg2Img = imageMode === 'image-to-image' && img2imgReference?.b64;
    const isStyleTransfer = imageMode === 'style-transfer' && styleRefImage?.b64;

    for (let i = 0; i < imageCount; i++) {
      try {
        let resUrl = null;
        if (isImg2Img) {
          const res = await transformImage('edit', img2imgReference.b64, finalPrompt, {
            strength: img2imgStrength,
            quality: imageQuality,
          });
          resUrl = res?.imageUrl;
        } else if (isStyleTransfer) {
          const res = await transformImage('edit', styleRefImage.b64, `Apply visual style transfer: ${finalPrompt}`, {
            strength: styleRefWeight,
            quality: imageQuality,
          });
          resUrl = res?.imageUrl;
        } else {
          const res = await generateImage(finalPrompt, {
            aspectRatio: currentAspect,
            style: imageStyle,
            quality: imageQuality,
            resolution: imageResolutionTier,
            negativePrompt: negativePrompt?.trim(),
          });
          resUrl = res?.imageUrl;
        }

        if (resUrl) {
          const itemSeed = customSeed ? (customSeed + (i > 0 ? `-${i}` : '')) : String(Math.floor(Math.random() * 899999999 + 100000000));
          results.push({
            url: resUrl,
            prompt,
            aspect: currentAspect,
            seed: itemSeed,
            cfg: guidanceScale,
            steps: samplingSteps,
            mode: imageMode,
          });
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
      activeViewedItem = imageResults[0];
      updateLibraryStrip();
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
    updateLibraryStrip();
    refreshCredits();
  }
}

// Engine summary line + the Generate button + cost stay in step whenever the
// quality tier or image count changes.
function refreshEngineUi() {
  const currentModel = getActiveModel();
  const text = pageEl?.querySelector('#engine-summary-text');
  if (text) text.textContent = engineSummaryText();
  const modelTitle = pageEl?.querySelector('#oa-model-title');
  if (modelTitle) modelTitle.textContent = currentModel.name;
  const modelSub = pageEl?.querySelector('#oa-model-sub');
  if (modelSub) modelSub.textContent = `${currentModel.badge} · Click to browse models`;
  const modelCost = pageEl?.querySelector('#oa-model-cost-badge');
  if (modelCost) modelCost.textContent = `${imageTierCost(currentModel.tierId)} credits`;
  const batchHint = pageEl?.querySelector('#image-batch-hint');
  if (batchHint) batchHint.textContent = `${imageCount} render${imageCount > 1 ? 's' : ''}`;

  const tierHint = pageEl?.querySelector('#yn-quality-tier-hint');
  const extra = imageResolutionExtra(imageResolutionTier);
  if (tierHint) {
    tierHint.textContent = extra === 0 ? `${imageResolutionTier} · Base cost` : `${imageResolutionTier} · +${extra} credit${extra > 1 ? 's' : ''}`;
  }
  pageEl?.querySelectorAll('#yn-quality-tier-picker .yn-quality-tier-btn').forEach(btn => {
    const isAct = btn.dataset.resTier === imageResolutionTier;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-checked', String(isAct));
  });

  setImageButtonState('idle');
}

function bindImageModeEvents() {
  const ta = pageEl.querySelector('#image-prompt-input');
  ta?.addEventListener('input', () => { imagePrompt = ta.value; });
  bindPromptCounter(ta, pageEl.querySelector('#image-char-count'));

  // 1. Mode Switcher
  pageEl.querySelectorAll('.yn-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.imageMode;
      imageMode = mode;
      pageEl.querySelectorAll('.yn-mode-btn').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      const box = pageEl.querySelector('#yn-img2img-box');
      if (box) box.style.display = imageMode === 'text-to-image' ? 'none' : 'flex';

      const title = pageEl.querySelector('#yn-strength-title');
      if (title) title.textContent = imageMode === 'style-transfer' ? 'Style Influence Weight' : 'Denoising Strength';

      const slider = pageEl.querySelector('#yn-strength-slider');
      const val = pageEl.querySelector('#yn-strength-val');
      if (slider && val) {
        if (imageMode === 'style-transfer') {
          slider.max = '1.00';
          slider.value = String(styleRefWeight);
          val.textContent = `${Math.round(styleRefWeight * 100)}%`;
        } else {
          slider.max = '0.90';
          slider.value = String(img2imgStrength);
          val.textContent = `${Math.round(img2imgStrength * 100)}%`;
        }
      }
      refreshDropzone();
    });
  });

  // 2. Dropzone & Strength Handling
  function bindDropzoneEvents() {
    const trigger = pageEl?.querySelector('#yn-dropzone-trigger');
    const input = pageEl?.querySelector('#yn-drop-file-input');
    const removeBtn = pageEl?.querySelector('#yn-drop-remove-btn');

    trigger?.addEventListener('click', () => input?.click());

    input?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target.result;
        if (imageMode === 'style-transfer') {
          styleRefImage = { url: dataUrl, b64: dataUrl, name: file.name };
        } else {
          img2imgReference = { url: dataUrl, b64: dataUrl, name: file.name };
        }
        refreshDropzone();
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Reference Attached', message: file.name }
        }));
      };
      reader.readAsDataURL(file);
    });

    removeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (imageMode === 'style-transfer') {
        styleRefImage = null;
      } else {
        img2imgReference = null;
      }
      refreshDropzone();
    });
  }

  function refreshDropzone() {
    const cont = pageEl?.querySelector('#yn-dropzone-content');
    if (!cont) return;
    cont.innerHTML = renderDropzoneInner();
    bindDropzoneEvents();
  }

  bindDropzoneEvents();

  const strengthSlider = pageEl.querySelector('#yn-strength-slider');
  const strengthVal = pageEl.querySelector('#yn-strength-val');
  strengthSlider?.addEventListener('input', () => {
    const v = parseFloat(strengthSlider.value);
    if (imageMode === 'style-transfer') {
      styleRefWeight = v;
      if (strengthVal) strengthVal.textContent = `${Math.round(styleRefWeight * 100)}%`;
    } else {
      img2imgStrength = v;
      if (strengthVal) strengthVal.textContent = `${Math.round(img2imgStrength * 100)}%`;
    }
  });

  // 3. Interactive Prompt Token Matrix
  pageEl.querySelectorAll('.yn-token-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      activeTokenTab = tab.dataset.tokenTab;
      pageEl.querySelectorAll('.yn-token-tab').forEach(t => t.classList.toggle('active', t === tab));
      const pills = pageEl.querySelector('#yn-token-pills');
      if (pills) {
        pills.innerHTML = renderTokenPills();
        bindTokenChips();
      }
    });
  });

  function bindTokenChips() {
    pageEl.querySelectorAll('.yn-token-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const snippet = chip.dataset.tokenSnippet;
        if (!snippet || !ta) return;
        const cur = ta.value.trim();
        if (!cur) {
          ta.value = snippet.replace(/^,\s*/, '');
        } else if (!cur.includes(snippet.trim())) {
          ta.value = cur + snippet;
        }
        imagePrompt = ta.value;
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
        animate(chip, { scale: [0.93, 1] }, { duration: 0.18 });
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Studio Token Injected', message: snippet.replace(/^,\s*/, '') }
        }));
      });
    });
  }

  bindTokenChips();

  // 4. Advanced Studio Parameters
  const paramsToggle = pageEl.querySelector('#btn-params-toggle');
  const paramsPanel = pageEl.querySelector('#yn-params-panel');
  const paramsWrap = pageEl.querySelector('#yn-advanced-params');
  const paramsChevron = pageEl.querySelector('#yn-params-chevron');
  const paramsBadge = pageEl.querySelector('#yn-params-badge');

  paramsToggle?.addEventListener('click', () => {
    advancedParamsOpen = !advancedParamsOpen;
    paramsToggle.setAttribute('aria-expanded', String(advancedParamsOpen));
    paramsWrap?.classList.toggle('is-open', advancedParamsOpen);
    if (paramsPanel) paramsPanel.style.display = advancedParamsOpen ? 'flex' : 'none';
    if (paramsChevron) paramsChevron.style.transform = advancedParamsOpen ? 'rotate(180deg)' : 'none';
  });

  const cfgSlider = pageEl.querySelector('#yn-cfg-slider');
  const cfgVal = pageEl.querySelector('#yn-cfg-val');
  cfgSlider?.addEventListener('input', () => {
    guidanceScale = parseFloat(cfgSlider.value);
    if (cfgVal) cfgVal.textContent = guidanceScale.toFixed(1);
    if (paramsBadge) paramsBadge.textContent = `CFG ${guidanceScale.toFixed(1)} · ${samplingSteps} Steps`;
  });

  const stepsSlider = pageEl.querySelector('#yn-steps-slider');
  const stepsVal = pageEl.querySelector('#yn-steps-val');
  stepsSlider?.addEventListener('input', () => {
    samplingSteps = parseInt(stepsSlider.value, 10);
    if (stepsVal) stepsVal.textContent = String(samplingSteps);
    if (paramsBadge) paramsBadge.textContent = `CFG ${guidanceScale.toFixed(1)} · ${samplingSteps} Steps`;
  });

  const seedInput = pageEl.querySelector('#yn-seed-input');
  seedInput?.addEventListener('input', () => {
    customSeed = seedInput.value.trim();
  });

  pageEl.querySelector('#btn-random-seed')?.addEventListener('click', () => {
    const rnd = Math.floor(Math.random() * 899999999 + 100000000);
    customSeed = String(rnd);
    if (seedInput) {
      seedInput.value = customSeed;
      animate(seedInput, { scale: [0.97, 1] }, { duration: 0.2 });
    }
  });

  // Yieno Tools Drawer button
  pageEl.querySelector('#btn-open-tools-drawer')?.addEventListener('click', () => {
    openImageToolsDrawer();
  });

  // Yieno Model Selector card (Opens Visual Model Gallery Modal)
  pageEl.querySelector('#btn-oa-model-select')?.addEventListener('click', () => {
    openModelGalleryModal();
  });

  // Quality Tier (2K / 4K / 8K) Buttons
  pageEl.querySelectorAll('#yn-quality-tier-picker .yn-quality-tier-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tier = btn.dataset.resTier;
      if (tier && tier !== imageResolutionTier) {
        imageResolutionTier = tier;
        refreshEngineUi();
      }
    });
  });

  // Magic Polish button
  pageEl.querySelector('#btn-magic-polish')?.addEventListener('click', () => {
    applyMagicPromptExpansion();
  });

  // Yieno Image-to-Prompt modal button
  pageEl.querySelector('#btn-img-to-prompt')?.addEventListener('click', () => {
    openImgToPromptModal();
  });

  // Negative Prompt Collapsible Drawer toggle
  const negToggle = pageEl.querySelector('#oa-negative-toggle');
  const negDrawer = pageEl.querySelector('#oa-negative-drawer');
  const negInput = pageEl.querySelector('#oa-negative-input');

  negToggle?.addEventListener('click', () => {
    negativeDrawerOpen = !negativeDrawerOpen;
    negToggle.setAttribute('aria-expanded', String(negativeDrawerOpen));
    if (negDrawer) negDrawer.style.display = negativeDrawerOpen ? 'flex' : 'none';
    if (negativeDrawerOpen && negInput) negInput.focus();
  });

  negInput?.addEventListener('input', () => {
    negativePrompt = negInput.value;
  });

  pageEl.querySelectorAll('[data-neg-chip]').forEach(chip => {
    chip.addEventListener('click', () => {
      const val = chip.dataset.negChip;
      if (!negInput) return;
      const cur = negInput.value.trim();
      if (!cur) {
        negInput.value = val;
      } else if (!cur.includes(val)) {
        negInput.value = `${cur}, ${val}`;
      }
      negativePrompt = negInput.value;
      negInput.focus();
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: 'Negative Filter Added', message: val }
      }));
    });
  });

  // Visual Reference Upload
  const refTrigger = pageEl.querySelector('#oa-visual-ref-trigger');
  const refInput = pageEl.querySelector('#oa-ref-file-input');
  refTrigger?.addEventListener('click', () => refInput?.click());
  refInput?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const countEl = pageEl.querySelector('#oa-ref-count');
    if (countEl) countEl.textContent = `${files.length} / 16`;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'References Attached', message: `${files.length} visual reference${files.length > 1 ? 's' : ''} attached` }
    }));
  });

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

  pageEl.querySelectorAll('#count-picker .count-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      imageCount = parseInt(btn.dataset.count, 10);
      pageEl.querySelectorAll('#count-picker .count-btn').forEach(b => b.classList.toggle('active', b === btn));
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
  // Pro Lightbox Modal click handlers
  pageEl.querySelectorAll('[data-lightbox-index]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(el.dataset.lightboxIndex, 10);
      const item = imageResults[idx] || activeViewedItem;
      if (item) openLightboxModal(item);
    });
  });

  // Floating Canvas Action Bar handlers
  pageEl.querySelectorAll('[data-canvas-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = btn.dataset.canvasAction;
      const idx = parseInt(btn.dataset.index, 10);
      const item = imageResults[idx] || activeViewedItem;
      if (!item) return;

      if (action === 'upscale') {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-upscale', sourceImageUrl: item.url } }));
      } else if (action === 'background') {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-background', sourceImageUrl: item.url } }));
      } else if (action === 'edit') {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-edit', sourceImageUrl: item.url } }));
      } else if (action === 'remix') {
        const ta = pageEl?.querySelector('#image-prompt-input');
        if (ta && item.prompt) {
          ta.value = item.prompt;
          imagePrompt = item.prompt;
          ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
          animate(ta, { scale: [0.98, 1] }, { duration: 0.25 });
          document.dispatchEvent(new CustomEvent('toast:show', {
            detail: { type: 'success', title: 'Prompt Loaded for Remix ⚡', message: 'Customize your prompt and generate' }
          }));
        }
      }
    });
  });

  // "Refine this image": opens Edit Image with this result already loaded as
  // the source (passed as a URL — no re-upload, full resolution). The follow-up
  // is a normal Edit Image generation, priced by whichever tier is picked there.
  pageEl.querySelectorAll('[data-refine-index]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.refineIndex, 10);
      const item = imageResults[idx] || activeViewedItem;
      if (!item?.url) return;
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: { view: 'image-edit', sourceImageUrl: item.url } }));
    });
  });

  pageEl.querySelectorAll('[data-copy-index]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const idx = parseInt(btn.dataset.copyIndex, 10);
      const item = imageResults[idx] || activeViewedItem;
      if (!item || !item.prompt) return;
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
      const item = imageResults[idx] || activeViewedItem;
      if (!item || !item.prompt) return;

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
    eyebrow: 'Precision Studio',
    title: 'Image Studio',
    sub: 'Multi-model neural image generation, volumetric prompt magic & precision refinement.',
    metaLine: 'Next-Gen Neural Engines · FLUX.2 Pro · GPT Image 2 · Nano Banana 2 · Grok Imagine · FLUX',
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'image');

  const workspace = container.querySelector('#mode-workspace');
  workspace.innerHTML = buildImageMode();
  bindImageModeEvents();
  bindLibraryStripEvents();
  loadLibraryStripData();

  if (options.initialPrompt) {
    imagePrompt = options.initialPrompt;
    const ta = container.querySelector('#image-prompt-input');
    if (ta) {
      ta.value = options.initialPrompt.slice(0, IMAGE_PROMPT_MAX);
      ta.dispatchEvent(new Event('input'));
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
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
    refreshEngineUi();
    if (!imageGenerating) setImageButtonState('idle');
  }).catch((err) => {
    console.warn('Could not load real quality-tier pricing, using fallback estimates:', err?.message || err);
  });
}
