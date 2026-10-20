/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
import { transformImage, getEditQualityPricing, isRefinableImageUrl, uploadEditSourceImage } from '../services/novaApi.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { synthesisHudHTML, startSynthesisTimer, stopSynthesisTimer } from '../services/synthesisHud.js';
import { IMAGE_PROMPT_MAX, promptMaxlengthAttr, promptCounterHTML, bindPromptCounter } from '../services/promptCounter.js';

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const SAMPLE_PRESETS = [
  { id: 'perfume', tag: 'Product', label: 'Luxury Perfume', src: '/template-previews/product-perfume-bottle.jpg', prompt: 'Gold rim lighting, dramatic black pedestal reflections' },
  { id: 'portrait', tag: 'Portrait', label: 'Studio Portrait', src: '/template-previews/portrait-studio-headshot.jpg', prompt: 'Cinematic 85mm portrait, warm golden hour tones' },
  { id: 'sneaker', tag: 'E-commerce', label: 'Sneaker', src: '/template-previews/product-sneaker-studio.jpg', prompt: 'Pastel studio lighting, soft shadows, floating angle' },
  { id: 'watch', tag: 'Product', label: 'Macro Watch', src: '/template-previews/product-watch-macro.jpg', prompt: 'Brushed steel texture, high clarity macro view' },
  { id: 'interior', tag: 'Interior', label: 'Living Room', src: '/template-previews/interior-living-room.jpg', prompt: 'Sunlit modern minimalist loft architecture' },
];

const TOOL_CONFIGS = {
  imageVariations: {
    how: ['Add a source image', 'Optionally describe a direction, like a colour or mood', 'Get new versions that keep the original composition'],
    title: 'Image Variations',
    tagline: 'Create aesthetic, faithful variations of any source image.',
    placeholder: 'Optional creative direction (e.g. "Add vibrant neon hues and volumetric fog")',
    defaultPrompt: 'Create a stunning creative variation preserving core composition',
  },
  upscale: {
    how: ['Add the image you want sharper', 'Optionally say which details matter, like eyes or fabric', 'Get a cleaner, higher-detail version to download'],
    title: 'Image Upscale',
    tagline: 'Enhance clarity, edge sharpness, and micro-details.',
    placeholder: 'Optional enhancement focus (e.g. "Sharpen eye reflections, fabric textures")',
    defaultPrompt: 'Ultra high-definition remaster with enhanced micro-details and textures',
  },
  expand: {
    how: ['Add the image you want to extend', 'Describe what should appear around it', 'Get a wider canvas that continues the scene'],
    title: 'Expand Image',
    tagline: 'Outpaint and extend your canvas into wider aspect ratios seamlessly.',
    placeholder: 'Describe extended scene surroundings (e.g. "Lush garden and mountains in background")',
    defaultPrompt: 'Extend the environment naturally with seamless panoramic lighting',
  },
  editImage: {
    how: ['Add the image you want to change', 'Describe the edit in a sentence', 'Get the same image with just that change'],
    title: 'Edit Image',
    tagline: 'Modify elements, colors, and styling using targeted text prompts.',
    placeholder: 'Describe your edit (e.g. "Change the jacket color to emerald velvet, add golden sunset lighting")',
    defaultPrompt: 'Edit the scene with cinematic precision',
  },
  changeBg: {
    how: ['Add a photo with a clear subject', 'Describe the new background', 'Get your subject placed in the new scene'],
    title: 'Change Background',
    tagline: 'Isolate the foreground subject and generate an entirely new environment.',
    placeholder: 'Describe the new backdrop (e.g. "Tokyo cyberpunk street at night with neon puddles")',
    defaultPrompt: 'Place subject on a clean luxury studio background with dramatic rim lighting',
  },
  faceSwap: {
    how: ['Add a portrait photo', 'Describe the styling or lighting you want', 'Get a refined, blended result'],
    title: 'Face Swap',
    tagline: 'Transform face features and style using AI reference blending.',
    placeholder: 'Describe styling or face lighting adjustments',
    defaultPrompt: 'Seamless facial identity refinement and photorealistic blending',
  },
};

/**
 * @param {HTMLElement} container
 * @param {object} tool  toolsConfig.js entry
 * @param {{ sourceImageUrl?: string }} [options]  from navigate(): `sourceImageUrl`
 *   opens the page with that image already in the source slot ("Refine this
 *   image" from Create Image) — see setRemoteSource() below.
 */
export function mountLiveImageToolPage(container, tool, options = {}) {
  const config = TOOL_CONFIGS[tool.id] || {
    title: tool.title,
    tagline: tool.desc,
    placeholder: 'Describe your transformation…',
    defaultPrompt: `AI transformation for ${tool.title}`,
  };

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Image Studio',
    title: config.title,
    sub: `${config.tagline}`,
    metaLine: 'AI image transformation · Instant rendering · PNG output',
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'image');

  const root = container.querySelector('#mode-workspace');
  // The picture the server edits: always a URL to an ORIGINAL, full-resolution file in the
  // user's own storage (an upload, a sample, or a Create Image result). Nothing is ever
  // shrunk or re-encoded in the browser — doing that (512px JPEG) is what used to make
  // edited faces come out wrong.
  let currentSourceRemoteUrl = null;
  // What the source thumbnail / "Source Image" pane shows (an upload preview, or — after
  // "Refine again" — the previous result).
  let currentSourceUrl = null;
  // Re-edit chain. A model re-painting its own earlier output loses detail every pass, so a
  // second edit is NOT applied to the first result. It is applied to the original, with every
  // instruction so far listed in order. `applied` = instructions behind the result on screen.
  let applied = [];
  let uploadsInFlight = 0;
  let currentResultUrl = null;
  let isProcessing = false;

  // Same tier selector as Create Image (see ImageStudio.js's QUALITY_TIERS)
  // — `label` deliberately shows the real model brand name (explicit
  // product decision) — the underlying provider (fal.ai) and raw endpoint
  // strings still never appear, only the brand name. `fallbackCost` is
  // only shown until the real, server-configured price loads
  // (getEditQualityPricing() below); Premium varies by tool (Upscale
  // forces 4K, so it's pricier — see api/_lib/credits.js's editPremium
  // comment). Upscale excludes GPT Image 2 and FLUX.2 Pro: neither of
  // those models' edit endpoints has a resolution knob, so they can't
  // actually deliver a higher-resolution result there — offering them
  // would be misleading (matches api/image-tools.js's allowedTiersFor()).
  const ALL_QUALITY_TIERS = [
    { id: 'standard', label: 'Nano Banana 2',   fallbackCost: tool.credits || 4 },
    { id: 'premium',  label: 'Nano Banana 2 Pro', fallbackCost: tool.id === 'upscale' ? 15 : 8 },
    { id: 'sharp',    label: 'GPT Image 2',     fallbackCost: 6 },
    { id: 'creative', label: 'Grok Imagine',    fallbackCost: 4 },
    { id: 'studio',   label: 'FLUX.2 Pro',      fallbackCost: 7 },
  ];
  const QUALITY_TIERS = tool.id === 'upscale'
    ? ALL_QUALITY_TIERS.filter(t => t.id !== 'sharp' && t.id !== 'studio')
    : ALL_QUALITY_TIERS;
  let selectedQuality = 'standard';
  let qualityPricing = null; // real server-fetched { standard, premium, sharp, creative, studio } once loaded

  function tierCost(tierId) {
    const real = qualityPricing?.[tierId];
    if (typeof real === 'number') return real;
    return QUALITY_TIERS.find(t => t.id === tierId)?.fallbackCost ?? 1;
  }

  function creditButtonText() {
    const cost = tierCost(selectedQuality);
    return `Transform Image — ${cost} star${cost > 1 ? 's' : ''}`;
  }

  root.innerHTML = `
    <div class="image-mode-wrap studio-layout nm-tool-wrap">
      <div class="image-mode-controls nm-panel studio-rail nm-tool-rail">
        <div class="image-field-label-row">
          <label class="image-field-label">1. Choose Source Image</label>
          <span class="image-field-hint">PNG, JPG, WebP</span>
        </div>

        <div class="live-tool-upload-box" id="drop-zone">
          <input type="file" id="source-file-input" accept="image/*" class="live-tool-file-input">
          <div class="live-tool-upload-content" id="upload-content">
            <div class="live-tool-upload-icon">${icon('upload-cloud', 24)}</div>
            <p class="live-tool-upload-title">Click to upload or drag & drop</p>
            <p class="live-tool-upload-sub">Max size 10MB · Best with high-res photos</p>
          </div>
          <div class="live-tool-preview-thumb" id="source-thumb" style="display:none">
            <img id="source-thumb-img" src="" alt="Source preview">
            <button type="button" class="live-tool-remove-btn" id="btn-remove-source" title="Remove image">${icon('x', 14)}</button>
          </div>
        </div>

        <p class="image-field-note" id="refine-note" style="display:none;margin-top:10px">Refining your picture: each new edit is applied to your original image together with your earlier changes, so quality doesn’t drop with every pass. Describe the next change below; each refinement is a new generation, charged like any Edit Image.</p>

        <!-- Sample Presets Strip -->
        <div class="live-tool-presets-section">
          <div class="live-tool-presets-label">Or try with a preset:</div>
          <div class="live-tool-presets-grid">
            ${SAMPLE_PRESETS.map(p => `
              <button type="button" class="live-tool-preset-btn" data-preset-src="${p.src}" data-preset-prompt="${escHtml(p.prompt)}">
                <img src="${p.src}" alt="${p.label}" class="live-tool-preset-thumb" loading="lazy">
                <span class="live-tool-preset-title">${p.label}</span>
              </button>
            `).join('')}
          </div>
        </div>

        ${tool.id === 'changeBg' ? `
        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Subject Preservation</label>
            <span class="image-field-hint">Automatic</span>
          </div>
          <p class="image-field-note">This tool masks your subject and only repaints the background, so it's locked in automatically — no intensity to tune.</p>
        </div>` : `
        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Subject Preservation</label>
            <span class="image-field-hint">Control edit intensity</span>
          </div>
          <div class="count-picker count-picker--full" id="strength-picker">
            <button class="count-btn count-btn--wide active" data-strength="0.24" type="button">🔒 Lock Subject</button>
            <button class="count-btn count-btn--wide" data-strength="0.36" type="button">Balanced</button>
            <button class="count-btn count-btn--wide" data-strength="0.52" type="button">Creative</button>
          </div>
        </div>`}

        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Quality</label>
            <span class="image-field-hint">Pick a tier before generating</span>
          </div>
          <div class="aspect-picker-grid" id="quality-picker" role="radiogroup" aria-label="Quality tier">
            ${QUALITY_TIERS.map(t => `
              <button class="aspect-chip${t.id === selectedQuality ? ' active' : ''}" data-quality="${t.id}" type="button" role="radio" aria-checked="${t.id === selectedQuality}">
                <span class="aspect-chip-ratio">${t.label}</span>
                <span class="aspect-chip-sub" data-quality-cost="${t.id}">${tierCost(t.id)} star${tierCost(t.id) > 1 ? 's' : ''}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="image-mode-divider"></div>

          <div class="image-prompt-field">
          <div class="image-field-label-row">
            <label class="image-field-label">2. Transformation Instruction</label>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="image-keyboard-badge" title="Press Ctrl+Enter or Cmd+Enter to transform">⌘/Ctrl + ↵</span>
              <span class="image-field-hint" id="transform-cost-hint">${tierCost(selectedQuality)} star${tierCost(selectedQuality) > 1 ? 's' : ''}</span>
            </div>
          </div>
          <textarea class="prompt-textarea" id="transform-prompt-input" placeholder="${config.placeholder} (Press Ctrl+Enter to transform)" rows="3" ${promptMaxlengthAttr()}></textarea>
          ${promptCounterHTML('transform-char-count')}
        </div>

        <div class="image-mode-actions" style="margin-top: 16px;">
          <button class="nm-generate" id="btn-transform-generate">
            <span class="nm-surge" aria-hidden="true"></span>
            ${icon('zap', 16)} ${creditButtonText()}
          </button>
          <a class="image-template-link" href="/image" data-view="image">← All Image tools</a>
        </div>
      </div>

      <div class="image-results-area nm-panel studio-canvas" id="transform-results-area">
        <div class="studio-empty" id="transform-empty-view">
          <div class="studio-empty-icon">${icon(tool.icon || 'image', 26)}</div>
          <h3>Ready for ${config.title}</h3>
          <p>${config.how ? config.how[0] : 'Add an image'} on the left, or start from one of these:</p>
          <div class="studio-empty-starters">
            ${SAMPLE_PRESETS.slice(0, 3).map(p => `
              <button type="button" class="studio-starter" data-empty-sample="${p.src}" aria-label="Use sample: ${p.label}">
                <img src="${p.src}" alt="" loading="lazy">
                <span class="studio-starter-tag">${p.tag}</span>
                <span class="studio-starter-name">${p.label}</span>
              </button>`).join('')}
          </div>
        </div>
        <div class="live-tool-result-display" id="transform-result-view" style="display:none"></div>
      </div>
    </div>`;

  const fileInput = root.querySelector('#source-file-input');
  const dropZone = root.querySelector('#drop-zone');
  const uploadContent = root.querySelector('#upload-content');
  const thumbWrap = root.querySelector('#source-thumb');
  const thumbImg = root.querySelector('#source-thumb-img');
  const removeBtn = root.querySelector('#btn-remove-source');
  const promptInput = root.querySelector('#transform-prompt-input');
  bindPromptCounter(promptInput, root.querySelector('#transform-char-count'));
  const generateBtn = root.querySelector('#btn-transform-generate');
  const emptyView = root.querySelector('#transform-empty-view');
  const resultView = root.querySelector('#transform-result-view');
  const resultsArea = root.querySelector('#transform-results-area');
  root.querySelectorAll('[data-empty-sample]').forEach(btn => btn.addEventListener('click', () => {
    root.querySelector(`.live-tool-preset-btn[data-preset-src="${btn.dataset.emptySample}"]`)?.click();
  }));

  let selectedStrength = 0.24;
  root.querySelectorAll('#strength-picker button').forEach(btn => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('#strength-picker button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedStrength = parseFloat(btn.dataset.strength) || 0.24;
    });
  });

  function refreshCostDisplay() {
    const hint = root.querySelector('#transform-cost-hint');
    if (hint) {
      const cost = tierCost(selectedQuality);
      hint.textContent = `${cost} star${cost > 1 ? 's' : ''}`;
    }
    if (!isProcessing) generateBtn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)} ${creditButtonText()}`;
  }

  root.querySelectorAll('#quality-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedQuality = btn.dataset.quality;
      root.querySelectorAll('#quality-picker .aspect-chip').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-checked', String(active));
      });
      refreshCostDisplay();
    });
  });

  // Real per-tier credit costs load async — chips render first with the
  // hand-written fallback estimate so the UI isn't blank, then patch in the
  // confirmed real numbers once fetched. Never fabricated as final truth.
  getEditQualityPricing(tool.id).then((pricing) => {
    qualityPricing = pricing;
    root.querySelectorAll('#quality-picker [data-quality-cost]').forEach(el => {
      const cost = tierCost(el.dataset.qualityCost);
      el.textContent = `${cost} star${cost > 1 ? 's' : ''}`;
    });
    refreshCostDisplay();
  }).catch((err) => {
    console.warn('Could not load real quality-tier pricing, using fallback estimates:', err?.message || err);
  });

  const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
  const toastError = (title, message) => document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'error', title, message } }));

  function showSource(url) {
    currentSourceUrl = url;
    thumbImg.src = url;
    uploadContent.style.display = 'none';
    thumbWrap.style.display = 'block';
  }

  // Uploads the file exactly as the user gave it, then uses its storage URL as the source.
  async function useFile(file) {
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) { toastError('Unsupported image', 'Use a JPG, PNG or WebP image.'); return; }
    if (file.size > UPLOAD_MAX_BYTES) { toastError('Image too large', 'That image is larger than 10 MB. Choose a smaller file.'); return; }
    const preview = URL.createObjectURL(file);
    currentSourceRemoteUrl = null;
    applied = [];
    const note = root.querySelector('#refine-note');
    if (note) note.style.display = 'none';
    showSource(preview);
    uploadsInFlight++;
    try {
      const { url } = await uploadEditSourceImage(file);
      if (currentSourceUrl !== preview) return; // replaced or removed while uploading
      currentSourceRemoteUrl = url;
    } catch (err) {
      if (currentSourceUrl !== preview) return;
      clearSourceImage();
      if (err?.needsAuth) document.dispatchEvent(new CustomEvent('auth:open'));
      else toastError('Upload failed', err?.error || err?.message || 'The image could not be uploaded. Please try again.');
    } finally {
      uploadsInFlight--;
    }
  }

  // Uses an image that is already in our storage (a Create Image result) without fetching or
  // re-encoding it.
  function setRemoteSource(url) {
    currentSourceRemoteUrl = url;
    applied = [];
    showSource(url);
    const note = root.querySelector('#refine-note');
    if (note) note.style.display = 'block';
  }

  function clearSourceImage() {
    currentSourceUrl = null;
    currentSourceRemoteUrl = null;
    applied = [];
    const note = root.querySelector('#refine-note');
    if (note) note.style.display = 'none';
    fileInput.value = '';
    thumbImg.src = '';
    thumbWrap.style.display = 'none';
    uploadContent.style.display = 'flex';
  }

  async function loadPresetImage(url, suggestedPrompt) {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      await useFile(new File([blob], url.split('/').pop() || 'sample.jpg', { type: blob.type || 'image/jpeg' }));
      if (suggestedPrompt && !promptInput.value.trim()) {
        promptInput.value = suggestedPrompt.slice(0, IMAGE_PROMPT_MAX);
        promptInput.dispatchEvent(new Event('input'));
      }
    } catch (e) {
      console.warn('Preset load failed:', e);
    }
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    useFile(file);
  });

  removeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    clearSourceImage();
  });

  root.querySelectorAll('.live-tool-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const src = btn.dataset.presetSrc;
      const p = btn.dataset.presetPrompt;
      loadPresetImage(src, p);
    });
  });

  promptInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      generateBtn.click();
    }
  });

  // "Refine this image" from Create Image: open with that image already loaded
  // and the cursor in the instruction box. Only our own hosted images qualify
  // (the server re-verifies it's this user's file); anything else just opens
  // the normal empty page.
  if (isRefinableImageUrl(options?.sourceImageUrl)) {
    setRemoteSource(options.sourceImageUrl);
    promptInput.focus();
  }

  generateBtn.addEventListener('click', async () => {
    if (isProcessing) return;

    if (uploadsInFlight > 0) {
      document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'info', title: 'Still uploading', message: 'Your image is still uploading — try again in a moment.' } }));
      return;
    }
    if (!currentSourceRemoteUrl) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type: 'error',
          title: 'Source image required',
          message: 'Please upload an image or click a preset to proceed.',
        },
      }));
      fileInput.click();
      return;
    }

    isProcessing = true;
    generateBtn.disabled = true;
    generateBtn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      Processing ${config.title}…`;

    emptyView.style.display = 'none';
    resultView.style.display = 'flex';
    resultView.innerHTML = synthesisHudHTML();
    startSynthesisTimer(resultView, () => isProcessing, () => {
      isProcessing = false;
      generateBtn.disabled = false;
      generateBtn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)} ${creditButtonText()}`;
      emptyView.style.display = 'flex';
      resultView.style.display = 'none';
    });

    try {
      const userPrompt = promptInput.value.trim() || config.defaultPrompt;
      // First edit: just the instruction. A re-edit: the ORIGINAL picture plus every instruction so far.
      const sentPrompt = applied.length
        ? `Apply all of these changes to the image, in this order: ${[...applied, userPrompt].map((t, i) => `${i + 1}. ${t}`).join(' ')}`
        : userPrompt;
      if (sentPrompt.length > IMAGE_PROMPT_MAX) {
        throw { error: 'That is too many changes in one chain. Start again from your original image.' };
      }
      const { imageUrl, usedFallback, fallbackReason } = await transformImage(tool.id, null, sentPrompt, { strength: selectedStrength, quality: selectedQuality, sourceImageUrl: currentSourceRemoteUrl });
      currentResultUrl = imageUrl;
      const appliedForThisResult = [...applied, userPrompt];

      resultView.innerHTML = `
        <div class="live-tool-result-card">
          <div class="live-tool-comparison-strip">
            <div class="live-tool-compare-pane">
              <span class="live-tool-compare-tag">Source Image</span>
              <img src="${currentSourceUrl}" alt="Original source" loading="lazy" />
            </div>
            <div class="live-tool-compare-divider">${icon('arrow-right', 15)}</div>
            <div class="live-tool-compare-pane">
              <span class="live-tool-compare-tag live-tool-compare-tag--result">${usedFallback ? 'Output (Fallback)' : config.title}</span>
              <img src="${imageUrl}" alt="${config.title} result" loading="lazy" />
            </div>
          </div>

          ${usedFallback ? `
            <div class="live-tool-honesty-tag">
              ${icon('alert-circle', 14)}
              <span>Fresh generation (not your photo) · Preserved composition & style</span>
            </div>` : ''}

          <div class="live-tool-result-meta-row">
            <p class="live-tool-prompt-quote">&ldquo;${escHtml(userPrompt)}&rdquo;</p>
            <div class="live-tool-result-actions">
              <a href="${imageUrl}" download="yieno-${tool.id}-${Date.now()}.png" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                ${icon('download', 14)} Download HD
              </a>
              <button class="btn btn-secondary btn-sm" id="btn-retransform">
                ${icon('refresh-cw', 14)} Retry
              </button>
              ${isRefinableImageUrl(imageUrl) ? `
              <button class="btn btn-secondary btn-sm" id="btn-refine-again" title="Use this result as the new source and describe another change">
                ${icon('edit-3', 14)} Refine again
              </button>` : ''}
              <button class="btn btn-ghost btn-sm" id="btn-copy-tool-prompt" title="Copy prompt">
                ${icon('copy', 14)} Copy Prompt
              </button>
            </div>
          </div>
          ${usedFallback && fallbackReason ? `<p class="image-field-note" style="padding: 0 16px 12px; margin: 0;">Status note: ${fallbackReason.replace(/</g, '&lt;')}</p>` : ''}
        </div>`;

      resultView.querySelector('#btn-retransform')?.addEventListener('click', () => {
        generateBtn.click();
      });

      // Chain another edit: this result becomes the source (in-page, no
      // navigation, no re-upload). The next Generate is a new, separately
      // charged generation like any other.
      resultView.querySelector('#btn-refine-again')?.addEventListener('click', () => {
        // Show this result as the picture being refined, but keep sending the ORIGINAL file
        // to the server (currentSourceRemoteUrl is untouched) with the instructions so far.
        applied = appliedForThisResult;
        showSource(imageUrl);
        const refineNote = root.querySelector('#refine-note');
        if (refineNote) refineNote.style.display = 'block';
        promptInput.value = '';
        promptInput.dispatchEvent(new Event('input'));
        emptyView.style.display = 'flex';
        resultView.style.display = 'none';
        promptInput.focus();
        promptInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      resultView.querySelector('#btn-copy-tool-prompt')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(userPrompt);
          document.dispatchEvent(new CustomEvent('toast:show', {
            detail: { type: 'success', title: 'Prompt copied to clipboard!' }
          }));
        } catch {
          // Ignore
        }
      });

      // In case of any fallback generation tag
      if (usedFallback) {
        if (fallbackReason) console.warn('[Change Background fallback reason]', fallbackReason);
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: {
            type: 'warning',
            title: "Couldn't edit your photo",
            message: 'The edit engine was unavailable, so this is a fresh AI image from your prompt — it will not match your original. Try again in a moment.',
            duration: 7000,
          },
        }));
      } else {
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: {
            type: 'success',
            title: `${config.title} complete!`,
            message: 'Your image has been generated successfully.',
          },
        }));
      }
    } catch (err) {
      emptyView.style.display = 'flex';
      resultView.style.display = 'none';
      if (err?.needsAuth) {
        document.dispatchEvent(new CustomEvent('auth:open'));
      } else if (err?.status === 402) {
        // Only a real "payment required" response opens the paywall. This used
        // to also match any error text containing the word "credit", so a
        // provider outage whose message said "no credits were charged" sent
        // users to a top-up screen for a service that was simply down.
        showOutOfCreditsModal(tierCost(selectedQuality));
      } else {
        const errorText = typeof err?.error === 'string' ? err.error : (typeof err?.message === 'string' ? err.message : 'Could not process image. Please try again.');
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: {
            type: 'error',
            title: `${config.title} failed`,
            message: errorText,
          },
        }));
      }
    } finally {
      isProcessing = false;
      stopSynthesisTimer();
      generateBtn.disabled = false;
      generateBtn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)} ${creditButtonText()}`;
      refreshCredits();
    }
  });
}
