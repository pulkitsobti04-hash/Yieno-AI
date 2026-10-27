/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of Yieno AI. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: Yieno AI Engineering Team
 * Version: 4.0.0
 * License: Proprietary
 */

// js/components/NavigationSidebar.js — the studio sidebar (design board "Sidebar").
// Create · Yours · Account groups, plus the stars card. Shown on the studio-area
// pages only (see SIDEBAR_VIEWS in app.js); ≤ 820px the header drawer carries the
// same destinations instead.
import { viewToPath } from '../services/routes.js';
import { TOOLS } from '../services/toolsConfig.js';
import { getAccount } from './HeaderPanel.js';
import { getFreeDailyStars, FREE_RESET_LABEL } from '../services/copy.js';
import { setHeaderActiveView } from './HeaderPanel.js';
import { icon } from '../services/icons.js';

const SIDEBAR_GROUPS = [
  { label: 'Create', items: [
    { view: 'studio', label: 'Studio', icon: 'layers' },
    { view: 'image', label: 'Pictures', icon: 'image' },
    { view: 'video', label: 'Video', icon: 'video' },
    { view: 'sound', label: 'Sound', icon: 'music' },
    { view: 'chat', label: 'Guide', icon: 'message-square' },
  ]},
  { label: 'Yours', items: [
    { view: 'library', label: 'Dream Journal', icon: 'folder' },
    { view: 'templates', label: 'Ideas', icon: 'sparkles' },
  ]},
  { label: 'Account', items: [
    { view: 'settings', label: 'Account', icon: 'user-round' },
    { view: 'pricing', label: 'Get stars', icon: 'credit-card' },
  ]},
];

// Every individual tool page (image-create, video-text, …) highlights its parent
// section. Built from toolsConfig.js so a new tool never needs an entry here.
const VIEW_TO_NAV = {
  discovery: 'discovery',
  studio: 'studio',
  templates: 'templates',
  'video-templates': 'templates',
  library: 'library',
  pricing: 'pricing',
  settings: 'settings',
  chat: 'chat',
  image: 'image',
  video: 'video',
  sound: 'sound',
};
Object.values(TOOLS).forEach(tool => { VIEW_TO_NAV[tool.view] = tool.section; });

function dispatch(view) {
  document.dispatchEvent(new CustomEvent('nav:navigate', { detail: view }));
}

function navItem(item) {
  return `
    <a class="nm-rail-item" href="${viewToPath(item.view)}" data-view="${item.view}">
      <span class="nm-rail-icon" aria-hidden="true">${icon(item.icon, 20)}</span>
      <span class="nm-rail-label">${item.label}</span>
    </a>`;
}

function starsCardInner() {
  const acct = getAccount();
  const left = acct.credits ?? acct.max;
  return `
    <span class="nm-rail-card-line"><span class="nm-star-glyph">✦</span> <span id="nm-rail-stars">${left}</span> stars left</span>
    <span class="nm-rail-card-sub">Refills to ${getFreeDailyStars().toLocaleString('en-IN')} when it reaches 0.</span>
    <a class="nm-rail-card-link" href="${viewToPath('pricing')}" data-view="pricing">Get more stars →</a>`;
}

function buildRail() {
  return `
    <aside class="nm-rail" id="nm-rail" aria-label="Studio">
      ${SIDEBAR_GROUPS.map(group => `
        <div class="nm-rail-group">
          <span class="nm-rail-group-label">${group.label}</span>
          ${group.items.map(navItem).join('')}
        </div>`).join('')}
      <div class="nm-rail-card" id="nm-rail-card">${starsCardInner()}</div>
    </aside>`;
}

function bindEvents(container) {
  container.querySelectorAll('[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      // let ctrl/cmd/middle-click open in a new tab natively
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      dispatch(a.dataset.view);
    });
  });
}

function refreshCard() {
  const card = document.getElementById('nm-rail-card');
  if (card) {
    card.innerHTML = starsCardInner();
    bindEvents(card);
  }
}

/**
 * mountSidebar — renders the sidebar into the given container.
 * @param {HTMLElement|null} container
 */
export function mountSidebar(container) {
  if (!container) return;
  container.innerHTML = buildRail();
  bindEvents(container);
  setActiveNav('discovery');
  document.addEventListener('credits:updated', () => setTimeout(refreshCard, 600));
  // header's own balance fetch lands shortly after boot — repaint the card once it has
  setTimeout(refreshCard, 1200);
}

/**
 * setActiveNav — syncs the active state on the sidebar and the top navbar/drawer.
 * @param {string} viewId
 */
export function setActiveNav(viewId) {
  const navKey = VIEW_TO_NAV[viewId] ?? viewId;
  document.querySelectorAll('.nm-rail-item').forEach(item => {
    const on = item.dataset.view === navKey;
    item.classList.toggle('active', on);
    if (on) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  });
  setHeaderActiveView(navKey);
}
