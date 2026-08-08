/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/StudioHub.js — the /studio page: an OpenArt-style
// "what do you want to create?" hub with one card per tool, routing to its
// real standalone page. No generation happens here — this is a directory,
// not a workspace.
import { animate } from '../motion.js';
import { icon } from '../services/icons.js';
import { TOOLS } from '../services/toolsConfig.js';

const CARDS = [
  {
    tool: 'image',
    view: 'image',
    icon: 'image',
    title: 'Generate an image',
    desc: 'Flux Schnell on Cloudflare Workers AI — describe it, pick a style, generate in seconds.',
  },
  {
    tool: 'chat',
    view: 'chat',
    icon: 'message-square',
    title: 'Talk to the AI assistant',
    desc: 'Free, unlimited — get help writing or refining a prompt for any tool.',
  },
  {
    tool: 'video',
    view: 'video',
    icon: 'video',
    title: 'Generate a video',
    desc: 'Prompt to short clip via fal.ai Kling — the page is built, launching once billing is funded.',
  },
];

function buildCard(card) {
  const live = TOOLS[card.tool]?.status === 'live';
  return `
    <a class="nm-bc nm-bc-hub-card nm-reveal" data-view="${card.view}" href="${TOOLS[card.tool]?.route || '/'}" style="text-decoration:none">
      <div class="nm-bc-tag">${icon(card.icon, 13)} ${card.title.split(' ')[1]?.toUpperCase() || card.tool.toUpperCase()}${live ? '' : ' <span class="nm-bc-hub-soon">· Coming soon</span>'}</div>
      <h3>${card.title}</h3>
      <p>${card.desc}</p>
    </a>`;
}

function buildPage() {
  return `
    <div class="creator-wrap view-enter">
      <div class="studio-header">
        <div class="studio-header-text">
          <span class="section-eyebrow">Studio</span>
          <h1>What do you want to create?</h1>
          <p>Pick a tool to get started — each one is its own page.</p>
        </div>
      </div>
      <div class="nm-bento-grid" style="grid-template-columns:repeat(3,1fr);grid-auto-rows:220px;margin-top:24px">
        ${CARDS.map(buildCard).join('')}
      </div>
    </div>`;
}

function bindPage(container) {
  container.querySelectorAll('[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
    });
  });
}

/**
 * Mount the /studio hub into the given container.
 * @param {HTMLElement} container
 */
export function mountStudioHub(container) {
  container.innerHTML = buildPage();
  bindPage(container);
  animate(container.querySelectorAll('.studio-header, .nm-bc'), { opacity: [0, 1], y: [18, 0] }, { delay: (i) => i * 0.06, duration: 0.42, easing: [0.16, 1, 0.3, 1] });
}
