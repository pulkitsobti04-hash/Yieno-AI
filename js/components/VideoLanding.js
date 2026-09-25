/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoLanding.js — the /video section page. Asymmetric on
// purpose: Text to Video is the flagship (large, with a sample still), Frame
// to Video and Smart Shot sit beside it, and the remaining tools are a plain
// typographic list. The stills are curated SAMPLES and are tagged as such.
// Availability comes from toolsConfig (VIDEO_GENERATION_AVAILABLE) so this page
// can never claim more than the product does.

import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection, VIDEO_GENERATION_AVAILABLE, VIDEO_UNAVAILABLE_NOTICE } from '../services/toolsConfig.js';
import { SHOWCASE_VIDEOS, videoPoster } from '../data/showcaseVideos.js';

const clipById = (id) => SHOWCASE_VIDEOS.find(v => v.id === id);
const FEATURE_CLIP = {
  textToVideo: 'video_01_tokyo_drone',
  frameToVideo: 'video_03_cyberpunk_portrait',
  smartShot: 'video_08_hypercar_drift',
};
const SAMPLE_IDS = [
  'video_05_paris_runway', 'video_02_sneaker_orbit', 'video_07_alpine_villa', 'video_09_anime_samurai',
  'video_06_flame_burger', 'video_10_crystal_coral', 'video_04_lava_macro', 'video_11_espresso_pour',
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const credits = (n) => `${n} credit${n === 1 ? '' : 's'}`;

function featureCard(tool, size) {
  const clip = clipById(FEATURE_CLIP[tool.id]);
  return `
    <a class="vland-card vland-card--${size}" href="${tool.route}" data-view="${tool.view}">
      <img class="vland-card-img" src="${videoPoster(clip)}" alt="" loading="${size === 'lead' ? 'eager' : 'lazy'}">
      <span class="vland-sample">Sample still</span>
      <span class="vland-card-body">
        <span class="vland-card-icon">${icon(tool.icon, size === 'lead' ? 20 : 16)}</span>
        <span class="vland-card-title">${tool.title}</span>
        <span class="vland-card-desc">${tool.desc}</span>
        <span class="vland-card-foot">
          <span class="vland-cost">${icon('zap', 12)} ${credits(tool.credits)}</span>
          <span class="vland-open">Open ${icon('arrow-right', 13)}</span>
        </span>
      </span>
    </a>`;
}

function listRow(tool) {
  return `
    <a class="vland-row" href="${tool.route}" data-view="${tool.view}">
      <span class="vland-row-icon">${icon(tool.icon, 18)}</span>
      <span class="vland-row-text">
        <span class="vland-row-title">${tool.title}</span>
        <span class="vland-row-desc">${tool.desc}</span>
      </span>
      <span class="vland-row-cost">${credits(tool.credits)}</span>
      <span class="vland-row-go">${icon('arrow-right', 15)}</span>
    </a>`;
}

function sampleTile(clip) {
  const shape = clip.aspectRatio.replace(':', '-');
  return `
    <button type="button" class="vid-tile-solo vid-tile vid-tile--${shape}" data-use-clip="${clip.id}" aria-label="Use the prompt from ${esc(clip.title)} in Text to Video">
      <span class="vid-tile-media">
        <img src="${videoPoster(clip)}" alt="" loading="lazy">
        <span class="vid-tile-tag">Sample</span>
        <span class="vid-tile-scrim"></span>
        <span class="vid-tile-solo-cap">
          <span class="vid-tile-cat">${esc(clip.category)}</span>
          <span class="vid-tile-title">${esc(clip.title)}</span>
          <span class="vid-tile-use-text">Use this prompt ${icon('arrow-right', 12)}</span>
        </span>
      </span>
    </button>`;
}

export function mountVideoLanding(container) {
  const tools = toolsForSection('video');
  const byId = Object.fromEntries(tools.map(t => [t.id, t]));
  const rest = tools.filter(t => !FEATURE_CLIP[t.id]);
  const samples = SAMPLE_IDS.map(clipById).filter(Boolean);

  container.innerHTML = `
    <div class="creator-wrap view-enter nm-studio-section vland">
      <header class="vland-head">
        <div>
          <span class="section-eyebrow">VIDEO</span>
          <h1>Video Studio</h1>
          <p>Turn a prompt or a still into a short clip, then edit, relight or sync it.</p>
        </div>
        ${VIDEO_GENERATION_AVAILABLE ? '' : `
        <div class="studio-notice vland-notice" role="status">
          <span class="studio-notice-icon">${icon('info', 16)}</span>
          <p>${VIDEO_UNAVAILABLE_NOTICE}</p>
        </div>`}
      </header>

      <section class="vland-grid" aria-label="Video tools">
        ${featureCard(byId.textToVideo, 'lead')}
        ${featureCard(byId.frameToVideo, 'side')}
        ${featureCard(byId.smartShot, 'side')}
      </section>

      <section class="vland-list" aria-label="More video tools">
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">MORE TOOLS</span>
            <h2>Work on an existing clip</h2>
          </div>
        </div>
        <div class="vland-rows">${rest.map(listRow).join('')}</div>
      </section>

      <section class="hub-section vland-samples" aria-label="Sample clips">
        <div class="hub-section-head">
          <div>
            <span class="section-eyebrow">SAMPLE INSPIRATION</span>
            <h2>Scenes to start from</h2>
          </div>
          <p class="vid-samples-note">Curated reference clips, not output from this studio. Pick one to load its prompt.</p>
        </div>
        <div class="vid-masonry">${samples.map(sampleTile).join('')}</div>
      </section>
    </div>`;

  container.querySelectorAll('[data-view]').forEach(a => a.addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
  }));

  container.querySelectorAll('[data-use-clip]').forEach(btn => btn.addEventListener('click', () => {
    const clip = clipById(btn.dataset.useClip);
    if (!clip) return;
    document.dispatchEvent(new CustomEvent('nav:navigate', {
      detail: { view: 'video-text', initialPrompt: clip.prompt, initialAspect: clip.aspectRatio },
    }));
  }));

  const reveal = container.querySelectorAll('.vland-head, .vland-card, .vland-list, .vland-samples');
  animate(reveal, { opacity: [0, 1], y: [16, 0] }, { delay: i => i * .05, duration: .4 });
}
