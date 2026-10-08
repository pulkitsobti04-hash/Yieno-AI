/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoLanding.js — Yieno Cinema & Motion Studio Hub (/video).
// Flagship Cinema Hero with ambient video background, interactive AI Video
// Models Suite (Kling 2.6 Pro, Kling Turbo, Sora 2.0 Turbo, Genjutsu Temporal V2,
// Hailuo MiniMax 2, Luma Ray 2), 7 production workflow engines, curated
// motion archive with 100% uniform 16:9 layout & hover video playback,
// and full-screen cinema lightbox modal.

import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';
import { SHOWCASE_VIDEOS, videoPoster } from '../data/showcaseVideos.js';
import { VIDEO_MODELS } from '../data/videoModels.js';
import { loadVideoPricing, modelCreditsLabel, applyPricingLabels } from '../services/videoPricing.js';

const clipById = (id) => SHOWCASE_VIDEOS.find(v => v.id === id);

const TOOL_CLIPS = {
  textToVideo: 'video_01_tokyo_drone',
  frameToVideo: 'video_03_cyberpunk_portrait',
  smartShot: 'video_08_hypercar_drift',
  editVideo: 'video_05_paris_runway',
  motionSync: 'video_02_sneaker_orbit',
  lipSync: 'video_09_anime_samurai',
  relight: 'video_04_lava_macro',
};

const CATEGORIES = [
  { label: 'All Motions', val: 'all' },
  { label: 'Cinematic Drone', val: 'drone' },
  { label: 'Product & Macro', val: 'product' },
  { label: 'Character & Fashion', val: 'character' },
  { label: 'Action & Speed', val: 'action' },
  { label: 'Anime & Stylized', val: 'anime' },
  { label: 'Architecture', val: 'architecture' },
];

const MODEL_FILTERS = [
  { id: 'all', label: 'All Engines' },
  { id: 'cinema', label: 'Photorealism & Cinema' },
  { id: 'speed', label: 'Budget & Fast' },
];

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const credits = (n) => `${n} credit${n === 1 ? '' : 's'}`;

const CAMERA_PRESETS = [
  {
    id: 'drone',
    title: 'FPV Drone Sweep',
    badge: '3-Axis Gimbal',
    clipId: 'video_01_tokyo_drone',
    desc: 'Dynamic high-speed flythroughs with smooth banking and volumetric light reflections',
    promptSnippet: ', dynamic FPV drone sweeping forward through the scene, smooth cinematic gimbal',
  },
  {
    id: 'orbit',
    title: '360° Orbital Orbit',
    badge: 'Orbital Ring',
    clipId: 'video_02_sneaker_orbit',
    desc: 'Continuous 360-degree rotation around focal hero subjects with depth-of-field separation',
    promptSnippet: ', seamless 360 degree orbital camera sweep around the focal subject, studio lighting',
  },
  {
    id: 'zoom',
    title: 'Slow Anamorphic Zoom',
    badge: '35mm Lens',
    clipId: 'video_03_cyberpunk_portrait',
    desc: 'Controlled dramatic zoom into character portraits with anamorphic bokeh and eye reflections',
    promptSnippet: ', continuous slow dramatic zoom into the focal subject, 35mm anamorphic lens',
  },
  {
    id: 'macro',
    title: 'Macro Pan 120fps',
    badge: '120 FPS High-Speed',
    clipId: 'video_04_lava_macro',
    desc: 'Ultra-slow motion fluid dynamics, glowing molten fractures, and physics-based particle simulation',
    promptSnippet: ', ultra-macro 120fps slow-motion of glowing molten lava cooling and fracturing',
  },
  {
    id: 'tracking',
    title: 'Steadicam Tracking',
    badge: 'Kinematic Follow',
    clipId: 'video_05_paris_runway',
    desc: 'Fluid cinematic tracking alongside walking subjects with natural cloth drape kinematics',
    promptSnippet: ', cinematic tracking shot following model down runway, dynamic garment physics',
  },
  {
    id: 'chase',
    title: 'High-Speed Chase Cam',
    badge: 'Dynamic Chase',
    clipId: 'video_08_hypercar_drift',
    desc: 'Low-angle pursuit camera following high-speed vehicles with tire smoke and motion blur',
    promptSnippet: ', high-speed pursuit chase camera following drifting car, motion blur, tire smoke',
  },
];

function renderCameraCard(cam) {
  const clip = clipById(cam.clipId) || SHOWCASE_VIDEOS[0];
  return `
    <div class="yn-cam-card" data-cam-id="${cam.id}">
      <div class="yn-cam-media">
        <img class="yn-cam-img" src="${videoPoster(clip)}" alt="${esc(cam.title)}" loading="lazy">
        <video class="yn-card-video" src="${clip.videoUrl}" poster="${videoPoster(clip)}" muted loop playsinline preload="metadata"></video>
        <div class="yn-cam-overlay">
          <span class="yn-cam-badge">${esc(cam.badge)}</span>
        </div>
      </div>
      <div class="yn-cam-body">
        <h3 class="yn-cam-title">${esc(cam.title)}</h3>
        <p class="yn-cam-desc">${esc(cam.desc)}</p>
        <button type="button" class="yn-cam-btn-direct" data-direct-camera="${esc(cam.promptSnippet)}">
          ${icon('clapperboard', 13)} Direct with this Camera ${icon('arrow-right', 12)}
        </button>
      </div>
    </div>
  `;
}

function renderCinemaHero() {
  return `
    <section class="yn-cinema-hero">
      <div class="yn-cinema-hero-bg">
        <video class="yn-hero-ambient-vid" src="/videos/showcase/video_01_tokyo_drone.mp4" autoplay muted loop playsinline></video>
        <div class="yn-hero-gradient-overlay"></div>
      </div>
      <div style="position:relative;z-index:3">
        <div class="yn-cinema-eyebrow">
          <span class="yn-cinema-pulse-dot"></span>
          Yieno Cinema Studio 4.0 · Autonomous Cinematography
        </div>
        <h1 class="yn-cinema-title">Direct Autonomous Cinema with<br/>Neural Camera Control</h1>
        <p class="yn-cinema-sub">
          Simulate a full Hollywood camera crew in software. Direct multi-axis motion, animate still frames, and synthesize 4K cinematic scenes with physical coherence.
        </p>

        <!-- Higgsfield Interactive Hero Director Box -->
        <div class="yn-hero-director-box">
          <div class="yn-director-input-row">
            <div class="yn-director-icon">${icon('clapperboard', 18)}</div>
            <input type="text" class="yn-director-input" id="yn-hero-prompt" placeholder="Direct scene: e.g. FPV drone through neo-Tokyo neon rain, rain-slicked asphalt, anamorphic lighting…" />
            <button type="button" class="yn-director-btn-submit" id="yn-hero-direct-btn">
              ${icon('play', 15)} Direct Scene
            </button>
          </div>
          <div class="yn-director-options-row">
            <div class="yn-director-pill-group">
              <span class="yn-director-label">Camera:</span>
              <select class="yn-director-select" id="yn-hero-camera">
                <option value=", dynamic FPV drone sweeping forward through the scene, smooth cinematic gimbal">FPV Drone Sweep</option>
                <option value=", seamless 360 degree orbital camera sweep around the focal subject">360° Orbital Orbit</option>
                <option value=", continuous slow dramatic zoom into the focal subject, 35mm lens">Slow Anamorphic Zoom</option>
                <option value=", cinematic low-angle crane sweep over the scene">Crane &amp; Jib Sweep</option>
                <option value=", slow cinematic horizontal tracking pan with shallow depth of field">Steadicam Tracking</option>
                <option value=", rapid crash zoom in towards focal point">Crash Zoom In</option>
              </select>
            </div>
            <div class="yn-director-pill-group">
              <span class="yn-director-label">Engine:</span>
              <select class="yn-director-select" id="yn-hero-model">
                <option value="kling-2.6-pro">Kling 2.6 Pro (Flagship)</option>
                <option value="genjutsu-temporal-v2">Genjutsu Temporal V2</option>
                <option value="sora-2-turbo">Sora 2.0 Turbo</option>
                <option value="kling-2.6-turbo">Kling 2.6 Turbo</option>
                <option value="hailuo-minimax-2">Hailuo MiniMax 2</option>
                <option value="luma-ray-2">Luma Ray 2</option>
              </select>
            </div>
            <div class="yn-director-pill-group">
              <span class="yn-director-label">Aspect:</span>
              <select class="yn-director-select" id="yn-hero-aspect">
                <option value="16:9">16:9 Cinema</option>
                <option value="9:16">9:16 Vertical</option>
                <option value="1:1">1:1 Studio</option>
              </select>
            </div>
            <div class="yn-director-quick-prompts">
              <span class="yn-director-label">Try:</span>
              <button type="button" class="yn-quick-prompt-chip" data-quick-prompt="Cinematic drone flying through neon-lit futuristic Tokyo streets in heavy rain">Cyberpunk Drone</button>
              <button type="button" class="yn-quick-prompt-chip" data-quick-prompt="360 slow orbit around floating luxury sneaker with vibrant holographic refractions">Sneaker 360</button>
              <button type="button" class="yn-quick-prompt-chip" data-quick-prompt="Apex sports car drifting wet mountain hairpin at sunset with tire smoke">Drift Chase Cam</button>
            </div>
          </div>
        </div>

        <div class="yn-cinema-specs">
          <div class="yn-spec-chip">
            ${icon('check-circle', 12)} <span>Consistency:</span> 99.4% Latent Stability
          </div>
          <div class="yn-spec-chip">
            ${icon('film', 12)} <span>Output:</span> 1080p &amp; 4K Native
          </div>
          <div class="yn-spec-chip">
            ${icon('activity', 12)} <span>Temporal Framerate:</span> 24 / 60 FPS
          </div>
          <div class="yn-spec-chip">
            ${icon('move', 12)} <span>Choreography:</span> 50+ Multi-Axis Camera Presets
          </div>
          <div class="yn-spec-chip">
            ${icon('zap', 12)} <span>Neural Engine:</span> Genjutsu Temporal V2
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderModelCard(m) {
  const vidSrc = m.videoUrl || '/videos/showcase/video_01_tokyo_drone.mp4';
  return `
    <div class="yn-lmodel-card" data-model-id="${m.id}">
      <div class="yn-lmodel-media">
        <img class="yn-lmodel-img" src="${m.thumb}" alt="${esc(m.name)}" loading="lazy">
        <video class="yn-card-video" src="${vidSrc}" poster="${m.thumb}" muted loop playsinline preload="metadata"></video>
        <div class="yn-lmodel-overlay">
          <div class="yn-lmodel-tags">
            <span class="yn-lmodel-badge">${esc(m.badge)}</span>
            <span class="yn-lmodel-cost">⚡ <span data-model-cost="${m.id}">${modelCreditsLabel(m.id)}</span></span>
          </div>
        </div>
      </div>
      <div class="yn-lmodel-body">
        <div class="yn-lmodel-title-row">
          <h3 class="yn-lmodel-name">${esc(m.name)}</h3>
          <span class="yn-lmodel-speed">${esc(m.badge)}</span>
        </div>
        <p class="yn-lmodel-desc">${esc(m.desc)}</p>
        <div class="yn-lmodel-specs">
          ${m.specs.map(s => `<span class="yn-lmodel-spec">${esc(s)}</span>`).join('')}
        </div>
        <div class="yn-lmodel-actions">
          <button type="button" class="yn-lmodel-btn-launch" data-launch-model="${m.id}">
            ${icon('play', 13)} Launch with ${esc(m.shortName || m.name)} ${icon('arrow-right', 13)}
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderToolCard(tool) {
  const clip = clipById(TOOL_CLIPS[tool.id]) || SHOWCASE_VIDEOS[0];
  const motionTag = clip ? `${clip.cameraMotion.toUpperCase()} · ${clip.resolution.toUpperCase()}` : 'CINEMATIC ENGINE';

  return `
    <a class="yn-vtool-card" href="${tool.route}" data-view="${tool.view}">
      <div class="yn-vtool-media">
        <img class="yn-vtool-img" src="${videoPoster(clip)}" alt="${esc(tool.title)}" loading="lazy">
        <video class="yn-card-video" src="${clip.videoUrl}" poster="${videoPoster(clip)}" muted loop playsinline preload="metadata"></video>
        <div class="yn-vtool-overlay">
          <div class="yn-vtool-badge-row">
            <span class="yn-vtool-badge-live">
              <span class="yn-pulse-mini"></span> Live Engine
            </span>
            <span class="yn-vtool-badge-cost">${credits(tool.credits)}</span>
          </div>
          <div class="yn-vtool-motion-tag">${esc(motionTag)}</div>
        </div>
      </div>
      <div class="yn-vtool-body">
        <div class="yn-vtool-header">
          <div class="yn-vtool-icon-wrap">
            ${icon(tool.icon, 18)}
          </div>
          <div>
            <h3 class="yn-vtool-title">${tool.title}</h3>
            <span class="yn-vtool-sub">Production Workflow</span>
          </div>
        </div>
        <p class="yn-vtool-desc">${tool.desc}</p>
        <div class="yn-vtool-foot">
          <span class="yn-vtool-launch">
            Launch studio ${icon('arrow-right', 13)}
          </span>
        </div>
      </div>
    </a>
  `;
}

function renderMotionTile(clip) {
  return `
    <div class="yn-motion-tile" data-clip-id="${clip.id}" role="button" tabindex="0" aria-label="Preview ${esc(clip.title)}">
      <div class="yn-motion-media">
        <img class="yn-motion-img" src="${videoPoster(clip)}" alt="${esc(clip.title)}" loading="lazy">
        <video class="yn-card-video" src="${clip.videoUrl}" poster="${videoPoster(clip)}" muted loop playsinline preload="metadata"></video>
        <div class="yn-motion-scrim"></div>
        <div class="yn-motion-top">
          <span class="yn-motion-aspect-chip">${clip.aspectRatio}</span>
          <span class="yn-motion-cam-pill">${esc(clip.cameraMotion)}</span>
        </div>
        <div class="yn-motion-cap">
          <span class="yn-motion-cat">${esc(clip.category)}</span>
          <h4 class="yn-motion-title">${esc(clip.title)}</h4>
          <span class="yn-motion-use-btn">
            Preview &amp; Recreate ${icon('arrow-right', 12)}
          </span>
        </div>
      </div>
    </div>
  `;
}

function filterClips(val) {
  if (!val || val === 'all') return SHOWCASE_VIDEOS;
  return SHOWCASE_VIDEOS.filter(clip => {
    const cat = (clip.category || '').toLowerCase();
    if (val === 'drone') return cat.includes('drone');
    if (val === 'product') return cat.includes('product') || cat.includes('macro') || cat.includes('culinary');
    if (val === 'character') return cat.includes('character') || cat.includes('fashion');
    if (val === 'action') return cat.includes('action') || cat.includes('automotive');
    if (val === 'anime') return cat.includes('anime') || cat.includes('stylized');
    if (val === 'architecture') return cat.includes('architecture');
    return true;
  });
}

function filterModels(val) {
  if (!val || val === 'all') return VIDEO_MODELS;
  return VIDEO_MODELS.filter(m => m.category === val);
}

export function mountVideoLanding(container) {
  // Model-card prices come from the server's table; refill them once it loads.
  loadVideoPricing().then(() => applyPricingLabels(container)).catch(() => {});
  const tools = toolsForSection('video');
  let activeFilter = 'all';
  let activeModelFilter = 'all';
  let activeClip = null;

  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section vland" style="max-width:1520px;margin:0 auto;padding:28px 24px 80px;box-sizing:border-box">
      ${renderCinemaHero()}

      <!-- Autonomous Camera Controls & Optical Physics (Higgsfield Style) -->
      <section class="yn-camera-suite-section" aria-label="Autonomous Camera Suite">
        <header class="yn-camera-suite-head">
          <div class="yn-camera-suite-badge">
            <span class="yn-cinema-pulse-dot"></span>
            AUTONOMOUS CINEMATOGRAPHY
          </div>
          <h2 class="yn-camera-suite-title">Neural Camera Choreography &amp; Motion Physics</h2>
          <p class="yn-camera-suite-sub">
            Direct multi-axis camera trajectories with sub-millimeter precision. Zero prompt guessing—select physical optics, speed curves, and dynamic tracking paths locked directly into the generative engine.
          </p>
        </header>

        <div class="yn-camera-grid" id="yn-camera-grid">
          ${CAMERA_PRESETS.map(renderCameraCard).join('')}
        </div>
      </section>

      <!-- Flagship AI Video Models Suite -->
      <section class="yn-landing-models-section" aria-label="AI Video Models Suite">
        <header class="yn-landing-models-head">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <span class="oa-tool-badge-new" style="background:rgba(139,92,246,0.18);color:#C4B5FD;border-color:rgba(139,92,246,0.35);font-size:11px;font-weight:800;letter-spacing:0.06em">
                NEXT-GEN NEURAL ENGINES
              </span>
              <span style="font-size:12px;color:var(--text-muted)">State-of-the-Art Generative Foundations</span>
            </div>
            <h2 style="font-size:24px;font-weight:800;color:var(--text-primary);margin:0 0 6px 0">Flagship AI Video Models</h2>
            <p style="font-size:13.5px;color:var(--text-muted);margin:0">
              Select an industry-leading temporal synthesis engine tailored for physics, cinematic lighting, and camera dynamics.
            </p>
          </div>

          <!-- Model filter tabs -->
          <div class="yn-motion-filter-bar" id="yn-model-filter-bar" style="margin-bottom:0;padding-bottom:0">
            ${MODEL_FILTERS.map(f => `
              <button type="button" class="yn-motion-filter-pill ${f.id === 'all' ? 'active' : ''}" data-model-filter="${f.id}">
                ${f.label}
              </button>
            `).join('')}
          </div>
        </header>

        <div class="yn-landing-models-grid" id="yn-landing-models-grid">
          ${VIDEO_MODELS.map(renderModelCard).join('')}
        </div>
      </section>

      <!-- Video Studio Production Workflows -->
      <header class="vland-head" style="margin-bottom:22px">
        <div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
            <span class="oa-tool-badge-new" style="background:rgba(139,92,246,0.18);color:#C4B5FD;border-color:rgba(139,92,246,0.35);font-size:11px;font-weight:800;letter-spacing:0.06em">
              PRODUCTION WORKFLOWS
            </span>
            <span style="font-size:12px;color:var(--text-muted)">Yieno Cinema Generation Pipeline</span>
          </div>
          <h2 style="font-size:24px;font-weight:800;color:var(--text-primary);margin:0 0 6px 0">Cinema &amp; Motion Engines</h2>
          <p style="font-size:13.5px;color:var(--text-muted);margin:0">
            7 specialized creative pipelines for full-stack generative video production. Hover cards to preview motion.
          </p>
        </div>
      </header>

      <section class="yn-vtools-grid" aria-label="Video tools">
        ${tools.map(renderToolCard).join('')}
      </section>

      <!-- Curated Motion Library Showcase -->
      <section class="hub-section vland-samples" aria-label="Curated Motion References">
        <div class="hub-section-head" style="margin-bottom:18px">
          <div>
            <span class="section-eyebrow" style="color:#A78BFA">CURATED MOTION ARCHIVE</span>
            <h2 style="font-size:24px;font-weight:800;color:var(--text-primary);margin:4px 0">Reference Library &amp; Motion Ingest</h2>
          </div>
          <p class="vid-samples-note" style="color:var(--text-muted);font-size:13.5px;margin:0;max-width:680px">
            Click any verified camera movement to preview with real-time video playback and telemetry, or transfer directly into Video Studio with 1 click. Hover to play.
          </p>
        </div>

        <!-- Filter bar -->
        <div class="yn-motion-filter-bar" id="yn-motion-filter-bar">
          ${CATEGORIES.map(cat => `
            <button type="button" class="yn-motion-filter-pill ${cat.val === 'all' ? 'active' : ''}" data-filter="${cat.val}">
              ${cat.label}
            </button>
          `).join('')}
        </div>

        <div class="yn-motion-grid" id="yn-motion-grid">
          ${SHOWCASE_VIDEOS.map(renderMotionTile).join('')}
        </div>
      </section>

      <!-- Cinematic Video Lightbox Modal -->
      <div class="yn-video-modal-backdrop" id="yn-video-modal-backdrop" role="dialog" aria-modal="true" aria-hidden="true">
        <div class="yn-video-modal">
          <div class="yn-video-player-wrap">
            <video class="yn-video-player" id="yn-video-player-elem" controls autoplay loop playsinline preload="auto">
              Your browser does not support the video tag.
            </video>
          </div>
          <div class="yn-video-sidebar">
            <div class="yn-video-head">
              <div>
                <span class="yn-video-badge-pill" id="yn-modal-cat">Cinematic Drone</span>
                <h3 class="yn-video-sidebar-title" id="yn-modal-title">Neo Tokyo Rain</h3>
              </div>
              <button type="button" class="yn-video-close" id="yn-modal-close" aria-label="Close modal">
                ${icon('x', 18)}
              </button>
            </div>

            <div class="yn-video-telemetry">
              <div class="yn-telemetry-row">
                <span class="yn-telemetry-label">Resolution</span>
                <span class="yn-telemetry-val" id="yn-modal-res">1080p Full HD</span>
              </div>
              <div class="yn-telemetry-row">
                <span class="yn-telemetry-label">Framerate</span>
                <span class="yn-telemetry-val" id="yn-modal-fps">24 FPS</span>
              </div>
              <div class="yn-telemetry-row">
                <span class="yn-telemetry-label">Aspect Ratio</span>
                <span class="yn-telemetry-val" id="yn-modal-aspect">16:9</span>
              </div>
              <div class="yn-telemetry-row">
                <span class="yn-telemetry-label">Camera Path</span>
                <span class="yn-telemetry-val" id="yn-modal-cam">FPV Drone</span>
              </div>
            </div>

            <div class="yn-video-prompt-box">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                <span class="yn-prompt-box-label">Generation Prompt</span>
                <button type="button" class="yn-prompt-copy-btn" id="yn-modal-copy-prompt">
                  ${icon('copy', 13)} <span>Copy</span>
                </button>
              </div>
              <p class="yn-prompt-box-text" id="yn-modal-prompt-text"></p>
            </div>

            <div class="yn-video-modal-actions">
              <button type="button" class="yn-btn-cinema-primary" id="yn-modal-launch-studio" style="width:100%;justify-content:center">
                ${icon('play', 15)} Recreate in Video Studio
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>`;

  // Attach hover playback to all cards with video
  function bindHoverVideos(root) {
    const cards = root.querySelectorAll('.yn-cam-card, .yn-lmodel-card, .yn-vtool-card, .yn-motion-tile');
    cards.forEach(card => {
      const vid = card.querySelector('video.yn-card-video');
      if (!vid) return;
      card.addEventListener('mouseenter', () => {
        card.classList.add('is-playing');
        const p = vid.play();
        if (p !== undefined) p.catch(() => {});
      });
      card.addEventListener('mouseleave', () => {
        card.classList.remove('is-playing');
        vid.pause();
        vid.currentTime = 0;
      });
    });
  }

  // Model Launch Buttons
  function bindModelLaunchButtons(root) {
    root.querySelectorAll('[data-launch-model]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const modelId = btn.dataset.launchModel;
        document.dispatchEvent(new CustomEvent('nav:navigate', {
          detail: {
            view: 'video-text',
            initialModel: modelId,
          },
        }));
      });
    });
  }

  // Model filter pills
  const modelsGrid = container.querySelector('#yn-landing-models-grid');
  const modelPills = container.querySelectorAll('[data-model-filter]');
  modelPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const filterVal = pill.dataset.modelFilter;
      if (filterVal === activeModelFilter) return;
      activeModelFilter = filterVal;
      modelPills.forEach(p => p.classList.toggle('active', p === pill));
      const filtered = filterModels(filterVal);
      modelsGrid.innerHTML = filtered.map(renderModelCard).join('');
      bindHoverVideos(modelsGrid);
      bindModelLaunchButtons(modelsGrid);
      animate(modelsGrid.children, { opacity: [0, 1], y: [8, 0] }, { delay: i => i * 0.04, duration: 0.22 });
    });
  });

  // Modal elements
  const backdrop = container.querySelector('#yn-video-modal-backdrop');
  if (backdrop && backdrop.parentNode !== document.body) {
    document.body.appendChild(backdrop);
  }
  const videoElem = backdrop.querySelector('#yn-video-player-elem');
  const modalClose = backdrop.querySelector('#yn-modal-close');
  const modalCat = backdrop.querySelector('#yn-modal-cat');
  const modalTitle = backdrop.querySelector('#yn-modal-title');
  const modalRes = backdrop.querySelector('#yn-modal-res');
  const modalFps = backdrop.querySelector('#yn-modal-fps');
  const modalAspect = backdrop.querySelector('#yn-modal-aspect');
  const modalCam = backdrop.querySelector('#yn-modal-cam');
  const modalPrompt = backdrop.querySelector('#yn-modal-prompt-text');
  const modalCopyBtn = backdrop.querySelector('#yn-modal-copy-prompt');
  const modalLaunchBtn = backdrop.querySelector('#yn-modal-launch-studio');

  function openModal(clipId) {
    const clip = clipById(clipId);
    if (!clip) return;
    activeClip = clip;

    modalCat.textContent = clip.category;
    modalTitle.textContent = clip.title;
    modalRes.textContent = clip.resolution || '1080p Full HD';
    modalFps.textContent = clip.fps || '24 FPS';
    modalAspect.textContent = clip.aspectRatio || '16:9';
    modalCam.textContent = clip.cameraMotion || 'Dynamic Path';
    modalPrompt.textContent = clip.prompt || '';

    videoElem.src = clip.videoUrl;
    videoElem.poster = videoPoster(clip);
    videoElem.currentTime = 0;

    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    videoElem.play().catch(() => {});
  }

  function closeModal() {
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    videoElem.pause();
    videoElem.removeAttribute('src');
    videoElem.load();
    activeClip = null;
  }

  // Bind close events
  modalClose.addEventListener('click', closeModal);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
      closeModal();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // Copy prompt
  modalCopyBtn.addEventListener('click', async () => {
    if (!activeClip) return;
    try {
      await navigator.clipboard.writeText(activeClip.prompt);
      const span = modalCopyBtn.querySelector('span');
      if (span) {
        span.textContent = 'Copied!';
        setTimeout(() => { span.textContent = 'Copy'; }, 1800);
      }
    } catch {
      // fallback
    }
  });

  // Recreate in Video Studio
  modalLaunchBtn.addEventListener('click', () => {
    if (!activeClip) return;
    const clip = activeClip;
    closeModal();
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: {
        view: 'video-text',
        initialPrompt: clip.prompt,
        initialAspect: clip.aspectRatio,
      },
    }));
  });

  // Category filter clicks in Motion Library
  const motionGrid = container.querySelector('#yn-motion-grid');
  const filterPills = container.querySelectorAll('#yn-motion-filter-bar .yn-motion-filter-pill');

  function bindMotionTiles() {
    motionGrid.querySelectorAll('.yn-motion-tile').forEach(tile => {
      tile.addEventListener('click', () => {
        openModal(tile.dataset.clipId);
      });
      tile.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal(tile.dataset.clipId);
        }
      });
    });
  }

  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      const val = pill.dataset.filter;
      if (val === activeFilter) return;
      activeFilter = val;
      filterPills.forEach(p => p.classList.toggle('active', p === pill));
      const filtered = filterClips(val);
      motionGrid.innerHTML = filtered.map(renderMotionTile).join('');
      bindMotionTiles();
      bindHoverVideos(motionGrid);
      animate(motionGrid.children, { opacity: [0, 1], y: [10, 0] }, { delay: i => i * 0.03, duration: 0.25 });
    });
  });

  // Initial bindings
  bindMotionTiles();
  bindHoverVideos(container);
  bindModelLaunchButtons(container);

  // Hero Director Bar bindings (Higgsfield Style)
  const heroPromptInput = container.querySelector('#yn-hero-prompt');
  const heroDirectBtn = container.querySelector('#yn-hero-direct-btn');
  const heroCameraSelect = container.querySelector('#yn-hero-camera');
  const heroModelSelect = container.querySelector('#yn-hero-model');
  const heroAspectSelect = container.querySelector('#yn-hero-aspect');

  function handleHeroDirect() {
    let p = heroPromptInput?.value?.trim() || '';
    if (!p) {
      p = 'Cinematic aerial sequence with hyper-realistic lighting and physical coherence';
    }
    const cam = heroCameraSelect?.value || '';
    const fullPrompt = (p + cam).replace(/^,\s*/, '');
    const model = heroModelSelect?.value || 'kling-2.6-pro';
    const aspect = heroAspectSelect?.value || '16:9';

    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: {
        view: 'video-text',
        initialPrompt: fullPrompt,
        initialModel: model,
        initialAspect: aspect,
      },
    }));
  }

  heroDirectBtn?.addEventListener('click', handleHeroDirect);
  heroPromptInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleHeroDirect();
    }
  });

  // Quick prompt chips
  container.querySelectorAll('[data-quick-prompt]').forEach(chip => {
    chip.addEventListener('click', () => {
      const qp = chip.dataset.quickPrompt;
      if (heroPromptInput) {
        heroPromptInput.value = qp;
        heroPromptInput.focus();
      }
    });
  });

  // Direct with camera preset cards
  container.querySelectorAll('[data-direct-camera]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      const snippet = btn.dataset.directCamera;
      const initialPrompt = `Cinematic scene${snippet}`;
      document.dispatchEvent(new CustomEvent('nav:navigate', {
        detail: {
          view: 'video-text',
          initialPrompt,
          initialAspect: '16:9',
        },
      }));
    });
  });

  // Navigation handlers for links with data-view
  container.querySelectorAll('[data-view]').forEach(a => a.addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
  }));

  // Clean up keydown and modal on unmount if container is cleared
  const observer = new MutationObserver(() => {
    if (!document.body.contains(container)) {
      window.removeEventListener('keydown', onKeyDown);
      if (backdrop && backdrop.parentNode) {
        backdrop.parentNode.removeChild(backdrop);
      }
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  const reveal = container.querySelectorAll('.yn-cinema-hero, .yn-camera-suite-section, .yn-landing-models-section, .vland-head, .yn-vtools-grid, .vland-samples');
  animate(reveal, { opacity: [0, 1], y: [16, 0] }, { delay: i => i * 0.05, duration: 0.4 });
}

