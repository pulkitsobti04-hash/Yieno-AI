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
 * Version: 2.0.0
 * License: Proprietary
 */

// js/components/HeaderPanel.js — Yieno AI v2.0 Top Navbar
import { t, setLang, getLang, getAllLangs } from '../services/i18n.js';
import { fetchCredits } from '../services/videoApi.js';
import { icon } from '../services/icons.js';
import { onAuthChange } from '../services/supabaseClient.js';
import { viewToPath, SITE_NAME } from '../services/routes.js';

let currentUser = null;

// Server (yieno-ai-api's lib/redis.js CREDIT_COSTS/CREDIT_DEFAULTS) is
// the single source of truth for both the balance and the rate table —
// this is only a display-until-first-fetch placeholder, never charged.
let account = { credits: null, max: 20, plan: 'free', rates: {}, free_videos_used: 0, free_videos_limit: 3 };
let headerEl = null;

// Shown only if the very first fetch fails (server unreachable/cold-
// starting) — the honest default for a fresh free-tier user, so the pill
// never gets stuck on a loading placeholder forever. Matches the server's
// real free-tier defaults (yieno-ai-api/lib/redis.js).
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
    { view: 'discovery',  label: 'Discover',       i: 'house' },
    { view: 'creator',    label: 'Creator Studio', i: 'video' },
    { view: 'templates',  label: 'Templates',      i: 'grid' },
    { view: 'chat',       label: 'Chat',           i: 'message-square' },
    { view: 'library',    label: 'My Library',     i: 'folder' },
    { view: 'pricing',    label: 'Pricing',        i: 'credit-card' },
  ];
  const pct = Math.round((creditsRemaining() / account.max) * 100);
  return `
    <div class="nm-mobile-drawer" id="nm-mobile-drawer" aria-label="Mobile navigation" aria-hidden="true">
      ${NAV_MOBILE.map(l => `
        <a class="nm-mobile-link${activeView === l.view ? ' active' : ''}"
          href="${viewToPath(l.view)}" data-view="${l.view}">${icon(l.i, 16)} ${l.label}</a>`).join('')}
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
      <div class="nm-logo" id="nm-logo" role="button" tabindex="0" aria-label="${SITE_NAME} home">
        <div class="nm-logo-icon">Y</div>
        <span>${SITE_NAME}</span>
        <span class="nm-beta-badge">BETA</span>
      </div>

      <div class="nm-nav-right">
        ${buildLangSelect()}
        <div class="nm-credits-pill-wrap">
          <button class="nm-credits-pill" id="nm-credits-pill" type="button" aria-haspopup="true" aria-expanded="false">
            <div class="nm-credits-dot"></div>
            <span id="nm-credits-text">${buildCreditsPillContent()}</span>
          </button>
          ${buildCreditsPopover()}
        </div>
        <button class="nm-upgrade-btn" id="nm-upgrade-btn" type="button">${icon('zap', 14)} ${t('nav.upgrade')}</button>
        ${currentUser
          ? `<div class="nm-avatar" id="nm-avatar" role="button" tabindex="0" aria-label="Account settings" title="${currentUser.email ?? ''}">${(currentUser.email?.[0] ?? 'A').toUpperCase()}</div>`
          : `<button class="nm-login-btn" id="nm-login-btn" type="button">${t('nav.login')}</button>`}
      </div>

      <button class="nm-hamburger" id="nm-hamburger" type="button"
        aria-label="Toggle menu" aria-expanded="false">
        <span></span><span></span><span></span>
      </button>
    </nav>
    <div class="nm-drawer-backdrop" id="nm-drawer-backdrop" aria-hidden="true"></div>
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

  // Log in → the (optional-to-dismiss, but required before generating) auth modal
  container.querySelector('#nm-login-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('auth:open'));
  });

  // Language select
  const langSel = container.querySelector('#nm-lang-select');
  langSel?.addEventListener('change', () => {
    setLang(langSel.value);
  });

  // Hamburger + mobile drawer
  const hamburger = container.querySelector('#nm-hamburger');
  const drawer    = container.querySelector('#nm-mobile-drawer');
  const backdrop  = container.querySelector('#nm-drawer-backdrop');

  function closeDrawer() {
    hamburger?.classList.remove('open');
    drawer?.classList.remove('open');
    backdrop?.classList.remove('open');
    hamburger?.setAttribute('aria-expanded', 'false');
    drawer?.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function openDrawer() {
    drawer?.classList.add('open');
    hamburger?.classList.add('open');
    backdrop?.classList.add('open');
    hamburger?.setAttribute('aria-expanded', 'true');
    drawer?.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden'; // lock background scroll while open
  }

  hamburger?.addEventListener('click', () => {
    if (drawer?.classList.contains('open')) closeDrawer();
    else openDrawer();
  });

  backdrop?.addEventListener('click', closeDrawer);

  drawer?.querySelectorAll('.nm-mobile-link').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      dispatch(btn.dataset.view);
      closeDrawer();
    });
  });

  container.querySelector('#nm-drawer-upgrade')?.addEventListener('click', () => {
    dispatch('pricing');
    closeDrawer();
  });

  // Close drawer on outside click/tap (the backdrop covers most of this, but
  // catches taps on anything that isn't visually part of the backdrop, e.g.
  // browser chrome edge cases)
  document.addEventListener('click', e => {
    if (!drawer?.classList.contains('open')) return;
    if (drawer.contains(e.target) || hamburger?.contains(e.target)) return;
    closeDrawer();
  }, { capture: true });

  // Close on Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawer?.classList.contains('open')) closeDrawer();
  });

  // Close when resizing back to desktop — the drawer/hamburger are hidden
  // by CSS above 900px anyway, but the open classes + scroll lock would
  // otherwise linger until the next manual toggle.
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && drawer?.classList.contains('open')) closeDrawer();
  });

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
  container.innerHTML = buildNavbar('discovery');
  bindEvents(container);
  refreshCredits();

  // Re-render just the sign-in/avatar slot whenever auth state changes,
  // rather than the whole navbar (keeps scroll-condense state etc. intact,
  // and avoids re-binding every other navbar listener on each auth change).
  onAuthChange(user => {
    currentUser = user;
    const slot = container.querySelector('#nm-avatar, #nm-login-btn');
    if (!slot) return;
    const replacement = document.createElement('div');
    replacement.innerHTML = currentUser
      ? `<div class="nm-avatar" id="nm-avatar" role="button" tabindex="0" aria-label="Account settings" title="${currentUser.email ?? ''}">${(currentUser.email?.[0] ?? 'A').toUpperCase()}</div>`
      : `<button class="nm-login-btn" id="nm-login-btn" type="button">${t('nav.login')}</button>`;
    const newEl = replacement.firstElementChild;
    slot.replaceWith(newEl);

    if (currentUser) {
      newEl.addEventListener('click', () => dispatch('settings'));
      newEl.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch('settings'); }
      });
    } else {
      newEl.addEventListener('click', () => document.dispatchEvent(new CustomEvent('auth:open')));
    }
  });

  // ── Glass condense on scroll + close drawer ───────────────────────
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const nav = container.querySelector('.nm-navbar');
    if (nav) nav.classList.toggle('nm-nav-scrolled', y > 40);
    if (y > 60 && container.querySelector('#nm-mobile-drawer')?.classList.contains('open')) {
      // Mirrors closeDrawer() in bindEvents() — that function is out of
      // scope here, so the backdrop/scroll-lock reset is repeated rather
      // than left out (leaving body scroll locked after an auto-close on
      // scroll would be a real, easy-to-miss bug).
      container.querySelector('#nm-hamburger')?.classList.remove('open');
      container.querySelector('#nm-hamburger')?.setAttribute('aria-expanded', 'false');
      container.querySelector('#nm-mobile-drawer')?.classList.remove('open');
      container.querySelector('#nm-mobile-drawer')?.setAttribute('aria-hidden', 'true');
      container.querySelector('#nm-drawer-backdrop')?.classList.remove('open');
      document.body.style.overflow = '';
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
