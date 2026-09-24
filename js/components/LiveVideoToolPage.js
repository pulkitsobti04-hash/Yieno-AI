/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/LiveVideoToolPage.js — Dedicated interactive creation studio
// for all specialized video tools (Frame to Video, Smart Shot, Edit Video,
// Motion Sync, Lip Sync, Relight Video).
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { generateVideo } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';

const VIDEO_TOOL_CONFIGS = {
  frameToVideo: {
    title: 'Frame to Video',
    subtitle: 'Animate high-fidelity video between keyframes with smooth neural motion interpolation.',
    model: 'Motion Director · Neural Engine',
    credits: 25,
    inputs: [
      { id: 'startFrame', label: 'Start Frame (Required)', hint: 'PNG or JPG keyframe', iconName: 'image' },
      { id: 'endFrame', label: 'End Frame (Optional)', hint: 'Target keyframe for seamless transition', iconName: 'layers' },
    ],
    sampleVideo: '/videos/showcase/video_03_cyberpunk_portrait.mp4',
    defaultPrompt: 'Close-up cinematic portrait of cybernetic nomad in rain, neon glowing ocular implants blinking in slow motion, anamorphic bokeh, 4k photoreal',
    samples: [
      { label: 'Cyber Nomad', aspect: '9:16', motion: 'Ocular Blink & Rain', videoUrl: '/videos/showcase/video_03_cyberpunk_portrait.mp4', prompt: 'Close-up cinematic portrait of cybernetic nomad in rain, neon glowing ocular implants blinking in slow motion, anamorphic bokeh, 4k photoreal' },
      { label: 'Lava Slow-Mo', aspect: '16:9', motion: '120fps Fluid Dynamics', videoUrl: '/videos/showcase/video_04_lava_macro.mp4', prompt: 'Ultra-macro 120fps slow-motion of glowing molten volcanic gold and obsidian lava cooling and fracturing, high-contrast embers, 8k' },
      { label: 'Sneaker 360', aspect: '1:1', motion: 'Smooth 360 Orbit', videoUrl: '/videos/showcase/video_02_sneaker_orbit.mp4', prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k' },
    ],
  },
  smartShot: {
    title: 'Smart Shot',
    subtitle: 'Direct cinematic multi-camera shots with automated shot choreography and volumetric physics.',
    model: 'Smart Cine 4K Engine',
    credits: 25,
    inputs: [],
    sampleVideo: '/videos/showcase/video_08_hypercar_drift.mp4',
    defaultPrompt: 'Apex hypercar drifting around a wet mountain hairpin turn at sunset, tire smoke and sparks flying, cinematic 4k action cinematography',
    samples: [
      { label: 'Hypercar Drift', aspect: '16:9', motion: 'High-Speed Action Cam', videoUrl: '/videos/showcase/video_08_hypercar_drift.mp4', prompt: 'Apex hypercar drifting around a wet mountain hairpin turn at sunset, tire smoke and sparks flying, cinematic 4k action film cinematography' },
      { label: 'Tokyo FPV Drone', aspect: '16:9', motion: 'FPV Skyscraper Dive', videoUrl: '/videos/showcase/video_01_tokyo_drone.mp4', prompt: 'Cinematic FPV drone shot flying through neo-Tokyo streets at night, vibrant neon reflections on rain-slicked asphalt, 4k volumetric lighting' },
      { label: 'Espresso Pour', aspect: '1:1', motion: 'Macro Velvet Crema', videoUrl: '/videos/showcase/video_11_espresso_pour.mp4', prompt: 'Cinematic macro slow motion of thick golden espresso pouring into transparent crystal glass with creamy crema layer forming, cafe commercial 4k' },
    ],
  },
  editVideo: {
    title: 'Edit Video',
    subtitle: 'Transform, restyle, or inpaint elements within existing video clips using natural language.',
    model: 'Neural Inpaint Engine',
    credits: 20,
    inputs: [
      { id: 'sourceClip', label: 'Source Video Clip (Required)', hint: 'MP4 or MOV up to 50MB', iconName: 'film' },
    ],
    sampleVideo: '/videos/showcase/video_09_anime_samurai.mp4',
    defaultPrompt: 'Transform the scene into a traditional anime cel-shaded aesthetic with thunderstorm lightning effects and cherry blossoms',
    samples: [
      { label: 'Anime Cel Restyle', aspect: '16:9', motion: 'Lightning Inpaint', videoUrl: '/videos/showcase/video_09_anime_samurai.mp4', prompt: 'Epic anime style battle-ready samurai standing in bamboo forest under thunderstorm, cherry blossom petals flying, lightning flashes, 4k cinematic' },
      { label: 'Wagyu Flame Grill', aspect: '1:1', motion: 'Volumetric Smoke', videoUrl: '/videos/showcase/video_06_flame_burger.mp4', prompt: 'Gourmet juicy wagyu burger with melted smoked cheddar, slow motion open-fire flame grilling with sizzling juices, luxury food commercial style, 4k' },
      { label: 'Bioluminescent Reef', aspect: '16:9', motion: 'Glow Inpaint', videoUrl: '/videos/showcase/video_10_crystal_coral.mp4', prompt: 'Bioluminescent jellyfish swimming through underwater crystal coral reef at midnight, glowing cyan and violet particles, deep ocean documentary' },
    ],
  },
  motionSync: {
    title: 'Motion Sync',
    subtitle: 'Transfer complex motion dynamics from a reference clip onto any character or object.',
    model: 'Neural Motion Transfer Engine',
    credits: 20,
    inputs: [
      { id: 'targetSubject', label: 'Target Subject (Required)', hint: 'Photo of person, product, or character', iconName: 'user' },
      { id: 'motionReference', label: 'Motion Reference Clip (Required)', hint: 'Video demonstrating target choreography', iconName: 'activity' },
    ],
    sampleVideo: '/videos/showcase/video_07_alpine_villa.mp4',
    defaultPrompt: 'Architectural drone sweep over a minimalist glass luxury villa on a snow-covered Swiss mountain cliff during golden hour sunset, photorealistic 8k',
    samples: [
      { label: 'Alpine Villa Flyby', aspect: '16:9', motion: 'Architectural Sweep', videoUrl: '/videos/showcase/video_07_alpine_villa.mp4', prompt: 'Architectural drone sweep over a minimalist glass luxury villa on a snow-covered Swiss mountain cliff during golden hour sunset, photorealistic 8k' },
      { label: 'Catwalk Runway', aspect: '9:16', motion: 'Strut Choreography', videoUrl: '/videos/showcase/video_05_paris_runway.mp4', prompt: 'Haute couture high fashion runway show in Paris Grand Palais, models walking in iridescent flowing silk robes, cinematic strobe lighting, 4k slow motion' },
      { label: 'Hairpin Drift Sync', aspect: '16:9', motion: 'Lateral Inertia', videoUrl: '/videos/showcase/video_08_hypercar_drift.mp4', prompt: 'Hypercar drifting around a wet mountain hairpin turn at sunset, tire smoke, sparks flying, motion blur, cinematic 4k action cinematography' },
    ],
  },
  lipSync: {
    title: 'Lip Sync Studio',
    subtitle: 'Synchronise character mouth and facial expressions to voice recordings with zero latency.',
    model: 'AudioSync Pro Neural Engine',
    credits: 20,
    inputs: [
      { id: 'faceSubject', label: 'Character Portrait / Clip (Required)', hint: 'Frontal or 3/4 face shot', iconName: 'user' },
      { id: 'audioTrack', label: 'Voice Audio Track (Required)', hint: 'MP3 or WAV voice recording', iconName: 'mic' },
    ],
    sampleVideo: '/videos/showcase/video_05_paris_runway.mp4',
    defaultPrompt: 'Haute couture model speaking with natural facial phoneme articulation, expressive eye blinks and subtle micro-movements, 4k',
    samples: [
      { label: 'Runway Speech', aspect: '9:16', motion: 'Phoneme Timing', videoUrl: '/videos/showcase/video_05_paris_runway.mp4', prompt: 'Haute couture model speaking with natural facial phoneme articulation, expressive eye blinks and subtle head micro-movements, 4k slow motion' },
      { label: 'Nomad Monologue', aspect: '9:16', motion: 'Ocular Sync Dialogue', videoUrl: '/videos/showcase/video_03_cyberpunk_portrait.mp4', prompt: 'Close-up cinematic portrait of cybernetic nomad delivering authoritative dialogue, glowing ocular implants, rain on face, 4k' },
      { label: 'Samurai Vow', aspect: '16:9', motion: 'Dramatic Delivery', videoUrl: '/videos/showcase/video_09_anime_samurai.mp4', prompt: 'Epic samurai warrior reciting sacred battle vow in thunderstorm, thunder flashes, realistic facial expression, 4k cinematic' },
    ],
  },
  relight: {
    title: 'Relight Video',
    subtitle: 'Reposition studio light sources, add volumetric rays, and adjust cinematic color grading.',
    model: 'Volumetric Studio Lighting Engine',
    credits: 20,
    inputs: [
      { id: 'sourceSubject', label: 'Source Video or Still (Required)', hint: 'Subject to illuminate', iconName: 'sun' },
    ],
    sampleVideo: '/videos/showcase/video_02_sneaker_orbit.mp4',
    defaultPrompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, dual cyan and magenta volumetric lights, 8k',
    samples: [
      { label: 'Neon Cyberpunk Studio', aspect: '1:1', motion: 'Cyan & Magenta Rims', videoUrl: '/videos/showcase/video_02_sneaker_orbit.mp4', prompt: '360-degree slow orbit around futuristic cyberpunk neon holographic sneaker hovering over mirror dark glass, studio lighting, hyperrealistic 8k' },
      { label: 'Sunset Golden Hour', aspect: '16:9', motion: 'Warm Direct Sun', videoUrl: '/videos/showcase/video_07_alpine_villa.mp4', prompt: 'Brutalist glass luxury villa illuminated with warm golden hour direct sunlight, soft long shadows and glowing snow, photorealistic 8k' },
      { label: 'Volcanic Radiance', aspect: '16:9', motion: 'Incandescent Embers', videoUrl: '/videos/showcase/video_04_lava_macro.mp4', prompt: 'Ultra-macro 120fps slow-motion of glowing molten volcanic gold and obsidian lava with high-contrast radiant ember illumination, 8k documentary' },
    ],
  },
};

const CAMERA_CHIPS = [
  { label: '🚁 FPV Drone', snippet: ', dynamic FPV drone forward flight' },
  { label: '📐 360 Orbit', snippet: ', 360 degree orbital camera sweep' },
  { label: '🔍 Slow Zoom', snippet: ', slow dramatic zoom-in' },
  { label: '⚡ Hyperlapse', snippet: ', high-speed motion blur hyperlapse' },
  { label: '🌊 120fps Slow-Mo', snippet: ', ultra slow motion 120fps capture' },
  { label: '🎥 Tracking Pan', snippet: ', horizontal tracking pan' },
];

export function mountLiveVideoToolPage(container, tool) {
  const config = VIDEO_TOOL_CONFIGS[tool.id] || {
    title: tool.title,
    subtitle: tool.desc,
    model: 'Cinema Video Engine',
    credits: tool.credits || 25,
    inputs: [],
    sampleVideo: '/videos/showcase/video_01_tokyo_drone.mp4',
    defaultPrompt: `Cinematic ${tool.title} shot with volumetric lighting, 4k ultra-detailed`,
    samples: [],
  };

  container.innerHTML = buildToolPageShell({
    eyebrow: `VIDEO STUDIO // ${config.title.toUpperCase()}`,
    title: `${config.title}.`,
    sub: `${config.subtitle}`,
    metaLine: `${config.model} · 1080p HD · ${config.credits} Credits`,
    bodyId: 'video-tool-workspace',
  });
  bindToolPageBack(container, 'video');

  const root = container.querySelector('#video-tool-workspace');
  let currentPrompt = config.defaultPrompt;
  let currentAspect = config.samples?.[0]?.aspect || '16:9';
  let isGenerating = false;

  root.innerHTML = `
    <div class="image-mode-wrap" style="margin-top:20px;align-items:stretch">
      <!-- Left Controls Panel -->
      <div class="image-mode-controls nm-panel">
        
        <!-- Upload inputs if tool requires -->
        ${config.inputs.map(inp => `
          <div class="video-tool-upload-block">
            <div class="image-field-label-row" style="display:flex;justify-content:space-between;margin-bottom:6px">
              <label class="image-field-label" style="font-size:12.5px;font-weight:700;color:var(--text)">${inp.label}</label>
              <span class="image-field-hint" style="font-size:11px;color:var(--muted)">${inp.hint}</span>
            </div>
            <label class="live-tool-upload-box" style="border:2px dashed var(--line);border-radius:12px;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer;background:var(--field);transition:border-color .15s ease">
              <input type="file" accept="image/*,video/*,audio/*" class="live-tool-file-input" style="display:none">
              <div style="font-size:22px;color:var(--accent);margin-bottom:6px">${icon(inp.iconName || 'upload-cloud', 22)}</div>
              <p style="font-size:12.5px;font-weight:600;color:var(--text);margin:0">Upload or drag media</p>
              <span style="font-size:11px;color:var(--muted);margin-top:2px">${inp.hint}</span>
            </label>
          </div>
        `).join('')}

        <!-- Quick Video Motion Presets -->
        ${config.samples?.length ? `
          <div class="video-tool-samples-block">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <label class="image-field-label" style="font-size:12px;font-weight:700;color:var(--muted);margin:0">
                🎬 Cinematic Motion Presets:
              </label>
              <span style="font-size:11px;color:var(--accent);font-weight:600">Click to preview</span>
            </div>
            <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:6px">
              ${config.samples.map((s, idx) => `
                <button type="button" class="btn-video-sample-preset" data-idx="${idx}" style="display:flex;align-items:center;gap:7px;padding:7px 12px;border-radius:9px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.1);color:var(--text);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;transition:all .15s ease">
                  <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:5px;background:rgba(139,92,246,0.2);color:var(--accent)">
                    ${icon('video', 12)}
                  </span>
                  <span>${s.label}</span>
                  <span style="font-size:10px;padding:2px 5px;border-radius:4px;background:rgba(255,255,255,0.08);color:var(--muted)">${s.aspect}</span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Prompt Textarea -->
        <div class="video-tool-prompt-block">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <label class="image-field-label" style="font-size:12.5px;font-weight:700;color:var(--text)">Scene &amp; Motion Direction</label>
            <button type="button" class="btn-prompt-magic" id="btn-tool-surprise-prompt" style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;color:var(--accent);background:rgba(139,92,246,0.12);border:1px solid rgba(139,92,246,0.25);padding:3px 8px;border-radius:6px;cursor:pointer">
              ${icon('sparkles', 11)} Surprise me
            </button>
          </div>
          <textarea id="video-tool-prompt-input" class="prompt-textarea" style="width:100%;height:100px;background:var(--field);border:1px solid var(--line);border-radius:10px;padding:12px;color:var(--text);font-size:13.5px;resize:vertical" placeholder="Describe the scene choreography, camera motion, and action…">${currentPrompt}</textarea>
        </div>

        <!-- Camera Modifier Chips -->
        <div class="prompt-modifier-rail" style="display:flex;flex-wrap:wrap;gap:6px">
          <span class="modifier-rail-label" style="font-size:11.5px;font-weight:700;color:var(--muted);display:flex;align-items:center;gap:4px">${icon('video', 12)} Camera:</span>
          ${CAMERA_CHIPS.map(c => `
            <button type="button" class="prompt-modifier-chip btn-tool-cam-chip" data-snippet="${c.snippet.replace(/"/g, '&quot;')}" style="font-size:11.5px;padding:4px 9px;border-radius:6px;background:var(--field);border:1px solid var(--line);color:var(--text-secondary);cursor:pointer">
              ${c.label}
            </button>
          `).join('')}
        </div>

        <!-- Aspect Ratio Selector -->
        <div>
          <label class="image-field-label" style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px;display:block">Aspect Ratio</label>
          <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:8px">
            <button type="button" class="aspect-card${currentAspect === '16:9' ? ' active' : ''} btn-tool-aspect" data-aspect="16:9" style="padding:8px;border-radius:8px;background:var(--field);border:1px solid ${currentAspect === '16:9' ? 'var(--accent)' : 'var(--line)'};color:${currentAspect === '16:9' ? '#fff' : 'var(--muted)'};font-size:12px;font-weight:600;cursor:pointer;text-align:center">16:9 Cinema</button>
            <button type="button" class="aspect-card${currentAspect === '9:16' ? ' active' : ''} btn-tool-aspect" data-aspect="9:16" style="padding:8px;border-radius:8px;background:var(--field);border:1px solid ${currentAspect === '9:16' ? 'var(--accent)' : 'var(--line)'};color:${currentAspect === '9:16' ? '#fff' : 'var(--muted)'};font-size:12px;font-weight:600;cursor:pointer;text-align:center">9:16 Reel</button>
            <button type="button" class="aspect-card${currentAspect === '1:1' ? ' active' : ''} btn-tool-aspect" data-aspect="1:1" style="padding:8px;border-radius:8px;background:var(--field);border:1px solid ${currentAspect === '1:1' ? 'var(--accent)' : 'var(--line)'};color:${currentAspect === '1:1' ? '#fff' : 'var(--muted)'};font-size:12px;font-weight:600;cursor:pointer;text-align:center">1:1 Square</button>
          </div>
        </div>

        <!-- Generate Button -->
        <div style="margin-top:auto;padding-top:12px">
          <button type="button" class="btn-generate btn-generate--prominent" id="btn-tool-generate-video" style="width:100%;padding:14px;border-radius:12px;background:linear-gradient(135deg, var(--accent), #7c3aed);color:#fff;font-size:14px;font-weight:700;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 4px 16px rgba(139,92,246,0.3)">
            <span>${icon('zap', 15)} Generate ${config.title}</span>
            <span style="font-size:11px;background:rgba(0,0,0,0.3);padding:3px 8px;border-radius:6px;border:1px solid rgba(255,255,255,0.2)">${config.credits} credits</span>
          </button>
        </div>
      </div>

      <!-- Right Preview Stage -->
      <div class="video-preview-stage nm-panel">
        <div class="preview-header-bar">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="width:8px;height:8px;border-radius:50%;background:#10b981"></span>
            <span style="font-size:12.5px;font-weight:700;color:var(--text)">Live Preview Canvas</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span style="font-size:10.5px;font-weight:700;color:#fff;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);padding:3px 8px;border-radius:6px">1080p Cinema</span>
            <span style="font-size:10.5px;font-weight:700;color:#c4b5fd;background:rgba(139,92,246,0.25);border:1px solid rgba(139,92,246,0.45);padding:3px 8px;border-radius:6px" id="tool-aspect-badge">${currentAspect}</span>
            <span style="font-size:10.5px;font-weight:700;color:#c4b5fd;background:rgba(139,92,246,0.18);border:1px solid rgba(139,92,246,0.35);padding:3px 8px;border-radius:6px">
              ${config.model}
            </span>
          </div>
        </div>

        <div class="preview-video-viewport" id="tool-video-viewport" style="flex:1;min-height:420px;position:relative;background:transparent;overflow:hidden;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:24px">
          <video id="tool-preview-video" src="${config.sampleVideo}" muted loop playsinline autoplay preload="metadata" style="max-height:420px;max-width:100%;width:auto;height:auto;object-fit:contain;border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,0.4), 0 0 20px rgba(139,92,246,0.12);border:1px solid rgba(255,255,255,0.08);display:block"></video>
          
          <!-- Generating Loading Overlay -->
          <div id="tool-generating-overlay" style="display:none;position:absolute;inset:0;background:rgba(10,12,18,0.92);backdrop-filter:blur(10px);flex-direction:column;align-items:center;justify-content:center;gap:16px;z-index:10">
            <div class="spinner" style="width:48px;height:48px;border:3px solid rgba(139,92,246,0.2);border-top-color:var(--accent);border-radius:50%;animation:spin 0.8s linear infinite"></div>
            <div style="text-align:center">
              <h4 style="font-size:16px;font-weight:700;color:#fff;margin:0 0 4px">Synthesizing ${config.title}</h4>
              <p style="font-size:12.5px;color:var(--muted);margin:0">Computing neural motion vectors via ${config.model}…</p>
            </div>
          </div>
        </div>

        <div class="preview-footer-bar" style="padding:14px 20px;border-top:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:14px;background:rgba(255,255,255,0.015)">
          <div style="font-size:12.5px;color:var(--text-secondary);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" id="tool-footer-prompt" title="${currentPrompt}">
            &ldquo;${currentPrompt}&rdquo;
          </div>
          <div style="display:flex;gap:8px;flex-shrink:0">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-tool-copy-prompt" style="padding:6px 12px;font-size:12px;border-radius:8px">
              ${icon('copy', 13)} Copy Prompt
            </button>
            <a href="${config.sampleVideo}" download="yieno-${tool.id}.mp4" class="btn btn-primary btn-sm" id="btn-tool-download-link" style="padding:6px 12px;font-size:12px;border-radius:8px;display:inline-flex;align-items:center;gap:6px">
              ${icon('download', 13)} Download 1080p
            </a>
          </div>
        </div>
      </div>
    </div>
  `;

  // Bind Events
  const promptInput = root.querySelector('#video-tool-prompt-input');
  const previewVideo = root.querySelector('#tool-preview-video');
  const viewport = root.querySelector('#tool-video-viewport');
  const footerPrompt = root.querySelector('#tool-footer-prompt');
  const downloadLink = root.querySelector('#btn-tool-download-link');
  const generateBtn = root.querySelector('#btn-tool-generate-video');
  const genOverlay = root.querySelector('#tool-generating-overlay');

  if (previewVideo) {
    previewVideo.play().catch(() => {});
  }

  if (viewport && previewVideo) {
    viewport.addEventListener('mouseenter', () => {
      previewVideo.play().catch(() => {});
    });
    viewport.addEventListener('mousemove', () => {
      if (previewVideo.paused) {
        previewVideo.play().catch(() => {});
      }
    });
    viewport.addEventListener('click', () => {
      if (previewVideo.paused) {
        previewVideo.play().catch(() => {});
      } else {
        previewVideo.pause();
      }
    });
  }

  promptInput?.addEventListener('input', () => {
    currentPrompt = promptInput.value;
    if (footerPrompt) footerPrompt.textContent = `“${currentPrompt}”`;
  });

  // Sample presets click
  root.querySelectorAll('.btn-video-sample-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = config.samples[btn.dataset.idx];
      if (!s || !promptInput) return;
      
      promptInput.value = s.prompt;
      currentPrompt = s.prompt;
      if (footerPrompt) footerPrompt.textContent = `“${currentPrompt}”`;
      
      if (previewVideo && s.videoUrl) {
        previewVideo.src = s.videoUrl;
        previewVideo.play().catch(() => {});
      }
      if (downloadLink && s.videoUrl) {
        downloadLink.href = s.videoUrl;
      }
      if (s.aspect) {
        currentAspect = s.aspect;
        root.querySelectorAll('.btn-tool-aspect').forEach(b => {
          const active = b.dataset.aspect === s.aspect;
          b.style.borderColor = active ? 'var(--accent)' : 'var(--line)';
          b.style.color = active ? '#fff' : 'var(--muted)';
        });
        const aspectBadge = root.querySelector('#tool-aspect-badge');
        if (aspectBadge) aspectBadge.textContent = s.aspect;
      }
      
      root.querySelectorAll('.btn-video-sample-preset').forEach(b => {
        b.style.borderColor = b === btn ? 'var(--accent)' : 'rgba(255,255,255,0.1)';
        b.style.background = b === btn ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.03)';
      });

      animate(promptInput, { scale: [0.98, 1] }, { duration: 0.2 });
    });
  });

  // Surprise me button
  root.querySelector('#btn-tool-surprise-prompt')?.addEventListener('click', () => {
    if (config.samples?.length && promptInput) {
      const randomIdx = Math.floor(Math.random() * config.samples.length);
      const s = config.samples[randomIdx];
      
      promptInput.value = s.prompt;
      currentPrompt = s.prompt;
      if (footerPrompt) footerPrompt.textContent = `“${currentPrompt}”`;
      
      if (previewVideo && s.videoUrl) {
        previewVideo.src = s.videoUrl;
        previewVideo.play().catch(() => {});
      }
      if (downloadLink && s.videoUrl) {
        downloadLink.href = s.videoUrl;
      }
      if (s.aspect) {
        currentAspect = s.aspect;
        root.querySelectorAll('.btn-tool-aspect').forEach(b => {
          const active = b.dataset.aspect === s.aspect;
          b.style.borderColor = active ? 'var(--accent)' : 'var(--line)';
          b.style.color = active ? '#fff' : 'var(--muted)';
        });
        const aspectBadge = root.querySelector('#tool-aspect-badge');
        if (aspectBadge) aspectBadge.textContent = s.aspect;
      }

      root.querySelectorAll('.btn-video-sample-preset').forEach((b, idx) => {
        b.style.borderColor = idx === randomIdx ? 'var(--accent)' : 'rgba(255,255,255,0.1)';
        b.style.background = idx === randomIdx ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.03)';
      });

      animate(promptInput, { scale: [0.98, 1] }, { duration: 0.2 });
    }
  });

  // Camera chip appenders
  root.querySelectorAll('.btn-tool-cam-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const snippet = btn.dataset.snippet;
      if (!promptInput || !snippet) return;
      promptInput.value = (promptInput.value.trim() + snippet).trim();
      currentPrompt = promptInput.value;
      if (footerPrompt) footerPrompt.textContent = `“${currentPrompt}”`;
      promptInput.focus();
    });
  });

  // Aspect ratio cards
  root.querySelectorAll('.btn-tool-aspect').forEach(btn => {
    btn.addEventListener('click', () => {
      currentAspect = btn.dataset.aspect;
      root.querySelectorAll('.btn-tool-aspect').forEach(b => {
        const active = b === btn;
        b.style.borderColor = active ? 'var(--accent)' : 'var(--line)';
        b.style.color = active ? '#fff' : 'var(--muted)';
      });
    });
  });

  // Copy prompt button
  root.querySelector('#btn-tool-copy-prompt')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentPrompt);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Prompt copied to clipboard!' },
      }));
    } catch {
      // Ignore
    }
  });

  // Generate Video Trigger
  generateBtn?.addEventListener('click', async () => {
    if (isGenerating) return;
    const prompt = (promptInput?.value || currentPrompt).trim();
    if (!prompt) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Prompt required', message: 'Please describe the scene to generate.' },
      }));
      return;
    }

    isGenerating = true;
    if (genOverlay) genOverlay.style.display = 'flex';
    if (generateBtn) generateBtn.disabled = true;

    try {
      const res = await generateVideo({
        prompt,
        aspectRatio: currentAspect,
        duration: 5,
        tool: tool.id,
      });

      refreshCredits();

      const finalVideoUrl = res?.videoUrl || res?.outputUrl;
      if (finalVideoUrl) {
        if (previewVideo) {
          previewVideo.src = finalVideoUrl;
          previewVideo.controls = true;
          previewVideo.play().catch(() => {});
        }
        if (downloadLink) {
          downloadLink.href = finalVideoUrl;
        }
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Video generated successfully!' },
        }));
      }
    } catch (err) {
      if (err?.needsAuth) {
        document.dispatchEvent(new CustomEvent('auth:open'));
      } else if (err?.status === 402) {
        // Only a real "payment required" response opens the paywall (a 503
        // whose text said "no credits were charged" used to match on the word
        // "credit" and show a top-up modal for an outage).
        showOutOfCreditsModal(config.credits);
      } else {
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'error', title: 'Generation failed', message: err?.error || err?.message || 'Server error' },
        }));
      }
    } finally {
      isGenerating = false;
      if (genOverlay) genOverlay.style.display = 'none';
      if (generateBtn) generateBtn.disabled = false;
    }
  });
}
