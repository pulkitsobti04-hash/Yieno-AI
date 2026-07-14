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
import { fetchCredits } from '../services/videoApi.js';
import { icon } from '../services/icons.js';
import { brandIcon } from '../services/brandIcons.js';

// Server (novamorph-api's lib/redis.js CREDIT_COSTS/CREDIT_DEFAULTS) is
// the single source of truth for both the balance and the rate table —
// this is only a display-until-first-fetch placeholder, never charged.
let account = { credits: null, max: 20, plan: 'free', rates: {}, free_videos_used: 0, free_videos_limit: 3 };
let headerEl = null;

// Shown only if the very first fetch fails (server unreachable/cold-
// starting) — the honest default for a fresh free-tier user, so the pill
// never gets stuck on a loading placeholder forever. Matches the server's
// real free-tier defaults (novamorph-api/lib/redis.js).
const FALLBACK_ACCOUNT = {
  credits: 20, max: 20, plan: 'free',
  rates: { image: 1, video_5s: 15, video_10s: 30, chat: 0 },
  free_videos_used: 0, free_videos_limit: 3,
};

const RATE_LABELS = {
  image:     '1 Image generation',
  video_5s:  '5s Video',
  video_10s: '10s Video',
};

const VIEW_DISPATCH = {
  discover:   'discovery',
  studio:     'creator',
  projects:   'projects',
  automation: 'automation',
  pricing:    'pricing',
};

function creditsRemaining() {
  return account.credits ?? account.max;
}

// While the balance hasn't resolved yet, show a shimmer skeleton instead
// of text — never a bare "…" that could sit there forever if the fetch
// never settles.
function buildCreditsPillContent() {
  if (account.credits === null) {
    return '<span class="nm-credits-skeleton" aria-label="Loading credits"></span>';
  }
  return `${creditsRemaining()} / ${account.max} ${t('creator.cost.unit')}`;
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
    { view: 'discover',   label: 'Discover',       i: 'house' },
    { view: 'studio',     label: 'Creator Studio', i: 'video' },
    { view: 'chat',       label: 'Chat',           i: 'message-square' },
    { view: 'projects',   label: 'My Projects',    i: 'folder' },
    { view: 'automation', label: 'Autopilot',      i: 'zap' },
    { view: 'pricing',    label: 'Pricing',        i: 'credit-card' },
  ];
  const pct = Math.round((creditsRemaining() / account.max) * 100);
  return `
    <div class="nm-mobile-drawer" id="nm-mobile-drawer" aria-label="Mobile navigation">
      ${NAV_MOBILE.map(l => `
        <button class="nm-mobile-link${activeView === l.view ? ' active' : ''}"
          data-view="${l.view}" type="button">${icon(l.i, 16)} ${l.label}</button>`).join('')}
      <div class="nm-drawer-bottom">
        <div class="nm-drawer-credits-bar">
          <div class="nm-drawer-credits-fill" style="width:${pct}%"></div>
        </div>
        <span class="nm-drawer-credits-text">${creditsRemaining()} / ${account.max} Credits</span>
        <button class="nm-drawer-upgrade-btn" id="nm-drawer-upgrade" type="button">${icon('zap', 14)} Upgrade Plan</button>
      </div>
    </div>`;
}

function buildCreditsPopoverInner() {
  const rateRows = Object.keys(RATE_LABELS).map(key => {
    const cost = account.rates[key];
    if (cost === undefined) return '';
    return `<div class="nm-credits-pop-row"><span>${RATE_LABELS[key]}</span><strong>${cost === 0 ? 'Free' : `${cost} cr`}</strong></div>`;
  }).join('');

  const resetLine = account.plan === 'free'
    ? '<div class="nm-credits-pop-reset">Image credits reset daily at midnight UTC</div>'
    : '<div class="nm-credits-pop-reset">Rolls over month to month</div>';

  const freeVideoLine = account.plan === 'free'
    ? `<div class="nm-credits-pop-row"><span>Free videos left</span><strong>${Math.max((account.free_videos_limit ?? 3) - (account.free_videos_used ?? 0), 0)} of ${account.free_videos_limit ?? 3}</strong></div>`
    : '';

  return `
    <div class="nm-credits-pop-plan">${account.plan.toUpperCase()} plan</div>
    ${freeVideoLine}
    <div class="nm-credits-pop-divider"></div>
    ${rateRows}
    ${resetLine}`;
}

function buildCreditsPopover() {
  return `<div class="nm-credits-popover" id="nm-credits-popover" role="dialog" aria-label="Credit balance and rates">${buildCreditsPopoverInner()}</div>`;
}

function buildNavbar(activeView) {
  return `
    <nav class="nm-navbar" role="navigation" aria-label="Main navigation">
      <div class="nm-logo" id="nm-logo" role="button" tabindex="0" aria-label="NovaMorph home">
        <div class="nm-logo-icon">N</div>
        <span>NovaMorph</span>
        <span class="nm-beta-badge">BETA</span>
      </div>

      <div class="nm-nav-right">
        <div class="nm-connected-platforms" aria-label="Connected platforms">
          <span title="Instagram" class="nm-plat-dot nm-plat-dot--connected">${brandIcon('instagram', 14)}</span>
          <span title="YouTube"   class="nm-plat-dot nm-plat-dot--connected">${brandIcon('youtube', 14)}</span>
          <span title="WhatsApp"  class="nm-plat-dot nm-plat-dot--warning">${brandIcon('whatsapp', 14)}</span>
          <span title="Facebook"  class="nm-plat-dot">${brandIcon('facebook', 14)}</span>
        </div>
        ${buildLangSelect()}
        <div class="nm-credits-pill-wrap">
          <button class="nm-credits-pill" id="nm-credits-pill" type="button" aria-haspopup="true" aria-expanded="false">
            <div class="nm-credits-dot"></div>
            <span id="nm-credits-text">${buildCreditsPillContent()}</span>
          </button>
          ${buildCreditsPopover()}
        </div>
        <button class="nm-upgrade-btn" id="nm-upgrade-btn" type="button">${icon('zap', 14)} ${t('nav.upgrade')}</button>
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

  // Credits pill → rate-table popover
  const creditsPill = container.querySelector('#nm-credits-pill');
  const creditsPopover = container.querySelector('#nm-credits-popover');
  creditsPill?.addEventListener('click', e => {
    e.stopPropagation();
    const opening = !creditsPopover?.classList.contains('open');
    creditsPopover?.classList.toggle('open', opening);
    creditsPill.setAttribute('aria-expanded', String(opening));
  });
  document.addEventListener('click', e => {
    if (!creditsPopover?.classList.contains('open')) return;
    if (creditsPopover.contains(e.target) || creditsPill?.contains(e.target)) return;
    creditsPopover.classList.remove('open');
    creditsPill?.setAttribute('aria-expanded', 'false');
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
  refreshCredits();

  // ── Glass condense on scroll + close drawer ───────────────────────
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const nav = container.querySelector('.nm-navbar');
    if (nav) nav.classList.toggle('nm-nav-scrolled', y > 40);
    if (y > 60) {
      container.querySelector('#nm-hamburger')?.classList.remove('open');
      container.querySelector('#nm-mobile-drawer')?.classList.remove('open');
    }
  }, { passive: true });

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
 * Re-fetches the real balance/plan/rates from the server and patches the
 * navbar + mobile drawer in place. Call this on mount and again after any
 * generation completes, fails, or is refunded — the pill must never show
 * a stale number.
 */
export async function refreshCredits() {
  try {
    account = await fetchCredits();
  } catch (err) {
    if (account.credits === null) {
      // First load failed outright (server unreachable/cold-starting) —
      // never leave the pill on a loading placeholder forever; fall back
      // to the honest default for a fresh free-tier user instead.
      account = { ...FALLBACK_ACCOUNT };
    }
    // Otherwise keep whatever was last successfully fetched — a later
    // transient network blip shouldn't blank out real data.
  }
  if (!headerEl) return;

  const textEl = headerEl.querySelector('#nm-credits-text');
  if (textEl) textEl.innerHTML = buildCreditsPillContent();

  const popover = headerEl.querySelector('#nm-credits-popover');
  if (popover) popover.innerHTML = buildCreditsPopoverInner();

  const pct = Math.round((creditsRemaining() / account.max) * 100);
  const drawerFill = headerEl.querySelector('.nm-drawer-credits-fill');
  if (drawerFill) drawerFill.style.width = `${pct}%`;
  const drawerText = headerEl.querySelector('.nm-drawer-credits-text');
  if (drawerText) drawerText.textContent = `${creditsRemaining()} / ${account.max} Credits`;
}

export function getAccount() {
  return account;
}
