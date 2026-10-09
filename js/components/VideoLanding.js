/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/VideoLanding.js — the /video hub: a short header and one list
// row per video tool. Text to Video and Image to Video are live; the rest are
// shown as "Coming soon" (greyed, and clicking them does nothing). A row carries
// no price — prices appear in the studios, where the model and options that
// decide them are chosen.
//
// Which rows exist, in what order and which are live all come from
// js/services/toolsConfig.js, so adding or switching on a tool is one edit there.

import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { toolsForSection } from '../services/toolsConfig.js';

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function liveRow(tool) {
  return `
    <li>
      <a class="vh-row" href="${tool.route}" data-view="${tool.view}">
        <span class="vh-icon" aria-hidden="true">${icon(tool.icon, 20)}</span>
        <span class="vh-text">
          <span class="vh-name">${esc(tool.title)}</span>
          <span class="vh-desc">${esc(tool.desc)}</span>
        </span>
        <span class="vh-chip vh-chip--live">Live</span>
        <span class="vh-arrow" aria-hidden="true">${icon('arrow-right', 16)}</span>
      </a>
    </li>`;
}

function soonRow(tool) {
  return `
    <li>
      <div class="vh-row vh-row--soon" aria-disabled="true">
        <span class="vh-icon" aria-hidden="true">${icon(tool.icon, 20)}</span>
        <span class="vh-text">
          <span class="vh-name">${esc(tool.title)}</span>
          <span class="vh-desc">${esc(tool.desc)}</span>
        </span>
        <span class="vh-chip">Coming soon</span>
      </div>
    </li>`;
}

export function mountVideoLanding(container) {
  const tools = toolsForSection('video');
  // Live tools first, in the order toolsConfig lists them; then the coming-soon ones.
  const live = tools.filter((t) => !t.comingSoon);
  const soon = tools.filter((t) => t.comingSoon);

  container.innerHTML = `
    <div class="creator-wrap view-enter vh">
      <header class="vh-head">
        <h1>Video</h1>
        <p>Generate video clips from a text prompt or from a picture.</p>
      </header>
      <ul class="vh-list" aria-label="Video tools">
        ${live.map(liveRow).join('')}
        ${soon.map(soonRow).join('')}
      </ul>
    </div>`;

  container.querySelectorAll('a[data-view]').forEach((a) => a.addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
  }));

  animate(container.querySelectorAll('.vh-list > li'), { opacity: [0, 1], y: [8, 0] }, { delay: (i) => i * 0.04, duration: 0.25 });
}
