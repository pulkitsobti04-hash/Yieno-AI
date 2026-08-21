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
          <div class="badge appear appear--pop" style="margin-bottom: 12px;">
            <svg class="badge-star" viewBox="0 0 24 24">
              <path d="M12 2.6C12.55 2.6 12.88 3.15 13.08 4.7c.62 4.7 1.52 5.6 6.22 6.22 1.55.2 2.1.53 2.1 1.08s-.55.88-2.1 1.08c-4.7.62-5.6 1.52-6.22 6.22-.2 1.55-.53 2.1-1.08 2.1s-.88-.55-1.08-2.1c-.62-4.7-1.52-5.6-6.22-6.22C3.15 12.88 2.6 12.55 2.6 12s.55-.88 2.1-1.08c4.7-.62 5.6-1.52 6.22-6.22C11.12 3.15 11.45 2.6 12 2.6Z" />
            </svg>
            <span>${eyebrow || 'Frontier Creative Tool'}</span>
          </div>
          <h1 class="studio-h1-luxury">${title}</h1>
          <p class="studio-sub-luxury">${sub}</p>
        </div>
        <div class="studio-header-actions">
          ${pill ? `<span class="nm-pill-neutral">${pill}</span>` : ''}
          <button class="studio-header-back btn-solid" id="btn-back-discovery" type="button" style="height: 36px; padding: 0 16px; font-size: 13px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            ${t('creator.back')}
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
  container.querySelector('#btn-back-discovery')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('nav:navigate', { detail: targetView }));
  });
}
