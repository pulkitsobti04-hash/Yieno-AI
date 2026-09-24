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
 * Version: 3.0.0
 * License: Proprietary
 */

// js/components/NavigationSidebar.js — Left app-rail (OpenArt-style studio
// nav): logo, an ungrouped Home link, then grouped sections (Create/Library/
// Account) matching the studio page's own sidebar. Collapsed icon rail on
// desktop, expands to ~220px on hover. Hidden ≤900px, where HeaderPanel's
// hamburger drawer takes over as the nav surface instead (see its
// CREATE_SECTIONS + the Library/Account links added alongside it, so the
// drawer always carries the same destinations as this rail).
import { viewToPath } from '../services/routes.js';
import { TOOLS } from '../services/toolsConfig.js';

const SIDEBAR_GROUPS = [
  { label: null, items: [
    { view: 'discovery', label: 'Home', icon: 'home' },
  ]},
  { label: 'Create', items: [
    { view: 'image', label: 'Image', icon: 'image' },
    { view: 'video', label: 'Video', icon: 'video', soon: true },
    { view: 'sound', label: 'Sound', icon: 'music' },
    { view: 'chat',  label: 'Chat',  icon: 'chat' },
  ]},
  { label: 'Library', items: [
    { view: 'templates', label: 'Templates',  icon: 'grid' },
    { view: 'library',   label: 'My Library', icon: 'folder' },
  ]},
  { label: 'Account', items: [
    { view: 'pricing',  label: 'Pricing', icon: 'credit-card' },
    { view: 'settings', label: 'Account', icon: 'user' },
  ]},
];

// Every individual tool page (image-create, video-text, image-upscale, …)
// should still highlight its parent section in the rail, not just the
// section's own landing view — built from toolsConfig.js (the single source
// for tool→section) rather than hand-listing every tool view here, so a new
// tool added there never needs a matching entry added here too.
const VIEW_TO_NAV = {
  discovery: 'discovery',
  templates: 'templates',
  library:   'library',
  pricing:   'pricing',
  settings:  'settings',
};
Object.values(TOOLS).forEach(tool => { VIEW_TO_NAV[tool.view] = tool.section; });

function iconSvg(name) {
  const ICONS = {
    home: '<circle cx="12" cy="12" r="1"/><path d="M3 11l9-7 9 7"/><path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"/>',
    chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    folder: '<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    'credit-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="M21 15l-5-5-9 9"/>',
    video: '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="m17 10 5-3v10l-5-3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  };
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

function dispatch(view) {
  document.dispatchEvent(new CustomEvent('nav:navigate', { detail: view }));
}

function navItem(item) {
  return `
    <a class="nm-rail-item" href="${viewToPath(item.view)}" data-view="${item.view}" data-label="${item.label}" title="${item.label}${item.soon ? ' (coming soon)' : ''}" aria-label="${item.label}${item.soon ? ' (coming soon)' : ''}">
      <span class="nm-rail-active-bar" aria-hidden="true"></span>
      <span class="nm-rail-icon">${iconSvg(item.icon)}</span>
      <span class="nm-rail-label">${item.label}</span>
      ${item.soon ? '<span class="nm-rail-soon">Soon</span>' : ''}
    </a>`;
}

function buildRail() {
  return `
    <nav class="nm-rail" id="nm-rail" aria-label="Primary navigation">
      <div class="nm-rail-logo" id="nm-rail-logo" role="button" tabindex="0" aria-label="Yieno AI home">
        <div class="nm-rail-logo-icon">Y</div>
        <span class="nm-rail-label nm-rail-brand">Yieno AI</span>
      </div>
      <div class="nm-rail-items">
        ${SIDEBAR_GROUPS.map(group => `
          <div class="nm-rail-group">
            ${group.label ? `<p class="nm-rail-label nm-rail-group-label">${group.label}</p>` : ''}
            ${group.items.map(navItem).join('')}
          </div>`).join('')}
      </div>
    </nav>`;
}

// A single shared tooltip appended to <body> — .nm-rail's own overflow:hidden
// (needed to clip the collapsed rail's nowrap labels) would otherwise clip
// any tooltip positioned to escape the ~64px-wide rail via CSS alone. Mouse
// users already get a label via the existing hover-expand-the-whole-rail
// behavior, so this portal only needs to cover the real gap: keyboard focus,
// which triggers neither hover nor that expansion.
let tooltipEl = null;
function ensureTooltip() {
  if (tooltipEl) return tooltipEl;
  tooltipEl = document.createElement('div');
  tooltipEl.className = 'nm-rail-tooltip-portal';
  tooltipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tooltipEl);
  return tooltipEl;
}

function showTooltipFor(btn) {
  const tip = ensureTooltip();
  tip.textContent = btn.dataset.label;
  const rect = btn.getBoundingClientRect();
  tip.style.top = `${rect.top + rect.height / 2}px`;
  tip.style.left = `${rect.right + 10}px`;
  tip.classList.add('open');
}

function hideTooltip() {
  tooltipEl?.classList.remove('open');
}

function bindEvents(container) {
  container.querySelector('#nm-rail-logo')?.addEventListener('click', () => dispatch('discovery'));
  container.querySelector('#nm-rail-logo')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch('discovery'); }
  });

  container.querySelectorAll('.nm-rail-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Let ctrl/cmd/middle-click open in a new tab natively — only
      // intercept a plain left-click for the SPA transition.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      dispatch(btn.dataset.view);
    });
    // Keyboard-focus only — mouse hover already reveals the inline label
    // via .nm-rail:hover expanding the whole rail (see CSS). A plain 'focus'
    // listener also fires on a mouse click (clicked links keep browser
    // focus), which left this tooltip stuck floating over whatever page the
    // click navigated to, since nothing ever blurred it. :focus-visible
    // scopes this to actual keyboard navigation, matching the intent above.
    btn.addEventListener('focus', () => {
      if (btn.matches(':focus-visible')) showTooltipFor(btn);
    });
    btn.addEventListener('blur', hideTooltip);
  });
}

/**
 * mountSidebar — renders the left app-rail into the given container.
 * @param {HTMLElement|null} container
 */
export function mountSidebar(container) {
  if (!container) return;
  container.innerHTML = buildRail();
  bindEvents(container);
  setActiveNav('discovery');
}

/**
 * setActiveNav — syncs the active state on both the rail and the (mobile)
 * top-navbar links managed by HeaderPanel.js.
 * @param {string} viewId
 */
export function setActiveNav(viewId) {
  const navKey = VIEW_TO_NAV[viewId] ?? viewId;
  document.querySelectorAll('.nm-rail-item').forEach(item => {
    item.classList.toggle('active', item.dataset.view === navKey);
  });
  document.querySelectorAll('.nm-mobile-link').forEach(link => {
    link.classList.toggle('active', link.dataset.view === navKey);
  });
  document.querySelectorAll('.nm-navbar-link').forEach(link => {
    link.classList.toggle('active', link.dataset.view === navKey);
  });
}
