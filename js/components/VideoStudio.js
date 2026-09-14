/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the /video/text page (Text to Video Studio).
// Full cinematic AI video creation workspace, backed by /api/video and
// /api/video-status server-side — this file has no provider-specific logic,
// so switching AI providers never requires a change here.

import { animate } from '../motion.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { isLive, TOOLS } from '../services/toolsConfig.js';
import { quietNotifyBlock, bindQuietNotify } from './GatedToolPage.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { SHOWCASE_VIDEOS, VIDEO_CATEGORIES } from '../data/showcaseVideos.js';

const ASPECTS = [
  { r: '16:9', cls: 'ar-16-9', label: '16:9 Landscape' },
  { r: '9:16', cls: 'ar-9-16', label: '9:16 Portrait' },
  { r: '1:1',  cls: 'ar-1-1',  label: '1:1 Square' },
];

const VIDEO_COST = 25;

let pageEl          = null;
let videoPrompt     = '';
let videoAspect     = '16:9';
let videoDuration   = 5;
let generating      = false;
let activeCategory  = 'All';
let currentActiveVideo = SHOWCASE_VIDEOS[0];

function liveGate() {
  return isLive('textToVideo');
}

const VIDEO_PROMPT_SUGGESTIONS = [
  { prompt: 'Cinematic FPV drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt, 4k ultra-detailed volumetric lighting', aspect: '16:9' },
  { prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k', aspect: '1:1' },
  { prompt: 'Close-up cinematic portrait of a cyberpunk wanderer in rain, neon glowing cybernetic ocular implants, shallow depth of field, anamorphic bokeh, 4k photoreal', aspect: '9:16' },
  { prompt: 'Ultra-macro 120fps slow-motion of glowing molten volcanic gold and obsidian lava cooling and fracturing, high-contrast embers, 8k documentary quality', aspect: '16:9' },
  { prompt: 'Haute couture high fashion runway show in Paris Grand Palais, models walking in iridescent flowing silk robes, cinematic strobe lighting, 4k slow motion', aspect: '9:16' },
  { prompt: 'Gourmet juicy wagyu burger with melted smoked cheddar, slow motion open-fire flame grilling with sizzling juices, luxury food commercial style, 4k', aspect: '1:1' },
  { prompt: 'Architectural drone sweep over a minimalist glass luxury villa on a snow-covered Swiss mountain cliff during golden hour sunset, photorealistic 8k', aspect: '16:9' },
  { prompt: 'Hypercar drifting around a wet mountain hairpin turn at sunset, tire smoke, sparks flying, motion blur, cinematic 4k action film cinematography', aspect: '16:9' },
  { prompt: 'Epic anime style battle-ready samurai standing in bamboo forest under thunderstorm, cherry blossom petals flying, lightning flashes, 4k cinematic', aspect: '16:9' },
  { prompt: 'Bioluminescent jellyfish swimming through underwater crystal coral reef at midnight, glowing cyan and violet particles, deep ocean documentary', aspect: '16:9' },
  { prompt: 'Cinematic macro slow motion of thick golden espresso pouring into transparent crystal glass with creamy crema layer forming, cafe commercial 4k', aspect: '1:1' },
  { prompt: 'Cinematic tracking shot behind an astronaut walking through a vibrant alien crystalline flower meadow on an exoplanet at twin-sunset, IMAX 70mm', aspect: '16:9' },
  { prompt: 'Extreme slow motion close-up of a shattered diamond hourglass spilling glowing stardust in zero gravity, raytraced refractions, 8k', aspect: '1:1' },
  { prompt: 'Top-down orbital aerial shot over turquoise ocean waves crashing against black volcanic basalt sea stacks, mist rainbows, 4k film', aspect: '16:9' },
  { prompt: 'Cyberpunk flying taxi ascending through dense cloud layer between megastructures into starry sky, volumetric engine thrust trail, photoreal 4k', aspect: '9:16' },
];

const CAMERA_MOVEMENTS = [
  { label: '🚁 FPV Drone', snippet: ', dynamic FPV drone sweeping forward through scene, smooth cinematic gimbal' },
  { label: '📐 360 Orbit', snippet: ', seamless 360 degree orbital camera sweep around focal subject' },
  { label: '🔍 Slow Zoom', snippet: ', continuous slow dramatic zoom into focal subject, 35mm lens' },
  { label: '⚡ Hyperlapse', snippet: ', high-speed motion blur hyperlapse, volumetric lighting changes' },
  { label: '🌊 120fps Slow-Mo', snippet: ', ultra slow motion 120fps capture, fluid particle motion' },
  { label: '🎥 Tracking Pan', snippet: ', slow cinematic horizontal tracking pan with shallow depth of field' },
];

function buildLeftPanel(disabled) {
  return `
    <div class="creator-panel creator-prompt-panel" id="left-panel">
      <div class="panel-title-row">
        <div>
          <div class="panel-title">Video Prompt</div>
          <p class="panel-subtitle">Describe scene motion, lighting, and camera angle.</p>
        </div>
        <button type="button" class="btn-prompt-magic" id="btn-video-surprise-prompt" title="Randomize a cinematic video prompt">
          ${icon('sparkles', 12)} Surprise me
        </button>
      </div>

      <textarea
        class="prompt-textarea"
        id="video-prompt-input"
        placeholder="A cinematic drone shot over a neon-lit city at night… (Press Ctrl+Enter to generate)"
        maxlength="2000"
      >${videoPrompt}</textarea>

      <!-- Quick Camera Movement Chips -->
      <div class="prompt-modifier-rail">
        <span class="modifier-rail-label">${icon('video', 12)} Camera:</span>
        ${CAMERA_MOVEMENTS.map(m => `
          <button type="button" class="prompt-modifier-chip" data-append-camera="${m.snippet.replace(/"/g, '&quot;')}">
            ${m.label}
          </button>
        `).join('')}
      </div>

      <div class="prompt-toolbar">
        <span class="image-keyboard-badge">⌘/Ctrl + ↵</span>
        <span class="char-count" id="video-char-count">0 / 2000</span>
      </div>

      <button class="btn btn-primary btn-full btn-lg" id="btn-video-generate" type="button" style="margin-top:8px">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        <span>Generate Video</span>
        <span class="btn-credit-pill">${VIDEO_COST} Credits</span>
      </button>
      ${disabled ? quietNotifyBlock() : ''}
    </div>`;
}

function buildRightPanel() {
  const initialVideo = currentActiveVideo || SHOWCASE_VIDEOS[0];
  return `
    <div class="creator-panel studio-control-panel" id="right-panel">
      <div class="panel-title-row compact">
        <div>
          <div class="panel-title">Render & Controls</div>
          <p class="panel-subtitle">Aspect ratio, motion parameters, and playback.</p>
        </div>
        <span class="status-pill is-active">Engine Ready</span>
      </div>

      <div class="studio-preview-card" id="studio-preview-card">
        <video id="studio-active-video" src="${initialVideo.videoUrl}" muted loop playsinline autoplay preload="metadata" disablepictureinpicture disableremoteplayback></video>
        <div class="studio-preview-overlay">
          <span class="nm-example-tag">1080p Cinema</span>
          <strong id="preview-aspect-badge">${initialVideo.aspectRatio}</strong>
        </div>
        <div class="studio-player-controls" id="studio-player-controls">
          <button type="button" class="btn-player-ctrl" id="btn-video-playpause" title="Play/Pause">${icon('play', 14)}</button>
          <button type="button" class="btn-player-ctrl" id="btn-video-fullscreen" title="Fullscreen">${icon('maximize', 14)}</button>
        </div>
      </div>

      <div class="param-section">
        <div class="param-label">Aspect Ratio</div>
        <div class="aspect-cards" id="aspect-cards">
          ${ASPECTS.map(a => `
            <button class="aspect-card${a.r === videoAspect ? ' active' : ''}" data-ratio="${a.r}">
              <div class="aspect-visual ${a.cls}"></div>
              <span class="aspect-label">${a.label}</span>
            </button>`).join('')}
        </div>
      </div>

      <div class="credit-estimate-card">
        <div class="estimate-label">Generation Specifications</div>
        <div class="estimate-row"><span>Engine</span><strong>Yieno Cinema HD</strong></div>
        <div class="estimate-row"><span>Resolution</span><strong>1080p Full HD Cinema</strong></div>
        <div class="estimate-row"><span>Framerate</span><strong>24 FPS Fluid</strong></div>
        <div class="estimate-row"><span>Credit Cost</span><strong class="cost-highlight">${VIDEO_COST} Credits</strong></div>
      </div>
    </div>`;
}

function buildProgressPanel() {
  return `
    <div class="generation-progress-panel" id="generation-progress-panel" style="display:none">
      <div class="generation-progress-row">
        <span id="generation-progress-label">Synthesizing motion frames & lighting…</span>
        <span id="generation-progress-pct">0%</span>
      </div>
      <div class="generation-progress-track">
        <div class="generation-progress-fill" id="generation-progress-fill" style="width:0%"></div>
      </div>
      <p class="generation-progress-note">Typically 45–75s. Frame coherence and motion vectors are being calculated on GPU cluster.</p>
    </div>`;
}

function buildShowcaseSection() {
  const filtered = activeCategory === 'All'
    ? SHOWCASE_VIDEOS
    : SHOWCASE_VIDEOS.filter(v => v.category === activeCategory);

  return `
    <div class="studio-inspiration-section">
      <div class="studio-inspiration-header">
        <div>
          <span class="studio-inspiration-eyebrow">[ NATIVE GENERATIONS ]</span>
          <h2 class="studio-inspiration-title">AI Video Showcase & Prompts</h2>
          <p class="studio-inspiration-sub">High-definition videos generated with Yieno AI. Click any video to preview or load its exact prompt.</p>
        </div>
        <div class="studio-category-filters" id="video-category-filters">
          ${VIDEO_CATEGORIES.map(cat => `
            <button class="studio-cat-btn${cat === activeCategory ? ' active' : ''}" data-cat="${cat}" type="button">${cat}</button>
          `).join('')}
        </div>
      </div>

      <div class="showcase-video-grid" id="showcase-video-grid">
        ${filtered.map(item => `
          <div class="showcase-video-card" data-video-id="${item.id}">
            <div class="showcase-video-media-wrap ${item.aspectCls}">
              <video src="${item.videoUrl}" muted loop playsinline preload="metadata"></video>
              <div class="showcase-video-badges">
                <span class="badge-pill badge-ratio">${item.aspectRatio}</span>
                <span class="badge-pill badge-fps">${item.fps}</span>
              </div>
              <button class="showcase-video-play-btn" type="button" aria-label="Play video">
                ${icon('play', 18)}
              </button>
            </div>
            <div class="showcase-video-info">
              <div class="showcase-video-title-row">
                <h4 class="showcase-video-title">${item.title}</h4>
                <span class="showcase-motion-tag">${item.cameraMotion}</span>
              </div>
              <p class="showcase-video-prompt">&ldquo;${item.prompt}&rdquo;</p>
              <div class="showcase-video-actions">
                <button type="button" class="btn-card-action btn-copy-prompt" data-copy-prompt="${item.prompt.replace(/"/g, '&quot;')}">
                  ${icon('copy', 13)} Copy
                </button>
                <button type="button" class="btn-card-action btn-remix-studio" data-remix-prompt="${item.prompt.replace(/"/g, '&quot;')}" data-remix-aspect="${item.aspectRatio}">
                  ${icon('zap', 13)} Remix in Studio
                </button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>`;
}

function buildWorkspace() {
  const disabled = !liveGate();
  return `
    <div class="nm-video-workspace">
      <div class="creator-panels" id="creator-panels">
        ${buildLeftPanel(disabled)}
        ${buildRightPanel()}
      </div>
    </div>
    ${buildProgressPanel()}
    <div id="showcase-container">
      ${buildShowcaseSection()}
    </div>`;
}

function updateCharCount() {
  const ta = pageEl?.querySelector('#video-prompt-input');
  const counter = pageEl?.querySelector('#video-char-count');
  if (!ta || !counter) return;
  counter.textContent = `${ta.value.length} / 2000`;
}

function setGenerateButtonState(state) {
  const btn = pageEl?.querySelector('#btn-video-generate');
  if (!btn) return;
  if (state === 'generating') {
    btn.disabled = true;
    btn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      <span>Rendering 1080p Video…</span>`;
    ensureSpinKeyframes();
  } else {
    btn.disabled = false;
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
      <span>${state === 'again' ? 'Generate Again' : 'Generate Video'}</span>
      <span class="btn-credit-pill">${VIDEO_COST} Credits</span>`;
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

function setProgress(pct, label = null) {
  const fill = pageEl?.querySelector('#generation-progress-fill');
  const pctLabel = pageEl?.querySelector('#generation-progress-pct');
  const statusLabel = pageEl?.querySelector('#generation-progress-label');
  if (fill) fill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  if (pctLabel) pctLabel.textContent = `${Math.round(Math.min(100, Math.max(0, pct)))}%`;
  if (label && statusLabel) statusLabel.textContent = label;
}

function showGeneratedVideo(videoUrl) {
  const card = pageEl?.querySelector('#studio-preview-card');
  if (!card) return;
  const existingVideo = card.querySelector('video');
  if (existingVideo) {
    existingVideo.src = videoUrl;
    existingVideo.controls = true;
    existingVideo.play().catch(() => {});
  }
}

async function triggerVideoGenerate() {
  if (!liveGate() || generating) return;
  const prompt = pageEl?.querySelector('#video-prompt-input')?.value?.trim();
  if (!prompt) return;

  generating = true;
  setGenerateButtonState('generating');

  const progressPanel = pageEl?.querySelector('#generation-progress-panel');
  if (progressPanel) {
    progressPanel.style.display = 'block';
    progressPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  setProgress(5, 'Submitting prompt to video cluster...');

  try {
    const { videoUrl } = await generateVideo(prompt, {
      aspectRatio: videoAspect,
      duration: videoDuration,
      onProgress: (msg) => {
        const currentPct = parseInt(pageEl?.querySelector('#generation-progress-pct')?.textContent || '10', 10);
        setProgress(Math.min(95, currentPct + 8), msg);
      }
    });

    setProgress(100, 'Video complete!');
    showGeneratedVideo(videoUrl);
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Video ready!', message: `Rendered in 1080p HD. ${VIDEO_COST} credits used.` },
    }));
    setGenerateButtonState('again');
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || 'Something went wrong. Your credits were refunded.' },
      }));
    }
    setGenerateButtonState('idle');
  } finally {
    generating = false;
    setTimeout(() => {
      if (progressPanel) progressPanel.style.display = 'none';
    }, 2000);
    refreshCredits();
  }
}

function bindShowcaseInteractions() {
  const container = pageEl?.querySelector('#showcase-container');
  if (!container) return;

  // Category filter clicks
  container.querySelectorAll('.studio-cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      container.innerHTML = buildShowcaseSection();
      bindShowcaseInteractions();
    });
  });

  // Video hover play & click to load
  container.querySelectorAll('.showcase-video-card').forEach(card => {
    const video = card.querySelector('video');
    const vidId = card.dataset.videoId;
    const item = SHOWCASE_VIDEOS.find(v => v.id === vidId);

    card.addEventListener('mouseenter', () => {
      if (video) video.play().catch(() => {});
    });
    card.addEventListener('mouseleave', () => {
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
    });

    // Preview video in main player on click
    card.querySelector('.showcase-video-media-wrap')?.addEventListener('click', () => {
      if (item) {
        currentActiveVideo = item;
        const mainVid = pageEl.querySelector('#studio-active-video');
        if (mainVid) {
          mainVid.src = item.videoUrl;
          mainVid.play().catch(() => {});
        }
        const badge = pageEl.querySelector('#preview-aspect-badge');
        if (badge) badge.textContent = item.aspectRatio;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  });

  // Copy prompt button
  container.querySelectorAll('[data-copy-prompt]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const text = btn.dataset.copyPrompt;
      navigator.clipboard.writeText(text).then(() => {
        btn.innerHTML = `${icon('check', 13)} Copied!`;
        setTimeout(() => {
          btn.innerHTML = `${icon('copy', 13)} Copy`;
        }, 1800);
      });
    });
  });

  // Remix prompt button
  container.querySelectorAll('[data-remix-prompt]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prompt = btn.dataset.remixPrompt;
      const ratio = btn.dataset.remixAspect;
      const ta = pageEl.querySelector('#video-prompt-input');
      if (ta && prompt) {
        ta.value = prompt;
        videoPrompt = prompt;
        updateCharCount();
        if (ratio) {
          videoAspect = ratio;
          pageEl.querySelectorAll('.aspect-card').forEach(c => c.classList.toggle('active', c.dataset.ratio === ratio));
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        ta.focus();
        animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
      }
    });
  });
}

function bindWorkspace() {
  const ta = pageEl.querySelector('#video-prompt-input');
  ta?.addEventListener('input', () => { videoPrompt = ta.value; updateCharCount(); });

  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      const generateBtn = pageEl.querySelector('#btn-video-generate');
      generateBtn?.click();
    }
  });

  pageEl.querySelector('#btn-video-surprise-prompt')?.addEventListener('click', () => {
    const available = VIDEO_PROMPT_SUGGESTIONS.filter(p => (typeof p === 'string' ? p : p.prompt) !== ta?.value);
    const pool = available.length ? available : VIDEO_PROMPT_SUGGESTIONS;
    const item = pool[Math.floor(Math.random() * pool.length)];
    
    const chosenPrompt = typeof item === 'string' ? item : item.prompt;
    const chosenAspect = typeof item === 'object' && item.aspect ? item.aspect : null;

    if (ta) {
      ta.value = chosenPrompt;
      videoPrompt = chosenPrompt;
      updateCharCount();
      ta.focus();
      animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
    }

    if (chosenAspect) {
      videoAspect = chosenAspect;
      pageEl.querySelectorAll('.aspect-card').forEach(c => c.classList.toggle('active', c.dataset.ratio === chosenAspect));
      const overlay = pageEl.querySelector('#preview-aspect-badge');
      if (overlay) overlay.textContent = videoAspect;
    }
  });

  const generateBtn = pageEl.querySelector('#btn-video-generate');
  if (liveGate()) {
    generateBtn?.addEventListener('click', triggerVideoGenerate);
  } else {
    bindQuietNotify(pageEl, generateBtn, TOOLS.textToVideo);
  }

  pageEl.querySelectorAll('.aspect-card').forEach(card => {
    card.addEventListener('click', () => {
      videoAspect = card.dataset.ratio;
      pageEl.querySelectorAll('.aspect-card').forEach(c => c.classList.toggle('active', c === card));
      const overlay = pageEl.querySelector('#preview-aspect-badge');
      if (overlay) overlay.textContent = videoAspect;
    });
  });

  pageEl.querySelectorAll('[data-append-camera]').forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.dataset.appendCamera;
      if (!ta || !snippet) return;
      if (!ta.value.includes(snippet.trim())) {
        ta.value = (ta.value.trim() + snippet).trim();
        videoPrompt = ta.value;
        updateCharCount();
        ta.focus();
        animate(ta, { scale: [0.99, 1] }, { duration: 0.18 });
      }
    });
  });

  // Video player controls
  const mainVideo = pageEl.querySelector('#studio-active-video');
  const playPauseBtn = pageEl.querySelector('#btn-video-playpause');
  const fsBtn = pageEl.querySelector('#btn-video-fullscreen');

  playPauseBtn?.addEventListener('click', () => {
    if (!mainVideo) return;
    if (mainVideo.paused) {
      mainVideo.play();
      playPauseBtn.innerHTML = icon('pause', 14);
    } else {
      mainVideo.pause();
      playPauseBtn.innerHTML = icon('play', 14);
    }
  });

  fsBtn?.addEventListener('click', () => {
    if (mainVideo && mainVideo.requestFullscreen) {
      mainVideo.requestFullscreen();
    }
  });

  bindShowcaseInteractions();
}

/**
 * Mount the /video/text page into the given container.
 * @param {HTMLElement} container
 */
export function mountVideoStudio(container) {
  pageEl = container;
  const disabled = !liveGate();

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video Studio',
    title: 'Cinematic AI Video Studio',
    sub: 'Transform prompts into photorealistic 1080p motion clips with camera choreography.',
    metaLine: `Engine: Yieno Cinema HD  ·  Resolution: 1080p  ·  Cost: ${VIDEO_COST} credits`,
    pill: disabled ? 'Soon' : 'Live Engine',
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'video');

  const workspace = container.querySelector('#mode-workspace');
  workspace.innerHTML = buildWorkspace();
  bindWorkspace();

  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
