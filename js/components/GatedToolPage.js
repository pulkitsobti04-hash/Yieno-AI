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

// One representative example per tool — real assets already used elsewhere
// in the studio (StudioSection.js's tool-card previews), reused here so the
// result pane never looks empty. Captioned "Example", never presented as a
// real generation.
const EXAMPLE_MEDIA = {
  frameToVideo: '/previews/vertical-film.mp4',
  smartShot: '/previews/cinema-camera.mp4',
  editVideo: '/previews/concert.mp4',
  motionSync: '/previews/cinema-camera.mp4',
  lipSync: '/previews/vertical-film.mp4',
  relight: '/previews/concert.mp4',
  imageVariations: '/template-previews/fashion-editorial-pose.jpg',
  upscale: '/template-previews/product-watch-macro.jpg',
  expand: '/template-previews/interior-living-room.jpg',
  editImage: '/template-previews/social-flatlay.jpg',
  changeBg: '/template-previews/product-perfume-bottle.jpg',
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
    : `<img src="${src}" alt="">`;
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
          <button class="nm-gated-primary" type="button" data-generate>${icon('zap', 16)} Generate</button>
          ${quietNotifyBlock()}
        </div>
        <div class="nm-gated-preview">
          ${previewMedia(tool)}
          <span class="nm-example-tag">Example</span>
        </div>
      </div>
    </section>`;

  bindQuietNotify(workspace, workspace.querySelector('[data-generate]'), tool);
  workspace.querySelectorAll('video').forEach(v => v.play().catch(() => {}));

  container.querySelector('#btn-back-discovery')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: tool.section }));
  });

  animate(container.querySelectorAll('.studio-header, .nm-gated-tool'), { opacity: [0, 1], y: [16, 0] }, { duration: 0.38 });
}
