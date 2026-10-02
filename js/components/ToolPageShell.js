/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/ToolPageShell.js — the one shared template every tool page
// (/image, /video, and structurally /chat) is built on: header (eyebrow +
// title + one-line sub + optional meta line) and a consistent dark panel
// workspace below it. Kept as its own module so "all tool pages share one
// template" is enforced by reuse, not by copy-pasting the same markup into
// each page file.
import { t } from '../services/i18n.js';

const PARENT_LABEL = { image: 'Image', video: 'Video', sound: 'Sound', chat: 'Chat', studio: 'Studio' };
function backLabel(target) { return `${t('creator.back')} ${PARENT_LABEL[target] ?? PARENT_LABEL.studio}`; }

/**
 * @param {{ eyebrow: string, title: string, sub: string, metaLine?: string, bodyId?: string, pill?: string }} opts
 * `pill` renders a small neutral status badge next to the back button (e.g.
 * "Coming soon") — only pages gated behind a status flag pass it.
 */
export function buildToolPageShell({ eyebrow, title, sub, metaLine, bodyId = 'tool-workspace', pill }) {
  return `
    <div class="creator-wrap view-enter">
      <div class="studio-header">
        <div class="studio-header-text">
          <span class="section-eyebrow">${eyebrow}</span>
          <h1>${title}</h1>
          <p>${sub}</p>
        </div>
        <div class="studio-header-actions">
          ${pill ? `<span class="nm-pill-neutral">${pill}</span>` : ''}
          <button class="studio-header-back" id="btn-back-discovery" type="button">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            <span>${backLabel('studio')}</span>
          </button>
        </div>
      </div>
      ${metaLine ? `<p class="studio-meta-line">${metaLine}</p>` : ''}
      <div id="${bodyId}"></div>
    </div>`;
}

/**
 * @param {HTMLElement} container
 * @param {string} [targetView] where the back button returns to — one level
 * up the hierarchy (its section), not all the way to Studio. Defaults to
 * 'studio' for a page with no natural section of its own.
 */
export function bindToolPageBack(container, targetView = 'studio') {
  const label = container.querySelector('#btn-back-discovery span');
  if (label) label.textContent = backLabel(targetView);
  container.querySelector('#btn-back-discovery')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: targetView }));
  });
}
