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
// js/components/AuthPortal.js — real Supabase Auth (Google OAuth + email).
// No phone/OTP tab here — Supabase's SMS provider requires a paid third-party
// (Twilio etc.), which contradicts the zero-budget stack this app runs on.
import { animate, stagger } from '../motion.js';
import { t, setLang, getLang } from '../services/i18n.js';
import { signInWithGoogle, signInWithEmail, signUpWithEmail } from '../services/supabaseClient.js';
import { lockPageScroll } from '../services/pageScrollLock.js';

const LANGUAGES = [
  { code: 'en', label: 'English'  },
  { code: 'hi', label: 'हिंदी'     },
  { code: 'es', label: 'Español'  },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch'  },
  { code: 'ja', label: '日本語'    },
];

let currentTab = 'google';
let emailMode = 'signin'; // 'signin' | 'signup'
let busy = false;
let authOpener = null;
let releaseAuthScroll = null;

function buildOrbs() {
  const positions = [
    { w: 320, h: 320, top: '-80px', left: '-80px', delay: '0s' },
    { w: 240, h: 240, top: '40%',   right: '-60px', delay: '4s' },
    { w: 180, h: 180, bottom: '-40px', left: '30%', delay: '8s' },
  ];
  return positions.map(p => {
    const style = Object.entries(p)
      .filter(([k]) => !['w','h','delay'].includes(k))
      .map(([k,v]) => `${k}:${v}`)
      .join(';');
    return `<div class="orb" style="width:${p.w}px;height:${p.h}px;${style};animation-delay:${p.delay}"></div>`;
  }).join('');
}

function buildLangDropdown() {
  const activeLang = getLang();
  const opts = LANGUAGES.map(l => `
    <div class="lang-option${l.code === activeLang ? ' selected' : ''}" data-lang="${l.code}">
      <span>${l.code.toUpperCase()}</span> ${l.label}
    </div>`).join('');
  return `
    <div class="lang-select-wrap" id="lang-wrap">
      <button class="lang-btn" id="lang-btn" type="button">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        <span id="lang-label">${activeLang.toUpperCase()}</span>
      </button>
      <div class="lang-dropdown" id="lang-dropdown">${opts}</div>
    </div>`;
}

function buildGoogleTab() {
  return `
    <div class="auth-form">
      <button class="btn-google" id="btn-google" type="button" ${busy ? 'disabled' : ''}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
        ${t('auth.google')}
      </button>
      <div class="auth-divider">${t('auth.or')}</div>
      <button class="btn btn-outline btn-full" id="btn-switch-email" type="button" style="font-size:13px">
        ${t('auth.switch.email')}
      </button>
    </div>`;
}

function buildEmailTab() {
  const isSignup = emailMode === 'signup';
  return `
    <div class="auth-form">
      <div id="auth-error" class="auth-error" hidden></div>
      <div class="field">
        <label class="field-label">${t('auth.email.label')}</label>
        <input class="input" type="email" id="email-input" placeholder="you@example.com" autocomplete="email" />
      </div>
      <div class="field">
        <label class="field-label">${t('auth.pass.label')}</label>
        <input class="input" type="password" id="pass-input" placeholder="••••••••" autocomplete="${isSignup ? 'new-password' : 'current-password'}" />
      </div>
      <button class="btn btn-primary btn-full btn-lg" id="btn-email-submit" type="button" ${busy ? 'disabled' : ''}>
        ${isSignup ? t('auth.signup') : t('auth.signin')}
      </button>
      <div class="auth-divider">${isSignup ? t('auth.haveAccount') : t('auth.noAccount')}</div>
      <button class="btn btn-outline btn-full" id="btn-toggle-mode" type="button">
        ${isSignup ? t('auth.signin') : t('auth.signup')}
      </button>
    </div>`;
}

function tabContent() {
  switch (currentTab) {
    case 'email':  return buildEmailTab();
    case 'google':
    default:       return buildGoogleTab();
  }
}

function buildCard() {
  return `
    <button type="button" id="auth-close-btn" aria-label="Close" style="position:absolute;top:12px;right:12px;width:44px;height:44px;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:999px;background:transparent;border:none;color:var(--text-muted);cursor:pointer;z-index:2">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <div class="auth-orbs">${buildOrbs()}</div>
    ${buildLangDropdown()}
    <div class="auth-header">
      <span class="auth-glyph" aria-hidden="true">✦</span>
      <p class="auth-title">${t('auth.welcome')}</p>
      <p class="auth-sub">${t('auth.subtitle')}</p>
    </div>
    <div class="auth-tabs" style="margin-bottom:24px">
      <button class="auth-tab-btn${currentTab==='google'?' active':''}" data-tab="google">${t('auth.tab.google')}</button>
      <button class="auth-tab-btn${currentTab==='email'  ?' active':''}" data-tab="email">${t('auth.tab.email')}</button>
    </div>
    <div id="tab-content">${tabContent()}</div>`;
}

function renderTabContent(card) {
  const tc = card.querySelector('#tab-content');
  tc.style.opacity = '0';
  tc.style.transform = 'translateY(6px)';
  tc.innerHTML = tabContent();
  requestAnimationFrame(() => {
    tc.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    tc.style.opacity = '1';
    tc.style.transform = 'translateY(0)';
  });
  bindTabEvents(card);
  if (typeof window.lucide !== 'undefined') {
    window.lucide.createIcons({ nodes: [tc] });
  }
}

function showError(card, message) {
  const el = card.querySelector('#auth-error');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

function setBusy(card, value) {
  busy = value;
  card.querySelector('#btn-google')?.toggleAttribute('disabled', busy);
  card.querySelector('#btn-email-submit')?.toggleAttribute('disabled', busy);
  const submitBtn = card.querySelector('#btn-email-submit');
  if (submitBtn) submitBtn.textContent = busy ? t('auth.working') : (emailMode === 'signup' ? t('auth.signup') : t('auth.signin'));
}

function bindTabEvents(card) {
  // Tab switcher
  card.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      card.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderTabContent(card);
    });
  });

  // Google OAuth — full-page redirect, Supabase brings the session back
  // via the URL on return (detectSessionInUrl: true in supabaseClient.js).
  card.querySelector('#btn-google')?.addEventListener('click', async () => {
    setBusy(card, true);
    try {
      await signInWithGoogle();
      // Browser is navigating away now — nothing else to do here.
    } catch (err) {
      showError(card, err.message || 'Could not start Google sign-in.');
      setBusy(card, false);
    }
  });

  // Switch to email tab from the Google tab's "or" divider
  card.querySelector('#btn-switch-email')?.addEventListener('click', () => {
    currentTab = 'email';
    card.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === 'email'));
    renderTabContent(card);
  });

  // Email sign-in / sign-up
  card.querySelector('#btn-email-submit')?.addEventListener('click', async () => {
    const email = card.querySelector('#email-input')?.value?.trim();
    const pass  = card.querySelector('#pass-input')?.value;
    if (!email || !email.includes('@')) return shakeCard(card, () => showError(card, t('auth.err.email')));
    if (!pass || pass.length < 6) return shakeCard(card, () => showError(card, t('auth.err.pass')));

    setBusy(card, true);
    try {
      if (emailMode === 'signup') {
        const { alreadyRegistered } = await signUpWithEmail(email, pass);
        if (alreadyRegistered) {
          // Switch them to sign-in mode with their email carried over —
          // otherwise this reads as "Create Account did nothing."
          emailMode = 'signin';
          setBusy(card, false);
          renderTabContent(card);
          const emailInput = card.querySelector('#email-input');
          if (emailInput) emailInput.value = email;
          showError(card, t('auth.alreadyRegistered'));
        } else {
          // Supabase's default project settings require confirming via
          // email before a session exists — surface that rather than
          // pretending sign-in succeeded when it didn't.
          showError(card, t('auth.confirmEmailSent'));
          setBusy(card, false);
        }
      } else {
        await signInWithEmail(email, pass);
        closePortal(); // onAuthChange elsewhere picks up the new session
      }
    } catch (err) {
      showError(card, err.message || 'Something went wrong.');
      setBusy(card, false);
    }
  });

  // Toggle sign-in <-> sign-up
  card.querySelector('#btn-toggle-mode')?.addEventListener('click', () => {
    emailMode = emailMode === 'signup' ? 'signin' : 'signup';
    renderTabContent(card);
  });

  // Language dropdown
  const langBtn  = card.querySelector('#lang-btn');
  const langDrop = card.querySelector('#lang-dropdown');
  if (langBtn && langDrop) {
    langBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      langDrop.classList.toggle('open');
    });
    langDrop.querySelectorAll('.lang-option').forEach(opt => {
      opt.addEventListener('click', () => {
        const code = opt.dataset.lang;
        setLang(code);
        card.querySelector('#lang-label').textContent = code.toUpperCase();
        langDrop.querySelectorAll('.lang-option').forEach(o => o.classList.toggle('selected', o === opt));
        langDrop.classList.remove('open');
        card.querySelector('.auth-title').textContent = t('auth.welcome');
        card.querySelector('.auth-sub').textContent   = t('auth.subtitle');
        renderTabContent(card);
      });
    });
    document.addEventListener('click', () => langDrop?.classList.remove('open'), { once: false });
  }
}

function shakeCard(card, then) {
  card.style.animation = 'none';
  card.offsetHeight; // reflow
  card.style.animation = 'shake 0.4s ease';
  card.addEventListener('animationend', () => { card.style.animation = ''; }, { once: true });
  if (!document.getElementById('shake-kf')) {
    const s = document.createElement('style');
    s.id = 'shake-kf';
    s.textContent = '@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-7px)}40%,80%{transform:translateX(7px)}}';
    document.head.appendChild(s);
  }
  then?.();
}

// Dismiss without signing in — browsing stays available, only generating
// requires a session (enforced where generation is triggered, not here).
function closePortal() {
  const portal = document.getElementById('auth-portal-root');
  const card   = portal?.querySelector('.auth-card');
  if (!portal) return;

  const finish = () => {
    portal.style.display = 'none';
    portal.innerHTML = '';
    releaseAuthScroll?.();
    releaseAuthScroll = null;
    if (authOpener?.isConnected) authOpener.focus({ preventScroll: true });
    authOpener = null;
  };
  if (!card) return finish();

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
  animate(card, { opacity: [1, 0], scale: [1, 0.98], y: [0, 4] }, { duration: 0.2, easing: 'ease-out' })
    .then(() => animate(portal, { opacity: [1, 0] }, { duration: 0.2 }).then(finish));
}

/**
 * Mount the auth portal into the given container.
 * Real sign-in state changes are observed elsewhere via onAuthChange
 * (js/services/supabaseClient.js) — this modal just closes itself on
 * success rather than dispatching a fake success event.
 */
export function mountAuthPortal(container) {
  // Defensive: if 'auth:open' ever fires while a portal is already mounted
  // (double-dispatch, a stale listener, anything), append-without-clearing
  // would stack a second full-screen overlay + card on top of the first —
  // same fixed position, so every piece of text in the modal doubles up
  // and visually corrupts. Always start from empty.
  container.innerHTML = '';
  authOpener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  releaseAuthScroll?.();
  releaseAuthScroll = lockPageScroll();

  currentTab = 'google';
  emailMode = 'signin';
  busy = false;

  const root = document.createElement('div');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'auth-dialog-title');
  root.setAttribute('tabindex', '-1');
  root.style.cssText = 'position:fixed;inset:0;z-index:var(--z-modal);background:rgba(8,9,12,0.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;overflow:auto;padding:calc(16px + env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px))';
  root.addEventListener('click', (e) => { if (e.target === root) closePortal(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closePortal(); return; }
    if (e.key !== 'Tab') return;
    const focusable = [...root.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.getClientRects().length && !el.hasAttribute('hidden'));
    if (!focusable.length) { e.preventDefault(); root.focus(); return; }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  container.appendChild(root);

  const card = document.createElement('div');
  card.className = 'auth-card';
  card.style.position = 'relative';
  card.style.opacity = '0';
  card.style.transform = 'scale(0.9) translateY(12px)';
  card.innerHTML = buildCard();
  card.querySelector('.auth-title')?.setAttribute('id', 'auth-dialog-title');
  root.appendChild(card);

  card.querySelector('#auth-close-btn')?.addEventListener('click', () => closePortal());

  requestAnimationFrame(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.style.transition = reduceMotion ? 'none' : 'opacity 0.2s cubic-bezier(.2,.7,.2,1), transform 0.2s cubic-bezier(.2,.7,.2,1)';
    card.style.opacity = '1';
    card.style.transform = 'scale(1) translateY(0)';
    card.querySelector('#auth-close-btn')?.focus({ preventScroll: true });
  });

  bindTabEvents(card);
  if (typeof window.lucide !== 'undefined') window.lucide.createIcons({ nodes: [card] });

  const orbs = card.querySelectorAll('.orb');
  orbs.forEach((orb, i) => {
    orb.style.animationDelay = `${i * 4}s`;
  });
}

document.addEventListener('nav:navigate', closePortal);
window.addEventListener('popstate', closePortal);
