/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 *
 * Built independently. Not affiliated with or derived
 * from any third-party platform.
 *
 * Author: NovaMorph Engineering Team
 * Version: 2.0.0
 * License: Proprietary
 */

// js/components/HeaderPanel.js — NovaMorph v2.0 Top Navbar
import { t, setLang, getLang, getAllLangs } from '../services/i18n.js';

const CREDITS_TOTAL = 200;
let creditsUsed     = 55;
let headerEl        = null;

const NAV_LINK_KEYS = [
  { i18n: 'nav.discover',   view: 'discover'   },
  { i18n: 'nav.creator',    view: 'studio'     },
  { i18n: 'nav.projects',   view: 'projects'   },
  { i18n: 'nav.automation', view: 'automation' },
  { i18n: 'nav.pricing',    view: 'pricing'    },
];

const VIEW_DISPATCH = {
  discover:   'discovery',
  studio:     'creator',
  projects:   'projects',
  automation: 'automation',
  pricing:    'pricing',
};

function creditsRemaining() {
  return CREDITS_TOTAL - creditsUsed;
}

function buildLangSelect() {
  const cur  = getLang().toUpperCase();
  const langs = getAllLangs();
  return `
    <div class="nm-lang-switcher" id="nm-lang-wrap">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
      <select id="nm-lang-select" aria-label="Select language">
        ${langs.map(l => `<option value="${l.code}"${l.code === getLang() ? ' selected' : ''}>${l.code.toUpperCase()}</option>`).join('')}
      </select>
    </div>`;
}

function buildMobileDrawer(activeView) {
  const NAV_MOBILE = [
    { view: 'discover',   label: '🏠 Discover'       },
    { view: 'studio',     label: '🎨 Creator Studio'  },
    { view: 'projects',   label: '📁 My Projects'     },
    { view: 'automation', label: '⚡ Autopilot'        },
    { view: 'pricing',    label: '💳 Pricing'          },
  ];
  const pct = Math.round((creditsRemaining() / CREDITS_TOTAL) * 100);
  return `
    <div class="nm-mobile-drawer" id="nm-mobile-drawer" aria-label="Mobile navigation">
      ${NAV_MOBILE.map(l => `
        <button class="nm-mobile-link${activeView === l.view ? ' active' : ''}"
          data-view="${l.view}" type="button">${l.label}</button>`).join('')}
      <div class="nm-drawer-bottom">
        <div class="nm-drawer-credits-bar">
          <div class="nm-drawer-credits-fill" style="width:${pct}%"></div>
        </div>
        <span class="nm-drawer-credits-text">${creditsRemaining()} / ${CREDITS_TOTAL} Free Credits</span>
        <button class="nm-drawer-upgrade-btn" id="nm-drawer-upgrade" type="button">&#x26A1; Upgrade Plan</button>
      </div>
    </div>`;
}

function buildNavbar(activeView) {
  const navLinksHtml = NAV_LINK_KEYS.map(l => {
    const label = t(l.i18n);
    return `
    <a class="nm-navlink${activeView === l.view ? ' active' : ''}"
       data-view="${l.view}"
       role="button"
       tabindex="0"
       aria-label="${label}">${label}</a>`;
  }).join('');

  return `
    <nav class="nm-navbar" role="navigation" aria-label="Main navigation">
      <div class="nm-logo" id="nm-logo" role="button" tabindex="0" aria-label="NovaMorph home">
        <div class="nm-logo-icon">N</div>
        <span>NovaMorph</span>
        <span class="nm-beta-badge">BETA</span>
      </div>

      <div class="nm-nav-links" id="nm-nav-links">
        ${navLinksHtml}
      </div>

      <div class="nm-nav-right">
        <div class="nm-connected-platforms" aria-label="Connected platforms">
          <span title="Instagram" class="nm-plat-dot nm-plat-dot--connected">📸</span>
          <span title="YouTube"   class="nm-plat-dot nm-plat-dot--connected">📺</span>
          <span title="WhatsApp"  class="nm-plat-dot nm-plat-dot--warning">💬</span>
          <span title="Facebook"  class="nm-plat-dot">📘</span>
        </div>
        ${buildLangSelect()}
        <div class="nm-credits-pill" id="nm-credits-pill">
          <div class="nm-credits-dot"></div>
          <span id="nm-credits-text">${creditsRemaining()} / ${CREDITS_TOTAL} ${t('creator.cost.unit')}</span>
        </div>
        <button class="nm-upgrade-btn" id="nm-upgrade-btn" type="button">⚡ ${t('nav.upgrade')}</button>
        <div class="nm-avatar" id="nm-avatar" role="button" tabindex="0" aria-label="Account settings">A</div>
      </div>

      <button class="nm-hamburger" id="nm-hamburger" type="button"
        aria-label="Toggle menu" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
    </nav>
    ${buildMobileDrawer(activeView)}`;
}

function dispatch(view) {
  document.dispatchEvent(new CustomEvent('nav:navigate', { detail: view }));
}

function bindEvents(container) {
  // Logo → discovery
  container.querySelector('#nm-logo')?.addEventListener('click', () => dispatch('discovery'));
  container.querySelector('#nm-logo')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch('discovery'); }
  });

  // Nav links
  container.querySelectorAll('.nm-navlink').forEach(link => {
    link.addEventListener('click', () => {
      const view = VIEW_DISPATCH[link.dataset.view] ?? link.dataset.view;
      dispatch(view);
    });
    link.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const view = VIEW_DISPATCH[link.dataset.view] ?? link.dataset.view;
        dispatch(view);
      }
    });
  });

  // Upgrade button → pricing
  container.querySelector('#nm-upgrade-btn')?.addEventListener('click', () => dispatch('pricing'));

  // Avatar → settings
  container.querySelector('#nm-avatar')?.addEventListener('click', () => dispatch('settings'));
  container.querySelector('#nm-avatar')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch('settings'); }
  });

  // Language select
  const langSel = container.querySelector('#nm-lang-select');
  langSel?.addEventListener('change', () => {
    setLang(langSel.value);
  });

  // Hamburger + mobile drawer
  const hamburger = container.querySelector('#nm-hamburger');
  const drawer    = container.querySelector('#nm-mobile-drawer');

  function closeDrawer() {
    hamburger?.classList.remove('open');
    drawer?.classList.remove('open');
    hamburger?.setAttribute('aria-expanded', 'false');
  }

  hamburger?.addEventListener('click', () => {
    const opening = !drawer?.classList.contains('open');
    if (opening) {
      drawer?.classList.add('open');
      hamburger.classList.add('open');
      hamburger.setAttribute('aria-expanded', 'true');
    } else {
      closeDrawer();
    }
  });

  drawer?.querySelectorAll('.nm-mobile-link').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = VIEW_DISPATCH[btn.dataset.view] ?? btn.dataset.view;
      dispatch(view);
      closeDrawer();
    });
  });

  container.querySelector('#nm-drawer-upgrade')?.addEventListener('click', () => {
    dispatch('pricing');
    closeDrawer();
  });

  // Close drawer on outside click/tap
  document.addEventListener('click', e => {
    if (!drawer?.classList.contains('open')) return;
    if (drawer.contains(e.target) || hamburger?.contains(e.target)) return;
    closeDrawer();
  }, { capture: true });
}

/**
 * Mount the top navbar into the given container element.
 * @param {HTMLElement} container
 */
export function mountHeader(container) {
  headerEl = container;
  container.innerHTML = buildNavbar('discover');
  bindEvents(container);

  // ── Glass condense on scroll + close drawer ───────────────────────
  const contentArea = document.getElementById('content-area');
  if (contentArea) {
    contentArea.addEventListener('scroll', () => {
      const nav = container.querySelector('.nm-navbar');
      if (nav) nav.classList.toggle('nm-nav-scrolled', contentArea.scrollTop > 40);
      if (contentArea.scrollTop > 60) {
        container.querySelector('#nm-hamburger')?.classList.remove('open');
        container.querySelector('#nm-mobile-drawer')?.classList.remove('open');
      }
    }, { passive: true });
  }

  // ── Magnetic upgrade button (desktop only) ────────────────────────
  const upgradeBtn = container.querySelector('#nm-upgrade-btn');
  if (upgradeBtn && !('ontouchstart' in window)) {
    upgradeBtn.addEventListener('mousemove', e => {
      const rect = upgradeBtn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.35;
      const dy = (e.clientY - (rect.top  + rect.height / 2)) * 0.35;
      upgradeBtn.style.transform = `translate(${dx}px, ${dy}px) scale(1.04)`;
      upgradeBtn.style.transition = 'transform 0.08s linear';
    });
    upgradeBtn.addEventListener('mouseleave', () => {
      upgradeBtn.style.transform = '';
      upgradeBtn.style.transition = 'transform 0.4s cubic-bezier(0.16,1,0.3,1)';
    });
  }
}

/**
 * Update the credits display in the navbar.
 * @param {number} used
 */
export function updateCredits(used) {
  creditsUsed = used;
  const el = headerEl?.querySelector('#nm-credits-text');
  if (el) el.textContent = `${creditsRemaining()} / ${CREDITS_TOTAL} ${t('creator.cost.unit')}`;
}
