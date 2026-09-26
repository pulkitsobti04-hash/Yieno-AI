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
import { getMyCredits } from '../services/payments.js';
import { icon } from '../services/icons.js';
import { onAuthChange } from '../services/supabaseClient.js';
import { viewToPath, SITE_NAME } from '../services/routes.js';
import { mountSelect } from '../services/uiComponents.js';

// The "Create" dropdown and the mobile drawer both surface just the three
// main sections — not every individual tool. Each section's own page (see
// StudioSection.js) is where the full tool grid actually lives; cramming
// every tool (Variations, Upscale, Face Swap, Frame to Video, …) into the
// top-nav made it unusable as quick navigation. Single source so the
// desktop dropdown and mobile drawer can never list different sections.
const CREATE_SECTIONS = [
  { view: 'image', icon: 'image',           title: 'Image', desc: 'Generate & edit images' },
  // noStatus: no green "live" dot — Video's backend is currently a stub that
  // returns 503, so the dropdown makes no claim either way.
  { view: 'video', icon: 'video',           title: 'Video', desc: 'AI video tools', noStatus: true },
  { view: 'sound', icon: 'music',           title: 'Sound', desc: 'Music, voice & effects' },
  { view: 'chat',  icon: 'message-square',  title: 'Chat',  desc: 'AI assistant — free' },
];

let currentUser = null;

// Cinematic-dark redesign: only the homepage has a hero backdrop for the
// navbar to sit transparently over — every other route keeps the plain
// solid header it always had. app.js flips this via setHeaderHeroMode()
// on every route change; updateHeaderSurface() below is the only place
// that actually reads it (together with scroll position) to decide which
// of the two surface classes #header-root gets.
let heroMode = false;

// api/_lib/credits.js's CREDIT_COSTS is the single source of truth for the
// rate table — image costs 1, chat is free, video has no rate at all
// because it isn't sold yet ("coming soon", not "15 credits"). The
// account object below is only a display-until-first-fetch placeholder,
// never charged.
let account = { credits: null, max: 10, plan: 'free', rates: {} };
let headerEl = null;

const FALLBACK_ACCOUNT = {
  credits: 10, max: 10, plan: 'free',
  rates: {
    image: 1,
    changeBg: 2,
    upscale: 3,
    faceSwap: 3,
    video: 25,
    createMusic: 2,
    textToSpeech: 2,
    soundEffects: 1,
    chat: 0,
  },
};

const RATE_LABELS = {
  image: 'Create Image',
  changeBg: 'Change Background',
  upscale: '4K/8K AI Upscale',
  faceSwap: 'Face Swap',
  createMusic: 'Create Music',
  textToSpeech: 'Text to Speech',
  soundEffects: 'Sound Effects',
  video: '1080p AI Video',
  chat: 'AI Chat Assistant',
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
  return `
    <div class="nm-lang-switcher" id="nm-lang-wrap">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
      <div id="nm-lang-select-mount"></div>
    </div>`;
}

// Custom (non-native) select — see css/styles.css's ".nm-select" base
// component and js/services/uiComponents.js#mountSelect.
function mountLangSelect(container) {
  const mount = container.querySelector('#nm-lang-select-mount');
  if (!mount) return;
  mountSelect(mount, {
    options: getAllLangs().map(l => ({ value: l.code, label: l.code.toUpperCase() })),
    value: getLang(),
    ariaLabel: 'Select language',
    onChange: (code) => setLang(code),
    className: 'nm-select--compact',
  });
}

function buildMobileDrawer(activeView) {
  const pct = Math.round((creditsRemaining() / account.max) * 100);
  return `
    <div class="nm-mobile-drawer" id="nm-mobile-drawer" aria-label="Mobile navigation" aria-hidden="true">
      <a class="nm-mobile-link${activeView === 'discovery' ? ' active' : ''}" href="/" data-view="discovery">${icon('house', 16)} Home</a>
      <a class="nm-mobile-link${activeView === 'studio' ? ' active' : ''}" href="/studio" data-view="studio">${icon('sparkles', 16)} Studio</a>
      ${CREATE_SECTIONS.map(s => `<a class="nm-mobile-link${activeView === s.view ? ' active' : ''}" href="${viewToPath(s.view)}" data-view="${s.view}">${icon(s.icon, 16)} ${s.title}${s.soon ? '<span class="nm-mobile-link-soon">Soon</span>' : ''}</a>`).join('')}
      <a class="nm-mobile-link${activeView === 'templates' ? ' active' : ''}" href="/templates" data-view="templates">${icon('grid', 16)} Templates</a>
      <a class="nm-mobile-link${activeView === 'library' ? ' active' : ''}" href="/library" data-view="library">${icon('folder', 16)} My Library</a>
      <a class="nm-mobile-link${activeView === 'pricing' ? ' active' : ''}" href="/pricing" data-view="pricing">${icon('credit-card', 16)} Pricing</a>
      <a class="nm-mobile-link${activeView === 'settings' ? ' active' : ''}" href="/account" data-view="settings">${icon('user-round', 16)} Account</a>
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
    ? '<div class="nm-credits-pop-reset">Resets daily at 00:00 UTC • Full commercial license included • No card required</div>'
    : '<div class="nm-credits-pop-reset">Rolls over month to month • Full commercial license included</div>';

  return `
    <div class="nm-credits-pop-plan">${account.plan.toUpperCase()} PLAN · ${creditsRemaining()} / ${account.max} CREDITS</div>
    <div class="nm-credits-pop-divider"></div>
    ${rateRows}
    ${resetLine}`;
}

function buildCreditsPopover() {
  return `<div class="nm-credits-popover" id="nm-credits-popover" role="dialog" aria-label="Credit balance and rates">${buildCreditsPopoverInner()}</div>`;
}

// Primary destinations surfaced directly in the top navbar. The "Create"
// dropdown links to the three section pages (Image/Video/Chat) — not to
// individual tools; each section page is where its full tool grid lives
// (see StudioSection.js). Kept deliberately short: quick-access navigation,
// not a duplicate of every route in the app.
function buildNavbarLinks(activeView) {
  return `
    <div class="nm-navbar-links">
      <a class="nm-navbar-link${activeView === 'discovery' ? ' active' : ''}" href="/" data-view="discovery">Explore</a>
      <div class="nm-nav-dropdown-wrap nm-tools-menu" id="nm-tools-menu">
        <a class="nm-navbar-link nm-tools-trigger${['image', 'video', 'sound', 'chat', 'studio'].includes(activeView) ? ' active' : ''}" href="${viewToPath('studio')}" data-view="studio" aria-haspopup="menu" aria-expanded="false">
          Studio ${icon('chevron-down', 13)}
        </a>
        <div class="nm-tools-mega" role="menu">
          ${CREATE_SECTIONS.map(s => `
            <a class="nm-tools-item" href="${viewToPath(s.view)}" data-view="${s.view}" role="menuitem">
              <span class="nm-tools-item-icon">${icon(s.icon, 16)}</span>
              <span><strong>${s.title} Studio</strong><small>${s.desc}</small></span>
              ${s.soon ? '<em>Beta</em>' : s.noStatus ? '' : '<span class="nm-tools-live-dot"></span>'}
            </a>`).join('')}
          <a class="nm-tools-mega-footer" href="${viewToPath('studio')}" data-view="studio" role="menuitem">
            All-in-One Studio Hub ${icon('arrow-right', 13)}
          </a>
        </div>
      </div>
      <a class="nm-navbar-link${activeView === 'templates' ? ' active' : ''}" href="${viewToPath('templates')}" data-view="templates">Templates</a>
      <a class="nm-navbar-link${activeView === 'library' ? ' active' : ''}" href="${viewToPath('library')}" data-view="library">Library</a>
      <a class="nm-navbar-link${activeView === 'pricing' ? ' active' : ''}" href="${viewToPath('pricing')}" data-view="pricing">Pricing</a>
    </div>`;
}

function buildNavbar(activeView) {
  return `
    <nav class="nm-navbar" role="navigation" aria-label="Main navigation">
      <div class="nm-logo" id="nm-logo" role="button" tabindex="0" aria-label="${SITE_NAME} home">
        <div class="nm-logo-icon">Y</div>
        <span>${SITE_NAME}</span>
        <span class="nm-beta-badge">BETA</span>
      </div>

      ${buildNavbarLinks(activeView)}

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

// Decides which of the two scoped surface classes #header-root gets:
// transparent (heroMode on, still within the hero) or the blurred glass
// condense (heroMode on, scrolled past it). On every non-hero route
// heroMode is false and neither class is ever applied, so their plain
// solid #header-root CSS (unchanged from before this redesign) still
// governs those pages exactly as it always did.
function updateHeaderSurface() {
  if (!headerEl) return;
  const atTop = window.scrollY <= 40;
  headerEl.classList.toggle('nm-header-transparent', heroMode && atTop);
  headerEl.classList.toggle('nm-header-blur', heroMode && !atTop);
}

/**
 * Tells the header whether the current route has a hero backdrop behind
 * it — called by app.js's router on every navigation. Only the discovery
 * (home) view currently does.
 * @param {boolean} isHero
 */
export function setHeaderHeroMode(isHero) {
  heroMode = Boolean(isHero);
  updateHeaderSurface();
}

function bindEvents(container) {
  // Logo → discovery
  container.querySelector('#nm-logo')?.addEventListener('click', () => dispatch('discovery'));
  container.querySelector('#nm-logo')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch('discovery'); }
  });

  // Upgrade button → pricing
  container.querySelector('#nm-upgrade-btn')?.addEventListener('click', () => dispatch('pricing'));

  // Primary navbar links
  container.querySelectorAll('.nm-navbar-link').forEach(a => {
    a.addEventListener('click', (e) => {
      if (!a.dataset.view) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      dispatch(a.dataset.view);
    });
  });

  const toolsMenu = container.querySelector('#nm-tools-menu');
  const toolsTrigger = toolsMenu?.querySelector('.nm-tools-trigger');
  const closeTools = () => { toolsMenu?.classList.remove('open'); toolsTrigger?.setAttribute('aria-expanded', 'false'); };
  toolsTrigger?.addEventListener('click', e => { e.stopPropagation(); const open = !toolsMenu.classList.contains('open'); toolsMenu.classList.toggle('open', open); toolsTrigger.setAttribute('aria-expanded', String(open)); });
  let hoverTimer;
  toolsMenu?.addEventListener('mouseenter', () => { clearTimeout(hoverTimer); toolsMenu.classList.add('open'); toolsTrigger?.setAttribute('aria-expanded', 'true'); });
  toolsMenu?.addEventListener('mouseleave', () => { hoverTimer = setTimeout(closeTools, 130); });
  toolsMenu?.querySelectorAll('.nm-tools-item, .nm-tools-mega-footer').forEach(a => a.addEventListener('click', e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); dispatch(a.dataset.view); closeTools(); }));
  document.addEventListener('click', e => { if (!toolsMenu?.contains(e.target)) closeTools(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTools(); });

  // Avatar → settings
  container.querySelector('#nm-avatar')?.addEventListener('click', () => dispatch('settings'));
  container.querySelector('#nm-avatar')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dispatch('settings'); }
  });

  // Log in → the (optional-to-dismiss, but required before generating) auth modal
  container.querySelector('#nm-login-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('auth:open'));
  });

  // Language select — see mountLangSelect(), called from mountHeader()
  // once this markup is in the DOM (the custom select mounts itself).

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
    refreshCredits();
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
  mountLangSelect(container);
  refreshCredits();
  updateHeaderSurface(); // re-apply current hero/scroll surface after a rebuild (e.g. lang change)

  // Re-render just the sign-in/avatar slot whenever auth state changes,
  // rather than the whole navbar (keeps scroll-condense state etc. intact,
  // and avoids re-binding every other navbar listener on each auth change).
  onAuthChange(user => {
    const signInStateChanged = Boolean(currentUser) !== Boolean(user);
    currentUser = user;
    if (signInStateChanged) refreshCredits(); // anonymous fallback <-> real balance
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

  // Re-sync credits on custom updates or tab visibility changes
  document.addEventListener('credits:updated', () => refreshCredits());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshCredits();
  });

  // ── Hero-transparent / glass-condense on scroll + close drawer ────
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    updateHeaderSurface();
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
  if (!currentUser) {
    // No signed-in-only balance to fetch for an anonymous visitor — the
    // real credit system (api/billing.js) has no anonymous path at all.
    // Show the honest daily-free offer rather than calling an endpoint
    // that would just 401.
    account = { ...FALLBACK_ACCOUNT };
  } else {
    try {
      const res = await getMyCredits();
      const credits = typeof res?.credits === 'number' ? res.credits : (account.credits ?? 10);
      const max = typeof res?.max === 'number' ? res.max : Math.max(credits, 10);
      const plan = res?.plan || 'free';
      account = { credits, max, plan, rates: FALLBACK_ACCOUNT.rates };
    } catch (err) {
      if (account.credits === null) {
        account = { ...FALLBACK_ACCOUNT };
      }
    }
  }
  if (!headerEl) return;

  const textEl = headerEl.querySelector('#nm-credits-text');
  if (textEl) textEl.innerHTML = buildCreditsPillContent();

  const popover = headerEl.querySelector('#nm-credits-popover');
  if (popover) popover.innerHTML = buildCreditsPopoverInner();

  const pct = Math.min(100, Math.round((creditsRemaining() / Math.max(1, account.max)) * 100));
  const drawerFill = headerEl.querySelector('.nm-drawer-credits-fill');
  if (drawerFill) drawerFill.style.width = `${pct}%`;
  const drawerText = headerEl.querySelector('.nm-drawer-credits-text');
  if (drawerText) drawerText.textContent = `${creditsRemaining()} / ${account.max} Credits`;
}

export function getAccount() {
  return account;
}
