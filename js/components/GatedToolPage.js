/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/GatedToolPage.js — the shared page for every tool that's
// fully built but not yet wired to a real backend. Deliberately quiet: the
// workspace looks and behaves like a normal, working tool (real inputs, a
// normally-styled Generate button, an example result already in the preview
// pane) — the only "not live yet" signal anywhere is the small chip next to
// the title. Generate doesn't silently do nothing, though: clicking it
// reveals a compact inline "notify me" field right below the button, so
// there's still an honest, easy way to ask to hear when it launches.
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { notifyVideoWaitlist } from '../services/novaApi.js';
import { buildToolPageShell } from './ToolPageShell.js';

const FIELD_LABEL = {
  sourceImage: 'Source image', faceImage: 'Face image',
  startFrame: 'Start frame', endFrame: 'End frame',
  sourceClip: 'Source clip', referenceClip: 'Motion reference', referenceAudio: 'Audio track',
};
const FIELD_HINT = {
  sourceImage: 'PNG, JPG, or WebP', faceImage: 'Used as an additional visual reference',
  startFrame: 'PNG or JPG', endFrame: 'PNG or JPG',
  sourceClip: 'MP4 or MOV', referenceClip: 'MP4 or MOV', referenceAudio: 'MP3 or WAV',
};
const FIELD_ACCEPT = {
  sourceImage: 'image/*', faceImage: 'image/*', startFrame: 'image/*', endFrame: 'image/*',
  sourceClip: 'video/*', referenceClip: 'video/*', referenceAudio: 'audio/*',
};

// One representative example per tool — the same real asset each tool's
// section-page card uses (see StudioSection.js's TOOL_MEDIA; duo/split cards
// use their first image here, since this pane only ever shows one), so
// clicking through from a /image or /video card never lands on a different,
// unrelated preview. Captioned "Example", never presented as a real
// generation.
const EXAMPLE_MEDIA = {
  frameToVideo: '/template-previews/portrait-studio-headshot.jpg',
  smartShot: '/template-previews/thumbnail-travel-vlog.jpg',
  editVideo: '/template-previews/cinematic-city-dusk.jpg',
  motionSync: '/template-previews/fashion-streetwear.jpg',
  lipSync: '/template-previews/portrait-studio-dramatic.jpg',
  relight: '/template-previews/product-perfume-bottle.jpg',
  imageVariations: '/template-previews/portrait-cinematic-closeup.jpg',
  upscale: '/template-previews/product-watch-macro.jpg',
  expand: '/template-previews/interior-living-room.jpg',
  editImage: '/template-previews/fashion-editorial-pose.jpg',
  changeBg: '/template-previews/product-sneaker-studio.jpg',
  faceSwap: '/template-previews/portrait-studio-headshot.jpg',
};

function upload(field) {
  return `
    <label class="nm-gated-upload">
      <input type="file" accept="${FIELD_ACCEPT[field] || '*/*'}">
      <span>${icon('upload', 18)}</span>
      <strong>${FIELD_LABEL[field]}</strong>
      <small>${FIELD_HINT[field]}</small>
    </label>`;
}

function controls(tool) {
  return `<div class="nm-gated-controls">${tool.fields.map(field => {
    if (field === 'prompt') return '<label class="nm-gated-field nm-gated-field-wide"><span>Prompt</span><textarea placeholder="Describe the result you want…"></textarea></label>';
    if (field === 'aspectRatio') return '<label class="nm-gated-field"><span>Aspect ratio</span><select><option>16:9 Widescreen</option><option>9:16 Vertical</option><option>1:1 Square</option></select></label>';
    if (field === 'duration') return '<label class="nm-gated-field"><span>Duration</span><select><option>5 seconds</option><option>10 seconds</option></select></label>';
    if (field === 'scale') return '<label class="nm-gated-field"><span>Enhancement</span><select><option>2× detail</option><option>4× detail</option></select></label>';
    return upload(field);
  }).join('')}</div>`;
}

function previewMedia(tool) {
  const src = EXAMPLE_MEDIA[tool.id];
  if (!src) return `<div class="nm-gated-preview-art">${icon(tool.icon, 36)}</div>`;
  return src.endsWith('.mp4')
    ? `<video src="${src}" muted loop playsinline autoplay preload="metadata" disablepictureinpicture disableremoteplayback></video>`
    : `<img src="${src}" alt="${tool.title} example" loading="lazy">`;
}

/**
 * Markup for the compact, hidden-by-default "notify me" strip that appears
 * directly under a gated tool's Generate button once it's clicked. Shared
 * between this file and VideoStudio.js so both get the identical quiet
 * pattern instead of two near-copies of the same thing.
 */
export function quietNotifyBlock() {
  return `
    <div class="nm-quiet-notify" hidden>
      <p class="nm-quiet-toast">Launching soon — want to be notified?</p>
      <form class="nm-joined-field" data-waitlist>
        <input class="nm-joined-input" type="email" required placeholder="you@example.com" aria-label="Email address">
        <button class="nm-joined-btn" type="submit">Notify me</button>
      </form>
    </div>`;
}

/**
 * Wires a gated tool's Generate button to reveal the quiet notify strip
 * instead of calling a (non-existent) generation API, and wires that strip's
 * form to the real waitlist endpoint.
 * @param {HTMLElement} root container the button + .nm-quiet-notify live in
 * @param {HTMLElement} generateBtn
 * @param {{ view: string }} tool
 */
export function bindQuietNotify(root, generateBtn, tool) {
  const notify = root.querySelector('.nm-quiet-notify');
  generateBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!notify?.hasAttribute('hidden')) return;
    notify.removeAttribute('hidden');
    notify.querySelector('input')?.focus();
  });
  notify?.querySelector('[data-waitlist]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = form.querySelector('input')?.value?.trim();
    if (!email) return;
    const btn = form.querySelector('button');
    btn.disabled = true;
    try {
      await notifyVideoWaitlist(email, tool.view);
      form.outerHTML = '<p class="nm-quiet-toast-done">You’re on the list — we’ll email you.</p>';
    } catch (err) {
      btn.disabled = false;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Could not join waitlist', message: err?.error || 'Please try again shortly.' },
      }));
    }
  });
}

const SECTION_META_LINE = {
  video: 'Cinematic AI video generation',
  image: 'AI image transformation',
};

const GATED_TOOL_EXAMPLES = {
  imageVariations: [
    { title: 'Warm portrait variation', prompt: 'Sample variation with a softer expression and brighter highlights', preview: '/template-previews/portrait-cinematic-closeup.jpg' },
    { title: 'Editorial crop variation', prompt: 'Sample variation with a closer crop and more dramatic lighting', preview: '/template-previews/portrait-golden-hour.jpg' },
    { title: 'Moodier palette', prompt: 'Sample variation using a darker palette and stronger contrast', preview: '/template-previews/portrait-studio-headshot.jpg' },
  ],
  upscale: [
    { title: 'Low detail → crisp detail', prompt: 'Sample detail pass on a product close-up with sharper grain and micro texture', preview: '/template-previews/product-watch-macro.jpg' },
    { title: 'Portrait cleanup', prompt: 'Sample upscale preserving skin texture while lifting definition', preview: '/template-previews/portrait-studio-headshot.jpg' },
    { title: 'Interior detail pass', prompt: 'Sample upscale showing clearer texture on the materials and shadows', preview: '/template-previews/interior-living-room.jpg' },
  ],
  expand: [
    { title: 'Living room extension', prompt: 'Sample wider composition adding new seating and extra breathing room', preview: '/template-previews/interior-living-room.jpg' },
    { title: 'Café layout expansion', prompt: 'Sample canvas extension to reveal more of the room and natural light', preview: '/template-previews/interior-cozy-cafe.jpg' },
    { title: 'Product scene extension', prompt: 'Sample extended frame adding negative space around the product composition', preview: '/template-previews/product-sneaker-studio.jpg' },
  ],
  editImage: [
    { title: 'Background replacement', prompt: 'Sample edit switching the scene to a cleaner editorial backdrop', preview: '/template-previews/fashion-editorial-pose.jpg' },
    { title: 'Product retouch', prompt: 'Sample retouch adding lighting polish and contrast to the subject', preview: '/template-previews/product-perfume-bottle.jpg' },
    { title: 'Pose refinement', prompt: 'Sample edit adjusting alignment, framing, and detail in the final composition', preview: '/template-previews/fashion-streetwear.jpg' },
  ],
  changeBg: [
    { title: 'Studio background swap', prompt: 'Sample background change to a soft studio backdrop with more separation', preview: '/template-previews/product-sneaker-studio.jpg' },
    { title: 'Editorial interior background', prompt: 'Sample replacement with a warm, premium interior environment', preview: '/template-previews/interior-living-room.jpg' },
    { title: 'Night city backdrop', prompt: 'Sample change to a cinematic urban background with neon reflections', preview: '/template-previews/art-cyberpunk-city.jpg' },
  ],
  faceSwap: [
    { title: 'Headshot swap', prompt: 'Sample face swap preserving skin tone, expression, and lighting', preview: '/template-previews/portrait-studio-headshot.jpg' },
    { title: 'Editorial face fit', prompt: 'Sample swap matching the head pose and crop to the original scene', preview: '/template-previews/portrait-cinematic-closeup.jpg' },
    { title: 'Portrait cleanup', prompt: 'Sample face replacement with a more natural blend around the features', preview: '/template-previews/portrait-golden-hour.jpg' },
  ],
};

const GATED_STEP_COPY = {
  imageVariations: ['Upload the source image', 'Choose the mood or treatment', 'Review the generated variations'],
  upscale: ['Upload the source image', 'Set the detail target', 'Download the detail-enhanced result'],
  expand: ['Upload the source image', 'Pick the new canvas shape', 'Generate the extended composition'],
  editImage: ['Upload the image', 'Describe the edit', 'Review and refine the results'],
  changeBg: ['Upload the subject image', 'Describe the new background', 'Generate the new scene'],
  faceSwap: ['Upload the source image', 'Upload the face reference', 'Swap and refine the face blend'],
};

function renderGatedExamples(tool) {
  const items = GATED_TOOL_EXAMPLES[tool.id] || [
    { title: 'Sample result', prompt: 'Sample output preview for this tool', preview: EXAMPLE_MEDIA[tool.id] || '/template-previews/product-sneaker-studio.jpg' },
  ];

  return `
    <section class="nm-gated-showcase">
      <div class="nm-studio-stub-head">
        <h2>Examples</h2>
      </div>
      <div class="nm-gated-showcase-grid">
        ${items.map(item => `
          <div class="nm-gated-example-card">
            <span class="nm-example-badge nm-example-badge--inline">Sample</span>
            <img src="${item.preview}" alt="${item.title}" loading="lazy">
            <div class="nm-gated-example-copy">
              <strong>${item.title}</strong>
              <span>${item.prompt}</span>
            </div>
          </div>
        `).join('')}
      </div>
    </section>`;
}

function renderHowItWorks(tool) {
  const steps = GATED_STEP_COPY[tool.id] || ['Upload source', 'Choose a treatment', 'Generate the result'];
  return `
    <section class="nm-gated-how-it-works">
      <span class="section-eyebrow">How it works</span>
      <div class="nm-gated-step-row">
        ${steps.map((step, index) => `
          <div class="nm-gated-step">
            <span>${index + 1}</span>
            <p>${step}</p>
          </div>
        `).join('')}
      </div>
    </section>`;
}

export function mountGatedToolPage(container, tool) {
  container.innerHTML = buildToolPageShell({
    eyebrow: tool.section === 'video' ? 'Video' : 'Image',
    title: tool.title + '.',
    sub: tool.desc + '.',
    metaLine: SECTION_META_LINE[tool.section] || tool.desc,
    pill: 'Soon',
    bodyId: 'mode-workspace',
  });

  const workspace = container.querySelector('#mode-workspace');
  workspace.innerHTML = `
    <section class="nm-gated-tool">
      <div class="nm-gated-workspace">
        <div class="nm-gated-editor">
          ${controls(tool)}
          <button class="nm-gated-primary" type="button" data-generate>${icon('zap', 16)} Generate · ${tool.credits || 1} ${(tool.credits || 1) === 1 ? 'Credit' : 'Credits'}</button>
          ${quietNotifyBlock()}
        </div>
        <div class="nm-gated-preview">
          ${previewMedia(tool)}
          <span class="nm-example-tag">Sample</span>
        </div>
      </div>
      ${renderHowItWorks(tool)}
      ${renderGatedExamples(tool)}
    </section>`;

  bindQuietNotify(workspace, workspace.querySelector('[data-generate]'), tool);
  workspace.querySelectorAll('video').forEach(v => v.play().catch(() => {}));

  container.querySelector('#btn-back-discovery')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: tool.section }));
  });

  animate(container.querySelectorAll('.studio-header, .nm-gated-tool'), { opacity: [0, 1], y: [16, 0] }, { duration: 0.38 });
}
