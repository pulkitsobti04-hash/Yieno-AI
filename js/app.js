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

// js/app.js — Yieno AI Application Root v3.0
import { animate } from './motion.js';
import { mountAuthPortal }              from './components/AuthPortal.js';
import { mountHeader, setHeaderHeroMode } from './components/HeaderPanel.js';
import { mountSidebar, setActiveNav }   from './components/NavigationSidebar.js';
import { mountHome, unmountHome } from './components/YienoHome.js';
import { initYienoFx } from './services/yienoFx.js';
import { installStarify } from './services/starifyApi.js';
import { mountIdeas } from './components/YienoIdeas.js';
import { mountStudioHubV2, mountPicturesHub, mountVideoHub, mountSoundHub, unmountHubs } from './components/YienoHubs.js';
import { loadFreeDaily } from './services/copy.js';
import { mountStudioHub, mountStudioSection } from './components/StudioSection.js';
import { mountImageStudio }             from './components/ImageStudio.js';
import { mountSoundStudio }             from './components/SoundStudio.js';
import { mountLiveSoundToolPage }       from './components/LiveSoundToolPage.js';
import { mountGatedToolPage }           from './components/GatedToolPage.js';
import { mountLiveImageToolPage }       from './components/LiveImageToolPage.js';
import { mountVideoToolStudio }          from './components/VideoToolStudio.js';
import { mountVideoStudio, mountImageToVideoStudio, mountSmartShotStudio } from './components/VideoStudio.js';
import { mountTemplates }               from './components/TemplateLibrary.js';
import { mountChat }                    from './components/ChatPanel.js';
import { t }                            from './services/i18n.js';
import { applyLiquidGlass }             from './services/liquidGlass.js';
import { showToast, initToastListener } from './services/toastManager.js';
import { icon }                         from './services/icons.js';
import { getCurrentUser, signOut }      from './services/supabaseClient.js';
import { initMobileCta, setMobileCtaView } from './services/mobileCta.js';
import { getBillingHistory, getMyCredits, CREDIT_PACKS, buyCreditPack } from './services/payments.js';
import { loadVideoPricing, videoCreditsFromLabel } from './services/videoPricing.js';
import { showOutOfCreditsModal }        from './services/creditsModal.js';
import { getMyGenerations, deleteGeneration } from './services/generations.js';
import { ROUTE_MAP, VIEW_REDIRECTS, viewToPath, pathToView, canonicalUrl } from './services/routes.js';

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
import { toolByView } from './services/toolsConfig.js';
import { FREE_TIER_CTA } from './services/copy.js';
import { cloudDivider, initCloudDividers } from './components/CloudTransitions.js';
import {
  buildPricingPage, buildSettingsPage, buildLibraryPage as buildLibraryPageD, buildNotFoundPage, buildStubPage,
  buildAboutPage, buildContactPage, buildHelpPage, buildStatusPage, buildDocsPage, buildFooter,
  bindPricingExtras, bindSettingsExtras, bindJournalExtras, bindHelpPage,
  bindAboutPage as bindAboutPageD, bindContactForm as bindContactFormD,
} from './components/YienoPages.js';


// ---------------------------------------------------------------- Pricing Page
//
// One source of truth: api/_lib/pricing.js (server) / js/services/payments.js
// (client mirror). Yieno AI is NOT a subscription: the only thing for sale is one-time INR credit
// packs via Razorpay, the same packs and flow as the out-of-credits modal (creditsModal.js).
// Purchased credits are added to the balance and never expire; every account is topped up to 10
// free credits a day (deduct_credits in supabase/schema.sql).

function buildPricingPageLegacy(account = {}) {
  loadVideoPricing().catch(() => {}); // fills the video price label below once the table arrives
  const plan = account.plan || 'free';

  const FAQS = [
    {
      q: 'Do my stars expire?',
      a: 'No. Star packs are one-time purchases, not subscriptions. What you buy is added to your balance and stays there until you use it.',
    },
    {
      q: 'How do the free daily stars work?',
      a: 'Every signed-in account is topped up to 10 stars at midnight UTC. Free stars do not pile up from day to day, and they are not added on top of stars you have bought: if your balance is already above 10, nothing is added.',
    },
    {
      q: 'What can I generate with my stars?',
      a: 'Pictures start at 3 stars and depend on the model and size you pick (a 2K picture on Nano Banana 2 is 6 stars; 4K costs more). Background swap, edit, expand and face swap cost 4 stars on the standard model; upscale costs 8. Video and songs depend on the model, length and sound you pick. The exact price is always on the Generate button before you spend anything.',
    },
    {
      q: 'What happens if a generation fails?',
      a: 'The stars for that generation are returned to your balance automatically.',
    },
  ];

  // Mirrors CREDIT_PACKS (payments.js); the price actually charged always comes from the server.
  const PLAN_TIERS = CREDIT_PACKS.map((pack) => ({
    ...pack,
    creditsFormatted: pack.credits.toLocaleString('en-IN'),
    features: [
      `${pack.credits.toLocaleString('en-IN')} stars, added instantly`,
      'Stars never expire',
      'Images, edits, upscaling and video',
      'Commercial use of what you create',
    ],
  }));

  const balanceHtml = account.credits !== undefined ? `
    <div class="pricing-balance-pill">
      <span class="balance-dot"></span>
      <span>Current Balance: <strong>${account.credits} Stars</strong></span>
    </div>` : '';

  return `
    <div class="pricing-wrap view-enter">
      <header class="pricing-hero">
        <div class="pricing-hero-badge">
          ${icon('sparkles', 13)} ONE-TIME STAR PACKS
        </div>
        <h1 class="pricing-hero-title">Simple Pricing. Stars That Never Expire.</h1>
        <p class="pricing-hero-sub">
          Buy stars once and use them whenever you like. No subscription and no monthly reset on what you buy.
        </p>
        ${balanceHtml}
      </header>

      <!-- Trust Pillars Strip -->
      <div class="pricing-trust-strip">
        <div class="pricing-trust-card">
          <div class="pricing-trust-icon">${icon('refresh-cw', 18)}</div>
          <div>
            <h4>Stars Never Expire</h4>
            <p>One-time packs. Use them at your own pace.</p>
          </div>
        </div>
        <div class="pricing-trust-card">
          <div class="pricing-trust-icon">${icon('zap', 18)}</div>
          <div>
            <h4>Instant Activation</h4>
            <p>Stars available in your wallet immediately.</p>
          </div>
        </div>
        <div class="pricing-trust-card">
          <div class="pricing-trust-icon">${icon('shield-check', 18)}</div>
          <div>
            <h4>Secure Checkout</h4>
            <p>UPI, Cards & NetBanking via Razorpay.</p>
          </div>
        </div>
      </div>

      <!-- Pricing Plans Cards Grid -->
      <div class="pricing-grid nm-pricing-grid--5col">
        ${PLAN_TIERS.map(tier => `
          <div class="pricing-card${tier.popular ? ' popular' : ''}" data-tier="${tier.id}">
            ${tier.popular ? `<span class="pricing-card-badge">Most Popular</span>` : ''}
            <div class="pricing-card-header">
              <h3 class="pricing-tier-title">${tier.name}</h3>
              <div class="pricing-price-wrap">
                <span class="pricing-currency">₹</span>
                <span class="pricing-amount">${tier.label.replace('₹', '')}</span>
                <span class="pricing-period">one-time</span>
              </div>
              <div class="pricing-credits-badge">${tier.creditsFormatted} Stars</div>
              <div class="pricing-unit-rate">${tier.perCredit} / star</div>
            </div>

            <div class="pricing-divider"></div>

            <ul class="pricing-feature-list">
              ${tier.features.map(f => `
                <li>
                  <span class="pricing-check-icon">${icon('check', 13)}</span>
                  <span>${f}</span>
                </li>`).join('')}
            </ul>

            <button class="btn ${tier.popular ? 'btn-primary' : 'btn-secondary'} btn-full pricing-cta-btn nm-magnetic" data-pack="${tier.id}">
              ${icon('zap', 14)} <span class="cta-label">Get ${tier.name} — ${tier.label}</span>
            </button>
          </div>`).join('')}
      </div>

      <!-- Compute Rates Schedule -->
      <div class="pricing-free-callout" style="margin-top:32px">
        <div style="width:100%;padding:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px">
            <div>
              <span class="pricing-free-badge">COMPUTE RATES</span>
              <h3 style="margin:4px 0 0;font-size:20px;font-weight:700">Fair Tool Star Costs</h3>
            </div>
            <span style="font-size:12.5px;color:var(--muted);background:var(--field);padding:4px 10px;border-radius:8px;border:1px solid var(--line)">1 Star = Standard Image</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px">
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:var(--muted)">Text to Image / Variations</div>
              <div style="font-size:16px;font-weight:700;color:var(--text);margin-top:2px">1 Star / render</div>
            </div>
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:var(--muted)">Background Swap & Inpaint</div>
              <div style="font-size:16px;font-weight:700;color:var(--text);margin-top:2px">2 Stars / render</div>
            </div>
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:var(--muted)">4K Upscaler & Face Swap</div>
              <div style="font-size:16px;font-weight:700;color:var(--text);margin-top:2px">3 Stars / render</div>
            </div>
            <div style="background:var(--bg);border:1px solid var(--accent-line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:#F6E7C8">AI Video (per model)</div>
              <div style="font-size:16px;font-weight:700;color:var(--accent);margin-top:2px"><span class="js-video-cost-label">${videoCreditsFromLabel()}</span> / clip</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Free Plan Value Callout -->
      <div class="pricing-free-callout">
        <div class="pricing-free-inner">
          <div class="pricing-free-left">
            <span class="pricing-free-badge">ALWAYS FREE</span>
            <h3>10 Free Stars Every Day</h3>
            <p>No credit card required. Your balance is topped up to 10 stars at midnight UTC, and the Yieno AI Assistant chat is always free.</p>
          </div>
          <a class="btn btn-primary" href="/studio" data-view="studio">
            ${icon('sparkles', 14)} Start Creating For Free
          </a>
        </div>
      </div>

      ${cloudDivider('Common Inquiries')}

      <!-- FAQ Section -->
      <section class="pricing-faq-section">
        <div class="pricing-faq-header">
          <span class="pricing-faq-badge">${icon('help-circle', 13)} COMMON QUESTIONS</span>
          <h2 class="pricing-faq-title">Frequently Asked Questions</h2>
          <p class="pricing-faq-sub">Everything you need to know about star packs and free stars.</p>
        </div>
        <div class="pricing-faq-list">
          ${FAQS.map((faq, i) => `
            <div class="pricing-faq-card" id="faq-${i}">
              <button class="pricing-faq-trigger" data-faq="${i}" type="button" aria-expanded="false">
                <span class="pricing-faq-question">${faq.q}</span>
                <span class="pricing-faq-icon-box">
                  ${icon('chevron-down', 15)}
                </span>
              </button>
              <div class="pricing-faq-answer" id="faq-ans-${i}" hidden>
                <p>${faq.a}</p>
              </div>
            </div>`).join('')}
        </div>
      </section>
    </div>`;
}

function bindPricingEvents(container) {
  container.querySelectorAll('.pricing-cta-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (btn.disabled) return;
      const packId = btn.dataset.pack;
      const allButtons = [...container.querySelectorAll('.pricing-cta-btn')];
      allButtons.forEach(b => { b.disabled = true; });
      const defaultText = btn.innerHTML;
      btn.innerHTML = `${icon('loader', 14)} Opening Checkout…`;

      try {
        const user = await getCurrentUser();
        const result = await buyCreditPack(packId, { email: user?.email });
        showToast({
          type: 'success',
          title: `${result.credits} stars added`,
          message: result.balance != null ? `You now have ${result.balance} stars.` : undefined,
        });
        document.dispatchEvent(new CustomEvent('credits:updated', { detail: result }));
      } catch (err) {
        if (err?.dismissed) {
          // User closed Razorpay checkout
        } else if (err?.needsAuth) {
          document.dispatchEvent(new CustomEvent('auth:open'));
        } else {
          showToast({ type: 'error', title: 'Purchase failed', message: err?.error || 'Please try again.' });
        }
      } finally {
        allButtons.forEach(b => { b.disabled = false; });
        btn.innerHTML = defaultText;
      }
    });
  });

  bindPricingExtras(container, { navigate, openAuth });

  // FAQ accordion (legacy markup)
  container.querySelectorAll('.pricing-faq-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.faq;
      const card = btn.closest('.pricing-faq-card');
      const ans = container.querySelector(`#faq-ans-${idx}`);
      if (!ans || !card) return;

      const isOpen = !ans.hidden;
      ans.hidden = isOpen;
      btn.setAttribute('aria-expanded', String(!isOpen));
      card.classList.toggle('is-open', !isOpen);
    });
  });
}

// ---------------------------------------------------------------- Settings Page

function buildSettingsPageLegacy(user) {
  const PREFS = [
    { key: 'email',    on: true  },
    { key: 'motion',   on: false },
    { key: 'autosave', on: true  },
  ];
  const email = user?.email ?? null;
  const initial = (email?.[0] ?? '?').toUpperCase();
  return `
    <div class="automation-wrap view-enter" style="max-width:680px;margin:0 auto">
      <div>
        <h1 style="font-size:22px;font-weight:700;letter-spacing:-0.4px">${t('settings.title')}</h1>
        <p style="font-size:13px;color:var(--text-muted);margin-top:3px">${t('settings.sub')}</p>
      </div>

      <div class="auto-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          ${t('settings.profile')}
        </div>
        <div class="auto-section-body" style="padding-bottom:16px">
          ${email ? `
            <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px">
              <div style="width:56px;height:56px;border-radius:50%;background:var(--border-solid);display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700;color:var(--bg-base);flex-shrink:0">${initial}</div>
              <div>
                <div style="font-size:16px;font-weight:700">${escHtml(email)}</div>
                <div style="font-size:13px;color:var(--text-muted)">Signed in</div>
              </div>
            </div>
            <button class="btn btn-outline" id="btn-sign-out">${t('settings.signOut')}</button>
          ` : `
            <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px">${t('settings.notSignedIn')}</p>
            <button class="btn btn-primary" id="btn-open-signin">${t('nav.login')}</button>
          `}
        </div>
      </div>

      ${email ? `
      <div class="auto-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
          Stars &amp; Billing
        </div>
        <div class="auto-section-body" style="padding-bottom:16px">
          <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:4px">
            <span id="nm-settings-balance" style="font-size:26px;font-weight:700;color:var(--text-primary)">…</span>
            <span style="font-size:13px;color:var(--text-muted)">image stars</span>
          </div>
          <p style="font-size:12px;color:var(--text-muted);margin:0 0 4px">Plan: <strong id="nm-settings-plan" style="color:var(--text-primary)">…</strong></p>
          <p style="font-size:12px;color:var(--text-muted);margin:0 0 14px">Free daily stars reset at midnight UTC.</p>
          <button class="btn btn-primary" id="btn-settings-topup">Top up stars</button>
        </div>
      </div>

      <div class="auto-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
          Billing history
        </div>
        <div class="auto-section-body" style="padding-bottom:16px">
          <p style="font-size:12px;color:var(--text-muted);margin:0 0 12px">Every star-pack purchase, refund and its status. Purchased stars never expire.</p>
          <div id="nm-settings-billing-list">${buildBillingHistoryBody('loading')}</div>
        </div>
      </div>
      ` : ''}

      <div class="auto-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          ${t('settings.preferences')}
        </div>
        <div class="auto-section-body">
          ${PREFS.map(r => `
            <div class="toggle-row">
              <div class="toggle-info">
                <div class="toggle-name">${t(`settings.pref.${r.key}`)}</div>
                <div class="toggle-desc">${t(`settings.pref.${r.key}.sub`)}</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" ${r.on ? 'checked' : ''} />
                <span class="toggle-track"></span>
              </label>
            </div>`).join('')}
        </div>
      </div>

      <div class="auto-section" style="border-color:rgba(239,68,68,0.3)">
        <div class="auto-section-header" style="color:var(--red)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--red)" stroke-width="2" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          ${t('settings.dangerZone')}
        </div>
        <div class="auto-section-body" style="padding-bottom:16px;display:flex;gap:10px">
          <button class="btn btn-outline" data-action="danger" style="border-color:rgba(239,68,68,0.4);color:var(--red);font-size:12px">${t('settings.deleteProjects')}</button>
          <button class="btn btn-outline" data-action="danger" style="border-color:rgba(239,68,68,0.4);color:var(--red);font-size:12px">${t('settings.deleteAccount')}</button>
        </div>
      </div>
    </div>`;
}

function bindSettingsEvents(target) {
  bindSettingsExtras(target);
  target.querySelectorAll('[data-action="danger"]').forEach(btn => {
    btn.addEventListener('click', () => {
      showToast({ type: 'warning', title: t('toast.danger'), message: t('toast.danger.msg') });
    });
  });
  target.querySelector('#btn-sign-out')?.addEventListener('click', async () => {
    await signOut();
    showToast({ type: 'success', title: t('settings.signedOut') });
    navigate('discovery');
  });
  target.querySelector('#btn-settings-topup')?.addEventListener('click', () => {
    navigate('pricing');
  });
  target.querySelector('#btn-open-signin')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('auth:open'));
  });
}

function refreshSettingsBalance(target) {
  const el = target.querySelector('#nm-settings-balance');
  const planEl = target.querySelector('#nm-settings-plan');
  if (!el) return;
  getMyCredits().then(({ credits, plan }) => {
    if (!el.isConnected) return; // user navigated away before this resolved
    el.textContent = typeof credits === 'number' ? credits.toLocaleString('en-IN') : '—';
    if (planEl) planEl.textContent = (plan || 'free').replace(/^\w/, c => c.toUpperCase());
  }).catch(() => {
    if (el.isConnected) el.textContent = '—';
    if (planEl?.isConnected) planEl.textContent = '—';
  });
}

// A purchase can complete while Settings isn't even the active view (the
// modal is reachable from the hero too) — only touch the DOM if the
// balance element is still actually on the page.
document.addEventListener('credits:updated', () => {
  if (document.getElementById('nm-settings-balance')) refreshSettingsBalance(document);
});

// ---------------------------------------------------------------- Billing history (folded into /account)

const PAYMENT_STATUS_LABEL = {
  paid: 'Paid', created: 'Pending', failed: 'Failed', refunded: 'Refunded',
};

function buildBillingHistoryBody(state) {
  // state: 'loading' | array of payments (possibly empty)
  if (state === 'loading') {
    return `<p class="nm-d-sub" style="font-size:14px">Loading…</p>`;
  }
  if (!state.length) {
    return `<p class="nm-d-sub" style="font-size:14px">No purchases yet — every star pack you buy will show up here.</p>`;
  }
  return `
    <div class="nm-billing-list">
      ${state.map(p => `
        <div class="nm-billing-row">
          <div>
            <div class="nm-billing-row-title"><span class="nm-star-glyph">✦</span> ${p.credits} stars — ₹${(p.amount_paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</div>
            <div class="nm-billing-row-date">${new Date(p.created_at).toLocaleString()}</div>
          </div>
          <span class="nm-billing-status nm-billing-status--${p.status}">${PAYMENT_STATUS_LABEL[p.status] ?? p.status}</span>
        </div>`).join('')}
    </div>`;
}

function refreshSettingsBilling(target) {
  const list = target.querySelector('#nm-settings-billing-list');
  if (!list) return;
  getBillingHistory().then(payments => {
    if (!list.isConnected) return; // user navigated away before this resolved
    list.innerHTML = buildBillingHistoryBody(payments);
  }).catch(() => {
    if (list.isConnected) list.innerHTML = buildBillingHistoryBody([]);
  });
}

// ---------------------------------------------------------------- Library Page (real generations, not sample data)

const LIBRARY_STATUS_CONFIG = {
  complete: { label: 'Complete',  color: 'var(--accent)',    bg: 'var(--accent-dim)',     pulse: false },
  pending:  { label: 'Rendering', color: 'var(--amber)',     bg: 'var(--amber-dim)',      pulse: true  },
  failed:   { label: 'Failed',    color: 'var(--red)',       bg: 'var(--red-dim)',        pulse: false },
};

let currentLibraryGenerations = [];
let libraryDetailModalEl = null;

function closeLibraryDetailModal() {
  if (!libraryDetailModalEl) return;
  libraryDetailModalEl.remove();
  libraryDetailModalEl = null;
  document.removeEventListener('keydown', onLibraryModalEscape);
}

function onLibraryModalEscape(e) {
  if (e.key === 'Escape') closeLibraryDetailModal();
}

function openLibraryDetailModal(item, target) {
  closeLibraryDetailModal();
  const cfg = LIBRARY_STATUS_CONFIG[item.status] ?? LIBRARY_STATUS_CONFIG.pending;
  const dateFormatted = new Date(item.created_at).toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  const modal = document.createElement('div');
  modal.className = 'nm-credits-modal-backdrop nm-library-modal-backdrop';
  modal.innerHTML = `
    <div class="nm-credits-modal nm-library-detail-modal" role="dialog" aria-modal="true" aria-label="Creation details">
      <button class="nm-credits-modal-close" id="btn-lib-modal-close" type="button" aria-label="Close">${icon('x', 15)}</button>
      
      <div class="nm-lib-modal-layout">
        <div class="nm-lib-modal-visual">
          ${item.status === 'complete' && item.output_url
            ? (item.type === 'video'
                ? `<video src="${escHtml(item.output_url)}" controls autoplay loop playsinline></video>`
                : item.type === 'audio'
                  ? `<div class="nm-lib-modal-empty-visual" style="gap:18px">${icon('music', 48)}<audio src="${escHtml(item.output_url)}" controls style="width:min(360px,100%)"></audio></div>`
                  : `<img src="${escHtml(item.output_url)}" alt="${escHtml(item.prompt || '')}" />`)
            : `<div class="nm-lib-modal-empty-visual">${icon(cfg.pulse ? 'zap' : 'alert-triangle', 48)}<p>Generation ${cfg.label}</p></div>`
          }
        </div>

        <div class="nm-lib-modal-sidebar">
          <div class="nm-lib-modal-head">
            <div class="nm-lib-modal-badges">
              <span class="nm-lib-type-pill">${item.type || 'image'}</span>
              <span class="nm-lib-status-pill" style="color:${cfg.color};background:${cfg.bg}">
                ${cfg.pulse ? '<span class="status-pulse"></span>' : ''} ${cfg.label}
              </span>
            </div>
            <span class="nm-lib-modal-date">${dateFormatted}</span>
          </div>

          <div class="nm-lib-block">
            <span class="nm-lib-block-label">Prompt</span>
            <div class="nm-lib-prompt-panel">
              <p class="nm-lib-prompt-content">${escHtml(item.prompt || '(no words saved)')}</p>
              ${item.prompt ? `
                <button type="button" class="btn-icon nm-lib-prompt-copy-btn" id="btn-lib-copy-prompt" title="Copy prompt">
                  ${icon('copy', 13)} <span>Copy prompt</span>
                </button>
              ` : ''}
            </div>
          </div>

          <div class="nm-lib-block">
            <span class="nm-lib-block-label">Details</span>
            <div class="nm-lib-meta-table">
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Stars used</span>
                <span class="nm-lib-meta-v">✦ ${item.credits_spent ?? 0}</span>
              </div>
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Format</span>
                <span class="nm-lib-meta-v">${item.type === 'video' ? 'MP4 Video' : item.type === 'audio' ? 'MP3 Audio' : 'PNG Image'}</span>
              </div>
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Creation ID</span>
                <span class="nm-lib-meta-v nm-mono">#${String(item.id).slice(0, 8)}</span>
              </div>
            </div>
          </div>

          <div class="nm-lib-modal-bottom-actions">
            ${item.output_url ? `
              <a href="${escHtml(item.output_url)}" download="yieno-${item.id}.${item.type === 'video' ? 'mp4' : item.type === 'audio' ? 'mp3' : 'png'}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="flex:1">
                ${icon('download', 15)} Download
              </a>
            ` : ''}
            ${item.type === 'image' && String(item.output_url || '').includes('/storage/v1/object/public/generations/') ? `
            <button type="button" class="btn btn-secondary" id="btn-lib-modal-animate" style="flex:1">
              ${icon('film', 15)} Make it move
            </button>` : ''}
            <button type="button" class="btn btn-secondary" id="btn-lib-modal-remix" style="flex:1">
              ${icon('zap', 15)} Try again
            </button>
            <button type="button" class="btn-icon" id="btn-lib-modal-delete" title="Delete generation" aria-label="Delete" style="color:var(--red);border:1px solid rgba(255,255,255,0.1);padding:0 12px;height:40px;border-radius:8px">
              ${icon('trash-2', 15)}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  libraryDetailModalEl = modal;
  document.addEventListener('keydown', onLibraryModalEscape);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeLibraryDetailModal();
  });
  modal.querySelector('#btn-lib-modal-close')?.addEventListener('click', closeLibraryDetailModal);

  modal.querySelector('#btn-lib-copy-prompt')?.addEventListener('click', async () => {
    if (!item.prompt) return;
    try {
      await navigator.clipboard.writeText(item.prompt);
      showToast({ type: 'success', title: 'Prompt copied to clipboard!' });
    } catch {
      // Ignore
    }
  });

  modal.querySelector('#btn-lib-modal-animate')?.addEventListener('click', () => {
    closeLibraryDetailModal();
    navigate({ view: 'video-image', initialImageUrl: item.output_url });
  });

  modal.querySelector('#btn-lib-modal-remix')?.addEventListener('click', () => {
    closeLibraryDetailModal();
    navigate(item.type === 'audio' ? { view: 'sound' } : { view: 'image-create', initialPrompt: item.prompt || '' });
  });

  modal.querySelector('#btn-lib-modal-delete')?.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to delete this generation from your library?')) return;
    const btn = modal.querySelector('#btn-lib-modal-delete');
    if (btn) btn.disabled = true;
    try {
      await deleteGeneration(item.id);
      closeLibraryDetailModal();
      showToast({ type: 'success', title: 'Generation deleted' });
      // remove from current card list
      const card = target.querySelector(`.library-card[data-id="${item.id}"]`);
      card?.remove();
      currentLibraryGenerations = currentLibraryGenerations.filter(g => String(g.id) !== String(item.id));
      if (!target.querySelector('.library-card')) {
        renderView('library');
      }
    } catch (err) {
      if (btn) btn.disabled = false;
      showToast({ type: 'error', title: 'Could not delete', message: 'Please try again.' });
    }
  });
}

function buildLibraryPageLegacy(state) {
  // state: null (not signed in) | 'loading' | 'error' | array of generations (possibly empty)
  currentLibraryGenerations = Array.isArray(state) ? state : [];
  let body;
  if (state === null) {
    body = `
      <div class="nm-stub-page" style="padding:60px 20px">
        <span class="nm-stub-pill">Sign in required</span>
        <h1 style="font-size:20px">See your generations here</h1>
        <p>Sign in to keep every image and video you generate, and come back to them any time.</p>
        <button class="btn btn-primary" id="btn-library-signin">${t('nav.login')}</button>
      </div>`;
  } else if (state === 'loading') {
    body = `
      <div class="library-grid">
        ${Array(8).fill(`
          <div class="library-card glass">
            <div class="library-card-media-wrap nm-shimmer"></div>
            <div class="library-card-footer">
              <div class="nm-shimmer-line" style="height:14px;width:80%"></div>
              <div class="nm-shimmer-line nm-shimmer-line--short" style="height:11px;margin-top:6px;width:40%"></div>
            </div>
          </div>`).join('')}
      </div>`;
  } else if (state === 'error') {
    body = `
      <div class="nm-stub-page" style="padding:60px 20px">
        <span class="nm-stub-pill nm-stub-pill--warn">Couldn't load your library</span>
        <h1 style="font-size:20px">Something went wrong</h1>
        <p>We couldn't reach your generation history just now. Please try again.</p>
        <button class="btn btn-primary" id="btn-library-retry">Retry</button>
      </div>`;
  } else if (!state.length) {
    body = `
      <div class="nm-stub-page" style="padding:60px 20px">
        <span class="nm-stub-pill">Empty</span>
        <h1 style="font-size:20px">Nothing here yet — try a template</h1>
        <p>Every image or video you generate while signed in will show up here.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <a class="btn btn-primary" href="${viewToPath('templates')}" data-view="templates">Browse templates</a>
          <a class="btn btn-outline" href="${viewToPath('image')}" data-view="image">Start creating</a>
        </div>
      </div>`;
  } else {
    body = `
      <div class="library-grid">
        ${state.map(item => {
          const cfg = LIBRARY_STATUS_CONFIG[item.status] ?? LIBRARY_STATUS_CONFIG.pending;
          const date = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          const media = item.status === 'complete' && item.output_url
            ? (item.type === 'video'
                ? `<video src="${escHtml(item.output_url)}" muted loop playsinline preload="metadata"></video>`
                : item.type === 'audio'
                  ? `<div class="nm-library-thumb-empty" aria-hidden="true">${icon('music', 28)}</div>`
                  : `<img src="${escHtml(item.output_url)}" alt="${(item.prompt || '').slice(0, 80)}" loading="lazy" />`)
            : `<div class="nm-library-thumb-empty" aria-hidden="true">${icon(cfg.pulse ? 'zap' : 'alert-triangle', 28)}</div>`;
          return `
            <div class="library-card glass" data-id="${item.id}" tabindex="0" role="button" aria-label="Open details for generation ${item.id}">
              <div class="library-card-media-wrap">
                ${media}
                <div class="library-card-badges">
                  <span class="library-card-type">${item.type}</span>
                  <span class="library-card-status" style="color:${cfg.color};background:${cfg.bg}">
                    ${cfg.pulse ? '<span class="status-pulse"></span>' : ''}
                    ${cfg.label}
                  </span>
                </div>
                <div class="library-card-overlay">
                  <p class="library-card-overlay-prompt">${escHtml(item.prompt || '(no prompt)')}</p>
                  <div class="library-card-overlay-actions">
                    <span class="btn-icon library-overlay-btn" title="View details">${icon('maximize-2', 15)}</span>
                    ${item.output_url ? `<a class="btn-icon library-overlay-btn" href="${escHtml(item.output_url)}" download="yieno-${item.id}.png" title="Download" onclick="event.stopPropagation()">${icon('download', 15)}</a>` : ''}
                    <button class="btn-icon library-overlay-btn nm-lib-card-remix" data-id="${item.id}" title="Remix in Studio" onclick="event.stopPropagation()">${icon('zap', 15)}</button>
                  </div>
                </div>
              </div>
              <div class="library-card-footer">
                <h3 class="library-card-title" title="${escHtml(item.prompt || '')}">${escHtml(item.prompt || '(no prompt)')}</h3>
                <div class="library-card-meta">
                  <span>${item.credits_spent} cr</span>
                  <span>&middot;</span>
                  <span>${date}</span>
                </div>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  return `
    <div class="projects-wrap view-enter">
      <div class="projects-page-header">
        <div>
          <h1 class="projects-title">My Library</h1>
          ${Array.isArray(state) ? `<span class="projects-count">${state.length} generation${state.length === 1 ? '' : 's'}</span>` : ''}
        </div>
        <a class="btn btn-primary btn-glow" href="${viewToPath('image')}" data-view="image">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          + New generation
        </a>
      </div>
      ${body}
    </div>`;
}

function bindLibraryEvents(target) {
  bindJournalExtras(target, {
    navigate,
    getItem: (id) => currentLibraryGenerations.find(g => String(g.id) === String(id)),
  });
  target.querySelector('#btn-library-signin')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('auth:open'));
  });
  target.querySelector('#btn-library-retry')?.addEventListener('click', () => {
    renderView('library');
  });
  target.querySelectorAll('a[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.dataset.view);
    });
  });

  // Clicking a square card opens the full details modal
  target.querySelectorAll('.library-card').forEach(card => {
    const open = () => {
      const id = card.dataset.id;
      const item = currentLibraryGenerations.find(g => String(g.id) === String(id));
      if (item) openLibraryDetailModal(item, target);
    };
    card.addEventListener('click', (e) => {
      if (e.target.closest('.nm-lib-card-remix') || e.target.closest('a')) return;
      open();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
  });

  // Quick remix on card hover overlay
  target.querySelectorAll('.nm-lib-card-remix').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const item = currentLibraryGenerations.find(g => String(g.id) === String(id));
      if (item?.type === 'audio') {
        navigate({ view: 'sound' });
      } else if (item?.prompt) {
        navigate({ view: 'image-create', initialPrompt: item.prompt });
      }
    });
  });
}

// ---------------------------------------------------------------- Shared page helpers

function buildStubPageLegacy(title, desc) {
  return `
    <div class="nm-stub-page view-enter">
      <span class="nm-stub-pill">Coming soon</span>
      <h1>${title}</h1>
      <p>${desc}</p>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function buildNotFoundPageLegacy() {
  return `
    <div class="nm-stub-page view-enter">
      <span class="nm-stub-pill nm-stub-pill--warn">404</span>
      <h1>Page Not Found</h1>
      <p>The page you're looking for doesn't exist or has been moved.</p>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindStubBack(container) {
  container.querySelectorAll('.nm-stub-back[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: btn.dataset.view || 'discovery' }));
    });
  });
  // In-body cross-links between legal pages (e.g. Terms -> Refund Policy) —
  // scoped to [data-view] specifically so plain mailto: nm-legal-link
  // anchors elsewhere on the same pages are left alone.
  container.querySelectorAll('.nm-legal-link[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: a.dataset.view }));
    });
  });
}

// ---------------------------------------------------------------- Privacy Policy

function buildPrivacyPage() {
  return `
    <div class="nm-legal-page view-enter">
      <span class="nm-stub-pill">Legal</span>
      <h1>Privacy Policy</h1>
      <p class="nm-legal-updated">Last updated: November 6, 2026</p>
      <div class="nm-legal-body">
        <section class="nm-legal-section">
          <h2>1. Introduction</h2>
          <p>Yieno AI ("we", "us" or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose and safeguard your information when you use the Yieno AI platform and services. By using Yieno AI, you agree to the practices described in this policy.</p>
        </section>
        <section class="nm-legal-section">
          <h2>2. Information We Collect</h2>
          <p>We collect information you provide directly — including your name, email address and payment information when you register or subscribe. We also collect usage data such as the content you create, features you use and how you interact with the platform. Device and technical data — including your IP address, browser type, operating system and session identifiers — are collected automatically when you use our services.</p>
        </section>
        <section class="nm-legal-section">
          <h2>3. How We Use Your Information</h2>
          <p>We use your information to provide, improve and personalise Yieno AI services; to process payments and manage your account; and to send you important service updates and security alerts. Where you have opted in, we may send marketing communications. We analyse anonymised, aggregated usage data to improve our AI models and product experience. We do not sell your personal information to third parties.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Data Storage &amp; Security</h2>
          <p>Your data is stored on secure, encrypted servers. We use TLS/SSL encryption for data in transit and AES-256 encryption for data at rest. We conduct regular security audits and enforce strict access controls to limit data exposure. While we take commercially reasonable measures, no transmission over the Internet can be guaranteed to be completely secure.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. Third-Party Services</h2>
          <p>Yieno AI integrates with third-party services including our payment processor (Razorpay) for star-pack purchases, and cloud infrastructure and AI service providers for hosting, image generation and chat. These services have their own privacy policies and we encourage you to review them. We share only the minimum data necessary for these integrations to function — Razorpay never shares your card details with us, and we do not allow third-party advertising networks to track users on our platform.</p>
        </section>
        <section class="nm-legal-section" id="youtube-api-services">
          <h2>6. YouTube API Services</h2>
          <p>We use YouTube API Services in an internal tool to upload and manage videos on our own YouTube channel only. Our use of YouTube API Services is subject to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" class="nm-legal-link">YouTube Terms of Service</a> (https://www.youtube.com/t/terms) and the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" class="nm-legal-link">Google Privacy Policy</a> (https://policies.google.com/privacy).</p>
          <p><strong>Data accessed.</strong> Only our own channel&rsquo;s video IDs, upload status and basic statistics. We do not access data from other channels or from viewers.</p>
          <p><strong>How we use it.</strong> To publish and schedule our own videos and to understand how they perform.</p>
          <p><strong>Sharing.</strong> This data is never sold, shared or transferred.</p>
          <p><strong>Storage and deletion.</strong> OAuth tokens are stored securely and are never published. Stored YouTube API data is deleted within 30 days once it is no longer needed, or on request by emailing our support address, <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a>.</p>
          <p><strong>Revoking access.</strong> You can revoke this application&rsquo;s access to your Google account at any time through the Google security settings page: <a href="https://security.google.com/settings/security/permissions" target="_blank" rel="noopener noreferrer" class="nm-legal-link">https://security.google.com/settings/security/permissions</a>.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Your Rights</h2>
          <p>Depending on your jurisdiction, you may have the right to access, correct or delete your personal data; to restrict or object to certain processing; and to data portability. To exercise any of these rights, please contact us at <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a>. We will respond within 30 days of receiving your request.</p>
        </section>
        <section class="nm-legal-section">
          <h2>8. Cookies</h2>
          <p>We use essential cookies to keep you signed in and remember your preferences. Analytics cookies are used to understand platform usage in anonymised form. You can control non-essential cookies through your browser settings, though disabling essential cookies may impair core functionality.</p>
        </section>
        <section class="nm-legal-section">
          <h2>9. Changes to This Policy</h2>
          <p>We may update this Privacy Policy periodically. Material changes will be communicated via email or a prominent notice on the platform at least 14 days before they take effect. Continued use of Yieno AI after changes take effect constitutes acceptance of the revised policy.</p>
        </section>
        <section class="nm-legal-section">
          <h2>10. Contact Us</h2>
          <p>For questions or concerns about this Privacy Policy, please email <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a>. The same address handles general enquiries.</p>
        </section>
      </div>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

// ---------------------------------------------------------------- Terms & Conditions

function buildTermsPage() {
  return `
    <div class="nm-legal-page view-enter">
      <span class="nm-stub-pill">Legal</span>
      <h1>Terms &amp; Conditions</h1>
      <p class="nm-legal-updated">Last updated: November 6, 2026</p>
      <div class="nm-legal-body">
        <section class="nm-legal-section">
          <h2>1. Acceptance of Terms</h2>
          <p>By accessing or using the Yieno AI platform, you confirm that you have read, understood and agree to be bound by these Terms &amp; Conditions and our Privacy Policy. If you do not agree with any part of these terms, you must discontinue use of the platform immediately. These terms apply to all visitors, users and others who access the service.</p>
        </section>
        <section class="nm-legal-section">
          <h2>2. Description of Service</h2>
          <p>Yieno AI provides a cloud-based AI media creation platform that enables users to generate image and video content using artificial intelligence. The service includes Creator Studio and AI model access. We reserve the right to modify, suspend or discontinue any part of the service at any time with reasonable notice.</p>
        </section>
        <section class="nm-legal-section">
          <h2>3. User Accounts</h2>
          <p>You must create an account to access the platform. You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account. You must notify us immediately of any unauthorised use. You must be at least 18 years old to register and use paid features of the platform. If you are between 13 and 18, you may only use free features with the consent and supervision of a parent or legal guardian. Accounts may not be transferred to another person without our written consent.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Acceptable Use</h2>
          <p>You agree not to use Yieno AI to generate illegal, abusive, defamatory, sexually explicit, or harmful content; to impersonate any person or entity; to violate any applicable law or regulation; to interfere with the service's security or integrity; or to use automated means to access the platform in excess of API rate limits. Violations may result in immediate account termination.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. Content Ownership &amp; Licence</h2>
          <p>You retain ownership of any original content you upload to the platform. By uploading content, you grant Yieno AI a non-exclusive, royalty-free licence to process, store and transmit that content solely to provide the service. You own all AI-generated outputs created from your prompts, subject to the limitations in Section 6. Yieno AI retains ownership of the platform, its models and all underlying technology. This licence does not transfer ownership of your uploaded content to Yieno AI, and terminates once the relevant output has been generated or your account is deleted, whichever is later.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. AI-Generated Content</h2>
          <p>AI-generated outputs are provided &ldquo;as is.&rdquo; Yieno AI does not guarantee that outputs are accurate, free from bias or suitable for any particular purpose. You are solely responsible for reviewing and using AI-generated content appropriately. You must not use AI-generated content to deceive, defraud or mislead others. Copyright status of AI-generated content varies by jurisdiction and Yieno AI makes no legal warranty regarding intellectual property in outputs.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Payments &amp; Stars</h2>
          <p>Yieno AI is not a subscription — star packs are one-time purchases processed via Razorpay. Purchased stars never expire. Every account is also topped back up to the daily free-star allowance each day at 00:00 UTC; those free stars are a floor on your balance, not an addition to stars you have bought. See our <a href="#" class="nm-legal-link" data-view="refund">Refund Policy</a> for cancellation and refund terms. All prices are shown in INR inclusive of applicable taxes.</p>
        </section>
        <section class="nm-legal-section">
          <h2>8. Intellectual Property</h2>
          <p>The Yieno AI name, logo, platform design and all underlying AI models, software and technology are the exclusive intellectual property of Yieno AI and are protected by applicable copyright, trademark and trade secret laws. You may not copy, modify, distribute, sell or create derivative works based on the platform or its technology without our express written permission.</p>
        </section>
        <section class="nm-legal-section">
          <h2>9. Limitation of Liability</h2>
          <p>To the maximum extent permitted by law, Yieno AI shall not be liable for any indirect, incidental, special, consequential or punitive damages arising from your use of or inability to use the service. Our total liability for any claim shall not exceed the amount you paid to Yieno AI in the three months preceding the event giving rise to the claim. Some jurisdictions do not allow certain limitations on liability, so these may not apply to you.</p>
        </section>
        <section class="nm-legal-section">
          <h2>10. Termination</h2>
          <p>We may suspend or terminate your account at any time if you violate these terms or if we determine, in our sole discretion, that continued access would be harmful to the platform or other users. You may terminate your account at any time through your account settings. Upon termination, your right to use the service ceases immediately and we may delete your data in accordance with our data retention policy.</p>
        </section>
        <section class="nm-legal-section" id="youtube">
          <h2>11. YouTube</h2>
          <p>Content that we publish on YouTube is subject to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" class="nm-legal-link">YouTube Terms of Service</a> (https://www.youtube.com/t/terms) and the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" class="nm-legal-link">Google Privacy Policy</a> (https://policies.google.com/privacy). How we use YouTube API Services is described in the YouTube API Services section of our <a href="/privacy" class="nm-legal-link" data-view="privacy">Privacy Policy</a>.</p>
        </section>
        <section class="nm-legal-section">
          <h2>12. Changes to Terms</h2>
          <p>We may revise these Terms &amp; Conditions at any time. When we make material changes, we will provide at least 14 days&rsquo; notice via email or a prominent in-platform notification before the new terms take effect. Your continued use of the platform after the effective date constitutes your acceptance of the revised terms.</p>
        </section>
        <section class="nm-legal-section">
          <h2>13. Governing Law</h2>
          <p>These Terms &amp; Conditions and any disputes arising out of or related to them shall be governed by and construed in accordance with the laws of India. Any legal action or proceeding arising under these terms shall be brought exclusively in the courts of New Delhi, India, and you consent to the personal jurisdiction and venue of such courts.</p>
        </section>
        <section class="nm-legal-section">
          <h2>14. Contact</h2>
          <p>For questions about these Terms &amp; Conditions, please email <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a>.</p>
        </section>
      </div>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

// ---------------------------------------------------------------- Refund Policy

function buildRefundPolicyPage() {
  return `
    <div class="nm-legal-page view-enter">
      <span class="nm-stub-pill">Legal</span>
      <h1>Refund Policy</h1>
      <p class="nm-legal-updated">Last updated: July 19, 2026</p>
      <div class="nm-legal-body">
        <section class="nm-legal-section">
          <h2>1. What You're Buying</h2>
          <p>Yieno AI sells one-time star packs via Razorpay — Starter (100 stars, ₹500), Creator (300 stars, ₹1,400), Pro (750 stars, ₹3,300) and Mega (1,600 stars, ₹6,400). These are not subscriptions: there is no recurring charge, and purchased stars never expire. Separately, every account is topped back up to the daily free-star allowance each day at midnight UTC; that daily top-up is a floor on your balance, not an addition to stars you have bought.</p>
        </section>
        <section class="nm-legal-section">
          <h2>2. Unused Star Packs</h2>
          <p>If you have not used any stars from a pack, you may request a full refund within 7 days of purchase. Email <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a> with your account email and the approximate purchase date. We aim to process approved refunds within 5–7 business days back to your original payment method via Razorpay.</p>
        </section>
        <section class="nm-legal-section">
          <h2>3. Partially or Fully Used Packs</h2>
          <p>Stars you've already spent on a generation are non-refundable — the underlying image generation has already run and cost us real compute. If a generation itself fails (a technical error on our end), that specific star is automatically refunded to your balance immediately; this is separate from and does not require a purchase refund request.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Failed or Duplicate Payments</h2>
          <p>If Razorpay charged you but stars were not added to your account, this is almost always a timing issue that resolves automatically within a few minutes (our system verifies every payment server-side before granting stars, and retries automatically). If your balance still hasn't updated after 30 minutes, email <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a> with your payment ID and we will investigate and either star your account or refund you in full — you will never lose a payment that we cannot deliver stars for.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. How to Request a Refund</h2>
          <p>Email <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a> from the email address on your Yieno AI account. Include the pack purchased and, if you have it, the Razorpay payment ID (visible in your <a href="#" class="nm-legal-link" data-view="settings">billing history</a>). We respond to all refund requests within 2 business days.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. Video & Heavy Tool Compute</h2>
          <p>Video generation utilizes high-performance GPU compute. Each video model has its own star price, shown in the studio before you generate (adding sound can cost extra). Stars deducted for completed video tasks are non-refundable once delivered to your Library. If a video job encounters a hardware timeout or compute failure, all consumed stars are immediately refunded back to your account balance automatically.</p>
        </section>
      </div>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

// ---------------------------------------------------------------- About Page

function buildAboutPageLegacy() {
  return `
    <div class="nm-about-page view-enter">
      <div class="nm-about-hero">
        <span class="nm-stub-pill">OUR MISSION</span>
        <h1 class="nm-about-title">Democratizing Studio-Grade AI for Creators & Brands</h1>
        <p class="nm-about-lead">
          We built Yieno AI with a singular conviction: high-end commercial visual production shouldn't require complex prompt engineering or a multi-million-dollar rendering farm. It should be fast, intuitive, and accessible to everyone.
        </p>
      </div>

      <div class="nm-about-stats-grid">
        <div class="nm-about-stat-card">
          <div class="nm-about-stat-num">2.4M+</div>
          <div class="nm-about-stat-label">Visual Assets Generated</div>
        </div>
        <div class="nm-about-stat-card">
          <div class="nm-about-stat-num">25,000+</div>
          <div class="nm-about-stat-label">Active Creators & Teams</div>
        </div>
        <div class="nm-about-stat-card">
          <div class="nm-about-stat-num">&lt; 1.5s</div>
          <div class="nm-about-stat-label">Average Neural Latency</div>
        </div>
        <div class="nm-about-stat-card">
          <div class="nm-about-stat-num">100%</div>
          <div class="nm-about-stat-label">Commercial IP Ownership</div>
        </div>
      </div>

      <div class="nm-about-section">
        <h2>Why We Built Yieno AI</h2>
        <div class="nm-about-pillars">
          <div class="nm-about-pillar">
            <div class="nm-about-pillar-icon">${icon('zap', 22)}</div>
            <h3>Frictionless Production</h3>
            <p>From prompt to 8K photoreal imagery in seconds. We strip away the friction of setup, GPU management, and bloated UIs so you can focus entirely on creating.</p>
          </div>
          <div class="nm-about-pillar">
            <div class="nm-about-pillar-icon">${icon('shield-check', 22)}</div>
            <h3>Enterprise-Grade Trust & IP</h3>
            <p>Every asset generated in your studio is 100% owned by you. Full commercial license, zero attribution requirements, and encrypted session security.</p>
          </div>
          <div class="nm-about-pillar">
            <div class="nm-about-pillar-icon">${icon('layers', 22)}</div>
            <h3>Proprietary Neural Stack</h3>
            <p>Our hybrid diffusion pipeline is fine-tuned specifically for commercial aesthetics, photorealistic skin textures, cinematic lighting, and precision product renders.</p>
          </div>
        </div>
      </div>

      <div class="nm-about-values">
        <h2>Our Core Principles</h2>
        <div class="nm-about-values-grid">
          <div class="nm-about-val-item">
            <strong>01 · Output Quality Over Gimmicks</strong>
            <p>We optimize our engines for real-world studio aesthetics that marketers, designers, and agencies can actually use in live commercial campaigns.</p>
          </div>
          <div class="nm-about-val-item">
            <strong>02 · Transparent & Fair Pricing</strong>
            <p>No predatory subscriptions or hidden fees. We show exact star costs upfront, give daily free stars to all users, and ensure paid stars never expire.</p>
          </div>
          <div class="nm-about-val-item">
            <strong>03 · Intelligent Creative Pairing</strong>
            <p>We pair our image generation models with intelligent prompt guidance (Yieno AI Assistant) so anyone can achieve professional results without being a prompt engineer.</p>
          </div>
          <div class="nm-about-val-item">
            <strong>04 · Global & Accessible</strong>
            <p>Built for creators across 120+ countries. Fast CDN caching, low latency, and fluid mobile/desktop responsiveness everywhere.</p>
          </div>
        </div>
      </div>

      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindAboutPageLegacy(container) {
  bindStubBack(container);
  container.querySelectorAll('button[data-view], a[data-view]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: btn.dataset.view }));
    });
  });
}

// ---------------------------------------------------------------- Contact Page

function buildContactPageLegacy() {
  return `
    <div class="nm-contact-page view-enter">
      <span class="nm-stub-pill">Contact</span>
      <h1>Get in Touch</h1>
      <p class="nm-contact-intro">Have a question, feedback or partnership enquiry? Our team responds within 24 hours.</p>
      <p class="nm-contact-mailto">Or email us directly: <a href="mailto:yieno.ai@gmail.com" class="nm-legal-link">yieno.ai@gmail.com</a></p>

      <div id="nm-contact-form-wrap">
        <div class="nm-contact-form">
          <div class="nm-cfield">
            <label class="nm-cfield-label" for="contact-name">Your Name</label>
            <input class="nm-cfield-input" id="contact-name" type="text" placeholder="Jane Doe" autocomplete="name" />
            <span class="nm-cfield-err" id="err-name" role="alert"></span>
          </div>
          <div class="nm-cfield">
            <label class="nm-cfield-label" for="contact-email">Email Address</label>
            <input class="nm-cfield-input" id="contact-email" type="email" placeholder="you@example.com" autocomplete="email" />
            <span class="nm-cfield-err" id="err-email" role="alert"></span>
          </div>
          <div class="nm-cfield">
            <label class="nm-cfield-label" for="contact-message">Message</label>
            <textarea class="nm-cfield-input nm-cfield-textarea" id="contact-message" rows="5" placeholder="Tell us what's on your mind…"></textarea>
            <span class="nm-cfield-err" id="err-msg" role="alert"></span>
          </div>
          <button class="btn btn-primary btn-lg nm-contact-submit" id="contact-submit" type="button">
            Send Message &#8594;
          </button>
        </div>
      </div>

      <div id="nm-contact-success" style="display:none" aria-live="polite">
        <div class="nm-contact-success-box">
          <div class="nm-success-icon">${icon('check-circle', 28)}</div>
          <h2>Message sent!</h2>
          <p>Thank you for reaching out. We'll get back to you within 24 hours.</p>
          <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
        </div>
      </div>

      <button class="nm-stub-back nm-contact-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindContactFormLegacy(container) {
  bindStubBack(container);

  const submitBtn = container.querySelector('#contact-submit');
  if (!submitBtn) return;

  submitBtn.addEventListener('click', () => {
    const nameEl  = container.querySelector('#contact-name');
    const emailEl = container.querySelector('#contact-email');
    const msgEl   = container.querySelector('#contact-message');
    let valid = true;

    ['err-name', 'err-email', 'err-msg'].forEach(id => {
      const el = container.querySelector(`#${id}`);
      if (el) el.textContent = '';
    });

    const nameValue = nameEl?.value.trim() ?? '';
    const emailValue = emailEl?.value.trim() ?? '';
    const msgValue = msgEl?.value.trim() ?? '';

    if (!nameValue) {
      const err = container.querySelector('#err-name');
      if (err) err.textContent = 'Please enter your name.';
      valid = false;
    }
    if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      const err = container.querySelector('#err-email');
      if (err) err.textContent = 'Please enter a valid email address.';
      valid = false;
    }
    if (msgValue.length < 10) {
      const err = container.querySelector('#err-msg');
      if (err) err.textContent = 'Message must be at least 10 characters.';
      valid = false;
    }
    if (!valid) return;

    submitBtn.textContent = 'Sending…';
    submitBtn.disabled = true;

    setTimeout(() => {
      const formWrap = container.querySelector('#nm-contact-form-wrap');
      const success  = container.querySelector('#nm-contact-success');
      const backBtn  = container.querySelector('.nm-contact-back');
      if (formWrap) formWrap.style.display = 'none';
      if (backBtn)  backBtn.style.display  = 'none';
      if (success)  success.style.display  = 'block';
    }, 800);
  });
}

// ---------------------------------------------------------------- Help / FAQ Page

const HELP_STEPS = [
  { i: 'user-round', title: 'Sign in',        desc: 'Google or email — free, 10 stars a day, no card needed.' },
  { i: 'wand',       title: 'Type a prompt',  desc: 'Describe what you want, or start from a template.' },
  { i: 'image',      title: 'Generate',       desc: 'See the star cost up front, then watch it render in seconds.' },
  { i: 'upload',      title: 'Download & keep', desc: "Download in full resolution — it's also saved to your Library." },
];

const HELP_FAQS = [
  { q: 'What can Yieno AI generate today?', a: 'High-fidelity images, generative upscaling and style transformations, and short video clips made from a text prompt or from a picture.' },
  { q: 'How do stars work?', a: 'Every signed-in account receives 10 free stars per day, resetting at midnight UTC. Pictures start at 3 stars (a 2K picture on Nano Banana 2 is 6), editing tools cost 4–8 stars, and video and songs depend on the model, length and sound you pick (the exact price is shown before you generate). Purchased star packs never expire.' },
  { q: 'Do unused daily stars roll over?', a: "No — the 10 free stars are a daily top-up, not a balance that grows. Purchased star packs are different: those never expire. Your balance is topped back up to 10 each day, so free stars never pile up and are not added on top of stars you have bought." },
  { q: 'Where do my generations go?', a: 'Every image and video you generate while signed in is saved to your personal Library, where you can download in full HD, remix, or manage at any time.' },
  { q: 'Is there a free trial?', a: "Yes — 10 compute stars every day, forever, no credit card required." },
  { q: 'How do I get a refund?', a: 'See our Refund Policy for the full terms — in short, unused star packs are refundable within 7 days of purchase.' },
];

function buildHelpPageLegacy() {
  return `
    <div class="nm-legal-page view-enter">
      <span class="nm-stub-pill">Help</span>
      <h1>How Yieno AI works</h1>
      <p class="nm-legal-updated">Four steps from a blank page to a finished image.</p>

      <div class="project-stats-grid" style="margin:24px 0 32px">
        ${HELP_STEPS.map((s, i) => `
          <div class="project-stat glass" style="text-align:left;padding:16px">
            <span style="display:flex;align-items:center;gap:8px">${icon(s.i, 16)} Step ${i + 1}</span>
            <strong style="font-size:15px;display:block;margin-top:8px">${s.title}</strong>
            <p style="font-size:12.5px;color:var(--text-muted);margin-top:4px;font-weight:400">${s.desc}</p>
          </div>`).join('')}
      </div>

      <div class="nm-legal-body">
        <section class="nm-legal-section">
          <h2>Frequently Asked Questions</h2>
        </section>
        ${HELP_FAQS.map(f => `
          <section class="nm-legal-section">
            <h2 style="font-size:15px">${f.q}</h2>
            <p>${f.a}</p>
          </section>`).join('')}
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn btn-primary" href="${viewToPath('studio')}" data-view="studio">Start creating</a>
        <a class="btn btn-outline" href="${viewToPath('contact')}" data-view="contact">Still need help? Contact us</a>
      </div>
    </div>`;
}

function bindHelpEventsLegacy(target) {
  target.querySelectorAll('a[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.dataset.view);
    });
  });
}

// ---------------------------------------------------------------- Platform Status Page

function buildStatusPageLegacy() {
  const SYSTEMS = [
    { name: 'Image Synthesis Engine (8K Diffusion)', status: 'Operational', latency: '1.42s', uptime: '99.99%', desc: 'High-throughput cluster running photorealistic and styling checkpoints' },
    { name: 'Yieno AI Assistant (Chat & Prompt Refiner)', status: 'Operational', latency: '140ms', uptime: '100.0%', desc: 'Intelligent prompt guidance and scene ideation LLM endpoint' },
    { name: 'Cloud Asset Storage & Global Edge CDN', status: 'Operational', latency: '12ms', uptime: '99.98%', desc: 'Encrypted asset persistence and sub-second asset delivery in 120+ regions' },
    { name: 'User Authentication & OAuth Services', status: 'Operational', latency: '18ms', uptime: '100.0%', desc: 'Google OAuth, email sign-in, and RBAC token issuance' },
    { name: 'Payment Webhooks & Balance Sync (Razorpay)', status: 'Operational', latency: '65ms', uptime: '100.0%', desc: 'Instant star pack delivery and transaction verification' },
    { name: 'Video Motion Engine Cluster', status: 'Standby / Fleet Ready', latency: 'Queued', uptime: '100.0%', desc: 'Dedicated GPU clusters ready for video synthesis rollout' },
  ];

  return `
    <div class="nm-status-page view-enter">
      <div class="nm-status-hero">
        <div class="nm-status-live-badge">
          <span class="footer-status-dot"></span>
          <span>All Systems Operational</span>
        </div>
        <h1 class="nm-status-title">Yieno AI Platform Status</h1>
        <p class="nm-status-sub">Real-time performance metrics, neural GPU availability, and service health across global edge nodes.</p>
      </div>

      <div class="nm-status-metrics-bar">
        <div class="nm-status-metric-card">
          <span class="nm-status-metric-val">99.98%</span>
          <span class="nm-status-metric-lbl">90-Day Uptime SLA</span>
        </div>
        <div class="nm-status-metric-card">
          <span class="nm-status-metric-val">&lt; 1.5s</span>
          <span class="nm-status-metric-lbl">Average 8K Render Speed</span>
        </div>
        <div class="nm-status-metric-card">
          <span class="nm-status-metric-val">0</span>
          <span class="nm-status-metric-lbl">Active Service Incidents</span>
        </div>
        <div class="nm-status-metric-card">
          <span class="nm-status-metric-val">14ms</span>
          <span class="nm-status-metric-lbl">Global CDN Latency</span>
        </div>
      </div>

      <div class="nm-status-systems-deck">
        <h2>Core Infrastructure Health</h2>
        <div class="nm-status-systems-grid">
          ${SYSTEMS.map(sys => `
            <div class="nm-status-system-card">
              <div class="nm-status-card-top">
                <div class="nm-status-name-box">
                  <strong>${sys.name}</strong>
                  <p>${sys.desc}</p>
                </div>
                <span class="nm-status-pill-ok">● ${sys.status}</span>
              </div>
              <div class="nm-status-card-bottom">
                <div class="nm-status-bars-preview" title="90-day unbroken uptime">
                  ${Array(30).fill(0).map(() => `<span class="nm-status-mini-bar"></span>`).join('')}
                </div>
                <div class="nm-status-stats-row">
                  <span>Latency: <strong>${sys.latency}</strong></span>
                  <span>Uptime: <strong>${sys.uptime}</strong></span>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="nm-status-incidents-section">
        <h2>Past Incidents &amp; Maintenance Log</h2>
        <div class="nm-status-incident-item">
          <div class="nm-incident-date">July 14, 2026 · 02:00 UTC</div>
          <div class="nm-incident-info">
            <strong>Scheduled Database &amp; Payment Webhook Optimization</strong>
            <p>Routine indexing and connection pool expansion. Zero downtime observed across active image studio sessions.</p>
            <span class="nm-incident-resolved">✓ Completed &amp; Resolved</span>
          </div>
        </div>
        <div class="nm-status-incident-item">
          <div class="nm-incident-date">June 02, 2026 · 18:30 UTC</div>
          <div class="nm-incident-info">
            <strong>GPU Cluster Expansion &amp; Inpainting Acceleration</strong>
            <p>Added 32 high-memory tensor nodes to the core diffusion cluster. Average generation latency dropped by 38%.</p>
            <span class="nm-incident-resolved">✓ Completed &amp; Resolved</span>
          </div>
        </div>
      </div>

      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindStatusPageLegacy(container) {
  bindStubBack(container);
}

// ---------------------------------------------------------------- Documentation Page

function buildDocsPageLegacy() {
  const GUIDES = [
    {
      iconName: 'wand',
      tag: 'Core Fundamentals',
      title: 'Prompt Engineering & Directives',
      desc: 'Learn how to structure prompts for maximum photorealism. Specify camera gear (e.g. 35mm anamorphic, 85mm f/1.4), volumetric studio lighting, and color grading.',
      code: 'prompt: "Cinematic portrait of cybernetic explorer, soft volumetric rim light, 85mm f/1.4 lens, 8k photorealism --ar 16:9"'
    },
    {
      iconName: 'image',
      tag: 'Aesthetics & Style',
      title: 'Style Modifiers & Preset Rails',
      desc: 'Explore built-in aesthetic styles like 8K Photoreal, Cinematic 35mm, Cyberpunk Glow, Studio Portrait, and Anime Cel to alter diffusion latent seeds in 1 click.',
      code: 'style_preset: "cinematic-35mm" | "8k-photoreal" | "cyberpunk" | "anime-cel"'
    },
    {
      iconName: 'credit-card',
      tag: 'Economics & Limits',
      title: 'Star Allowance & Midnight UTC Resets',
      desc: 'Understand the daily 20 complimentary image stars (automatically refreshed every midnight UTC) and non-expiring lifetime packs purchased via Razorpay.',
      code: 'daily_allowance: 20 stars/day | purchased_packs: lifetime validity'
    },
    {
      iconName: 'shield-check',
      tag: 'Licensing & IP',
      title: 'Commercial IP Ownership & Exporting',
      desc: 'Every asset generated on Yieno AI includes full commercial ownership. Use generated visuals for client campaigns, digital merchandise, and ad creatives royalty-free.',
      code: 'license: "Full Commercial IP" | attribution: "Not required" | export: "PNG/JPG 8K"'
    }
  ];

  return `
    <div class="nm-docs-page view-enter">
      <div class="nm-docs-hero">
        <span class="nm-stub-pill">CREATOR & DEVELOPER GUIDES</span>
        <h1 class="nm-docs-title">Yieno AI Studio Documentation</h1>
        <p class="nm-docs-lead">Everything you need to master prompt crafting, model configurations, star management, and commercial exports.</p>
      </div>

      <div class="nm-docs-grid">
        ${GUIDES.map(g => `
          <div class="nm-docs-card">
            <div class="nm-docs-card-header">
              <div class="nm-docs-icon">${icon(g.iconName, 20)}</div>
              <span class="nm-docs-tag">${g.tag}</span>
            </div>
            <h3 class="nm-docs-card-title">${g.title}</h3>
            <p class="nm-docs-card-desc">${g.desc}</p>
            <div class="nm-docs-code-block">
              <code>${g.code}</code>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="nm-docs-api-demo">
        <div class="nm-docs-api-left">
          <span class="nm-stub-pill">API REFERENCE (PREVIEW)</span>
          <h2>Direct Neural Studio Integration</h2>
          <p>Yieno AI provides a RESTful synthesis endpoint for developers, creative agencies, and automated workflows.</p>
          <div style="display:flex;gap:12px;margin-top:16px;flex-wrap:wrap">
            <a class="btn btn-primary nm-magnetic" href="${viewToPath('image')}" data-view="image">⚡ Try in Studio</a>
            <a class="btn btn-outline nm-magnetic" href="${viewToPath('contact')}" data-view="contact">Request API Key</a>
          </div>
        </div>
        <div class="nm-docs-code-box">
          <pre><code>// Example Yieno AI Synthesis Request
POST https://api.yieno.ai/v1/generate/image
Content-Type: application/json
Authorization: Bearer YOUR_API_KEY

{
  "prompt": "Studio product hero of fragrance bottle on obsidian rock",
  "aspect_ratio": "1:1",
  "style": "8k-photoreal",
  "guidance_scale": 7.5,
  "output_format": "png",
  "commercial_license": true
}</code></pre>
        </div>
      </div>

      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindDocsPageLegacy(container) {
  bindStubBack(container);
  container.querySelectorAll('button[data-view], a[data-view]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: btn.dataset.view }));
    });
  });
}

// The journal markup lives in YienoPages.js; the detail modal / remix handlers below
// read the list from here, so it is remembered whenever the page is built.
function buildLibraryPage(state) {
  currentLibraryGenerations = Array.isArray(state) ? state : [];
  return buildLibraryPageD(state);
}

// ---------------------------------------------------------------- Yieno-design page bindings
// (markup lives in components/YienoPages.js; these wire it to the router/auth)
const openAuth = () => document.dispatchEvent(new CustomEvent('auth:open'));
const isSignedIn = async () => Boolean(await getCurrentUser());

function bindHelpEvents(target) { bindHelpPage(target, { navigate }); }
function bindAboutPage(container) { bindStubBack(container); bindAboutPageD(container, { navigate, openAuth, isSignedIn }); }
function bindContactForm(container) { bindStubBack(container); bindContactFormD(container); }
function bindStatusPage(container) { bindStubBack(container); }
function bindDocsPage(container) {
  bindStubBack(container);
  container.querySelectorAll('a[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.dataset.view);
    });
  });
}

// ---------------------------------------------------------------- Footer event binding

function bindFooterEvents(container) {
  container.querySelector('.footer-logo-btn')?.addEventListener('click', () => navigate('discovery'));
  container.querySelector('.footer-logo-btn')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate('discovery'); }
  });
  container.querySelectorAll('.footer-link[data-view], .footer-legal-link[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.dataset.view);
    });
  });
  container.querySelector('#footer-start-free')?.addEventListener('click', () => navigate('studio'));
}

// ---------------------------------------------------------------- Footer

function buildFooterLegacy() {
  const COLS = [
    { title: 'Product', links: [
      { label: 'Studio Suite',      view: 'studio' },
      { label: 'Image Studio',      view: 'image' },
      { label: 'AI Assistant',      view: 'chat', badge: 'Free' },
      { label: 'Video Studio',      view: 'video' },
      { label: 'Template Deck',     view: 'templates' },
      { label: 'Pricing & Plans',   view: 'pricing' },
    ]},
    { title: 'Capabilities', links: [
      { label: '8K Photorealism',       view: 'image' },
      { label: 'Commercial Upscaling',  view: 'image' },
      { label: 'Prompt Engineering',    view: 'chat' },
      { label: 'Background Replacement',view: 'image' },
      { label: 'Style Directions',      view: 'discovery' },
    ]},
    { title: 'Resources', links: [
      { label: 'Help Center & FAQ', view: 'help' },
      { label: 'Platform Status',   view: 'status' },
      { label: 'Documentation',     view: 'docs' },
    ]},
    { title: 'Company', links: [
      { label: 'About Us',             view: 'about' },
      { label: 'Privacy Policy',       view: 'privacy' },
      { label: 'Terms & Conditions',   view: 'terms' },
      { label: 'Refund Policy',        view: 'refund' },
      { label: 'Contact Support',      view: 'contact' },
    ]},
  ];

  return `
    <div class="footer-inner">
      <div class="nm-footer-hero-cta">
        <div class="nm-footer-cta-left">
          <span class="nm-footer-cta-pill">✨ INSTANT STUDIO ACCESS</span>
          <h3 class="nm-footer-cta-h3">Start generating studio-grade visuals in seconds.</h3>
          <p class="nm-footer-cta-sub">10 free stars daily • No credit card required • Full commercial IP rights included</p>
        </div>
        <div class="nm-footer-cta-right">
          <button class="btn btn-primary btn-lg nm-magnetic" id="footer-start-free" type="button">
            ⚡ Create First Asset Free
          </button>
          <a class="btn btn-outline btn-lg nm-magnetic" href="${viewToPath('templates')}" data-view="templates">
            Explore Templates
          </a>
        </div>
      </div>

      <div class="footer-top">
        <div class="footer-brand-col">
          <div class="logo-mark footer-logo-btn" role="button" tabindex="0" id="footer-logo">
            <div class="logo-icon">Y</div>
            <span class="footer-brand-title">Yieno AI</span>
          </div>
          <p class="footer-brand-desc">The intelligent creative suite for next-generation visual assets, and high-resolution imagery.</p>
        </div>

        ${COLS.map(col => `
          <div class="footer-nav-col">
            <div class="footer-col-title">${col.title}</div>
            ${col.links.map(l => `
              <a class="footer-link" href="${viewToPath(l.view)}" data-view="${l.view}">
                <span>${l.label}</span>
                ${l.badge ? `<span class="footer-link-badge ${l.badge.toLowerCase() === 'soon' ? 'footer-link-badge--soon' : l.badge.toLowerCase() === 'live' ? 'footer-link-badge--live' : 'footer-link-badge--free'}">${l.badge}</span>` : ''}
              </a>`).join('')}
          </div>`).join('')}
      </div>

      <div class="footer-bottom">
        <div class="footer-bottom-left">
          <span class="footer-copyright">© 2026 Yieno AI Inc. All rights reserved.</span>
          <span class="footer-sub-copyright">Crafted for ambitious creators & brands worldwide.</span>
        </div>
        <div class="footer-bottom-links">
          <a class="footer-legal-link" href="${viewToPath('privacy')}" data-view="privacy">Privacy Policy</a>
          <span class="footer-sep">•</span>
          <a class="footer-legal-link" href="${viewToPath('terms')}"   data-view="terms">Terms &amp; Conditions</a>
          <span class="footer-sep">•</span>
          <a class="footer-legal-link" href="${viewToPath('refund')}"  data-view="refund">Refund Policy</a>
          <span class="footer-sep">•</span>
          <a class="footer-legal-link" href="${viewToPath('contact')}" data-view="contact">Contact</a>
          <span class="footer-sep">•</span>
          <a class="footer-legal-link" href="${viewToPath('help')}"    data-view="help">Help &amp; FAQ</a>
          <span class="footer-sep">•</span>
          <a class="footer-legal-link" href="${viewToPath('about')}"   data-view="about">About</a>
        </div>
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Router

const VIEWS = [
  'discovery', 'studio', 'image', 'image-create', 'video', 'sound', 'templates', 'video-templates', 'library', 'chat', 'pricing', 'settings', 'help',
  'model-video-engine', 'model-image-generation', 'model-music-sync',
  'docs', 'status', 'about', 'privacy', 'terms', 'refund', 'contact', 'not-found',
  // Gated tool pages — routed and nav-linked now (see toolsConfig.js), built
  // out in Phase 3; until then the default case below renders an honest
  // "still being built" stub instead of a blank page.
  'video-text', 'video-image', 'video-smart-shot', 'video-edit', 'video-motion', 'video-lip-sync', 'video-relight',
  'image-variations', 'image-upscale', 'image-expand', 'image-edit', 'image-background', 'image-face-swap',
  // Sound — all three tools are fully live (see toolsConfig.js), unlike the
  // gated rows above.
  'sound-create', 'sound-speech', 'sound-effects',
];

// Two layouts, one shell: MARKETING views (home + informational/legal pages)
// get the top navbar only; everything else (studio, every tool, library,
// account) is an APP view and keeps the left rail beside it. This is the
// only thing that decides whether .nm-rail is visible — see the
// .nm-layout-marketing rule in styles.css. Deliberately an allow-list of the
// smaller "no rail" set rather than the other way around, so a new view
// added later defaults to the app layout (rail shown) unless explicitly
// opted out here.
const MARKETING_VIEWS = [
  'discovery', 'pricing', 'templates', 'help', 'video',
  'privacy', 'terms', 'refund', 'contact', 'about', 'docs', 'status', 'not-found',
  'model-video-engine', 'model-image-generation', 'model-music-sync',
];

// Studio-area pages that carry the sidebar (design boards Studio, Pictures, Video,
// Sound, Guide, Dream Journal, Account). Workspaces (Create Image, photo tools,
// video create, sound composers) are full-width with the top nav only.
const SIDEBAR_VIEWS = ['studio', 'image', 'sound', 'chat', 'library', 'settings'];

const STUB_PAGES = {
  'model-video-engine':     { title: 'Video Engine',          desc: 'Our video generation model — cinematic quality, tuned for short-form and broadcast content.' },
  'model-image-generation': { title: 'Image Generation',      desc: 'Generate studio-quality images from text prompts, with photorealistic and artistic style options.' },
  'model-music-sync':       { title: 'Music Sync',            desc: 'AI that synchronises your visuals to music beats automatically — mood, tempo and genre detection built in.' },
};

let currentView = null;

// Shared 3D tilt-in entrance for the simple static/stub pages below (library,
// pricing, settings, privacy, etc.) — a subtle perspective+rotateX flip in
// place of a flat fade, so every navigation reads as having real depth.
// Skipped entirely under reduced-motion; falls back to the plain fade.
function pageEnter3D(target) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  animate(
    target,
    { opacity: [0, 1], transform: ['translateY(14px)', 'translateY(0)'] },
    { duration: 0.2, easing: 'ease-out' }
  );
}

// Full bold 3D particle background runs on landing/marketing pages; tool
// pages (image/chat/video/library/settings/etc.) get the static CSS gradient
// fallback only (see .nm-field-fallback) — people work there, so it stays
// fast and non-distracting rather than carrying WebGL/render-loop cost.
const LANDING_VIEWS = ['discovery', 'studio', 'templates', 'pricing', 'help'];

let releaseGlass = () => {};

function renderView(view, options = {}) {
  if (!VIEWS.includes(view)) view = 'not-found';
  releaseGlass();
  releaseGlass = () => {};

  // The home hero scene (pinned scroll + optional 3D canvas) only lives on Home.
  if (view !== 'discovery') unmountHome();
  unmountHubs();

  // Every view container is now created on first visit instead of hand-listed
  // in index.html — [id^="view-"] catches both the original static set and
  // any created here, so adding a route never means touching index.html.
  document.querySelectorAll('[id^="view-"]').forEach(el => { el.style.display = 'none'; });

  let target = document.getElementById(`view-${view}`);
  if (!target) {
    target = document.createElement('div');
    target.id = `view-${view}`;
    document.getElementById('content-area').insertBefore(target, document.getElementById('footer-root'));
  }
  target.style.display = 'block';

  setActiveNav(view);
  setHeaderHeroMode(view === 'discovery'); // only the homepage has a hero backdrop for the navbar to sit over
  document.getElementById('footer-root')?.classList.toggle('nm-footer--dawn', view === 'discovery'); // Home ends in the dawn section

  // Clear previous content for dynamic views
  if (!['discovery', 'templates'].includes(view)) {
      target.innerHTML = '';
  }

  switch (view) {
    case 'discovery':
      // Home must never come apart into a blank page or a 404 just because
      // one widget on it throws — the view div is already visible (see
      // target.style.display='block' above); a caught error just leaves
      // whatever partial content rendered, instead of an uncaught exception
      // bubbling up and leaving the page looking broken.
      try {
        mountHome(target);
      } catch (err) {
        console.error('[Yieno AI] Home failed to fully render:', err);
      }
      break;
    case 'studio':
      mountStudioHubV2(target);
      break;
    case 'image':
      // Section landing — a grid of every image tool (Create Image live,
      // the rest gated). Mirrors 'video' below exactly; the real composer
      // lives at its own route, 'image-create', not inline on this page.
      mountPicturesHub(target);
      break;
    case 'image-create':
      mountImageStudio(target, options);
      break;
    case 'video':
      mountVideoHub(target);
      break;
    case 'sound':
      // Section landing — a grid of every Sound tool (all three fully
      // live). Mirrors 'image'/'video' above; Create Music's own composer
      // lives at its own route, 'sound-create', not inline on this page.
      mountSoundHub(target);
      break;
    case 'sound-create':
      mountSoundStudio(target);
      break;
    case 'templates':
      mountIdeas(target, options);
      break;
    case 'video-templates':
      mountIdeas(target, { mode: 'video' });
      break;
    case 'chat':
      mountChat(target, options);
      break;
    case 'library': {
      target.innerHTML = buildLibraryPage('loading');
      pageEnter3D(target);
      getCurrentUser().then(user => {
        if (currentView !== 'library') return;
        if (!user) {
          target.innerHTML = buildLibraryPage(null);
          bindLibraryEvents(target);
          return;
        }
        getMyGenerations().then(items => {
          if (currentView !== 'library') return;
          target.innerHTML = buildLibraryPage(items);
          bindLibraryEvents(target);
        }).catch(() => {
          if (currentView !== 'library') return;
          target.innerHTML = buildLibraryPage('error');
          bindLibraryEvents(target);
        });
      }).catch(() => {
        target.innerHTML = buildLibraryPage(null);
        bindLibraryEvents(target);
      });
      break;
    }
    case 'help':
      target.innerHTML = buildHelpPage();
      bindHelpEvents(target);
      pageEnter3D(target);
      break;
    case 'pricing': {
      target.innerHTML = buildPricingPage();
      bindPricingEvents(target);
      initCloudDividers(target);
      pageEnter3D(target);
      // Re-render with the real balance once it arrives — the placeholder
      // above (no balance strip) is just what's visible before the first
      // paint. Anonymous visitors have no balance to fetch (api/billing.js
      // has no anonymous path), so only bother for a signed-in user.
      getCurrentUser().then(user => {
        if (!user || currentView !== view) return;
        return getMyCredits().then(account => {
          if (currentView !== view) return; // user navigated away before this resolved
          target.innerHTML = buildPricingPage(account);
          bindPricingEvents(target);
        });
      }).catch(() => {}); // keep the fallback rendering — never block the page on this
      break;
    }
    case 'settings': {
      target.innerHTML = buildSettingsPage(null);
      pageEnter3D(target);
      getCurrentUser().then(user => {
        if (currentView !== 'settings') return; // user navigated away before this resolved
        target.innerHTML = buildSettingsPage(user);
        bindSettingsEvents(target);
        if (user) {
          refreshSettingsBalance(target);
          refreshSettingsBilling(target);
        }
      }).catch(() => {});
      bindSettingsEvents(target);
      break;
    }
    case 'privacy':
      target.innerHTML = buildPrivacyPage();
      bindStubBack(target);
      pageEnter3D(target);
      break;
    case 'terms':
      target.innerHTML = buildTermsPage();
      bindStubBack(target);
      pageEnter3D(target);
      break;
    case 'refund':
      target.innerHTML = buildRefundPolicyPage();
      bindStubBack(target);
      pageEnter3D(target);
      break;
    case 'about':
      target.innerHTML = buildAboutPage();
      bindAboutPage(target);
      pageEnter3D(target);
      break;
    case 'contact':
      target.innerHTML = buildContactPage();
      bindContactForm(target);
      pageEnter3D(target);
      break;
    case 'status':
      target.innerHTML = buildStatusPage();
      bindStatusPage(target);
      pageEnter3D(target);
      break;
    case 'docs':
      target.innerHTML = buildDocsPage();
      bindDocsPage(target);
      pageEnter3D(target);
      break;
    case 'not-found':
      target.innerHTML = buildNotFoundPage();
      bindStubBack(target);
      pageEnter3D(target);
      break;
    default: {
        const tool = toolByView(view);
        if (tool) {
          if (tool.id === 'textToVideo') {
            mountVideoStudio(target, options);
          } else if (tool.id === 'imageToVideo') {
            mountImageToVideoStudio(target, options);
          } else if (tool.comingSoon) {
            // built but held back (toolsConfig.js): say so plainly instead of opening the studio
            target.innerHTML = buildStubPage(tool.title, tool.desc);
            bindStubBack(target);
            pageEnter3D(target);
          } else if (tool.id === 'smartShot') {
            mountSmartShotStudio(target, options);
          } else if (tool.section === 'video') {
            mountVideoToolStudio(target, tool, options);
          } else if (tool.section === 'image') {
            mountLiveImageToolPage(target, tool, options);
          } else if (tool.section === 'sound') {
            // createMusic has its own explicit route/case above
            // ('sound-create' -> mountSoundStudio) since it needs the
            // richer two-tier composer; textToSpeech/soundEffects land
            // here since they're flat single-model tools, same shape as
            // LiveImageToolPage.js's edit tools.
            mountLiveSoundToolPage(target, tool);
          } else if (tool.status === 'soon') {
            mountGatedToolPage(target, tool);
          } else {
            target.innerHTML = buildStubPage(tool.title, tool.desc);
            bindStubBack(target);
            pageEnter3D(target);
          }
        } else if (STUB_PAGES[view]) {
            const { title, desc } = STUB_PAGES[view];
            target.innerHTML = buildStubPage(title, desc);
            bindStubBack(target);
            pageEnter3D(target);
        }
        break;
    }
  }

  // Liquid-glass lenses on the header nav pill.
  try {
    releaseGlass = applyLiquidGlass(document);
  } catch (err) {
    console.warn('[Yieno AI] liquid glass error:', err);
  }

  if (window._nmLenis) {
    window._nmLenis.scrollTo(0, { immediate: true });
  } else {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

// Keeps <title>, meta description, canonical link and OG/Twitter tags in
// sync with the current route — the whole reason these are real URLs
// instead of just an in-memory view name is so each page is independently
// describable/shareable, and that only works if these tags actually change.
function updateMetaTags(view) {
  const meta = ROUTE_MAP[view];
  if (!meta) return;
  document.title = meta.title;
  const setAttr = (selector, attr, value) => {
    const el = document.querySelector(selector);
    if (el) el.setAttribute(attr, value);
  };
  setAttr('meta[name="description"]', 'content', meta.description);
  setAttr('meta[property="og:title"]', 'content', meta.title);
  setAttr('meta[property="og:description"]', 'content', meta.description);
  setAttr('meta[property="og:url"]', 'content', canonicalUrl(view));
  setAttr('meta[name="twitter:title"]', 'content', meta.title);
  setAttr('meta[name="twitter:description"]', 'content', meta.description);
  setAttr('link[rel="canonical"]', 'href', canonicalUrl(view));

  // Unknown-URL pages shouldn't be indexed — everything else is.
  let robots = document.querySelector('meta[name="robots"]');
  if (view === 'not-found') {
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex');
  } else if (robots) {
    robots.remove();
  }
}

// A blank/root path or view id must always resolve to the real homepage —
// checked explicitly and first, before VIEW_REDIRECTS or the VIEWS.includes()
// catch-all below get a chance to send it to 'not-found' instead. This is a
// second guard in front of pathToView()'s own '/' → 'discovery' mapping (see
// routes.js), so a future ROUTE_MAP edit can't silently regress home into a
// 404 by leaving '/' unmapped.
function isHomePath(view) {
  // "/index.html" is what opening the file directly serves (VS Code's Live
  // Server, or any static host with no rewrite) — must resolve to home the
  // same as "/" and "", not fall through to pathToView() and risk 404.
  return !view || view === '/' || view === '' || /^\/index\.html$/i.test(view);
}

function navigate(detail, { skipHistory = false } = {}) {
  let view    = detail;
  let options = {};

  if (detail && typeof detail === 'object') {
    view    = detail.view;
    options = detail;
  }

  if (isHomePath(view)) view = 'discovery';
  else if (VIEW_REDIRECTS[view]) view = VIEW_REDIRECTS[view]; // old/removed views redirect instead of 404ing
  if (!VIEWS.includes(view)) view = 'not-found';
  // Allow re-navigating to the same view, especially for 'image' with different options
  // if (view === currentView && view !== 'image') return;
  currentView = view;

  // Set synchronously (not inside the 180ms-deferred renderView() below) so
  // there's no visible flash of the rail on a fresh load — by the time
  // #main-app is made visible in initApp(), this has already run.
  document.getElementById('nm-app-shell')?.classList.toggle('nm-layout-marketing', !SIDEBAR_VIEWS.includes(view));
  setMobileCtaView({ marketing: MARKETING_VIEWS.includes(view) }); // "Start Free" bar: logged-out + marketing pages only

  if (!skipHistory) {
    const path = viewToPath(view);
    let targetUrl = path;
    const q = new URLSearchParams();
    if (options.template) q.set('template', options.template);
    if (options.model) q.set('model', options.model);
    const qs = q.toString();
    if (qs) targetUrl += `?${qs}`;
    if (location.pathname + location.search !== targetUrl) history.pushState({ view, ...options }, '', targetUrl);
  }
  updateMetaTags(view);

  const contentArea = document.getElementById('content-area');

  // Page transition — smooth opacity fade without persistent container transform (which would break position:fixed coordinate space)
  if (contentArea) {
    contentArea.style.opacity = '0';
    contentArea.style.transition = 'opacity 0.15s ease';
  }

  setTimeout(() => {
    renderView(view, options);
    if (contentArea) {
      contentArea.style.opacity = '1';
      setTimeout(() => {
        contentArea.style.opacity = '';
        contentArea.style.transition = '';
        contentArea.style.transform = '';
        if (window.ScrollTrigger) window.ScrollTrigger.refresh();
      }, 180);
    }
  }, 150);
}

// ---------------------------------------------------------------- App init

function initCursor() {
  // Use clean standard native pointer; prevents edge artifacts and visual obstruction
  return;
}

// Magnetic CTAs — any element marked .nm-magnetic pulls toward the cursor
// within its own bounds as the pointer nears, springing back on leave. Bound
// once via document-level delegation (not per-element) since the SPA router
// replaces most of the DOM on every navigation — a delegated listener never
// needs re-binding after a re-render, unlike listeners attached to the
// buttons themselves.
function initMagneticCTAs() {
  if (window.matchMedia('(hover: none), (prefers-reduced-motion: reduce)').matches) return;
  let current = null;
  document.addEventListener('mousemove', (e) => {
    const el = e.target.closest?.('.nm-magnetic') || null;
    if (el !== current) {
      if (current) current.style.transform = '';
      current = el;
    }
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    el.style.transform = `translate(${(relX * 0.25).toFixed(1)}px, ${(relY * 0.25).toFixed(1)}px)`;
  }, { passive: true });
  document.addEventListener('mouseleave', () => {
    if (current) { current.style.transform = ''; current = null; }
  });
}

function initLenis() {
  const Lenis = window.Lenis;
  if (!Lenis) return;
  // duration+easing (not lerp) is what gives the slow, weighty "settling"
  // catch-up feel — lerp's continuous exponential decay reads twitchier at
  // any value low enough to still feel responsive. Skipped under reduced-
  // motion so the page just scrolls natively instead of being artificially
  // slowed down for someone who's asked for less motion, not more of it.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;
  const lenis = new Lenis({ duration: 1.0, smoothWheel: true, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  window._nmLenis = lenis;
  // Lenis 1.0.x hijacks every wheel event unless the target sits inside a
  // [data-lenis-prevent] element, so inner scroll boxes (library strip, panels,
  // textareas, dropdown lists) ignored the mouse wheel. Tag any genuinely
  // scrollable ancestor on the way down; this capture listener on document
  // runs before Lenis' own wheel listener on window.
  document.addEventListener('wheel', (e) => {
    for (let el = e.target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (el.nodeType !== 1 || el.hasAttribute('data-lenis-prevent')) continue;
      if (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) continue;
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX)) { el.setAttribute('data-lenis-prevent', ''); break; }
    }
  }, { capture: true, passive: true });

  // When GSAP is around, drive Lenis off gsap.ticker instead of a separate
  // requestAnimationFrame loop, and feed its scroll position into
  // ScrollTrigger — without this, ScrollTrigger-driven effects (the
  // pinned/scrub "How it works" moment on Home) read stale scroll positions
  // while Lenis is still easing toward the target, and visibly lag behind.
  // Running both a manual rAF loop AND gsap.ticker would call lenis.raf()
  // twice per frame, so this replaces the loop rather than adding to it.
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    return;
  }

  let rafId;
  function raf(time) { lenis.raf(time); rafId = requestAnimationFrame(raf); }
  rafId = requestAnimationFrame(raf);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(rafId);
    else rafId = requestAnimationFrame(raf);
  });
}

function initApp() {
  installStarify();
  initYienoFx();
  loadFreeDaily();
  initCursor();
  initLenis();
  initMagneticCTAs();
  initToastListener();

  const mainApp  = document.getElementById('main-app');
  const footerEl = document.getElementById('footer-root');

  if (!mainApp) {
    console.error('Critical: #main-app not found');
    return;
  }

  mountHeader(document.getElementById('header-root'));
  mountSidebar(document.getElementById('sidebar-root'));

  if (footerEl) {
    footerEl.innerHTML = buildFooter();
    bindFooterEvents(footerEl);
  }


  mainApp.style.display = 'block';
  // Never hide the complete application behind an animation. If a browser
  // throttles/cancels Web Animations during first paint, the old fade could
  // leave the shell permanently transparent while its background kept running.
  mainApp.style.opacity = '1';

  // Resolve whatever URL the browser is actually showing — direct loads,
  // refreshes and shared links must all render the matching page instead
  // of always falling back to Home. skipHistory: true because the browser
  // already has this exact URL; there's nothing new to push. The root path
  // is checked explicitly and first — never left to fall through to
  // pathToView()'s '?? not-found' fallback — so home can never 404 on a
  // fresh load or hard refresh.
  const searchParams = new URLSearchParams(location.search);
  const searchOptions = Object.fromEntries(searchParams.entries());
  const initialView = isHomePath(location.pathname) ? 'discovery' : (pathToView(location.pathname) ?? 'not-found');
  navigate({ view: initialView, ...searchOptions }, { skipHistory: true });

  // Back/forward: the browser has already changed location.pathname by the
  // time this fires, so just resolve+render — pushing again would fork history.
  window.addEventListener('popstate', (e) => {
    currentView = null; // force a re-render even if the resolved view name repeats
    const sp = new URLSearchParams(location.search);
    const spOptions = Object.fromEntries(sp.entries());
    const stateOptions = (e.state && typeof e.state === 'object') ? e.state : {};
    const view = isHomePath(location.pathname) ? 'discovery' : (pathToView(location.pathname) ?? 'not-found');
    navigate({ view, ...spOptions, ...stateOptions }, { skipHistory: true });
  });

  document.addEventListener('nav:navigate', (e) => navigate(e.detail));
  document.addEventListener('timeline:export', () => {
    showToast({ type: 'success', title: t('toast.export'),    message: t('toast.export.msg') });
    setTimeout(() => {
      showToast({ type: 'success', title: t('toast.download'), message: t('toast.download.msg') });
    }, 2200);
  });

  document.addEventListener('lang:changed', () => {
    mountHeader(document.getElementById('header-root'));
    const footer = document.getElementById('footer-root');
    if (footer) {
        footer.innerHTML = buildFooter();
        bindFooterEvents(footer);
    }
    const saved = currentView;
    currentView = null;
    navigate(saved ?? 'discovery');
  });
}

// ---------------------------------------------------------------- Bootstrap

// The site is fully browsable without an account — login is optional
// and triggered on demand (see HeaderPanel's "Log in" affordance), not
// a gate blocking first paint. Start immediately.
let _appStarted = false;
function startAppOnce() {
  if (_appStarted) return;
  _appStarted = true;
  initApp();
}

// A successful sign-in just dismisses whatever triggered it — the app
// is already running, so there's nothing else to "start".
document.addEventListener('auth:success', () => {});
initMobileCta();

// Any element (e.g. the header's "Log in" button) can request the
// optional sign-in modal via this event, instead of it being forced on load.
document.addEventListener('auth:open', () => {
  mountAuthPortal(document.getElementById('auth-portal-root'));
});

startAppOnce();
