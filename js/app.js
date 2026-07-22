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
import { mountHeader }                  from './components/HeaderPanel.js';
import { mountSidebar, setActiveNav }   from './components/NavigationSidebar.js';
import { mountDiscovery, mountExplore, stopHeroParallax, stopDepthLayers } from './components/DiscoveryFeed.js';
import { stopParticleField } from './services/particleField.js';
import { mountCreatorCanvas }           from './components/CreatorCanvas.js';
import { mountTemplates }               from './components/TemplateLibrary.js';
import { mountChat }                    from './components/ChatPanel.js';
import { t }                            from './services/i18n.js';
import { showToast, initToastListener } from './services/toastManager.js';
import { fetchCredits }                 from './services/videoApi.js';
import { icon }                         from './services/icons.js';
import { getCurrentUser, signOut }      from './services/supabaseClient.js';
import { getBillingHistory, getMyCredits } from './services/payments.js';
import { showOutOfCreditsModal }        from './services/creditsModal.js';
import { getMyGenerations, deleteGeneration } from './services/generations.js';
import { ROUTE_MAP, VIEW_REDIRECTS, viewToPath, pathToView, canonicalUrl } from './services/routes.js';
import { FREE_TIER_CTA } from './services/copy.js';

// ---------------------------------------------------------------- Pricing Page v3.0 (USD Global)

// Real API cost (approx): image ≈ $0.02, 5s video ≈ $0.45-0.90 — so free
// is generous with images, strict with video. Rate/plan numbers here
// mirror yieno-ai-api's CREDIT_COSTS/CREDIT_DEFAULTS (lib/redis.js); the
// live `rates` fetched from GET /api/credits is what actually gets
// charged and is preferred whenever available — these are the display
// fallback if that fetch fails.
const FALLBACK_RATES = { image: 1, video_5s: 15, video_10s: 30, chat: 0 };
const RATE_LABELS = {
  image:    { i: 'image', label: '1 Image generation' },
  video_5s: { i: 'video', label: '5s Video (free tier)' },
  video_10s:{ i: 'video', label: '10s Video' },
  chat:     { i: 'message-square', label: 'AI Chat' },
};

function buildPricingPage(account = {}) {
  const plan  = account.plan || 'free';
  const rates = account.rates || FALLBACK_RATES;

  const TIERS = [
    {
      key: 'free', name: 'FREE', priceMonthly: 0, credits: '20 credits / day',
      features: [
        '20 image credits / day — resets midnight UTC',
        'Video generation — coming soon',
        'Watermarked exports',
      ],
    },
    {
      key: 'starter', name: 'STARTER', priceMonthly: 19, credits: '500 credits / mo',
      features: [
        '500 credits / month, rolls over',
        '≈ 33 videos, or 500 images, or a mix',
        'No watermark, standard queue',
      ],
    },
    {
      key: 'pro', name: 'PRO', priceMonthly: 49, credits: '1,500 credits / mo', popular: true, badge: 'MOST POPULAR',
      features: [
        '1,500 credits / month, rolls over',
        '≈ 100 videos',
        'Priority queue, 10s clips, premium model access',
      ],
    },
  ];

  const FAQS = [
    {
      q: 'What happens when my credits run out?',
      a: 'Free plan: 20 image credits reset every midnight UTC. Paid plans get a monthly credit pool that rolls over — unused credits carry to next month.',
    },
    {
      q: 'Why is video more expensive than images?',
      a: 'A 5-second AI video costs roughly 25-45x more to generate than an image in real API costs. Credit rates reflect that directly — 1 credit for an image, 15 for a 5s video, 30 for a 10s video.',
    },
    {
      q: 'Can I top up without a subscription?',
      a: 'Yes — a one-time 200-credit top-up is available on any plan for $9 and never expires.',
    },
    {
      q: 'Is there a free trial?',
      a: 'The Free plan includes 20 image credits every day, forever — no credit card required.',
    },
  ];

  const checkIcon = `<svg class="pricing-feature-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  const tiersHtml = TIERS.map(tier => {
    const isCurrent = tier.key === plan;
    return `
    <div class="pricing-card${tier.popular ? ' popular' : ''}">
      ${tier.popular ? `<div class="popular-badge">${tier.badge}</div>` : ''}
      <div class="pricing-card-top">
        <div class="pricing-tier-name">${tier.name}</div>
        <div class="pricing-price">
          <span class="pricing-amount">${tier.priceMonthly === 0 ? 'Free' : `$${tier.priceMonthly}`}</span>
          ${tier.priceMonthly > 0 ? `<span class="pricing-period">/mo</span>` : ''}
        </div>
        <div class="pricing-credits">${tier.credits}</div>
      </div>
      <div class="pricing-features">
        ${tier.features.map(f => `<div class="pricing-feature">${checkIcon}<span>${f}</span></div>`).join('')}
      </div>
      <button class="btn ${tier.popular ? 'btn-primary' : 'btn-outline'} btn-full pricing-cta-btn" data-tier="${tier.name}" ${isCurrent ? 'disabled' : ''} style="margin-top:auto">
        ${isCurrent ? 'Current Plan' : `Get ${tier.name}`}
      </button>
    </div>`;
  }).join('');

  const costsHtml = Object.keys(RATE_LABELS).map(key => {
    const meta = RATE_LABELS[key];
    const cost = rates[key];
    if (cost === undefined) return '';
    return `
    <div class="credit-cost-item">
      <div class="credit-cost-icon">${icon(meta.i, 20)}</div>
      <div>
        <div class="credit-cost-label">${meta.label}</div>
        <div class="credit-cost-value">${cost === 0 ? 'Free' : `${cost} Credit${cost === 1 ? '' : 's'}`}</div>
      </div>
    </div>`;
  }).join('');

  const faqHtml = FAQS.map((faq, i) => `
    <div class="faq-item" id="faq-${i}">
      <button class="faq-q" data-faq="${i}" type="button">
        <span>${faq.q}</span>
        <svg class="faq-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="faq-a" id="faq-ans-${i}" style="display:none">${faq.a}</div>
    </div>`).join('');

  const balanceHtml = account.credits !== undefined ? `
    <div class="pricing-balance-strip">
      <span>You're on <strong>${plan.toUpperCase()}</strong></span>
      <span>·</span>
      <span>${account.credits} / ${account.max} credits ${plan === 'free' ? 'today' : 'this cycle'}</span>
    </div>` : '';

  return `
    <div class="pricing-wrap view-enter">
      <section class="pricing-hero glass">
        <span class="section-eyebrow">Plans &amp; Credits</span>
        <h1>Honest pricing. No hidden burn rate.</h1>
        <p>The credit cost of every action is visible before you generate. Cancel anytime.</p>
        ${balanceHtml}
      </section>

      <div class="pricing-grid">${tiersHtml}</div>

      <p class="pricing-checkout-note">${icon('credit-card', 13)} Card checkout via Stripe is coming soon — plans above reflect real pricing, but upgrading isn't live yet.</p>

      <div class="credit-costs premium-section">
        <div class="credit-costs-title">Credit Cost Reference — the same rate you're charged, no drift</div>
        <div class="credit-cost-grid">${costsHtml}</div>
      </div>

      <div class="topup-card premium-section">
        <div class="topup-row">
          <div>
            <div class="credit-costs-title" style="margin-bottom:2px">Need a few more, right now?</div>
            <p style="color:var(--text-muted);font-size:13px;margin:0">200 credits for $9 — one-time, never expires.</p>
          </div>
          <button class="btn btn-outline" id="topup-btn">Top up $9</button>
        </div>
      </div>

      <div class="faq-section premium-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          Frequently Asked Questions
        </div>
        <div class="faq-list">${faqHtml}</div>
      </div>
    </div>`;
}

function bindPricingEvents(container) {
  container.querySelectorAll('.pricing-cta-btn, #topup-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      showToast({ type: 'info', title: 'Coming soon', message: 'Payments aren\'t connected yet — check back shortly.' });
    });
  });

  // FAQ accordion
  container.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.faq;
      const ans = container.querySelector(`#faq-ans-${idx}`);
      const icon = btn.querySelector('.faq-icon');
      const isOpen = ans.style.display !== 'none';
      ans.style.display = isOpen ? 'none' : 'block';
      if (icon) icon.style.transform = isOpen ? '' : 'rotate(180deg)';
    });
  });
}

// ---------------------------------------------------------------- Settings Page

function buildSettingsPage(user) {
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
                <div style="font-size:16px;font-weight:700">${email}</div>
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
          Credits &amp; Billing
        </div>
        <div class="auto-section-body" style="padding-bottom:16px">
          <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:4px">
            <span id="nm-settings-balance" style="font-size:26px;font-weight:700;color:var(--text-primary)">…</span>
            <span style="font-size:13px;color:var(--text-muted)">image credits</span>
          </div>
          <p style="font-size:12px;color:var(--text-muted);margin:0 0 4px">Plan: <strong id="nm-settings-plan" style="color:var(--text-primary)">…</strong></p>
          <p style="font-size:12px;color:var(--text-muted);margin:0 0 14px">Free daily credits reset at midnight UTC.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="btn-settings-topup">Top up image credits</button>
            <a class="btn btn-outline" id="btn-settings-billing" href="${viewToPath('billing')}" data-view="billing">View billing history</a>
          </div>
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
    showOutOfCreditsModal();
  });
  target.querySelector('#btn-settings-billing')?.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate('billing');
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
    el.textContent = credits;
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

// ---------------------------------------------------------------- Billing history

const PAYMENT_STATUS_LABEL = {
  paid: 'Paid', created: 'Pending', failed: 'Failed', refunded: 'Refunded',
};

function buildBillingHistoryPage(state) {
  // state: null (not signed in) | 'loading' | array of payments (possibly empty)
  let body;
  if (state === null) {
    body = `
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px">You're not signed in.</p>
      <button class="btn btn-primary" id="btn-billing-signin">${t('nav.login')}</button>`;
  } else if (state === 'loading') {
    body = `<p style="font-size:13px;color:var(--text-muted)">Loading…</p>`;
  } else if (!state.length) {
    body = `<p style="font-size:13px;color:var(--text-muted)">No purchases yet — every credit-pack purchase you make will show up here.</p>`;
  } else {
    body = `
      <div class="nm-billing-list">
        ${state.map(p => `
          <div class="nm-billing-row">
            <div>
              <div class="nm-billing-row-title">${p.credits} credits — ${(p.amount_paise / 100).toFixed(2)} INR</div>
              <div class="nm-billing-row-date">${new Date(p.created_at).toLocaleString()}</div>
            </div>
            <span class="nm-billing-status nm-billing-status--${p.status}">${PAYMENT_STATUS_LABEL[p.status] ?? p.status}</span>
          </div>`).join('')}
      </div>`;
  }

  return `
    <div class="automation-wrap view-enter" style="max-width:680px;margin:0 auto">
      <div>
        <h1 style="font-size:22px;font-weight:700;letter-spacing:-0.4px">Billing history</h1>
        <p style="font-size:13px;color:var(--text-muted);margin-top:3px">Every credit-pack purchase, refund and its status. Image credits never expire.</p>
      </div>
      <div class="auto-section">
        <div class="auto-section-body" style="padding:16px">${body}</div>
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Library Page (real generations, not sample data)

const LIBRARY_STATUS_CONFIG = {
  complete: { label: 'Complete',  color: 'var(--accent)',    bg: 'var(--accent-dim)',     pulse: false },
  pending:  { label: 'Rendering', color: 'var(--amber)',     bg: 'var(--amber-dim)',      pulse: true  },
  failed:   { label: 'Failed',    color: 'var(--red)',       bg: 'var(--red-dim)',        pulse: false },
};

function buildLibraryPage(state) {
  // state: null (not signed in) | 'loading' | 'error' | array of generations (possibly empty)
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
      <div class="project-rows">
        ${Array(4).fill(`
          <div class="project-row glass">
            <div class="project-row-thumb nm-shimmer"></div>
            <div class="project-row-info">
              <div class="nm-shimmer-line" style="height:14px;width:70%"></div>
              <div class="nm-shimmer-line nm-shimmer-line--short" style="height:11px;margin-top:8px"></div>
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
          <a class="btn btn-outline" href="${viewToPath('creator')}" data-view="creator">Start creating</a>
        </div>
      </div>`;
  } else {
    body = `
      <div class="project-rows">
        ${state.map(item => {
          const cfg = LIBRARY_STATUS_CONFIG[item.status] ?? LIBRARY_STATUS_CONFIG.pending;
          const date = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          const media = item.status === 'complete' && item.output_url
            ? (item.type === 'video'
                ? `<video src="${item.output_url}" muted loop playsinline preload="metadata"></video>`
                : `<img src="${item.output_url}" alt="${(item.prompt || '').slice(0, 80)}" loading="lazy" />`)
            : `<div class="nm-library-thumb-empty" aria-hidden="true">${icon(cfg.pulse ? 'zap' : 'alert-triangle', 22)}</div>`;
          return `
            <div class="project-row glass" data-id="${item.id}">
              <div class="project-row-thumb">
                ${media}
                <span class="project-row-type">${item.type}</span>
              </div>
              <div class="project-row-info">
                <h3 title="${(item.prompt || '').replace(/"/g, '&quot;')}">${item.prompt || '(no prompt)'}</h3>
                <p>${item.credits_spent} cr &middot; ${date}</p>
              </div>
              <div class="project-row-status" style="color:${cfg.color};background:${cfg.bg}">
                ${cfg.pulse ? '<span class="status-pulse"></span>' : ''}
                ${cfg.label}
              </div>
              <div class="nm-library-actions">
                ${item.output_url ? `<a class="btn-icon" href="${item.output_url}" download title="Download">${icon('upload', 14)}</a>` : ''}
                <button class="btn-icon nm-library-regen" title="Regenerate">${icon('zap', 14)}</button>
                <button class="btn-icon nm-library-delete" title="Delete" style="color:var(--red)">${icon('x', 14)}</button>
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
        <a class="btn btn-primary btn-glow" href="${viewToPath('creator')}" data-view="creator">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          + New generation
        </a>
      </div>
      ${body}
    </div>`;
}

function bindLibraryEvents(target) {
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
  target.querySelectorAll('.nm-library-regen').forEach(btn => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.project-row');
      const prompt = row?.querySelector('.project-row-info h3')?.title;
      navigate({ view: 'creator', initialPrompt: prompt || '' });
    });
  });
  target.querySelectorAll('.nm-library-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const row = btn.closest('.project-row');
      const id = row?.dataset.id;
      if (!id) return;
      const prevOpacity = row.style.opacity;
      row.style.opacity = '0.4';
      btn.disabled = true;
      try {
        await deleteGeneration(id);
        row.remove();
        if (!target.querySelector('.project-row')) renderView('library'); // fall back to the empty state
      } catch (err) {
        row.style.opacity = prevOpacity;
        btn.disabled = false;
        showToast({ type: 'error', title: 'Could not delete', message: 'Please try again.' });
      }
    });
  });
}

// ---------------------------------------------------------------- Shared page helpers

function buildStubPage(title, desc) {
  return `
    <div class="nm-stub-page view-enter">
      <span class="nm-stub-pill">Coming soon</span>
      <h1>${title}</h1>
      <p>${desc}</p>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function buildNotFoundPage() {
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
      <p class="nm-legal-updated">Last updated: June 28, 2026</p>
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
          <p>Yieno AI integrates with third-party services including our payment processor (Razorpay) for credit-pack purchases, cloud infrastructure providers (Supabase, Cloudflare) for hosting and AI generation, and Groq for chat. These services have their own privacy policies and we encourage you to review them. We share only the minimum data necessary for these integrations to function — Razorpay never shares your card details with us, and we do not allow third-party advertising networks to track users on our platform.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. Your Rights</h2>
          <p>Depending on your jurisdiction, you may have the right to access, correct or delete your personal data; to restrict or object to certain processing; and to data portability. To exercise any of these rights, please contact us at <a href="mailto:privacy@yieno.ai" class="nm-legal-link">privacy@yieno.ai</a>. We will respond within 30 days of receiving your request.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Cookies</h2>
          <p>We use essential cookies to keep you signed in and remember your preferences. Analytics cookies are used to understand platform usage in anonymised form. You can control non-essential cookies through your browser settings, though disabling essential cookies may impair core functionality.</p>
        </section>
        <section class="nm-legal-section">
          <h2>8. Changes to This Policy</h2>
          <p>We may update this Privacy Policy periodically. Material changes will be communicated via email or a prominent notice on the platform at least 14 days before they take effect. Continued use of Yieno AI after changes take effect constitutes acceptance of the revised policy.</p>
        </section>
        <section class="nm-legal-section">
          <h2>9. Contact Us</h2>
          <p>For questions or concerns about this Privacy Policy, please email <a href="mailto:privacy@yieno.ai" class="nm-legal-link">privacy@yieno.ai</a>. For general enquiries, email <a href="mailto:hello@yieno.ai" class="nm-legal-link">hello@yieno.ai</a>.</p>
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
      <p class="nm-legal-updated">Last updated: June 28, 2026</p>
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
          <p>You must create an account to access the platform. You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account. You must notify us immediately of any unauthorised use. You must be at least 13 years old (or the minimum digital age of consent in your jurisdiction) to register. Accounts may not be transferred to another person without our written consent.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Acceptable Use</h2>
          <p>You agree not to use Yieno AI to generate illegal, abusive, defamatory, sexually explicit, or harmful content; to impersonate any person or entity; to violate any applicable law or regulation; to interfere with the service's security or integrity; or to use automated means to access the platform in excess of API rate limits. Violations may result in immediate account termination.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. Content Ownership &amp; Licence</h2>
          <p>You retain ownership of any original content you upload to the platform. By uploading content, you grant Yieno AI a non-exclusive, royalty-free licence to process, store and transmit that content solely to provide the service. You own all AI-generated outputs created from your prompts, subject to the limitations in Section 6. Yieno AI retains ownership of the platform, its models and all underlying technology.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. AI-Generated Content</h2>
          <p>AI-generated outputs are provided "as is." Yieno AI does not guarantee that outputs are accurate, free from bias or suitable for any particular purpose. You are solely responsible for reviewing and using AI-generated content appropriately. You must not use AI-generated content to deceive, defraud or mislead others. Copyright status of AI-generated content varies by jurisdiction and Yieno AI makes no legal warranty regarding intellectual property in outputs.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Payments &amp; Credits</h2>
          <p>Yieno AI is not a subscription — image credit packs are one-time purchases processed via Razorpay. Purchased credits never expire and are added on top of your free daily allowance, not in place of it. Free image credits (20/day) reset automatically at midnight UTC regardless of any paid credits you hold. See our <a href="#" class="nm-legal-link" data-view="refund">Refund Policy</a> for cancellation and refund terms. All prices are shown in INR inclusive of applicable taxes.</p>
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
        <section class="nm-legal-section">
          <h2>11. Changes to Terms</h2>
          <p>We may revise these Terms &amp; Conditions at any time. When we make material changes, we will provide at least 14 days' notice via email or a prominent in-platform notification before the new terms take effect. Your continued use of the platform after the effective date constitutes your acceptance of the revised terms.</p>
        </section>
        <section class="nm-legal-section">
          <h2>12. Governing Law</h2>
          <p>These Terms &amp; Conditions are governed by and construed in accordance with the laws of the State of Delaware, United States. Any disputes arising from or relating to these terms shall be subject to binding arbitration or the exclusive jurisdiction of the courts located in Delaware, USA. If any provision of these terms is held to be invalid, the remaining provisions shall continue in full force.</p>
        </section>
        <section class="nm-legal-section">
          <h2>13. Contact</h2>
          <p>For questions about these Terms &amp; Conditions, please email <a href="mailto:legal@yieno.ai" class="nm-legal-link">legal@yieno.ai</a> or contact us at <a href="mailto:hello@yieno.ai" class="nm-legal-link">hello@yieno.ai</a>.</p>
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
          <p>Yieno AI sells one-time image-credit packs via Razorpay — Starter (100 credits, ₹49), Plus (250 credits, ₹99) and Pro (600 credits, ₹199). These are not subscriptions: there is no recurring charge, and purchased credits never expire. They stack on top of your free daily allowance (20 image credits/day, which resets at midnight UTC on its own schedule regardless of any paid credits you hold).</p>
        </section>
        <section class="nm-legal-section">
          <h2>2. Unused Credit Packs</h2>
          <p>If you have not used any credits from a pack, you may request a full refund within 7 days of purchase. Email <a href="mailto:refunds@yieno.ai" class="nm-legal-link">refunds@yieno.ai</a> with your account email and the approximate purchase date. We aim to process approved refunds within 5–7 business days back to your original payment method via Razorpay.</p>
        </section>
        <section class="nm-legal-section">
          <h2>3. Partially or Fully Used Packs</h2>
          <p>Credits you've already spent on a generation are non-refundable — the underlying image generation has already run and cost us real compute. If a generation itself fails (a technical error on our end), that specific credit is automatically refunded to your balance immediately; this is separate from and does not require a purchase refund request.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Failed or Duplicate Payments</h2>
          <p>If Razorpay charged you but credits were not added to your account, this is almost always a timing issue that resolves automatically within a few minutes (our system verifies every payment server-side before granting credits, and retries automatically). If your balance still hasn't updated after 30 minutes, email <a href="mailto:refunds@yieno.ai" class="nm-legal-link">refunds@yieno.ai</a> with your payment ID and we will investigate and either credit your account or refund you in full — you will never lose a payment that we cannot deliver credits for.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. How to Request a Refund</h2>
          <p>Email <a href="mailto:refunds@yieno.ai" class="nm-legal-link">refunds@yieno.ai</a> from the email address on your Yieno AI account. Include the pack purchased and, if you have it, the Razorpay payment ID (visible in your <a href="#" class="nm-legal-link" data-view="billing">billing history</a>). We respond to all refund requests within 2 business days.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. Video Credits</h2>
          <p>Video generation is not currently sold or offered — see our homepage for the "Coming soon" waitlist. Nothing on this page applies to video, since no video purchase exists yet.</p>
        </section>
      </div>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

// ---------------------------------------------------------------- Contact Page

function buildContactPage() {
  return `
    <div class="nm-contact-page view-enter">
      <span class="nm-stub-pill">Contact</span>
      <h1>Get in Touch</h1>
      <p class="nm-contact-intro">Have a question, feedback or partnership enquiry? Our team responds within 24 hours.</p>
      <p class="nm-contact-mailto">Or email us directly: <a href="mailto:hello@yieno.ai" class="nm-legal-link">hello@yieno.ai</a></p>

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

function bindContactForm(container) {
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
  { i: 'user-round', title: 'Sign in',        desc: 'Google or email — free, 20 image credits a day, no card needed.' },
  { i: 'wand',       title: 'Type a prompt',  desc: 'Describe what you want, or start from a template.' },
  { i: 'image',      title: 'Generate',       desc: 'See the credit cost up front, then watch it render in seconds.' },
  { i: 'upload',      title: 'Download & keep', desc: "Download in full resolution — it's also saved to your Library." },
];

const HELP_FAQS = [
  { q: 'What can Yieno AI generate today?', a: 'Images, from a text prompt, via Cloudflare Workers AI. Video generation is built but not yet turned on — see the "Coming soon" notice on the homepage to get notified when it launches.' },
  { q: 'How do credits work?', a: 'Every signed-in account gets 20 free image credits per day, resetting at midnight UTC. Each image costs 1 credit. Need more the same day? One-time credit packs are available on the Pricing page and never expire.' },
  { q: 'Do unused daily credits roll over?', a: "No — the 20 free credits are a daily allowance, not a balance. Purchased credit packs are different: those never expire and stack on top of your daily free credits." },
  { q: 'Where do my generations go?', a: 'Every image you generate while signed in is saved to your Library, where you can download, regenerate, or delete it at any time.' },
  { q: 'Is there a free trial?', a: "Yes — 20 image credits every day, forever, no credit card required." },
  { q: 'How do I get a refund?', a: 'See our Refund Policy for the full terms — in short, unused credit packs are refundable within 7 days of purchase.' },
];

function buildHelpPage() {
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
        <a class="btn btn-primary" href="${viewToPath('creator')}" data-view="creator">Start creating</a>
        <a class="btn btn-outline" href="${viewToPath('contact')}" data-view="contact">Still need help? Contact us</a>
      </div>
    </div>`;
}

function bindHelpEvents(target) {
  target.querySelectorAll('a[data-view]').forEach(a => {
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
  container.querySelectorAll('.footer-link[data-view]').forEach(a => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.dataset.view);
    });
  });
  container.querySelector('#footer-start-free')?.addEventListener('click', () => navigate('creator'));
}

// ---------------------------------------------------------------- Footer

function buildFooter() {
  const COLS = [
    { title: 'Product', links: [
      { label: 'Home',            view: 'discovery' },
      { label: 'Creator Studio',  view: 'creator' },
      { label: 'Templates',       view: 'templates' },
      { label: 'Explore',         view: 'explore' },
      { label: 'API Access',      view: 'api-access' },
      { label: 'Pricing',         view: 'pricing' },
    ]},
    { title: 'AI Models', links: [
      { label: 'Video Engine',        view: 'model-video-engine' },
      { label: 'Image Generation',    view: 'model-image-generation' },
      { label: 'Voice Clone',         view: 'model-voice-clone' },
      { label: 'Music Sync',          view: 'model-music-sync' },
      { label: 'Avatar AI',           view: 'model-avatar-ai' },
    ]},
    { title: 'Resources', links: [
      { label: 'Help & FAQ',     view: 'help' },
      { label: 'Documentation',  view: 'docs' },
      { label: 'API Reference',  view: 'docs-api' },
      { label: 'Changelog',      view: 'changelog' },
      { label: 'Blog',           view: 'blog' },
      { label: 'Status',         view: 'status' },
    ]},
    { title: 'Company', links: [
      { label: 'About',                view: 'about' },
      { label: 'Careers',              view: 'careers' },
      { label: 'Privacy Policy',       view: 'privacy' },
      { label: 'Terms & Conditions', view: 'terms' },
      { label: 'Refund Policy',        view: 'refund' },
      { label: 'Contact',              view: 'contact' },
    ]},
  ];

  return `
    <div class="footer-inner">
      <div class="footer-cta">
        <h3>${FREE_TIER_CTA}</h3>
        <button class="footer-cta-btn" id="footer-start-free" type="button">Start Free</button>
      </div>
      <div class="footer-top">
        <div>
          <div class="logo-mark footer-logo-btn" role="button" tabindex="0" id="footer-logo">
            <div class="logo-icon">Y</div>
            <span>Yieno AI</span>
          </div>
          <p class="footer-brand-desc">${t('footer.desc')}</p>
        </div>
        ${COLS.map(col => `
          <div>
            <div class="footer-col-title">${col.title}</div>
            ${col.links.map(l => `<a class="footer-link" href="${viewToPath(l.view)}" data-view="${l.view}">${l.label}</a>`).join('')}
          </div>`).join('')}
      </div>
      <div class="footer-bottom">
        <span>${t('footer.rights')}</span>
        <div style="display:flex;gap:16px;flex-wrap:wrap">
          <a class="footer-link" href="${viewToPath('privacy')}" data-view="privacy">Privacy Policy</a>
          <a class="footer-link" href="${viewToPath('terms')}"   data-view="terms">Terms &amp; Conditions</a>
          <a class="footer-link" href="${viewToPath('refund')}"  data-view="refund">Refund Policy</a>
          <a class="footer-link" href="${viewToPath('contact')}" data-view="contact">Contact</a>
        </div>
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Router

const VIEWS = [
  'discovery', 'creator', 'templates', 'explore', 'library', 'chat', 'pricing', 'billing', 'settings', 'help',
  'api-access', 'model-video-engine', 'model-image-generation', 'model-voice-clone',
  'model-music-sync', 'model-avatar-ai',
  'docs', 'docs-api', 'changelog', 'blog', 'status',
  'about', 'careers', 'privacy', 'terms', 'refund', 'contact', 'not-found',
];

const STUB_PAGES = {
  'api-access':             { title: 'API Access',            desc: "Connect your apps to Yieno AI's pipeline via REST and webhook APIs. Full documentation coming soon." },
  'model-video-engine':     { title: 'Video Engine',          desc: 'Our proprietary video generation model — cinematic quality, tuned for short-form and broadcast content.' },
  'model-image-generation': { title: 'Image Generation',      desc: 'Generate studio-quality images from text prompts, with photorealistic and artistic style options.' },
  'model-voice-clone':      { title: 'Voice Clone',           desc: 'Clone any voice with just 30 seconds of audio. Generate AI narration in English, Spanish, French, Japanese and 20+ languages.' },
  'model-music-sync':       { title: 'Music Sync',            desc: 'AI that synchronises your visuals to music beats automatically — mood, tempo and genre detection built in.' },
  'model-avatar-ai':        { title: 'Avatar AI',             desc: 'Create a photorealistic AI presenter avatar from a single photo. Drop it into any video format.' },
  'docs':                   { title: 'Documentation',         desc: 'Guides, tutorials and API references for building with Yieno AI. Full documentation launching soon.' },
  'docs-api':               { title: 'API Reference',         desc: 'Explore every endpoint, parameter and response schema for the Yieno AI API.' },
  'changelog':              { title: 'Changelog',             desc: 'Every update, fix and new feature shipped to Yieno AI. Updated with every release.' },
  'blog':                   { title: 'Blog',                  desc: 'Creator stories, AI tips, product announcements and deep dives from the Yieno AI team.' },
  'status':                 { title: 'Platform Status',       desc: 'Real-time uptime and incident reports for all Yieno AI services and APIs.' },
  'about':                  { title: 'About Yieno AI',       desc: "We're a small team building a faster way to go from prompt to published video. New — be one of the first creators." },
  'careers':                { title: 'Careers at Yieno AI',  desc: "We're hiring across engineering, design and growth. If you'd rather build than watch, reach out." },
};

let currentView = null;

// Shared 3D tilt-in entrance for the simple static/stub pages below (library,
// pricing, settings, privacy, etc.) — a subtle perspective+rotateX flip in
// place of a flat fade, so every navigation reads as having real depth.
// Skipped entirely under reduced-motion; falls back to the plain fade.
function pageEnter3D(target) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    animate(target, { opacity: [0, 1] }, { duration: 0.28 });
    return;
  }
  animate(
    target,
    { opacity: [0, 1], transform: ['perspective(1000px) rotateX(6deg) translateY(16px)', 'perspective(1000px) rotateX(0deg) translateY(0)'] },
    { duration: 0.45 }
  );
}

function renderView(view, options = {}) {
  if (!VIEWS.includes(view)) view = 'not-found';

  // The particle field is a landing-page-only effect (see particleField.js)
  // — tear it down on every navigation away from 'discovery' so /create,
  // /library etc. never carry its WebGL/render-loop cost. mountDiscovery
  // starts it back up itself on the way in.
  if (view !== 'discovery') { stopParticleField(); stopHeroParallax(); stopDepthLayers(); }

  VIEWS.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.style.display = 'none';
  });

  const target = document.getElementById(`view-${view}`);
  if (!target) return;
  target.style.display = 'block';

  setActiveNav(view);

  // Clear previous content for dynamic views
  if (!['discovery', 'creator', 'explore', 'templates'].includes(view)) {
      target.innerHTML = '';
  }

  switch (view) {
    case 'discovery':
      mountDiscovery(target, options);
      break;
    case 'creator':
      mountCreatorCanvas(target, options);
      break;
    case 'templates':
      mountTemplates(target);
      break;
    case 'explore':
      mountExplore(target);
      break;
    case 'chat':
      mountChat(target);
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
      pageEnter3D(target);
      // Re-render with the real, server-side account/rate data once it
      // arrives — the placeholder above (fallback rates, no balance
      // strip) is just what's visible before the first paint.
      fetchCredits().then(account => {
        if (currentView !== view) return; // user navigated away before this resolved
        target.innerHTML = buildPricingPage(account);
        bindPricingEvents(target);
      }).catch(() => {}); // keep the fallback rendering — never block the page on this
      break;
    }
    case 'billing': {
      target.innerHTML = buildBillingHistoryPage('loading');
      pageEnter3D(target);
      getCurrentUser().then(user => {
        if (currentView !== 'billing') return;
        if (!user) {
          target.innerHTML = buildBillingHistoryPage(null);
          target.querySelector('#btn-billing-signin')?.addEventListener('click', () => {
            document.dispatchEvent(new CustomEvent('auth:open'));
          });
          return;
        }
        getBillingHistory().then(payments => {
          if (currentView !== 'billing') return;
          target.innerHTML = buildBillingHistoryPage(payments);
        }).catch(() => {
          if (currentView !== 'billing') return;
          target.innerHTML = buildBillingHistoryPage([]);
        });
      }).catch(() => {
        target.innerHTML = buildBillingHistoryPage(null);
      });
      break;
    }
    case 'settings': {
      target.innerHTML = buildSettingsPage(null);
      pageEnter3D(target);
      getCurrentUser().then(user => {
        if (currentView !== 'settings') return; // user navigated away before this resolved
        target.innerHTML = buildSettingsPage(user);
        bindSettingsEvents(target);
        if (user) refreshSettingsBalance(target);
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
    case 'contact':
      target.innerHTML = buildContactPage();
      bindContactForm(target);
      pageEnter3D(target);
      break;
    case 'not-found':
        target.innerHTML = buildNotFoundPage();
        bindStubBack(target);
        pageEnter3D(target);
        break;
    default:
        if (STUB_PAGES[view]) {
            const { title, desc } = STUB_PAGES[view];
            target.innerHTML = buildStubPage(title, desc);
            bindStubBack(target);
            pageEnter3D(target);
        }
        break;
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

function navigate(detail, { skipHistory = false } = {}) {
  let view    = detail;
  let options = {};

  if (detail && typeof detail === 'object') {
    view    = detail.view;
    options = detail;
  }

  if (VIEW_REDIRECTS[view]) view = VIEW_REDIRECTS[view]; // old/removed views redirect instead of 404ing
  if (!VIEWS.includes(view)) view = 'not-found';
  // Allow re-navigating to the same view, especially for 'creator' with different options
  // if (view === currentView && view !== 'creator') return;
  currentView = view;

  if (!skipHistory) {
    const path = viewToPath(view);
    if (location.pathname !== path) history.pushState({ view }, '', path);
  }
  updateMetaTags(view);

  const contentArea = document.getElementById('content-area');

  // Page transition — fade + translate out
  if (contentArea) {
    contentArea.style.opacity   = '0';
    contentArea.style.transform = 'translateY(8px)';
    contentArea.style.transition = 'opacity 0.18s ease, transform 0.18s ease';
  }

  setTimeout(() => {
    renderView(view, options);
    if (contentArea) {
      contentArea.style.opacity   = '1';
      contentArea.style.transform = 'translateY(0)';
    }
  }, 180);
}

// ---------------------------------------------------------------- App init

function initCursor() {
  if (window.matchMedia('(hover: none)').matches) return;
  const dot  = document.getElementById('nm-cursor-dot');
  const ring = document.getElementById('nm-cursor-ring');
  if (!dot || !ring) return;
  // Both stay hidden until the first real mousemove — otherwise the ring's
  // lerp loop below starts animating toward (0,0) immediately on page load
  // and renders a stray dot pinned at the viewport's top-left corner.
  dot.style.opacity = '0';
  ring.style.opacity = '0';
  let mx = 0, my = 0, rx = 0, ry = 0, started = false;
  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + 'px';
    dot.style.top  = my + 'px';
    if (!started) {
      started = true;
      rx = mx; ry = my;
      dot.style.opacity = '1';
      ring.style.opacity = '1';
    }
  });
  (function loop() {
    if (started) {
      rx += (mx - rx) * 0.15;
      ry += (my - ry) * 0.15;
      ring.style.left = rx + 'px';
      ring.style.top  = ry + 'px';
    }
    requestAnimationFrame(loop);
  })();
  document.addEventListener('mouseover', e => {
    if (e.target.closest('button, a, [role=button], .nm-card, .nm-tool-card, .workflow-card')) {
      document.body.classList.add('nm-hovering');
    } else {
      document.body.classList.remove('nm-hovering');
    }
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
  const lenis = reduceMotion
    ? new Lenis({ lerp: 0.1, smoothWheel: true })
    : new Lenis({ duration: 1.6, smoothWheel: true, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
  window._nmLenis = lenis;
  let rafId;
  function raf(time) { lenis.raf(time); rafId = requestAnimationFrame(raf); }
  rafId = requestAnimationFrame(raf);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(rafId);
    else rafId = requestAnimationFrame(raf);
  });
}

function initApp() {
  initCursor();
  initLenis();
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
  mainApp.style.opacity = '0';
  animate(mainApp, { opacity: [0, 1] }, { duration: 0.4 });

  // Resolve whatever URL the browser is actually showing — direct loads,
  // refreshes and shared links must all render the matching page instead
  // of always falling back to Home. skipHistory: true because the browser
  // already has this exact URL; there's nothing new to push.
  const initialView = pathToView(location.pathname) ?? 'not-found';
  navigate(initialView, { skipHistory: true });

  // Back/forward: the browser has already changed location.pathname by the
  // time this fires, so just resolve+render — pushing again would fork history.
  window.addEventListener('popstate', () => {
    currentView = null; // force a re-render even if the resolved view name repeats
    navigate(pathToView(location.pathname) ?? 'not-found', { skipHistory: true });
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

// Any element (e.g. the header's "Log in" button) can request the
// optional sign-in modal via this event, instead of it being forced on load.
document.addEventListener('auth:open', () => {
  mountAuthPortal(document.getElementById('auth-portal-root'));
});

startAppOnce();
