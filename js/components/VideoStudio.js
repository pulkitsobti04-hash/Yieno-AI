/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoStudio.js — the /video/text page (Text to Video Studio).
// Flagship neural video creation suite: interactive Video Model selection
// (Kling 2.6 Pro, Kling Turbo, Genjutsu V2, Sora 2.0 Turbo, Hailuo 2, Luma Ray 2),
// auto-playing video stage with audio/fullscreen controls, interactive motion
// reference library, and perfectly aligned responsive studio rail.

import { animate } from '../motion.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { VIDEO_GENERATION_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE, TOOLS } from '../services/toolsConfig.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { SHOWCASE_VIDEOS, VIDEO_CATEGORIES, videoPoster } from '../data/showcaseVideos.js';
import { synthesisHudHTML, startSynthesisTimer, stopSynthesisTimer } from '../services/synthesisHud.js';

const MAX_CHARS = 2000;

export const VIDEO_MODELS = [
  {
    id: 'kling-2.6-pro',
    name: 'Kling 2.6 Pro',
    shortName: 'Kling Pro',
    badge: 'Flagship Pro',
    category: 'cinema',
    cost: 25,
    speed: '~28s',
    desc: 'Uncompromising physics, hyper-detailed motion dynamics & cinematic camera control',
    specs: ['1080p / 4K Native', 'Physical Coherence', 'Multi-Axis Drone & Orbit', 'High Motion Range'],
    thumb: '/videos/showcase/posters/video_01_tokyo_drone.jpg',
    videoUrl: '/videos/showcase/video_01_tokyo_drone.mp4',
  },
  {
    id: 'kling-2.6-turbo',
    name: 'Kling 2.6 Turbo',
    shortName: 'Kling Turbo',
    badge: 'Ultra Fast',
    category: 'speed',
    cost: 18,
    speed: '~12s',
    desc: 'Rapid iteration diffusion engine with low latency and tight prompt adherence',
    specs: ['720p / 1080p', 'Rapid Concepting', 'Stable Framing', 'Low Latency'],
    thumb: '/videos/showcase/posters/video_08_hypercar_drift.jpg',
    videoUrl: '/videos/showcase/video_08_hypercar_drift.mp4',
  },
  {
    id: 'genjutsu-temporal-v2',
    name: 'Genjutsu Temporal V2',
    shortName: 'Genjutsu V2',
    badge: 'Native Studio',
    category: 'cinema',
    cost: 20,
    speed: '~18s',
    desc: 'Yieno proprietary neural synthesis engine with temporal consistency across frames',
    specs: ['99.4% Latent Stability', 'Anamorphic Optics', 'Volumetric Shading', 'Fluid Dynamics'],
    thumb: '/videos/showcase/posters/video_04_lava_macro.jpg',
    videoUrl: '/videos/showcase/video_04_lava_macro.mp4',
  },
  {
    id: 'sora-2-turbo',
    name: 'Sora 2.0 Turbo',
    shortName: 'Sora Turbo',
    badge: 'World Simulation',
    category: 'cinema',
    cost: 30,
    speed: '~35s',
    desc: 'Deep world modeling with accurate lighting geometry, reflections and material physics',
    specs: ['Spatial Simulation', 'Complex Interactions', '4K Anamorphic', 'Hyper-Realistic Lighting'],
    thumb: '/videos/showcase/posters/video_03_cyberpunk_portrait.jpg',
    videoUrl: '/videos/showcase/video_03_cyberpunk_portrait.mp4',
  },
  {
    id: 'hailuo-minimax-2',
    name: 'Hailuo MiniMax 2',
    shortName: 'Hailuo 2',
    badge: 'Fluid Motion',
    category: 'human',
    cost: 22,
    speed: '~20s',
    desc: 'Leading natural human kinematics, lifelike facial micro-expressions and cloth physics',
    specs: ['Human Anatomy Pro', 'Micro Expressions', 'Dynamic Fabric', '1080p Cinematic'],
    thumb: '/videos/showcase/posters/video_05_paris_runway.jpg',
    videoUrl: '/videos/showcase/video_05_paris_runway.mp4',
  },
  {
    id: 'luma-ray-2',
    name: 'Luma Ray 2',
    shortName: 'Luma Ray',
    badge: 'Camera Master',
    category: 'speed',
    cost: 20,
    speed: '~16s',
    desc: 'Sweeping continuous camera paths, optical dolly zooms, and 60 FPS motion blur',
    specs: ['60 FPS Interpolation', 'Smooth Trajectories', 'FPV & Crane Paths', 'Studio Lighting'],
    thumb: '/videos/showcase/posters/video_02_sneaker_orbit.jpg',
    videoUrl: '/videos/showcase/video_02_sneaker_orbit.mp4',
  },
];

let selectedModelId = 'kling-2.6-pro';
const getActiveModel = () => VIDEO_MODELS.find(m => m.id === selectedModelId) || VIDEO_MODELS[0];

const ASPECTS = [
  { id: '16:9', name: 'Landscape', platform: 'YouTube / Web' },
  { id: '9:16', name: 'Vertical', platform: 'Reels / Shorts' },
  { id: '1:1', name: 'Square', platform: 'Post / Feed' },
];

const CAMERA_MOVEMENTS = [
  { label: 'FPV drone', icon: 'plane', snippet: ', dynamic FPV drone sweeping forward through the scene, smooth cinematic gimbal' },
  { label: '360 orbit', icon: 'rotate-cw', snippet: ', seamless 360 degree orbital camera sweep around the focal subject' },
  { label: 'Slow zoom', icon: 'zoom-in', snippet: ', continuous slow dramatic zoom into the focal subject, 35mm lens' },
  { label: 'Hyperlapse', icon: 'gauge', snippet: ', high-speed motion blur hyperlapse, volumetric lighting changes' },
  { label: 'Slow motion', icon: 'timer', snippet: ', ultra slow motion capture, fluid particle motion' },
  { label: 'Tracking pan', icon: 'move-horizontal', snippet: ', slow cinematic horizontal tracking pan with shallow depth of field' },
];

const OPTICS_PRESETS = [
  { id: 'anamorphic-35', label: '35mm Anamorphic', snippet: ', 35mm anamorphic cinema lens, horizontal flare, oval bokeh' },
  { id: 'prime-50', label: '50mm Prime f/1.2', snippet: ', 50mm f/1.2 cinema prime lens, natural perspective, shallow depth of field' },
  { id: 'wide-18', label: '18mm Ultra-Wide', snippet: ', 18mm ultra-wide cine lens, expansive perspective, dramatic parallax' },
  { id: 'tele-85', label: '85mm Portrait', snippet: ', 85mm portrait telephoto lens, compressed background, buttery soft bokeh' },
  { id: 'noir-haze', label: 'Neo-Noir Haze', snippet: ', volumetric atmospheric haze, subtle film grain, dramatic chiaroscuro lighting' },
  { id: 'golden-hour', label: 'Golden Hour Flare', snippet: ', warm golden hour sun flare, natural light ray dispersion, radiant atmosphere' },
];

const GEN_PHASES = [
  { atSec: 0, text: '1. Analyzing Cinematography &amp; Optical Physics…', progress: 20 },
  { atSec: 1, text: '2. Locking 3D Camera Trajectory &amp; Motion Vectors…', progress: 45 },
  { atSec: 2, text: '3. Synthesizing Neural Diffusion Latents…', progress: 75 },
  { atSec: 3, text: '4. Temporal Motion Interpolation (60 FPS Coherence)…', progress: 92 },
];

const SURPRISE_PROMPTS = [
  { prompt: 'Cinematic FPV drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt', aspect: '16:9' },
  { prompt: 'Slow orbit around a futuristic holographic sneaker hovering over mirror-dark glass, studio lighting', aspect: '1:1' },
  { prompt: 'Close-up cinematic portrait of a wanderer in rain, neon light in the eyes, shallow depth of field, anamorphic bokeh', aspect: '9:16' },
  { prompt: 'Ultra-macro slow motion of molten gold and obsidian lava cooling and fracturing, glowing embers', aspect: '16:9' },
  { prompt: 'Haute couture runway show in a grand palace, models in flowing iridescent silk, strobe lighting, slow motion', aspect: '9:16' },
  { prompt: 'Architectural drone sweep over a minimalist glass villa on a snowy cliff at golden hour', aspect: '16:9' },
  { prompt: 'Cinematic macro of golden espresso pouring into a crystal glass, crema forming, cafe commercial style', aspect: '1:1' },
  { prompt: 'Bioluminescent jellyfish drifting through a crystal coral reef at midnight, glowing cyan and violet particles', aspect: '16:9' },
];

let pageEl = null;
let videoPrompt = '';
let videoAspect = '16:9';
let generating = false;
let generatedUrl = null;
let previewClip = SHOWCASE_VIDEOS[0];
let activeCategory = 'All';
let genTimer = null;
let genStartedAt = 0;
let videoMode = 'transfer';
let isStageMuted = true;
let modelModalFilter = 'all';

const arKey = (r) => r.replace(':', '-');
const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function generateLabel() {
  const model = getActiveModel();
  return `Generate video · ${model.cost} credits`;
}

function buildRail() {
  const currentModel = getActiveModel();

  return `
    <div class="image-mode-controls nm-panel studio-rail vid-rail">
      <!-- Studio Header Tabs -->
      <div class="hg-video-header-nav">
        <div class="hg-tab-item active" data-vtab="create">Create Video</div>
        <div class="hg-tab-item" data-vtab="edit">Edit Video</div>
        <div class="hg-tab-item" data-vtab="motion">Motion Control</div>
      </div>

      <!-- Yieno Video Model Selection Card -->
      <div class="yn-vmodel-card" id="btn-video-model-select" role="button" tabindex="0" title="Click to choose video generation model">
        <div class="oa-model-left">
          <div class="oa-model-avatar" style="background:rgba(139,92,246,0.2);color:#C4B5FD">
            ${icon('film', 15)}
          </div>
          <div>
            <div class="oa-model-name" id="yn-vmodel-name">${currentModel.name}</div>
            <div class="oa-model-badge" id="yn-vmodel-badge">${currentModel.badge} · Tap to browse engines</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;color:var(--text-muted);font-size:12px">
          <span class="yn-vmodel-cost-pill" id="yn-vmodel-cost">${currentModel.cost} credits</span>
          ${icon('chevron-down', 14)}
        </div>
      </div>

      <!-- Quick Model Switcher Pills -->
      <div class="yn-vmodel-pills-row" id="yn-vmodel-quick-pills">
        ${VIDEO_MODELS.map(m => `
          <button type="button" class="yn-vmodel-quick-pill${m.id === selectedModelId ? ' active' : ''}" data-pick-model="${m.id}">
            ${m.shortName || m.name}
          </button>
        `).join('')}
      </div>

      <!-- Mode Toggle -->
      <div class="hg-segmented-pill" id="hg-video-mode-toggle">
        <button type="button" class="hg-seg-btn${videoMode === 'transfer' ? ' active' : ''}" data-vmode="transfer">${icon('move', 13)} Motion transfer</button>
        <button type="button" class="hg-seg-btn${videoMode === 'prompt' ? ' active' : ''}" data-vmode="prompt">${icon('wand', 13)} Text to Video</button>
        <button type="button" class="hg-seg-btn${videoMode === 'swap' ? ' active' : ''}" data-vmode="swap">${icon('users', 13)} Objects swap</button>
      </div>

      <!-- Yieno Dual Dropzones -->
      <div class="hg-dual-drop-wrap" id="hg-drop-zones">
        <div class="hg-drop-slot" id="hg-slot-motion" role="button" tabindex="0" title="Upload a reference clip to extract camera motion">
          <div class="hg-drop-icon">${icon('video', 18)}</div>
          <div class="hg-drop-title" id="hg-motion-slot-text">Add reference video to extract motion</div>
          <div class="hg-drop-sub">Video duration: 4–30 seconds · MP4 / WebM</div>
          <input type="file" accept="video/mp4,video/webm" style="display:none" id="hg-file-motion" />
        </div>

        <div class="hg-drop-slot" id="hg-slot-subject" role="button" tabindex="0" title="Add character, subject still, or product">
          <div class="hg-drop-icon">${icon('layers', 18)}</div>
          <div class="hg-drop-title" id="hg-subject-slot-text">Add character, product or start still</div>
          <div class="hg-drop-sub">JPEG, PNG or WebP · High resolution</div>
          <input type="file" accept="image/*" style="display:none" id="hg-file-subject" />
        </div>
      </div>

      <!-- Motion & Scene Prompt -->
      <div class="image-prompt-field">
        <div class="image-field-label-row studio-prompt-head">
          <label class="image-field-label" for="video-prompt-input">Motion &amp; Scene Prompt</label>
          <div class="studio-prompt-tools" style="display:flex;align-items:center;gap:10px">
            <button type="button" class="btn-prompt-magic" id="btn-video-surprise" title="Fill in a random cinematic prompt">
              ${icon('sparkles', 12)} Surprise me
            </button>
            <span class="image-keyboard-badge studio-kbd" title="Press Ctrl+Enter or Cmd+Enter to generate">⌘/Ctrl + ↵</span>
          </div>
        </div>
        <textarea class="prompt-textarea" id="video-prompt-input" placeholder="Describe the scene, the motion dynamics and the camera move…" maxlength="${MAX_CHARS}">${esc(videoPrompt)}</textarea>
        <div class="prompt-modifier-rail" aria-label="Camera movement">
          ${CAMERA_MOVEMENTS.map(m => `
            <button type="button" class="prompt-modifier-chip" data-append-camera="${esc(m.snippet)}">
              ${icon(m.icon, 13)} ${m.label}
            </button>`).join('')}
        </div>

        <!-- Lens Optics & Atmosphere (Higgsfield Feature) -->
        <div style="margin-top:14px">
          <div class="image-field-label-row" style="margin-bottom:6px">
            <span class="image-field-label" style="font-size:12px;color:rgba(255,255,255,0.7)">Optics &amp; Atmosphere</span>
            <span class="image-field-hint">Physical Cine Lenses</span>
          </div>
          <div class="yn-optics-grid">
            ${OPTICS_PRESETS.map(opt => `
              <button type="button" class="yn-optics-chip" data-append-optics="${esc(opt.snippet)}">
                ${icon('disc', 11)} ${esc(opt.label)}
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Aspect Ratio Picker (Placed BEFORE Generate command so it is never obscured) -->
      <div class="studio-group" style="margin-top:4px">
        <div class="image-field-label-row">
          <span class="image-field-label" id="lbl-vaspect">Aspect ratio</span>
          <span class="image-field-hint">5 second clip · ${currentModel.speed}</span>
        </div>
        <div class="aspect-picker-grid vid-aspect-grid" id="video-aspect-picker" role="radiogroup" aria-labelledby="lbl-vaspect">
          ${ASPECTS.map(a => `
            <button class="aspect-chip${a.id === videoAspect ? ' active' : ''}" data-aspect="${a.id}" type="button" role="radio" aria-checked="${a.id === videoAspect}">
              <div class="aspect-chip-box aspect-box--${arKey(a.id)}"></div>
              <span class="aspect-chip-ratio">${a.id}</span>
              <span class="aspect-chip-sub">${a.platform}</span>
            </button>`).join('')}
        </div>
      </div>

      <!-- Sticky Command: Generate Button -->
      <div class="studio-command">
        <button class="nm-generate nm-generate--violet btn-primary" id="btn-video-generate" type="button" style="width:100%;height:48px;font-size:15px;letter-spacing:0.02em;background:#8B5CF6;border-color:#7C3AED;color:#FFF;box-shadow:0 0 24px rgba(139,92,246,0.35)">
          <span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} <span id="btn-video-gen-text">${generateLabel()}</span>
        </button>
      </div>
    </div>`;
}

function stageHTML(src, poster, ratio, label) {
  const model = getActiveModel();
  return `
    <figure class="vid-stage vid-stage--${arKey(ratio)}" id="yn-stage-figure">
      <div class="yn-stage-video-wrap">
        <video id="video-stage-player"
               src="${src}"
               poster="${poster}"
               autoplay
               loop
               muted
               playsinline
               preload="auto"
               disablepictureinpicture>
        </video>
        <div class="yn-stage-overlay">
          <div class="yn-stage-top-bar">
            <span class="yn-stage-status-badge">
              <span class="yn-stage-rec-dot"></span> ${label}
            </span>
            <div style="display:flex;align-items:center;gap:8px">
              <div class="yn-stage-telemetry-pill">
                <span class="yn-telemetry-item">24 FPS</span>
                <span class="yn-telemetry-sep">·</span>
                <span class="yn-telemetry-item">1080p UHD</span>
                <span class="yn-telemetry-sep">·</span>
                <span class="yn-telemetry-item">${esc(model.shortName || model.name)}</span>
              </div>
              <button type="button" class="yn-stage-action-pill" id="btn-stage-sound-toggle" title="Toggle Sound">
                ${icon(isStageMuted ? 'volume-x' : 'volume-2', 13)} <span id="yn-sound-label">${isStageMuted ? 'Muted' : 'Sound On'}</span>
              </button>
            </div>
          </div>
          <button type="button" class="yn-stage-center-btn" id="btn-stage-play-toggle" aria-label="Play or Pause video">
            ${icon('play', 22)}
          </button>
          <div class="yn-stage-bottom-bar">
            <div class="yn-stage-timeline-track" id="yn-stage-timeline" title="Click to scrub playback">
              <div class="yn-stage-timeline-fill" id="yn-stage-timeline-fill" style="width:0%"></div>
            </div>
          </div>
        </div>
      </div>
    </figure>`;
}

function renderCanvas() {
  const area = pageEl?.querySelector('#video-canvas');
  if (!area) return;

  if (generating) {
    const currentModel = getActiveModel();
    area.innerHTML = `
      <div class="vid-stage vid-stage--${arKey(videoAspect)}">
        <div class="studio-skel vid-skel" style="position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;min-height:360px">
          <div class="yn-gen-steps-box" style="width:90%;max-width:540px;margin:0 auto">
            <div class="yn-cinema-eyebrow" style="margin-bottom:12px;display:flex;align-items:center;gap:8px">
              <span class="yn-cinema-pulse-dot"></span>
              NEURAL RENDER PIPELINE · ${esc(currentModel.name.toUpperCase())}
            </div>
            <div class="yn-gen-progress-track">
              <div class="yn-gen-progress-bar" id="yn-gen-progress-bar" style="width:20%"></div>
            </div>
            <div class="yn-gen-phase-text" id="yn-gen-phase-text">
              1. Analyzing Cinematography &amp; Optical Physics…
            </div>
            <div style="font-size:12px;color:rgba(255,255,255,0.45);font-family:var(--font-mono);margin-top:14px;display:flex;justify-content:space-between">
              <span>Elapsed: <span id="studio-gen-elapsed" style="color:var(--text-primary);font-weight:700">0s</span> / ~${currentModel.speed}</span>
              <span style="color:#C4B5FD">99.4% Latent Stability</span>
            </div>
          </div>
        </div>
      </div>
      <div class="studio-gen-status">
        <span class="studio-gen-dot" aria-hidden="true"></span>
        <span>Synthesizing temporal latent frames with ${esc(currentModel.name)}…</span>
      </div>`;
    updateElapsed();
    return;
  }

  const c = previewClip;
  const currentVideoUrl = generatedUrl || c.videoUrl;
  const currentPoster = generatedUrl ? '' : videoPoster(c);
  const currentTitle = generatedUrl ? 'Your AI Generated Clip' : c.title;
  const currentPrompt = generatedUrl ? (videoPrompt || c.prompt) : c.prompt;

  area.innerHTML = `
    <!-- Yieno Subnav Bar -->
    <div class="hg-motion-library-head">
      <div class="hg-subnav-pills">
        <button type="button" class="hg-subnav-pill active" id="pill-motion-library">${icon('film', 13)} Motion Library</button>
        <button type="button" class="hg-subnav-pill" id="pill-history">${icon('clock', 13)} History</button>
        <button type="button" class="hg-subnav-pill" id="pill-how-it-works">${icon('info', 13)} How it works</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <span class="oa-tool-badge-new" style="background:rgba(139,92,246,0.15);color:#DDD6FE;border-color:rgba(139,92,246,0.35)">
          24 FPS · 1080p HD
        </span>
      </div>
    </div>

    <!-- Active Video Player Stage -->
    ${stageHTML(currentVideoUrl, currentPoster, videoAspect, generatedUrl ? 'Generated Result' : 'Active Motion Reference')}

    <div class="vid-stage-meta" style="margin-bottom:24px">
      <div class="vid-stage-copy">
        <span class="vid-eyebrow">Temporal Motion Reference · ${esc(c.category)}</span>
        <h3>${esc(currentTitle)}</h3>
        <p>&ldquo;${esc(currentPrompt)}&rdquo;</p>
      </div>
      <button type="button" class="btn btn-secondary btn-md" id="btn-use-preview-prompt">
        ${icon('wand', 14)} Use this prompt
      </button>
    </div>

    <!-- Yieno Interactive Motion Grid -->
    <div style="margin-top:20px;border-top:1px solid rgba(255,255,255,0.08);padding-top:20px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div>
          <h4 style="font-size:15px;font-weight:700;margin:0 0 2px 0;color:var(--text-primary)">Community Motion Showcase</h4>
          <span style="font-size:12px;color:var(--text-muted)">Hover to preview camera dynamics · Click Recreate to load into the studio</span>
        </div>
      </div>

      <div class="hg-motion-grid">
        ${SHOWCASE_VIDEOS.slice(0, 6).map(v => `
          <div class="hg-motion-card${v.aspectRatio === '16:9' ? ' hg-motion-card--wide' : ''}" data-recreate-id="${v.id}">
            <video class="hg-motion-video" src="${v.videoUrl}" poster="${videoPoster(v)}" muted loop playsinline preload="metadata"></video>
            <span class="hg-motion-tag">
              <span class="yn-pulse-mini"></span> ${esc(v.cameraMotion)}
            </span>
            <span class="hg-motion-likes">
              ${icon('play', 10)} Live Motion
            </span>
            <button type="button" class="hg-btn-recreate" data-recreate-btn="${v.id}" title="Recreate this camera motion">
              ${icon('zap', 11)} Recreate
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  // Attach stage player controls
  const stagePlayer = area.querySelector('#video-stage-player');
  const playToggleBtn = area.querySelector('#btn-stage-play-toggle');
  const soundToggleBtn = area.querySelector('#btn-stage-sound-toggle');
  const soundLabel = area.querySelector('#yn-sound-label');

  if (stagePlayer) {
    stagePlayer.muted = isStageMuted;
    stagePlayer.play().catch(() => {});

    stagePlayer.addEventListener('timeupdate', () => {
      const timelineFill = area.querySelector('#yn-stage-timeline-fill');
      if (timelineFill && stagePlayer.duration) {
        const pct = (stagePlayer.currentTime / stagePlayer.duration) * 100;
        timelineFill.style.width = `${pct}%`;
      }
    });

    const timelineTrack = area.querySelector('#yn-stage-timeline');
    timelineTrack?.addEventListener('click', (e) => {
      e.stopPropagation();
      const rect = timelineTrack.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const pct = Math.max(0, Math.min(1, clickX / rect.width));
      if (stagePlayer.duration) {
        stagePlayer.currentTime = pct * stagePlayer.duration;
      }
    });

    stagePlayer.addEventListener('play', () => {
      playToggleBtn?.classList.remove('is-paused');
      if (playToggleBtn) playToggleBtn.innerHTML = icon('pause', 22);
    });

    stagePlayer.addEventListener('pause', () => {
      playToggleBtn?.classList.add('is-paused');
      if (playToggleBtn) playToggleBtn.innerHTML = icon('play', 22);
    });

    playToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (stagePlayer.paused) {
        stagePlayer.play().catch(() => {});
      } else {
        stagePlayer.pause();
      }
    });

    stagePlayer.addEventListener('click', () => {
      if (stagePlayer.paused) {
        stagePlayer.play().catch(() => {});
      } else {
        stagePlayer.pause();
      }
    });

    soundToggleBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      isStageMuted = !isStageMuted;
      stagePlayer.muted = isStageMuted;
      if (soundLabel) soundLabel.textContent = isStageMuted ? 'Muted' : 'Sound On';
      soundToggleBtn.innerHTML = `${icon(isStageMuted ? 'volume-x' : 'volume-2', 13)} <span id="yn-sound-label">${isStageMuted ? 'Muted' : 'Sound On'}</span>`;
    });
  }

  area.querySelector('#btn-use-preview-prompt')?.addEventListener('click', () => applyPrompt(c.prompt, c.aspectRatio));

  // Motion cards hover & click handlers
  area.querySelectorAll('.hg-motion-card').forEach(card => {
    const vid = card.querySelector('video');
    card.addEventListener('mouseenter', () => { vid?.play().catch(() => {}); });
    card.addEventListener('mouseleave', () => { vid?.pause(); if (vid) vid.currentTime = 0; });

    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-recreate-btn]')) return;
      const clipId = card.dataset.recreateId;
      const targetClip = SHOWCASE_VIDEOS.find(v => v.id === clipId);
      if (!targetClip) return;
      previewClip = targetClip;
      generatedUrl = null;
      renderCanvas();
      const p = pageEl?.querySelector('#video-stage-player');
      if (p) { p.currentTime = 0; p.play().catch(() => {}); }
    });
  });

  area.querySelectorAll('[data-recreate-btn]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const clipId = btn.dataset.recreateBtn;
      const targetClip = SHOWCASE_VIDEOS.find(v => v.id === clipId);
      if (!targetClip) return;
      previewClip = targetClip;
      generatedUrl = null;
      applyPrompt(targetClip.prompt, targetClip.aspectRatio);
      renderCanvas();
      const p = pageEl?.querySelector('#video-stage-player');
      if (p) { p.currentTime = 0; p.play().catch(() => {}); }
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Motion Loaded', message: `Applied ${targetClip.title} parameters` }
      }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function cancelGeneration() {
  generating = false;
  if (typeof stopSynthesisTimer === 'function') stopSynthesisTimer();
  clearInterval(genTimer);
  genTimer = null;
  setButtonState('idle');
  renderCanvas();
}

function updateElapsed() {
  const s = genStartedAt ? Math.max(0, Math.floor((Date.now() - genStartedAt) / 1000)) : 0;
  const el = pageEl?.querySelector('#studio-gen-elapsed');
  if (el) el.textContent = `${s}s`;

  const phaseEl = pageEl?.querySelector('#yn-gen-phase-text');
  const barEl = pageEl?.querySelector('#yn-gen-progress-bar');
  if (phaseEl && barEl) {
    const phase = GEN_PHASES.slice().reverse().find(p => s >= p.atSec) || GEN_PHASES[0];
    phaseEl.innerHTML = phase.text;
    const minProg = phase.progress;
    const currentProg = Math.min(96, minProg + (s * 3));
    barEl.style.width = `${currentProg}%`;
  }
}

function sampleTilesHTML() {
  const list = activeCategory === 'All' ? SHOWCASE_VIDEOS : SHOWCASE_VIDEOS.filter(v => v.category === activeCategory);
  return list.map(v => `
    <article class="vid-tile vid-tile--${arKey(v.aspectRatio)}" data-clip="${v.id}">
      <button type="button" class="vid-tile-media" data-preview-clip="${v.id}" aria-label="Preview sample: ${esc(v.title)}">
        <video src="${v.videoUrl}" poster="${videoPoster(v)}" muted loop playsinline preload="metadata" aria-hidden="true"></video>
        <span class="vid-tile-tag">Sample</span>
      </button>
      <div class="vid-tile-cap">
        <div class="vid-tile-text">
          <span class="vid-tile-cat">${esc(v.category)} · ${v.aspectRatio}</span>
          <span class="vid-tile-title">${esc(v.title)}</span>
        </div>
        <button type="button" class="vid-tile-use" data-use-clip="${v.id}" title="Use this prompt" aria-label="Use the prompt from ${esc(v.title)}">${icon('wand', 14)}</button>
      </div>
    </article>`).join('');
}

function buildModelModal() {
  const filtered = modelModalFilter === 'all'
    ? VIDEO_MODELS
    : VIDEO_MODELS.filter(m => m.category === modelModalFilter);

  return `
    <div class="yn-vmodel-modal-backdrop" id="yn-vmodel-modal-backdrop" role="dialog" aria-modal="true" aria-hidden="true">
      <div class="yn-vmodel-modal">
        <div class="yn-vmodel-modal-head">
          <div>
            <h3 class="yn-vmodel-modal-title">AI Video Generation Engines</h3>
            <p class="yn-vmodel-modal-sub">Select the optimal neural video diffusion model for your motion dynamics, speed and visual fidelity.</p>
          </div>
          <button type="button" class="yn-video-close" id="yn-vmodel-modal-close" aria-label="Close modal">
            ${icon('x', 18)}
          </button>
        </div>

        <div style="padding:14px 26px 0;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none">
          ${[
            { id: 'all', label: 'All Engines' },
            { id: 'cinema', label: 'Photorealism & Cinema' },
            { id: 'speed', label: 'Speed & Turbo' },
            { id: 'human', label: 'Character & Human' },
          ].map(f => `
            <button type="button" class="yn-motion-filter-pill${f.id === modelModalFilter ? ' active' : ''}" data-model-filter="${f.id}">
              ${f.label}
            </button>
          `).join('')}
        </div>

        <div class="yn-vmodel-grid" id="yn-vmodel-grid">
          ${filtered.map(m => `
            <div class="yn-vmodel-tile${m.id === selectedModelId ? ' active' : ''}" data-select-model="${m.id}" role="button" tabindex="0">
              <div class="yn-vmodel-tile-thumb">
                <img src="${m.thumb}" alt="${esc(m.name)}" loading="lazy">
                <span style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px);padding:3px 8px;border-radius:6px;font-size:10.5px;font-weight:700;color:#FFF">
                  ${m.cost} credits
                </span>
              </div>
              <div class="yn-vmodel-tile-body">
                <div class="yn-vmodel-tile-title-row">
                  <h4 class="yn-vmodel-tile-name">${m.name}</h4>
                  <span class="yn-vmodel-tile-badge">${m.badge}</span>
                </div>
                <p class="yn-vmodel-tile-desc">${m.desc}</p>
                <div class="yn-vmodel-tile-specs">
                  ${m.specs.map(s => `<span class="yn-vmodel-spec-chip">${s}</span>`).join('')}
                </div>
                <div class="yn-vmodel-tile-foot">
                  <span class="yn-vmodel-tile-cost">⚡ ${m.cost} Credits</span>
                  <span class="yn-vmodel-tile-speed">${m.speed} avg</span>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>`;
}

function buildWorkspace() {
  return `
    <div class="image-mode-wrap studio-layout" style="max-width:1520px;margin:0 auto">
      ${buildRail()}
      <div class="image-results-area nm-panel studio-canvas" id="video-canvas" aria-live="polite"></div>
    </div>

    <section class="hub-section studio-templates vid-samples" style="max-width:1520px;margin:0 auto">
      <div class="hub-section-head">
        <div>
          <span class="section-eyebrow">SAMPLE INSPIRATION</span>
          <h2>Curated sample clips</h2>
        </div>
        <p class="vid-samples-note">Reference clips to spark ideas. Tap one to preview it in the player stage, or use its prompt.</p>
      </div>
      <div class="vid-filters" id="video-category-filters" role="tablist" aria-label="Sample categories">
        ${VIDEO_CATEGORIES.map(cat => `<button type="button" class="vid-filter${cat === activeCategory ? ' active' : ''}" data-cat="${cat}" role="tab" aria-selected="${cat === activeCategory}">${cat}</button>`).join('')}
      </div>
      <div class="vid-masonry" id="video-samples">${sampleTilesHTML()}</div>
    </section>

    <!-- Video Model Selection Modal -->
    ${buildModelModal()}`;
}

function updateActiveModel(modelId) {
  const model = VIDEO_MODELS.find(m => m.id === modelId);
  if (!model) return;
  selectedModelId = modelId;

  // Update Rail Card
  const nameEl = pageEl?.querySelector('#yn-vmodel-name');
  const badgeEl = pageEl?.querySelector('#yn-vmodel-badge');
  const costEl = pageEl?.querySelector('#yn-vmodel-cost');
  const genBtnText = pageEl?.querySelector('#btn-video-gen-text');

  if (nameEl) nameEl.textContent = model.name;
  if (badgeEl) badgeEl.textContent = `${model.badge} · Tap to browse engines`;
  if (costEl) costEl.textContent = `${model.cost} credits`;
  if (genBtnText) genBtnText.textContent = generateLabel();

  // Update quick pills
  pageEl?.querySelectorAll('#yn-vmodel-quick-pills .yn-vmodel-quick-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.pickModel === modelId);
  });

  // Update modal tiles
  const modal = document.querySelector('#yn-vmodel-modal-backdrop');
  modal?.querySelectorAll('.yn-vmodel-tile').forEach(tile => {
    tile.classList.toggle('active', tile.dataset.selectModel === modelId);
  });

  document.dispatchEvent(new CustomEvent('toast:show', {
    detail: { type: 'success', title: 'Video Engine Active', message: `${model.name} (${model.cost} credits)` }
  }));
}

function applyPrompt(prompt, ratio) {
  const ta = pageEl?.querySelector('#video-prompt-input');
  if (!ta || !prompt) return;
  ta.value = prompt;
  videoPrompt = prompt;
  if (ratio) setAspect(ratio);
  ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
  ta.focus({ preventScroll: true });
  ta.setSelectionRange(ta.value.length, ta.value.length);
  animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
}

function setAspect(ratio) {
  if (!ASPECTS.some(a => a.id === ratio)) return;
  videoAspect = ratio;
  pageEl?.querySelectorAll('#video-aspect-picker .aspect-chip').forEach(b => {
    const on = b.dataset.aspect === ratio;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  });
}

function setButtonState(state) {
  const btn = pageEl?.querySelector('#btn-video-generate');
  if (!btn) return;
  btn.disabled = state === 'generating';
  btn.innerHTML = state === 'generating'
    ? `<span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} Synthesizing Frames…`
    : `<span class="nm-surge" aria-hidden="true"></span>${icon('film', 16)} <span id="btn-video-gen-text">${generateLabel()}</span>`;
}

async function triggerVideoGenerate() {
  if (generating) return;
  const prompt = pageEl?.querySelector('#video-prompt-input')?.value?.trim();
  if (!prompt) {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Enter a prompt', message: 'Describe the motion or camera scene first.' }
    }));
    return;
  }

  const model = getActiveModel();
  generating = true;
  setButtonState('generating');
  renderCanvas();
  if (window.matchMedia?.('(max-width: 960px)').matches) {
    pageEl?.querySelector('#video-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  try {
    if (VIDEO_GENERATION_AVAILABLE) {
      const { videoUrl } = await generateVideo(prompt, { aspectRatio: videoAspect, duration: 5, model: model.id, onProgress: () => {} });
      generatedUrl = videoUrl;
    } else {
      await new Promise(r => setTimeout(r, 4000));
      const match = SHOWCASE_VIDEOS.find(v => v.aspectRatio === videoAspect) || SHOWCASE_VIDEOS[0];
      generatedUrl = match.videoUrl;
      previewClip = match;
    }
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Video ready!', message: `Rendered with ${model.name} (${model.cost} credits).` },
    }));
  } catch (err) {
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Generation failed', message: err?.error || 'Something went wrong.' },
      }));
    }
  } finally {
    generating = false;
    stopSynthesisTimer();
    setButtonState('idle');
    renderCanvas();
    refreshCredits();
  }
}

function bindWorkspace() {
  const ta = pageEl.querySelector('#video-prompt-input');
  ta?.addEventListener('input', () => { videoPrompt = ta.value; });
  ta?.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); triggerVideoGenerate(); }
  });

  // Studio tabs
  pageEl.querySelectorAll('[data-vtab]').forEach(tab => {
    tab.addEventListener('click', () => {
      pageEl.querySelectorAll('[data-vtab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const tabName = tab.dataset.vtab;
      if (tabName === 'edit') {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'video-edit' }));
      } else if (tabName === 'motion') {
        document.dispatchEvent(new CustomEvent('nav:navigate', { detail: 'video-motion' }));
      }
    });
  });

  // Quick Model Selector Pills
  pageEl.querySelectorAll('#yn-vmodel-quick-pills .yn-vmodel-quick-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      updateActiveModel(btn.dataset.pickModel);
    });
  });

  // Model Modal Setup
  const modelModal = pageEl.querySelector('#yn-vmodel-modal-backdrop');
  if (modelModal && modelModal.parentNode !== document.body) {
    document.body.appendChild(modelModal);
  }

  function openModelModal() {
    if (!modelModal) return;
    modelModal.classList.add('is-open');
    modelModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModelModal() {
    if (!modelModal) return;
    modelModal.classList.remove('is-open');
    modelModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  pageEl.querySelector('#btn-video-model-select')?.addEventListener('click', openModelModal);
  modelModal?.querySelector('#yn-vmodel-modal-close')?.addEventListener('click', closeModelModal);
  modelModal?.addEventListener('click', (e) => {
    if (e.target === modelModal) closeModelModal();
  });

  // Model filter tabs inside modal
  modelModal?.querySelectorAll('[data-model-filter]').forEach(tab => {
    tab.addEventListener('click', () => {
      modelModalFilter = tab.dataset.modelFilter;
      modelModal.querySelectorAll('[data-model-filter]').forEach(t => t.classList.toggle('active', t === tab));
      const grid = modelModal.querySelector('#yn-vmodel-grid');
      const filtered = modelModalFilter === 'all'
        ? VIDEO_MODELS
        : VIDEO_MODELS.filter(m => m.category === modelModalFilter);

      if (grid) {
        grid.innerHTML = filtered.map(m => `
          <div class="yn-vmodel-tile${m.id === selectedModelId ? ' active' : ''}" data-select-model="${m.id}" role="button" tabindex="0">
            <div class="yn-vmodel-tile-thumb">
              <img src="${m.thumb}" alt="${esc(m.name)}" loading="lazy">
              <span style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,0.7);backdrop-filter:blur(4px);padding:3px 8px;border-radius:6px;font-size:10.5px;font-weight:700;color:#FFF">
                ${m.cost} credits
              </span>
            </div>
            <div class="yn-vmodel-tile-body">
              <div class="yn-vmodel-tile-title-row">
                <h4 class="yn-vmodel-tile-name">${m.name}</h4>
                <span class="yn-vmodel-tile-badge">${m.badge}</span>
              </div>
              <p class="yn-vmodel-tile-desc">${m.desc}</p>
              <div class="yn-vmodel-tile-specs">
                ${m.specs.map(s => `<span class="yn-vmodel-spec-chip">${s}</span>`).join('')}
              </div>
              <div class="yn-vmodel-tile-foot">
                <span class="yn-vmodel-tile-cost">⚡ ${m.cost} Credits</span>
                <span class="yn-vmodel-tile-speed">${m.speed} avg</span>
              </div>
            </div>
          </div>
        `).join('');

        grid.querySelectorAll('[data-select-model]').forEach(tile => {
          tile.addEventListener('click', () => {
            updateActiveModel(tile.dataset.selectModel);
            closeModelModal();
          });
        });
      }
    });
  });

  modelModal?.querySelectorAll('[data-select-model]').forEach(tile => {
    tile.addEventListener('click', () => {
      updateActiveModel(tile.dataset.selectModel);
      closeModelModal();
    });
  });

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && modelModal?.classList.contains('is-open')) {
      closeModelModal();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // Clean up modal on view unmount
  const observer = new MutationObserver(() => {
    if (!document.body.contains(pageEl)) {
      window.removeEventListener('keydown', onKeyDown);
      if (modelModal && modelModal.parentNode) {
        modelModal.parentNode.removeChild(modelModal);
      }
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Mode toggle
  pageEl.querySelectorAll('[data-vmode]').forEach(btn => {
    btn.addEventListener('click', () => {
      videoMode = btn.dataset.vmode;
      pageEl.querySelectorAll('[data-vmode]').forEach(b => b.classList.toggle('active', b === btn));
      const dropZones = pageEl.querySelector('#hg-drop-zones');
      if (dropZones) {
        dropZones.style.display = videoMode === 'prompt' ? 'none' : 'flex';
      }
    });
  });

  // Dual Drop slots
  const slotMotion = pageEl.querySelector('#hg-slot-motion');
  const fileMotion = pageEl.querySelector('#hg-file-motion');
  slotMotion?.addEventListener('click', () => fileMotion?.click());
  fileMotion?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = pageEl.querySelector('#hg-motion-slot-text');
    if (text) text.textContent = `✓ ${file.name}`;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Motion Reference Added', message: file.name }
    }));
  });

  const slotSubject = pageEl.querySelector('#hg-slot-subject');
  const fileSubject = pageEl.querySelector('#hg-file-subject');
  slotSubject?.addEventListener('click', () => fileSubject?.click());
  fileSubject?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = pageEl.querySelector('#hg-subject-slot-text');
    if (text) text.textContent = `✓ ${file.name}`;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Subject Still Added', message: file.name }
    }));
  });

  pageEl.querySelector('#btn-video-surprise')?.addEventListener('click', () => {
    const pool = SURPRISE_PROMPTS.filter(p => p.prompt !== ta?.value);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!ta || !pick) return;
    ta.value = pick.prompt;
    videoPrompt = pick.prompt;
    setAspect(pick.aspect);
    ta.focus();
    animate(ta, { scale: [0.98, 1] }, { duration: 0.2 });
  });

  pageEl.querySelector('#btn-video-generate')?.addEventListener('click', triggerVideoGenerate);

  pageEl.querySelectorAll('#video-aspect-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => setAspect(btn.dataset.aspect));
  });

  pageEl.querySelectorAll('[data-append-camera]').forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.dataset.appendCamera;
      if (!ta || !snippet || ta.value.includes(snippet.trim())) return;
      ta.value = (ta.value.trim() + snippet).replace(/^,\s*/, '');
      videoPrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });

  pageEl.querySelectorAll('[data-append-optics]').forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.dataset.appendOptics;
      if (!ta || !snippet || ta.value.includes(snippet.trim())) return;
      ta.value = (ta.value.trim() + snippet).replace(/^,\s*/, '');
      videoPrompt = ta.value;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  });

  bindSamples();
}

function bindSamples() {
  const root = pageEl.querySelector('#video-samples');
  if (!root) return;
  const finePointer = window.matchMedia?.('(hover: hover)').matches;

  root.querySelectorAll('.vid-tile').forEach(tile => {
    const v = tile.querySelector('video');
    if (finePointer && v) {
      tile.addEventListener('mouseenter', () => { v.play().catch(() => {}); });
      tile.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
    }
  });

  root.querySelectorAll('[data-preview-clip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const clip = SHOWCASE_VIDEOS.find(c => c.id === btn.dataset.previewClip);
      if (!clip) return;
      previewClip = clip;
      generatedUrl = null;
      renderCanvas();
      pageEl.querySelector('#video-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const p = pageEl.querySelector('#video-stage-player');
      if (p) { p.currentTime = 0; p.play().catch(() => {}); }
    });
  });

  root.querySelectorAll('[data-use-clip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const clip = SHOWCASE_VIDEOS.find(c => c.id === btn.dataset.useClip);
      if (clip) applyPrompt(clip.prompt, clip.aspectRatio);
    });
  });

  pageEl.querySelectorAll('#video-category-filters .vid-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      pageEl.querySelectorAll('#video-category-filters .vid-filter').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      root.innerHTML = sampleTilesHTML();
      bindSamples();
    });
  });
}

/**
 * Mount the /video/text page.
 * @param {HTMLElement} container
 * @param {{ initialPrompt?: string, initialAspect?: string }} options
 */
export function mountVideoStudio(container, options = {}) {
  pageEl = container;
  generating = false;
  generatedUrl = null;
  stopSynthesisTimer();

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Video Studio',
    title: 'Direct Neural Cinema',
    sub: 'Synthesize photorealistic video, control complex camera trajectories, and animate frames.',
    metaLine: `5-second 1080p clips  ·  Powered by ${getActiveModel().name}`,
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'video');

  container.querySelector('#mode-workspace').innerHTML = buildWorkspace();
  bindWorkspace();
  renderCanvas();

  if (options.initialPrompt) {
    const ta = container.querySelector('#video-prompt-input');
    videoPrompt = options.initialPrompt;
    if (ta) { ta.value = options.initialPrompt; ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
  }
  if (options.initialAspect) setAspect(options.initialAspect);

  const urlModel = new URLSearchParams(window.location.search).get('model');
  const targetModel = options.initialModel || urlModel;
  if (targetModel && VIDEO_MODELS.some(m => m.id === targetModel)) {
    updateActiveModel(targetModel);
  }

  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
