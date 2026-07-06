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
// js/components/AuthPortal.js
import { animate, stagger } from '../motion.js';
import { t, setLang, getLang } from '../services/i18n.js';

const LANGUAGES = [
  { code: 'en', label: 'English',  flag: '🇺🇸' },
  { code: 'hi', label: 'हिंदी',     flag: '🇮🇳' },
  { code: 'es', label: 'Español',  flag: '🇪🇸' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'Deutsch',  flag: '🇩🇪' },
  { code: 'ja', label: '日本語',    flag: '🇯🇵' },
];

const COUNTRY_CODES = [
  { code: '+1',  flag: '🇺🇸' },
  { code: '+44', flag: '🇬🇧' },
  { code: '+91', flag: '🇮🇳' },
  { code: '+81', flag: '🇯🇵' },
  { code: '+49', flag: '🇩🇪' },
  { code: '+33', flag: '🇫🇷' },
  { code: '+86', flag: '🇨🇳' },
  { code: '+55', flag: '🇧🇷' },
];

let currentTab = 'google';
let otpSent = false;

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
      <span>${l.flag}</span> ${l.label}
    </div>`).join('');
  return `
    <div class="lang-select-wrap" id="lang-wrap">
      <button class="lang-btn" id="lang-btn" type="button">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
        <span id="lang-label">${LANGUAGES.find(l => l.code === activeLang)?.flag ?? '🌐'}</span>
      </button>
      <div class="lang-dropdown" id="lang-dropdown">${opts}</div>
    </div>`;
}

function buildGoogleTab() {
  return `
    <div class="auth-form">
      <button class="btn-google" id="btn-google" type="button">
        <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
        ${t('auth.google')}
      </button>
      <div class="auth-divider">${t('auth.or')}</div>
      <button class="btn btn-outline btn-full" id="btn-switch-email" type="button" style="font-size:13px">
        ${t('auth.switch.email')}
      </button>
    </div>`;
}

function buildMobileTab() {
  if (otpSent) {
    return `
      <div class="auth-form">
        <p style="font-size:13px;color:var(--text-muted);text-align:center">
          ${t('auth.otp.hint')}
        </p>
        <div class="otp-inputs">
          ${Array.from({length:6}, (_,i) => `<input class="otp-digit" maxlength="1" inputmode="numeric" pattern="[0-9]" id="otp-${i}" autocomplete="one-time-code" />`).join('')}
        </div>
        <button class="btn btn-primary btn-full btn-lg" id="btn-verify-otp" type="button">${t('auth.otp.verify')}</button>
        <button class="btn btn-ghost btn-full" id="btn-resend-otp" type="button" style="font-size:12px">${t('auth.otp.resend')}</button>
      </div>`;
  }
  const ccOpts = COUNTRY_CODES.map(c => `<option value="${c.code}">${c.flag} ${c.code}</option>`).join('');
  return `
    <div class="auth-form">
      <div class="field">
        <label class="field-label">${t('auth.phone.label')}</label>
        <div class="phone-row">
          <select class="country-select" id="country-code">${ccOpts}</select>
          <input class="input" type="tel" id="phone-input" placeholder="9876543210" inputmode="numeric" autocomplete="tel" />
        </div>
      </div>
      <button class="btn btn-primary btn-full btn-lg" id="btn-request-otp" type="button">${t('auth.otp.request')}</button>
    </div>`;
}

function buildEmailTab() {
  return `
    <div class="auth-form">
      <div class="field">
        <label class="field-label">${t('auth.email.label')}</label>
        <input class="input" type="email" id="email-input" placeholder="you@example.com" autocomplete="email" />
      </div>
      <div class="field">
        <label class="field-label">${t('auth.pass.label')}</label>
        <input class="input" type="password" id="pass-input" placeholder="••••••••" autocomplete="current-password" />
      </div>
      <button class="btn btn-primary btn-full btn-lg" id="btn-signin-email" type="button">${t('auth.signin')}</button>
      <div class="auth-divider">${t('auth.noAccount')}</div>
      <button class="btn btn-outline btn-full" id="btn-signup" type="button">${t('auth.signup')}</button>
    </div>`;
}

function tabContent() {
  switch (currentTab) {
    case 'google': return buildGoogleTab();
    case 'mobile': return buildMobileTab();
    case 'email':  return buildEmailTab();
    default:       return buildGoogleTab();
  }
}

function buildCard() {
  return `
    <button type="button" id="auth-close-btn" aria-label="Close" style="position:absolute;top:14px;right:14px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:999px;background:transparent;border:none;color:var(--text-muted);cursor:pointer;z-index:2">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
    <div class="auth-orbs">${buildOrbs()}</div>
    ${buildLangDropdown()}
    <div class="auth-header">
      <div class="auth-logo">
        <div class="logo-icon" style="width:32px;height:32px;font-size:16px;border-radius:8px">N</div>
        <span style="font-size:18px;font-weight:800;letter-spacing:-0.4px">NovaMorph</span>
      </div>
      <p class="auth-title">${t('auth.welcome')}</p>
      <p class="auth-sub">${t('auth.subtitle')}</p>
    </div>
    <div class="auth-tabs" style="margin-bottom:24px">
      <button class="auth-tab-btn${currentTab==='google'?' active':''}" data-tab="google">${t('auth.tab.google')}</button>
      <button class="auth-tab-btn${currentTab==='mobile'?' active':''}" data-tab="mobile">${t('auth.tab.mobile')}</button>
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

function bindTabEvents(card) {
  // Tab switcher
  card.querySelectorAll('.auth-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      otpSent = false;
      card.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderTabContent(card);
    });
  });

  // Google
  const btnGoogle = card.querySelector('#btn-google');
  if (btnGoogle) {
    btnGoogle.addEventListener('click', () => simulateAuth());
  }

  // Switch to email
  const btnSwitchEmail = card.querySelector('#btn-switch-email');
  if (btnSwitchEmail) {
    btnSwitchEmail.addEventListener('click', () => {
      currentTab = 'email';
      card.querySelectorAll('.auth-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === 'email'));
      renderTabContent(card);
    });
  }

  // Request OTP
  const btnOtp = card.querySelector('#btn-request-otp');
  if (btnOtp) {
    btnOtp.addEventListener('click', () => {
      const phone = card.querySelector('#phone-input')?.value?.trim();
      if (!phone || phone.length < 6) {
        shakeCard(card);
        return;
      }
      otpSent = true;
      renderTabContent(card);
      setTimeout(() => focusOtp(card), 80);
    });
  }

  // OTP digit auto-advance
  card.querySelectorAll('.otp-digit').forEach((input, idx, all) => {
    input.addEventListener('input', () => {
      if (input.value && idx < all.length - 1) all[idx + 1].focus();
      if (checkOtpFull(all)) simulateAuth();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value && idx > 0) all[idx - 1].focus();
    });
    input.addEventListener('paste', (e) => {
      e.preventDefault();
      const paste = e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);
      [...paste].forEach((ch, i) => { if (all[i]) all[i].value = ch; });
      if (paste.length === 6) simulateAuth();
      else if (all[paste.length]) all[paste.length].focus();
    });
  });

  // Verify OTP button
  const btnVerify = card.querySelector('#btn-verify-otp');
  if (btnVerify) {
    btnVerify.addEventListener('click', () => {
      const all = card.querySelectorAll('.otp-digit');
      if (checkOtpFull(all)) simulateAuth();
      else shakeCard(card);
    });
  }

  // Resend OTP
  const btnResend = card.querySelector('#btn-resend-otp');
  if (btnResend) {
    btnResend.addEventListener('click', () => {
      otpSent = false;
      renderTabContent(card);
    });
  }

  // Email sign-in
  const btnSignin = card.querySelector('#btn-signin-email');
  if (btnSignin) {
    btnSignin.addEventListener('click', () => {
      const email = card.querySelector('#email-input')?.value?.trim();
      const pass  = card.querySelector('#pass-input')?.value;
      if (!email || !email.includes('@') || !pass || pass.length < 4) {
        shakeCard(card);
        return;
      }
      simulateAuth();
    });
  }

  // Create account (simulate same as sign-in)
  const btnSignup = card.querySelector('#btn-signup');
  if (btnSignup) {
    btnSignup.addEventListener('click', () => simulateAuth());
  }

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
        const lang = LANGUAGES.find(l => l.code === code);
        card.querySelector('#lang-label').textContent = lang?.flag ?? '🌐';
        langDrop.querySelectorAll('.lang-option').forEach(o => o.classList.toggle('selected', o === opt));
        langDrop.classList.remove('open');
        // Re-render the card text with new language
        card.querySelector('.auth-title').textContent = t('auth.welcome');
        card.querySelector('.auth-sub').textContent   = t('auth.subtitle');
        renderTabContent(card);
      });
    });
    document.addEventListener('click', () => langDrop?.classList.remove('open'), { once: false });
  }
}

function focusOtp(card) {
  card.querySelector('.otp-digit')?.focus();
}

function checkOtpFull(inputs) {
  return [...inputs].every(i => i.value.length === 1);
}

function shakeCard(card) {
  card.style.animation = 'none';
  card.offsetHeight; // reflow
  card.style.animation = 'shake 0.4s ease';
  card.addEventListener('animationend', () => { card.style.animation = ''; }, { once: true });
  // Add keyframe if not present
  if (!document.getElementById('shake-kf')) {
    const s = document.createElement('style');
    s.id = 'shake-kf';
    s.textContent = '@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-7px)}40%,80%{transform:translateX(7px)}}';
    document.head.appendChild(s);
  }
}

function simulateAuth() {
  const portal = document.getElementById('auth-portal-root');
  const card   = portal?.querySelector('.auth-card');
  if (!card) return;

  // Animate card out
  animate(card, { opacity: [1, 0], scale: [1, 0.96], y: [0, -8] }, { duration: 0.35, easing: 'ease-in' })
    .then(() => {
      animate(portal, { opacity: [1, 0] }, { duration: 0.25 }).then(() => {
        portal.style.display = 'none';
        portal.innerHTML = '';
        document.dispatchEvent(new CustomEvent('auth:success'));
      });
    });
}

// Dismiss without signing in — the site is browsable without an account,
// so closing this is just "not now", not a failure state.
function closePortal() {
  const portal = document.getElementById('auth-portal-root');
  const card   = portal?.querySelector('.auth-card');
  if (!portal) return;

  const finish = () => {
    portal.style.display = 'none';
    portal.innerHTML = '';
  };
  if (!card) return finish();

  animate(card, { opacity: [1, 0], scale: [1, 0.96], y: [0, 8] }, { duration: 0.25, easing: 'ease-in' })
    .then(() => animate(portal, { opacity: [1, 0] }, { duration: 0.2 }).then(finish));
}

/**
 * Mount the auth portal into the given container.
 * Dispatches 'auth:success' on document when sign-in succeeds.
 */
export function mountAuthPortal(container) {
  // Wrapper — translucent backdrop, not opaque, since this is now an
  // optional/dismissible modal rather than a mandatory gate.
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;z-index:400;background:rgba(8,9,12,0.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center';
  root.addEventListener('click', (e) => { if (e.target === root) closePortal(); });
  container.appendChild(root);

  // Card
  const card = document.createElement('div');
  card.className = 'auth-card';
  card.style.position = 'relative';
  card.style.opacity = '0';
  card.style.transform = 'scale(0.9) translateY(12px)';
  card.innerHTML = buildCard();
  root.appendChild(card);

  card.querySelector('#auth-close-btn')?.addEventListener('click', () => closePortal());

  // Entrance animation
  requestAnimationFrame(() => {
    card.style.transition = 'opacity 0.45s cubic-bezier(0.4,0,0.2,1), transform 0.45s cubic-bezier(0.34,1.56,0.64,1)';
    card.style.opacity = '1';
    card.style.transform = 'scale(1) translateY(0)';
  });

  bindTabEvents(card);
  if (typeof window.lucide !== 'undefined') window.lucide.createIcons({ nodes: [card] });

  // Animate orbs
  const orbs = card.querySelectorAll('.orb');
  orbs.forEach((orb, i) => {
    orb.style.animationDelay = `${i * 4}s`;
  });
}

