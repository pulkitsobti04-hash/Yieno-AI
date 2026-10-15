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

// js/components/HeaderPanel.js — Yieno top navigation (design board "Nav").
// Logo · Home / Studio / Ideas / Dream Journal / Stars · stars balance · account.
// ≤ 820px the links collapse into the hamburger drawer.
import { t, setLang, getLang, getAllLangs } from '../services/i18n.js';
import { getMyCredits } from '../services/payments.js';
import { onAuthChange } from '../services/supabaseClient.js';
import { viewToPath, SITE_NAME } from '../services/routes.js';
import { mountSelect } from '../services/uiComponents.js';
import { getFreeDailyStars, loadFreeDaily, FREE_RESET_LABEL } from '../services/copy.js';
import { countTo } from '../services/yienoFx.js';
import { icon } from '../services/icons.js';
import { lockPageScroll } from '../services/pageScrollLock.js';

// Single source for the desktop links and the mobile drawer, so they can never
// list different destinations. `views` = every view that should light the link.
const NAV_LINKS = [
  { view: 'discovery', label: 'Home', views: ['discovery'] },
  { view: 'studio', label: 'Studio', views: ['studio', 'image', 'image-create', 'video', 'sound', 'chat'] },
  { view: 'templates', label: 'Ideas', views: ['templates', 'video-templates'] },
  { view: 'library', label: 'Dream Journal', views: ['library'] },
  { view: 'pricing', label: 'Stars', views: ['pricing'] },
];

// Extra destinations that only the drawer needs (the sidebar carries them on desktop).
const DRAWER_EXTRAS = [
  { view: 'image', label: 'Pictures', icon: 'image' },
  { view: 'video', label: 'Video', icon: 'video' },
  { view: 'sound', label: 'Sound', icon: 'music' },
  { view: 'chat', label: 'Guide', icon: 'message-square' },
  { view: 'settings', label: 'Account', icon: 'user-round' },
];

let currentUser = null;

// The homepage hero sits behind a transparent navbar; every other route has the
// plain blurred bar. app.js flips this via setHeaderHeroMode() on each route change.
let heroMode = false;

// Display-until-first-fetch placeholder only — never charged. The real balance comes
// from /api/billing (getMyCredits). Rates are the server's CREDIT_COSTS
// (api/_lib/credits.js); video is priced per model so it has no single rate here.
let account = { credits: null, max: getFreeDailyStars(), plan: 'free', rates: {} };
let headerEl = null;
let activeView = 'discovery';

const FALLBACK_RATES = {
    image: 1,
    changeBg: 2,
    upscale: 3,
    faceSwap: 3,
    createMusic: 2,
    textToSpeech: 2,
    soundEffects: 1,
    chat: 0,
};

// Anonymous visitors have no balance; they see the daily allowance a free account gets.
function fallbackAccount() {
  const n = getFreeDailyStars();
  return { credits: n, max: n, plan: 'free', rates: FALLBACK_RATES };
}

const RATE_LABELS = {
  image: 'Create Image',
  changeBg: 'Change Background',
  upscale: 'Upscale',
  faceSwap: 'Face Swap',
  createMusic: 'Create Music',
  textToSpeech: 'Text to Speech',
  soundEffects: 'Sound Effects',
  chat: 'Guide (chat)',
};

function creditsRemaining() {
  return account.credits ?? account.max;
}

function initialOf(user) {
  const name = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'A';
  return String(name).trim()[0]?.toUpperCase() || 'A';
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function buildLangSelect() {
  return `
    <div class="nm-lang-switcher" id="nm-lang-wrap">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
      <div id="nm-lang-select-mount"></div>
    </div>`;
}

// Custom (non-native) select — see css/styles.css ".nm-select" and uiComponents.js#mountSelect.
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

function logoSvg(size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" stroke="#EDEAF6" stroke-width="1.5" stroke-linejoin="round"/><path d="M17 3.5l.6 1.4 1.4.6-1.4.6L17 7.5l-.6-1.4-1.4-.6 1.4-.6z" fill="#F2C879"/></svg>`;
}

function isActive(link, view) {
  return link.views.includes(view);
}

function buildMobileDrawer(view) {
  const pct = Math.min(100, Math.round((creditsRemaining() / Math.max(1, account.max)) * 100));
  return `
    <div class="nm-mobile-drawer" id="nm-mobile-drawer" role="dialog" aria-modal="true" aria-label="Mobile navigation" aria-hidden="true" tabindex="-1">
      ${NAV_LINKS.map(l => `<a class="nm-mobile-link${isActive(l, view) ? ' active' : ''}" href="${viewToPath(l.view)}" data-view="${l.view}">${l.label}</a>`).join('')}
      <div class="nm-mobile-sep" aria-hidden="true"></div>
      ${DRAWER_EXTRAS.map(l => `<a class="nm-mobile-link${view === l.view ? ' active' : ''}" href="${viewToPath(l.view)}" data-view="${l.view}"><span class="nm-mobile-glyph" aria-hidden="true">${icon(l.icon, 20)}</span>${l.label}</a>`).join('')}
      <div class="nm-drawer-bottom">
        <div class="nm-drawer-credits-bar" aria-hidden="true">
          <div class="nm-drawer-credits-fill" style="width:${pct}%"></div>
        </div>
        <span class="nm-drawer-credits-text"><span class="nm-star-glyph">✦</span> ${creditsRemaining()} stars left</span>
        <button class="nm-drawer-upgrade-btn" id="nm-drawer-upgrade" type="button">Get more stars →</button>
      </div>
    </div>`;
}

function buildCreditsPopoverInner() {
  const rateRows = Object.keys(RATE_LABELS).map(key => {
    const cost = account.rates[key];
    if (cost === undefined) return '';
    return `<div class="nm-credits-pop-row"><span>${RATE_LABELS[key]}</span><strong>${cost === 0 ? 'Free' : `${cost} ✦`}</strong></div>`;
  }).join('');
  return `
    <div class="nm-credits-pop-plan"><span class="nm-star-glyph">✦</span> ${creditsRemaining()} stars left</div>
    <div class="nm-credits-pop-divider"></div>
    ${rateRows}
    <div class="nm-credits-pop-row"><span>Video</span><strong>by model</strong></div>
    <div class="nm-credits-pop-reset">Your balance is topped up to ${getFreeDailyStars()} stars every day at ${FREE_RESET_LABEL}. The exact cost is always shown before you create.</div>
    <a class="nm-credits-pop-link" href="${viewToPath('pricing')}" data-view="pricing">Get more stars →</a>`;
}

function buildCreditsPopover() {
  return `<div class="nm-credits-popover" id="nm-credits-popover" role="dialog" aria-label="Stars balance and costs">${buildCreditsPopoverInner()}</div>`;
}

function buildNavbarLinks(view) {
  return `
    <nav class="nm-navlinks nm-navbar-links" id="nm-navbar-links" data-liquid-glass aria-label="Main">
      ${NAV_LINKS.map(l => `<a class="nm-navbar-link${isActive(l, view) ? ' active' : ''}" href="${viewToPath(l.view)}" data-view="${l.view}"${isActive(l, view) ? ' aria-current="page"' : ''}>${l.label}</a>`).join('')}
    </nav>`;
}

function buildAuthSlot() {
  if (currentUser) {
    const label = esc(currentUser.user_metadata?.full_name || currentUser.email || 'Your account');
    return `<a class="nm-avatar" id="nm-avatar" href="${viewToPath('settings')}" data-view="settings" aria-label="Your account" title="${label}">${esc(initialOf(currentUser))}</a>`;
  }
  return `
    <button class="nm-login-btn" id="nm-login-btn" type="button">Sign in</button>
    <button class="nm-d-btn nm-d-btn--gold nm-nav-start" id="nm-start-btn" type="button">Start dreaming</button>`;
}

function buildStarsPill() {
  const loading = account.credits === null;
  const aria = loading ? 'Loading your stars' : `${creditsRemaining()} stars left. Get more stars`;
  return `
    <div class="nm-credits-pill-wrap">
      <button class="nm-credits-pill" id="nm-credits-pill" type="button" aria-haspopup="true" aria-expanded="false" aria-label="${aria}">
        <span class="nm-star-glyph" aria-hidden="true">✦</span>
        <span id="nm-credits-text">${loading ? '<span class="nm-credits-skeleton" aria-hidden="true"></span>' : creditsRemaining()}</span>
      </button>
      ${buildCreditsPopover()}
    </div>`;
}

function buildNavbar(view) {
  return `
    <nav class="nm-navbar" role="navigation" aria-label="Site">
      <a class="nm-logo" id="nm-logo" href="/" data-view="discovery" aria-label="${SITE_NAME} home">
        ${logoSvg(24)}
        <span class="nm-serif">Yieno</span>
      </a>

      ${buildNavbarLinks(view)}

      <div class="nm-nav-right">
        ${buildLangSelect()}
        ${buildStarsPill()}
        <span class="nm-auth-slot" id="nm-auth-slot">${buildAuthSlot()}</span>
        <button class="nm-hamburger" id="nm-hamburger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nm-mobile-drawer">
          <span></span><span></span><span></span>
        </button>
      </div>
    </nav>
    <div class="nm-drawer-backdrop" id="nm-drawer-backdrop" aria-hidden="true"></div>
    ${buildMobileDrawer(view)}`;
}

function dispatch(view) {
  document.dispatchEvent(new CustomEvent('nav:navigate', { detail: view }));
}

// heroMode (homepage) + scroll position decide the surface class #header-root gets:
// transparent over the hero, blurred glass once the page has moved.
function updateHeaderSurface() {
  if (!headerEl) return;
  const atTop = window.scrollY <= 40;
  headerEl.classList.toggle('nm-header-transparent', heroMode && atTop);
  headerEl.classList.toggle('nm-header-blur', !(heroMode && atTop));
}

/**
 * Tells the header whether the current route has a hero backdrop behind it —
 * called by app.js's router on every navigation.
 * @param {boolean} isHero
 */
export function setHeaderHeroMode(isHero) {
  heroMode = Boolean(isHero);
  updateHeaderSurface();
}

/** Re-marks the active link when the route changes (called from setActiveNav in app.js). */
export function setHeaderActiveView(view) {
  activeView = view;
  if (!headerEl) return;
  headerEl.querySelectorAll('.nm-navbar-link, .nm-mobile-link[data-view]').forEach((a) => {
    const link = NAV_LINKS.find(l => l.view === a.dataset.view);
    const on = link ? isActive(link, view) : a.dataset.view === view;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

function bindAuthSlot(container) {
  container.querySelector('#nm-login-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('auth:open'));
  });
  container.querySelector('#nm-start-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('auth:open'));
  });
  container.querySelector('#nm-avatar')?.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    dispatch('settings');
  });
}

function bindEvents(container) {
  // Logo + every link: plain left-click is the SPA transition, modified clicks open natively.
  container.querySelectorAll('.nm-logo, .nm-navbar-link').forEach(a => {
    a.addEventListener('click', (e) => {
      if (!a.dataset.view) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      dispatch(a.dataset.view);
    });
  });

  // Hamburger + mobile drawer
  const hamburger = container.querySelector('#nm-hamburger');
  const drawer = container.querySelector('#nm-mobile-drawer');
  const backdrop = container.querySelector('#nm-drawer-backdrop');
  let releaseScroll = null;

  function closeDrawer() {
    if (!drawer?.classList.contains('open')) return;
    hamburger?.classList.remove('open');
    drawer?.classList.remove('open');
    backdrop?.classList.remove('open');
    hamburger?.setAttribute('aria-expanded', 'false');
    hamburger?.setAttribute('aria-label', 'Open menu');
    drawer?.setAttribute('aria-hidden', 'true');
    releaseScroll?.();
    releaseScroll = null;
    hamburger?.focus({ preventScroll: true });
  }

  function openDrawer() {
    refreshCredits();
    releaseScroll = lockPageScroll();
    drawer?.classList.add('open');
    hamburger?.classList.add('open');
    backdrop?.classList.add('open');
    hamburger?.setAttribute('aria-expanded', 'true');
    hamburger?.setAttribute('aria-label', 'Close menu');
    drawer?.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => drawer?.querySelector('.nm-mobile-link')?.focus({ preventScroll: true }));
  }

  hamburger?.addEventListener('click', () => {
    if (drawer?.classList.contains('open')) closeDrawer();
    else openDrawer();
  });
  backdrop?.addEventListener('click', closeDrawer);

  drawer?.querySelectorAll('.nm-mobile-link').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      dispatch(a.dataset.view);
      closeDrawer();
    });
  });

  container.querySelector('#nm-drawer-upgrade')?.addEventListener('click', () => {
    dispatch('pricing');
    closeDrawer();
  });

  document.addEventListener('keydown', e => {
    if (!drawer?.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
    if (e.key !== 'Tab') return;
    const focusable = [...drawer.querySelectorAll('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.getClientRects().length && !el.hasAttribute('hidden'));
    if (!focusable.length) { e.preventDefault(); drawer.focus(); return; }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === hamburger)) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  document.addEventListener('nav:navigate', () => closeDrawer());
  window.addEventListener('popstate', closeDrawer);

  // The drawer/hamburger are hidden by CSS above 820px; reset the open state + scroll lock.
  window.addEventListener('resize', () => {
    if (window.innerWidth > 820 && drawer?.classList.contains('open')) closeDrawer();
  });

  // Stars pill → cost list popover
  const creditsPill = container.querySelector('#nm-credits-pill');
  const creditsPopover = container.querySelector('#nm-credits-popover');
  creditsPill?.addEventListener('click', e => {
    e.stopPropagation();
    const opening = !creditsPopover?.classList.contains('open');
    creditsPopover?.classList.toggle('open', opening);
    creditsPill.setAttribute('aria-expanded', String(opening));
  });
  creditsPopover?.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-view]');
    if (!link) return;
    e.preventDefault();
    creditsPopover.classList.remove('open');
    creditsPill?.setAttribute('aria-expanded', 'false');
    dispatch(link.dataset.view);
  });
  document.addEventListener('click', e => {
    if (!creditsPopover?.classList.contains('open')) return;
    if (creditsPopover.contains(e.target) || creditsPill?.contains(e.target)) return;
    creditsPopover.classList.remove('open');
    creditsPill?.setAttribute('aria-expanded', 'false');
  }, { capture: true });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && creditsPopover?.classList.contains('open')) {
      creditsPopover.classList.remove('open');
      creditsPill?.setAttribute('aria-expanded', 'false');
      creditsPill?.focus();
    }
  });

  bindAuthSlot(container);
}

/**
 * Mount the top navbar into the given container element.
 * @param {HTMLElement} container
 */
export function mountHeader(container) {
  headerEl = container;
  container.innerHTML = buildNavbar(activeView);
  bindEvents(container);
  mountLangSelect(container);
  refreshCredits();
  loadFreeDaily().then(() => { if (!currentUser) refreshCredits(); });
  updateHeaderSurface(); // re-apply current hero/scroll surface after a rebuild (e.g. lang change)

  // Re-render just the sign-in/avatar slot whenever auth state changes, rather
  // than the whole navbar (keeps listeners and scroll state intact).
  onAuthChange(user => {
    const signInStateChanged = Boolean(currentUser) !== Boolean(user);
    currentUser = user;
    if (signInStateChanged) refreshCredits(); // anonymous fallback <-> real balance
    const slot = container.querySelector('#nm-auth-slot');
    if (!slot) return;
    slot.innerHTML = buildAuthSlot();
    bindAuthSlot(slot);
  });

  // Re-sync the balance on custom updates or tab visibility changes
  document.addEventListener('credits:updated', () => refreshCredits());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshCredits();
  });

  window.addEventListener('scroll', updateHeaderSurface, { passive: true });
}

/**
 * Re-fetches the real balance from the server and patches the navbar + drawer
 * in place. Call this on mount and again after any generation completes, fails,
 * or is refunded — the pill must never show a stale number.
 */
export async function refreshCredits() {
  if (!currentUser) {
    // No anonymous balance exists (api/billing.js has no anonymous path). Show the
    // honest daily allowance instead of calling an endpoint that would 401.
    account = fallbackAccount();
  } else {
    try {
      const res = await getMyCredits();
      const credits = typeof res?.credits === 'number' ? res.credits : (account.credits ?? getFreeDailyStars());
      const max = typeof res?.max === 'number' ? res.max : Math.max(credits, getFreeDailyStars());
      const plan = res?.plan || 'free';
      account = { credits, max, plan, rates: FALLBACK_RATES };
    } catch (err) {
      if (account.credits === null) {
        account = fallbackAccount();
      }
    }
  }
  if (!headerEl) return;

  const textEl = headerEl.querySelector('#nm-credits-text');
  if (textEl) {
    textEl.innerHTML = '<span id="nm-credits-num"></span>';
    const num = textEl.querySelector('#nm-credits-num');
    num.dataset.nmCount = String(headerEl.dataset.lastStars ?? creditsRemaining());
    num.textContent = Number(num.dataset.nmCount).toLocaleString('en-IN');
    countTo(num, creditsRemaining());
    headerEl.dataset.lastStars = String(creditsRemaining());
    headerEl.querySelector('#nm-credits-pill')?.setAttribute('aria-label', `${creditsRemaining()} stars left. Get more stars`);
  }

  const popover = headerEl.querySelector('#nm-credits-popover');
  if (popover) popover.innerHTML = buildCreditsPopoverInner();

  const pct = Math.min(100, Math.round((creditsRemaining() / Math.max(1, account.max)) * 100));
  const drawerFill = headerEl.querySelector('.nm-drawer-credits-fill');
  if (drawerFill) drawerFill.style.width = `${pct}%`;
  const drawerText = headerEl.querySelector('.nm-drawer-credits-text');
  if (drawerText) drawerText.innerHTML = `<span class="nm-star-glyph">✦</span> ${creditsRemaining()} stars left`;
}

export function getAccount() {
  return account;
}
