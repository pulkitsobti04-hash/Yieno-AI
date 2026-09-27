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
import {
  mountDiscovery, stopHeroParallax, stopHeroAmbientLight, stopDepthLayers,
  stopTypewriterDemo, stopFloatCards, stopBeforeAfterDemo, stopMagneticGallery, stopPromptStageDemo,
  stopVideoCarouselLens,
} from './components/DiscoveryFeed.js';
import { initParticleField, stopParticleField } from './services/particleField.js';
import { mountStudioHub, mountStudioSection } from './components/StudioSection.js';
import { mountImageStudio }             from './components/ImageStudio.js';
import { mountSoundStudio }             from './components/SoundStudio.js';
import { mountLiveSoundToolPage }       from './components/LiveSoundToolPage.js';
import { mountGatedToolPage }           from './components/GatedToolPage.js';
import { mountLiveImageToolPage }       from './components/LiveImageToolPage.js';
import { mountLiveVideoToolPage }       from './components/LiveVideoToolPage.js';
import { mountVideoStudio }             from './components/VideoStudio.js';
import { mountTemplates }               from './components/TemplateLibrary.js';
import { mountChat }                    from './components/ChatPanel.js';
import { t }                            from './services/i18n.js';
import { showToast, initToastListener } from './services/toastManager.js';
import { icon }                         from './services/icons.js';
import { getCurrentUser, signOut }      from './services/supabaseClient.js';
import { getBillingHistory, getMyCredits, CREDIT_PACKS, buyCreditPack } from './services/payments.js';
import { showOutOfCreditsModal }        from './services/creditsModal.js';
import { getMyGenerations, deleteGeneration } from './services/generations.js';
import { ROUTE_MAP, VIEW_REDIRECTS, viewToPath, pathToView, canonicalUrl } from './services/routes.js';
import { toolByView } from './services/toolsConfig.js';
import { FREE_TIER_CTA, DAILY_FREE_CREDITS } from './services/copy.js';
import { init3DCursor } from './services/cursor3d.js';

// ---------------------------------------------------------------- Pricing Page
//
// One source of truth: api/_lib/pricing.js (server) / js/services/payments.js
// (client mirror). Yieno AI is NOT a subscription — the free plan is
// DAILY_FREE_CREDITS (10) image credits/day, and the only thing for sale is
// one-time INR credit packs via Razorpay, same packs/flow as the
// out-of-credits modal (creditsModal.js). Video isn't sold — there's no
// credit rate for it.

// Roll-on disabled 2026-09-27 — no real credit-expiry mechanism exists
// anywhere in the backend (grepped supabase/migrations/*.sql and
// api/_lib/*.js: add_credits() only ever adds to image_credits_daily,
// nothing ever expires it), so charging extra for "keeps your credits from
// expiring" was charging for something that doesn't functionally happen.
// This one flag gates every rollover/monthly-cycle-framed piece of copy
// below (toggle UI, matrix column, FAQ entries, "/ month" framing) — flip
// it back to true once real expiry is either built to match the pricing,
// or the Roll-on pricing/copy is revisited to match the no-expiry reality.
// Matching flag server-side: api/_lib/pricing.js's ROLLON_ENABLED (that one
// actually blocks the purchase; this one just keeps the copy honest about
// what's on offer while it's off).
const ROLLON_ENABLED = false;

function buildPricingPage(account = {}) {
  const plan = account.plan || 'free';


  const FAQS = [
    ...(ROLLON_ENABLED ? [
      {
        q: 'How does 1 Month Roll-on work?',
        a: 'With 1 Month Roll-on, any unused credits at the end of your billing cycle automatically roll over to the next month for 1 additional month. With standard No Rollover, unused monthly credits expire at cycle end.',
      },
      {
        q: 'Can I switch between No Rollover and 1 Month Roll-on?',
        a: 'Yes, you can choose either option when purchasing or renewing your plan at any time.',
      },
    ] : []),
    {
      q: 'What can I generate with my credits?',
      a: 'Your credits work across the entire creative suite: Image Studio (1 credit/render), Change Background (2 cr), Image Variations (1 cr), Expand Canvas (2 cr), 4K Upscale (3 cr), and Video Studio (25 cr/5s clip).',
    },
    {
      q: 'What is included in the Free tier?',
      a: `The Free tier gives you ${DAILY_FREE_CREDITS} credits every day (resetting at midnight UTC — it's a daily allowance, not a monthly balance) to test out image generation, background removal, and AI assistant chat with zero commitments or credit card required.`,
    },
  ];

  const PLAN_TIERS = [
    {
      id: 'starter',
      name: 'Starter',
      credits: 2000,
      creditsFormatted: '2,000',
      priceNoRollover: '₹299',
      priceRollon: '₹399',
      packIdNoRollover: 'starter',
      packIdRollon: 'starter-rollon',
      perCredit: '₹0.15 / credit',
      features: ['2,000 Credits', 'Full Image & Upscale Suite', 'Video Studio Access', 'Commercial License Rights'],
      tag: 'Starter Tier',
    },
    {
      id: 'creator',
      name: 'Creator',
      credits: 6000,
      creditsFormatted: '6,000',
      priceNoRollover: '₹699',
      priceRollon: '₹799',
      packIdNoRollover: 'creator',
      packIdRollon: 'creator-rollon',
      popular: true,
      perCredit: '₹0.11 / credit',
      features: ['6,000 Credits', 'Full 4K Upscale & Video Access', 'Turbo Fast-Track GPU Queue', 'Commercial License Rights'],
      tag: '🔥 Most Popular',
    },
    {
      id: 'pro',
      name: 'Pro',
      credits: 15000,
      creditsFormatted: '15,000',
      priceNoRollover: '₹1,499',
      priceRollon: '₹1,699',
      packIdNoRollover: 'pro',
      packIdRollon: 'pro-rollon',
      perCredit: '₹0.09 / credit',
      features: ['15,000 Credits', 'Priority Dedicated GPU Inference', 'Unlimited Neural Inpaint & Video', 'Full Commercial License'],
      tag: '⚡ Pro Power',
    },
    {
      id: 'studio',
      name: 'Studio',
      credits: 40000,
      creditsFormatted: '40,000',
      priceNoRollover: '₹3,499',
      priceRollon: '₹3,999',
      packIdNoRollover: 'studio',
      packIdRollon: 'studio-rollon',
      perCredit: '₹0.08 / credit',
      features: ['40,000 Credits', 'High-Volume Production Pipeline', 'VIP Concierge Support', 'Full Commercial Rights'],
      tag: '🎬 Studio Scale',
    },
    {
      id: 'business',
      name: 'Business',
      credits: 100000,
      creditsFormatted: '100,000',
      priceNoRollover: '₹7,999',
      priceRollon: '₹8,999',
      packIdNoRollover: 'business',
      packIdRollon: 'business-rollon',
      perCredit: '₹0.07 / credit',
      features: ['100,000 Credits', 'Enterprise Scale & Bulk Capacity', 'Dedicated Queue & SLA Guarantee', 'Multi-Seat Commercial License'],
      tag: '🏢 Enterprise Scale',
    },
  ];

  const MATRIX_ROWS = [
    { name: 'Free', noRollover: '₹0', credits: `${DAILY_FREE_CREDITS}/day`, rollon: '—' },
    { name: 'Starter', noRollover: '₹299', credits: '2,000', rollon: '₹399' },
    { name: 'Creator', noRollover: '₹699', credits: '6,000', rollon: '₹799', highlight: true },
    { name: 'Pro', noRollover: '₹1,499', credits: '15,000', rollon: '₹1,699' },
    { name: 'Studio', noRollover: '₹3,499', credits: '40,000', rollon: '₹3,999' },
    { name: 'Business', noRollover: '₹7,999', credits: '100,000', rollon: '₹8,999' },
  ];

  const balanceHtml = account.credits !== undefined ? `
    <div class="pricing-balance-pill">
      <span class="balance-dot"></span>
      <span>Current Balance: <strong>${account.credits} Credits</strong></span>
    </div>` : '';

  return `
    <div class="pricing-wrap view-enter">
      <header class="pricing-hero">
        <div class="pricing-hero-badge">
          ${icon('sparkles', 13)} ${ROLLON_ENABLED ? 'TRANSPARENT MONTHLY PLANS & ROLLOVER' : 'TRANSPARENT, ONE-TIME PRICING'}
        </div>
        <h1 class="pricing-hero-title">${ROLLON_ENABLED ? 'Flexible Pricing. Real Rollover Value.' : 'Flexible Pricing. Credits That Never Expire.'}</h1>
        <p class="pricing-hero-sub">
          ${ROLLON_ENABLED
            ? 'Choose standard monthly billing, or add 1 Month Roll-on so unused credits roll over to your next month.'
            : 'One-time credit packs, paid via Razorpay. No subscriptions, no recurring charges — your credits stay in your balance until you use them.'}
        </p>
        ${balanceHtml}

        ${ROLLON_ENABLED ? `
        <!-- Rollover Option Toggle -->
        <div class="nm-rollover-toggle-wrap">
          <div class="nm-rollover-toggle-inner" id="nm-pricing-toggle-group">
            <button class="nm-rollover-tab active" type="button" data-mode="no-rollover">
              <span class="nm-rollover-dot">✕</span> No Rollover
            </button>
            <button class="nm-rollover-tab" type="button" data-mode="rollon">
              <span class="nm-rollover-dot nm-rollover-dot--green">✓</span> 1 Month Roll-on
            </button>
          </div>
        </div>` : ''}
      </header>

      <!-- Trust Pillars Strip -->
      <div class="pricing-trust-strip">
        <div class="pricing-trust-card">
          <div class="pricing-trust-icon">${ROLLON_ENABLED ? icon('refresh-cw', 18) : icon('check-circle', 18)}</div>
          <div>
            <h4>${ROLLON_ENABLED ? '1 Month Roll-on Available' : 'Credits Never Expire'}</h4>
            <p>${ROLLON_ENABLED ? 'Keep unused credits active for an extra month.' : 'No monthly cycles — spend them whenever you like.'}</p>
          </div>
        </div>
        <div class="pricing-trust-card">
          <div class="pricing-trust-icon">${icon('zap', 18)}</div>
          <div>
            <h4>Instant Activation</h4>
            <p>Credits available in your wallet immediately.</p>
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
            ${tier.popular ? `<span class="pricing-card-badge">${tier.tag}</span>` : `<span class="pricing-card-tag">${tier.tag}</span>`}
            <div class="pricing-card-header">
              <h3 class="pricing-tier-title">${tier.name}</h3>
              <div class="pricing-price-wrap">
                <span class="pricing-currency">₹</span>
                <span class="pricing-amount" data-price-norollover="${tier.priceNoRollover.replace('₹', '')}"${ROLLON_ENABLED ? ` data-price-rollon="${tier.priceRollon.replace('₹', '')}"` : ''}>${tier.priceNoRollover.replace('₹', '')}</span>
                ${ROLLON_ENABLED ? `<span class="pricing-period">/ month</span>` : ''}
              </div>
              <div class="pricing-credits-badge">${tier.creditsFormatted} Credits${ROLLON_ENABLED ? ' / mo' : ''}</div>
              <div class="pricing-unit-rate">${tier.perCredit}</div>
            </div>

            <div class="pricing-divider"></div>

            <ul class="pricing-feature-list">
              ${tier.features.map(f => `
                <li>
                  <span class="pricing-check-icon">${icon('check', 13)}</span>
                  <span>${f}</span>
                </li>`).join('')}
            </ul>

            <button class="btn ${tier.popular ? 'btn-primary' : 'btn-secondary'} btn-full pricing-cta-btn nm-magnetic"
                    data-pack-norollover="${tier.packIdNoRollover}"
                    ${ROLLON_ENABLED ? `data-pack-rollon="${tier.packIdRollon}"` : ''}
                    data-pack="${tier.packIdNoRollover}">
              ${icon('zap', 14)} <span class="cta-label">Get ${tier.name} — ${tier.priceNoRollover}</span>
            </button>
          </div>`).join('')}
      </div>

      <!-- Complete Plans Matrix Table -->
      <div class="nm-matrix-section">
        <div class="nm-matrix-head">
          <span class="section-eyebrow">OFFICIAL PLAN MATRIX</span>
          <h2>${ROLLON_ENABLED ? 'Plan Comparison & Rollover Overview' : 'Plan Comparison'}</h2>
          <p>${ROLLON_ENABLED ? 'Full breakdown of credits and monthly rates across all tiers.' : 'Full breakdown of credits and pack prices across all tiers.'}</p>
        </div>

        <div class="nm-matrix-table-wrap">
          <table class="nm-matrix-table">
            <thead>
              <tr>
                <th class="nm-th-plan">Plan</th>
                <th>${ROLLON_ENABLED ? 'Price / Month<br><small>(No Rollover)</small>' : 'Price'}</th>
                <th>${ROLLON_ENABLED ? 'Credits / Month' : 'Credits'}</th>
                ${ROLLON_ENABLED ? `<th class="nm-th-rollon">Price / Month<br><span class="nm-badge-rollon">1 Month Roll-on</span></th>` : ''}
              </tr>
            </thead>
            <tbody>
              ${MATRIX_ROWS.map(row => `
                <tr class="${row.highlight ? 'nm-tr-popular' : ''}">
                  <td class="nm-td-name">
                    <strong>${row.name}</strong>
                    ${row.highlight ? '<span class="nm-inline-tag">Popular</span>' : ''}
                  </td>
                  <td class="nm-td-price">${row.noRollover}</td>
                  <td class="nm-td-credits"><strong>${row.credits}</strong></td>
                  ${ROLLON_ENABLED ? `<td class="nm-td-rollon">${row.rollon}</td>` : ''}
                </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <!-- Rollover Rules Callout -->
        <div class="nm-rollover-rules-grid">
          ${ROLLON_ENABLED ? `
          <div class="nm-rollover-rule-card nm-rollover-rule--norollover">
            <div class="nm-rule-icon">✕</div>
            <div>
              <h4>No Rollover</h4>
              <p>Unused credits expire at the end of each billing cycle.</p>
            </div>
          </div>
          <div class="nm-rollover-rule-card nm-rollover-rule--rollon">
            <div class="nm-rule-icon nm-rule-icon--green">✓</div>
            <div>
              <h4>1 Month Roll-on</h4>
              <p>Unused credits are valid for 1 additional month. After that, they expire.</p>
            </div>
          </div>` : `
          <div class="nm-rollover-rule-card nm-rollover-rule--rollon">
            <div class="nm-rule-icon nm-rule-icon--green">✓</div>
            <div>
              <h4>Credits Never Expire</h4>
              <p>Every pack you buy is a one-time purchase. There's no billing cycle and nothing to roll over — your credits stay in your balance until you spend them.</p>
            </div>
          </div>`}
        </div>
      </div>

      <!-- Compute Rates Schedule -->
      <div class="pricing-free-callout" style="margin-top:32px">
        <div style="width:100%;padding:10px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px">
            <div>
              <span class="pricing-free-badge">COMPUTE RATES</span>
              <h3 style="margin:4px 0 0;font-size:20px;font-weight:700">Fair Tool Credit Costs</h3>
            </div>
            <span style="font-size:12.5px;color:var(--muted);background:var(--field);padding:4px 10px;border-radius:8px;border:1px solid var(--line)">1 Credit = Standard Image</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:12px">
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:var(--muted)">Text to Image / Variations</div>
              <div style="font-size:16px;font-weight:700;color:var(--text);margin-top:2px">1 Credit / render</div>
            </div>
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:var(--muted)">Background Swap & Inpaint</div>
              <div style="font-size:16px;font-weight:700;color:var(--text);margin-top:2px">2 Credits / render</div>
            </div>
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:var(--muted)">4K/8K Upscaler & Face Swap</div>
              <div style="font-size:16px;font-weight:700;color:var(--text);margin-top:2px">3 Credits / render</div>
            </div>
            <div style="background:var(--bg);border:1px solid var(--accent-line);border-radius:12px;padding:12px 14px">
              <div style="font-size:12px;color:#c4b5fd">1080p Cinema Video (5s)</div>
              <div style="font-size:16px;font-weight:700;color:var(--accent);margin-top:2px">25 Credits / render</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Free Plan Value Callout -->
      <div class="pricing-free-callout">
        <div class="pricing-free-inner">
          <div class="pricing-free-left">
            <span class="pricing-free-badge">ALWAYS FREE</span>
            <h3>${DAILY_FREE_CREDITS} Free Credits Every Day</h3>
            <p>No credit card required. ${DAILY_FREE_CREDITS} credits reset automatically every day at midnight UTC — it's a daily allowance, not a monthly balance. Full Yieno AI Assistant suite included.</p>
          </div>
          <a class="btn btn-primary" href="/studio" data-view="studio">
            ${icon('sparkles', 14)} Start Creating For Free
          </a>
        </div>
      </div>

      <!-- FAQ Section -->
      <section class="pricing-faq-section">
        <div class="pricing-faq-header">
          <span class="pricing-faq-badge">${icon('help-circle', 13)} COMMON QUESTIONS</span>
          <h2 class="pricing-faq-title">Frequently Asked Questions</h2>
          <p class="pricing-faq-sub">${ROLLON_ENABLED ? 'Everything you need to know about plans, credits, and rollover rules.' : 'Everything you need to know about plans and credits.'}</p>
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
  // Rollover toggle handler
  const toggleGroup = container.querySelector('#nm-pricing-toggle-group');
  if (toggleGroup) {
    toggleGroup.querySelectorAll('.nm-rollover-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.mode;
        toggleGroup.querySelectorAll('.nm-rollover-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const isRollon = mode === 'rollon';
        container.querySelectorAll('.pricing-card').forEach(card => {
          const amountEl = card.querySelector('.pricing-amount');
          const btn = card.querySelector('.pricing-cta-btn');
          const tierName = card.querySelector('.pricing-tier-title')?.textContent || '';
          if (!amountEl || !btn) return;

          const newPrice = isRollon ? amountEl.dataset.priceRollon : amountEl.dataset.priceNorollover;
          amountEl.textContent = newPrice;
          btn.dataset.pack = isRollon ? btn.dataset.packRollon : btn.dataset.packNorollover;
          const label = btn.querySelector('.cta-label');
          if (label) label.textContent = `Get ${tierName} — ₹${newPrice}`;
        });
      });
    });
  }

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
          title: `${result.credits} credits added`,
          message: result.balance != null ? `New balance: ${result.balance} credits.` : undefined,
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

  // FAQ accordion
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
          <button class="btn btn-primary" id="btn-settings-topup">Top up credits</button>
        </div>
      </div>

      <div class="auto-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
          Billing history
        </div>
        <div class="auto-section-body" style="padding-bottom:16px">
          <p style="font-size:12px;color:var(--text-muted);margin:0 0 12px">Every credit-pack purchase, refund and its status. Image credits never expire.</p>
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
          <button class="btn btn-outline" data-action="danger" data-danger="projects" style="border-color:rgba(239,68,68,0.4);color:var(--red);font-size:12px">${t('settings.deleteProjects')}</button>
          <button class="btn btn-outline" data-action="danger" data-danger="account" style="border-color:rgba(239,68,68,0.4);color:var(--red);font-size:12px">${t('settings.deleteAccount')}</button>
        </div>
      </div>
    </div>`;
}

function bindSettingsEvents(target) {
  // Neither of these is wired to a real deletion flow yet (that needs a
  // service-role Supabase call plus a decision on what happens to
  // payment/transaction records, which is bigger than a copy fix) — so
  // instead of faking success, hand off to the same manual channel the
  // Privacy Policy already documents (privacy@yieno.ai, §6), pre-filled
  // with enough detail for support to act on it.
  target.querySelectorAll('[data-action="danger"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const isAccount = btn.dataset.danger === 'account';
      const user = await getCurrentUser().catch(() => null);
      const acctLine = `Account email: ${user?.email || '(please fill in the email your Yieno AI account uses)'}`;
      const subject = isAccount ? 'Delete my Yieno AI account' : 'Delete all my Yieno AI projects';
      const body = isAccount
        ? `Please permanently delete my Yieno AI account and all associated data.\n\n${acctLine}`
        : `Please permanently delete all of my projects/generations on Yieno AI (keep my account).\n\n${acctLine}`;
      window.location.href = `mailto:privacy@yieno.ai?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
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
    el.textContent = typeof credits === 'number' ? credits : '10';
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
    return `<p style="font-size:13px;color:var(--text-muted)">Loading…</p>`;
  }
  if (!state.length) {
    return `<p style="font-size:13px;color:var(--text-muted)">No purchases yet — every credit-pack purchase you make will show up here.</p>`;
  }
  return `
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
    <div class="nm-credits-modal nm-library-detail-modal" role="dialog" aria-modal="true" aria-label="Generation details">
      <button class="nm-credits-modal-close" id="btn-lib-modal-close" type="button" aria-label="Close">${icon('x', 15)}</button>
      
      <div class="nm-lib-modal-layout">
        <div class="nm-lib-modal-visual">
          ${item.status === 'complete' && item.output_url
            ? (item.type === 'video'
                ? `<video src="${item.output_url}" controls autoplay loop playsinline></video>`
                : item.type === 'audio'
                  ? `<div class="nm-lib-modal-empty-visual" style="gap:18px">${icon('music', 48)}<audio src="${item.output_url}" controls style="width:min(360px,100%)"></audio></div>`
                  : `<img src="${item.output_url}" alt="${(item.prompt || '').replace(/"/g, '&quot;')}" />`)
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
              <p class="nm-lib-prompt-content">${item.prompt || '(No prompt specified)'}</p>
              ${item.prompt ? `
                <button type="button" class="btn-icon nm-lib-prompt-copy-btn" id="btn-lib-copy-prompt" title="Copy prompt">
                  ${icon('copy', 13)} <span>Copy prompt</span>
                </button>
              ` : ''}
            </div>
          </div>

          <div class="nm-lib-block">
            <span class="nm-lib-block-label">Generation Details</span>
            <div class="nm-lib-meta-table">
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Credits Spent</span>
                <span class="nm-lib-meta-v">${item.credits_spent || 1} credit${(item.credits_spent || 1) === 1 ? '' : 's'}</span>
              </div>
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Output Format</span>
                <span class="nm-lib-meta-v">${item.type === 'video' ? 'MP4 Video' : item.type === 'audio' ? 'MP3 Audio' : 'PNG Image'}</span>
              </div>
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Resolution</span>
                <span class="nm-lib-meta-v">${item.type === 'video' ? '720p HD' : item.type === 'audio' ? '—' : '1024 × 1024'}</span>
              </div>
              <div class="nm-lib-meta-cell">
                <span class="nm-lib-meta-k">Generation ID</span>
                <span class="nm-lib-meta-v nm-mono">#${String(item.id).slice(0, 8)}</span>
              </div>
            </div>
          </div>

          <div class="nm-lib-modal-bottom-actions">
            ${item.output_url ? `
              <a href="${item.output_url}" download="yieno-${item.id}.${item.type === 'video' ? 'mp4' : item.type === 'audio' ? 'mp3' : 'png'}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="flex:1">
                ${icon('download', 15)} Download HD
              </a>
            ` : ''}
            <button type="button" class="btn btn-secondary" id="btn-lib-modal-remix" style="flex:1">
              ${icon('zap', 15)} Remix in Studio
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

function buildLibraryPage(state) {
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
                ? `<video src="${item.output_url}" muted loop playsinline preload="metadata"></video>`
                : item.type === 'audio'
                  ? `<div class="nm-library-thumb-empty" aria-hidden="true">${icon('music', 28)}</div>`
                  : `<img src="${item.output_url}" alt="${(item.prompt || '').slice(0, 80)}" loading="lazy" />`)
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
                  <p class="library-card-overlay-prompt">${item.prompt || '(no prompt)'}</p>
                  <div class="library-card-overlay-actions">
                    <span class="btn-icon library-overlay-btn" title="View details">${icon('maximize-2', 15)}</span>
                    ${item.output_url ? `<a class="btn-icon library-overlay-btn" href="${item.output_url}" download="yieno-${item.id}.png" title="Download" onclick="event.stopPropagation()">${icon('download', 15)}</a>` : ''}
                    <button class="btn-icon library-overlay-btn nm-lib-card-remix" data-id="${item.id}" title="Remix in Studio" onclick="event.stopPropagation()">${icon('zap', 15)}</button>
                  </div>
                </div>
              </div>
              <div class="library-card-footer">
                <h3 class="library-card-title" title="${(item.prompt || '').replace(/"/g, '&quot;')}">${item.prompt || '(no prompt)'}</h3>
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
      <p class="nm-legal-updated">Last updated: September 27, 2026</p>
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
          <p>Yieno AI is built on the following third-party services, each of which processes a specific slice of your data to make the platform work:</p>
          <ul class="nm-legal-list">
            <li><strong>Supabase</strong> — authentication and our database. Supabase stores your account record (email or phone, and your Google OAuth identity if you sign in that way) and app data such as your credit balance and generation history.</li>
            <li><strong>fal.ai</strong> — image (and, once launched, video) generation. The prompts you write and any images you upload for editing are sent to fal.ai's API to produce your output.</li>
            <li><strong>Groq</strong> — powers the in-app AI Prompt Assistant (chat). Messages you send to the assistant are processed by Groq's API to generate its replies.</li>
            <li><strong>Razorpay</strong> — payments. Razorpay processes your credit-pack purchases and never shares your card details with us.</li>
          </ul>
          <p>Each of these has its own privacy policy and we encourage you to review them. We share only the minimum data necessary for each integration to function, and we do not allow third-party advertising networks to track users on our platform.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. Your Rights</h2>
          <p>Depending on your jurisdiction, you may have the right to access, correct or delete your personal data; to restrict or object to certain processing; and to data portability. To exercise any of these rights, please contact us at <a href="mailto:privacy@yieno.ai" class="nm-legal-link">privacy@yieno.ai</a>. We will respond within 30 days of receiving your request.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Cookies</h2>
          <p>We use essential cookies (and equivalent local storage) to keep you signed in and remember your preferences. We do not currently use analytics, advertising or tracking cookies. If that changes, we will update this policy and, where required, ask for your consent first. You can control cookies through your browser settings, though disabling essential cookies may impair core functionality.</p>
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
      <p class="nm-legal-updated">Last updated: August 31, 2026</p>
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
          <h2>7. Payments &amp; Credits</h2>
          <p>Yieno AI is not a subscription — credit packs are one-time purchases processed via Razorpay. Purchased credits never expire and are added on top of your free daily allowance, not in place of it. Free credits (${DAILY_FREE_CREDITS}/day) reset automatically at 00:00 UTC regardless of any paid credits you hold. See our <a href="#" class="nm-legal-link" data-view="refund">Refund Policy</a> for cancellation and refund terms. All prices are shown in INR inclusive of applicable taxes.</p>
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
          <p>We may revise these Terms &amp; Conditions at any time. When we make material changes, we will provide at least 14 days&rsquo; notice via email or a prominent in-platform notification before the new terms take effect. Your continued use of the platform after the effective date constitutes your acceptance of the revised terms.</p>
        </section>
        <section class="nm-legal-section">
          <h2>12. Governing Law</h2>
          <p>These Terms &amp; Conditions and any disputes arising out of or related to them shall be governed by and construed in accordance with the laws of India. Any legal action or proceeding arising under these terms shall be brought exclusively in the courts of New Delhi, India, and you consent to the personal jurisdiction and venue of such courts.</p>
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
      <p class="nm-legal-updated">Last updated: September 27, 2026</p>
      <div class="nm-legal-body">
        <section class="nm-legal-section">
          <h2>1. What You're Buying</h2>
          <p>Yieno AI sells one-time image-credit packs via Razorpay — Starter (2,000 credits, ₹299), Creator (6,000 credits, ₹699), Pro (15,000 credits, ₹1,499), Studio (40,000 credits, ₹3,499), and Business (100,000 credits, ₹7,999). These are not subscriptions: there is no recurring charge, and purchased credits never expire. They stack on top of your free daily allowance (${DAILY_FREE_CREDITS} image credits/day, which resets at midnight UTC on its own schedule regardless of any paid credits you hold).</p>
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
          <p>Email <a href="mailto:refunds@yieno.ai" class="nm-legal-link">refunds@yieno.ai</a> from the email address on your Yieno AI account. Include the pack purchased and, if you have it, the Razorpay payment ID (visible in your <a href="#" class="nm-legal-link" data-view="settings">billing history</a>). We respond to all refund requests within 2 business days.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. Video & Heavy Tool Compute</h2>
          <p>Video generation utilizes high-performance GPU compute (25 credits per 1080p generation). Credits deducted for completed video tasks are non-refundable once delivered to your Library. If a video job encounters a hardware timeout or compute failure, all consumed credits are immediately refunded back to your account balance automatically.</p>
        </section>
      </div>
      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

// ---------------------------------------------------------------- About Page

function buildAboutPage() {
  return `
    <div class="nm-about-page view-enter">
      <div class="nm-about-hero">
        <span class="nm-stub-pill">OUR MISSION</span>
        <h1 class="nm-about-title">Democratizing Studio-Grade AI for Creators & Brands</h1>
        <p class="nm-about-lead">
          We built Yieno AI with a singular conviction: high-end commercial visual production shouldn't require complex prompt engineering or a multi-million-dollar rendering farm. It should be fast, intuitive, and accessible to everyone.
        </p>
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
            <h3>Curated Model Pipeline</h3>
            <p>We orchestrate best-in-class image generation models and layer our own prompt engineering, style presets, and quality curation on top — so you get consistent, commercial-grade results without having to be a prompt expert yourself.</p>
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
            <p>No predatory subscriptions or hidden fees. We show exact credit costs upfront, give daily free credits to all users, and ensure paid credits never expire.</p>
          </div>
          <div class="nm-about-val-item">
            <strong>03 · Intelligent Creative Pairing</strong>
            <p>We pair our image generation models with intelligent prompt guidance (Yieno AI Assistant) so anyone can achieve professional results without being a prompt engineer.</p>
          </div>
          <div class="nm-about-val-item">
            <strong>04 · Global & Accessible</strong>
            <p>Available in 6 languages, with fast CDN delivery and a responsive design that works the same on mobile and desktop.</p>
          </div>
        </div>
      </div>

      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindAboutPage(container) {
  bindStubBack(container);
  container.querySelectorAll('button[data-view], a[data-view]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: btn.dataset.view }));
    });
  });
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
            Open in Email App &#8594;
          </button>
        </div>
      </div>

      <div id="nm-contact-success" style="display:none" aria-live="polite">
        <div class="nm-contact-success-box">
          <div class="nm-success-icon">${icon('check-circle', 28)}</div>
          <h2>Check your email app</h2>
          <p>We've opened your email app with a message pre-filled and addressed to hello@yieno.ai. Hit Send there to actually reach us — nothing is sent until you do. Didn't open? Email us directly at <a href="mailto:hello@yieno.ai" class="nm-legal-link">hello@yieno.ai</a>.</p>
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

    // No email-sending backend exists for this form (see js/services/copy.js-
    // style single-source-of-truth notes on the credits fix in the same
    // commit series) — the honest thing to do is hand the message to the
    // visitor's own mail client via mailto:, pre-filled, rather than claim a
    // "Message sent!" success we can't actually back up server-side.
    const subject = `Yieno AI contact from ${nameValue}`;
    const body    = `From: ${nameValue} <${emailValue}>\n\n${msgValue}`;
    const mailto  = `mailto:hello@yieno.ai?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;

    const formWrap = container.querySelector('#nm-contact-form-wrap');
    const success  = container.querySelector('#nm-contact-success');
    const backBtn  = container.querySelector('.nm-contact-back');
    if (formWrap) formWrap.style.display = 'none';
    if (backBtn)  backBtn.style.display  = 'none';
    if (success)  success.style.display  = 'block';
  });
}

// ---------------------------------------------------------------- Help / FAQ Page

const HELP_STEPS = [
  { i: 'user-round', title: 'Sign in',        desc: `Google or email — free, ${DAILY_FREE_CREDITS} image credits a day, no card needed.` },
  { i: 'wand',       title: 'Type a prompt',  desc: 'Describe what you want, or start from a template.' },
  { i: 'image',      title: 'Generate',       desc: 'See the credit cost up front, then watch it render in seconds.' },
  { i: 'upload',      title: 'Download & keep', desc: "Download in full resolution — it's also saved to your Library." },
];

const HELP_FAQS = [
  { q: 'What can Yieno AI generate today?', a: 'High-fidelity images, generative upscaling, dynamic style transformations, and cinematic 1080p videos with multi-axis camera motion choreography.' },
  { q: 'How do credits work?', a: 'Every signed-in account receives 10 free compute credits per day, resetting at midnight UTC. Standard images cost 1 credit, heavy transformations 2–3 credits, and 1080p cinematic video 25 credits. Purchased credit packs never expire.' },
  { q: 'Do unused daily credits roll over?', a: "No — the 10 free credits are a daily allowance, not a balance. Purchased credit packs are different: those never expire and stack on top of your daily free credits." },
  { q: 'Where do my generations go?', a: 'Every image and video you generate while signed in is saved to your personal Library, where you can download in full HD, remix, or manage at any time.' },
  { q: 'Is there a free trial?', a: "Yes — 10 compute credits every day, forever, no credit card required." },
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
        <a class="btn btn-primary" href="${viewToPath('studio')}" data-view="studio">Start creating</a>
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

// ---------------------------------------------------------------- Platform Status Page

function buildStatusPage() {
  // No automated health-check/monitoring system exists behind this page (no
  // uptime pings, no incident tracker) — every number that used to live here
  // (90-day uptime %, per-service latency, a 30-bar "unbroken uptime" chart,
  // a fabricated incident log) was invented copy, not measured data. This is
  // a hand-maintained list of what's actually live instead.
  const SYSTEMS = [
    { name: 'Image Generation',              status: 'live',    desc: 'Text-to-image generation, upscaling, and style transforms.' },
    { name: 'AI Prompt Assistant (Chat)',     status: 'live',    desc: 'In-app chat that helps you write and refine prompts.' },
    { name: 'Asset Library',                  status: 'live',    desc: 'Generated images are saved to your account and available to download anytime.' },
    { name: 'Sign-in (Google, Email, Phone)', status: 'live',    desc: 'Google OAuth, email/password, and phone OTP sign-in.' },
    { name: 'Payments (Razorpay)',            status: 'live',    desc: 'Credit-pack purchases and balance top-ups.' },
    { name: 'Video Generation',               status: 'standby', desc: 'Built and ready — launching once billing is funded.' },
  ];

  return `
    <div class="nm-status-page view-enter">
      <div class="nm-status-hero">
        <h1 class="nm-status-title">Yieno AI Platform Status</h1>
        <p class="nm-status-sub">What's live today. We don't have automated uptime monitoring or an incident tracker published yet, so this list is maintained by hand rather than measured.</p>
      </div>

      <div class="nm-status-systems-deck">
        <h2>What's Live</h2>
        <div class="nm-status-systems-grid">
          ${SYSTEMS.map(sys => `
            <div class="nm-status-system-card">
              <div class="nm-status-card-top">
                <div class="nm-status-name-box">
                  <strong>${sys.name}</strong>
                  <p>${sys.desc}</p>
                </div>
                ${sys.status === 'live'
                  ? `<span class="nm-status-pill-ok">● Live</span>`
                  : `<span class="nm-status-pill-ok" style="background:rgba(255,255,255,0.06);color:var(--text-muted);border-color:var(--line)">● Standby</span>`}
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="nm-status-incidents-section">
        <h2>Reporting a Problem</h2>
        <p style="font-size:13px;color:var(--text-muted)">We don't have an automated incident log yet. If something looks broken, <a href="${viewToPath('contact')}" data-view="contact" class="nm-legal-link">contact us</a> and we'll look into it.</p>
      </div>

      <button class="nm-stub-back" data-view="discovery" type="button">&#8592; Back to home</button>
    </div>`;
}

function bindStatusPage(container) {
  bindStubBack(container);
}

// ---------------------------------------------------------------- Documentation Page

function buildDocsPage() {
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
      title: 'Credit Allowance & Midnight UTC Resets',
      desc: `Understand the daily ${DAILY_FREE_CREDITS} complimentary image credits (automatically refreshed every midnight UTC) and non-expiring lifetime packs purchased via Razorpay.`,
      code: `daily_allowance: ${DAILY_FREE_CREDITS} credits/day | purchased_packs: lifetime validity`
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
        <p class="nm-docs-lead">Everything you need to master prompt crafting, model configurations, credit management, and commercial exports.</p>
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
          <p>Yieno AI provides a RESTful synthesis endpoint for developers, creative agencies, and autonomous pipeline workflows.</p>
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

function bindDocsPage(container) {
  bindStubBack(container);
  container.querySelectorAll('button[data-view], a[data-view]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('nav:navigate', { detail: btn.dataset.view }));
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

function buildFooter() {
  const COLS = [
    { title: 'Product', links: [
      { label: 'Studio Suite',      view: 'studio' },
      { label: 'Image Studio',      view: 'image' },
      { label: 'AI Assistant',      view: 'chat', badge: 'Free' },
      { label: 'Video Studio',      view: 'video-text', badge: 'Live' },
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
          <p class="nm-footer-cta-sub">10 free credits daily • No credit card required • Full commercial IP rights included</p>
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
          <p class="footer-brand-desc">The intelligent creative suite for next-generation visual assets, high-resolution imagery, and 4K commercial motion.</p>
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
  'discovery', 'studio', 'image', 'image-create', 'video', 'sound', 'templates', 'library', 'chat', 'pricing', 'settings', 'help',
  'model-video-engine', 'model-image-generation', 'model-music-sync',
  'docs', 'status', 'about', 'privacy', 'terms', 'refund', 'contact', 'not-found',
  // Gated tool pages — routed and nav-linked now (see toolsConfig.js), built
  // out in Phase 3; until then the default case below renders an honest
  // "still being built" stub instead of a blank page.
  'video-text', 'video-frame', 'video-smart-shot', 'video-edit', 'video-motion', 'video-lip-sync', 'video-relight',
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
  'discovery', 'pricing', 'templates', 'help',
  'privacy', 'terms', 'refund', 'contact', 'about', 'docs', 'status', 'not-found',
  'model-video-engine', 'model-image-generation', 'model-music-sync',
];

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

// Full bold 3D particle background runs on landing/marketing pages; tool
// pages (image/chat/video/library/settings/etc.) get the static CSS gradient
// fallback only (see .nm-field-fallback) — people work there, so it stays
// fast and non-distracting rather than carrying WebGL/render-loop cost.
const LANDING_VIEWS = ['discovery', 'studio', 'templates', 'pricing', 'help'];

function renderView(view, options = {}) {
  if (!VIEWS.includes(view)) view = 'not-found';

  // Tear the particle field + discovery-only parallax down on every
  // navigation away from the landing/marketing set. mountDiscovery starts
  // it back up itself on the way in to 'discovery'; for the other landing
  // views it's started explicitly below, once the switch has mounted them.
  if (view !== 'discovery') {
    stopHeroParallax(); stopHeroAmbientLight(); stopDepthLayers();
    stopTypewriterDemo(); stopFloatCards(); stopBeforeAfterDemo(); stopMagneticGallery(); stopPromptStageDemo();
    stopVideoCarouselLens();
  }
  if (!LANDING_VIEWS.includes(view)) { stopParticleField(); }
  else if (view !== 'discovery') { initParticleField(); }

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
        mountDiscovery(target);
      } catch (err) {
        console.error('[Yieno AI] Home failed to fully render:', err);
      }
      break;
    case 'studio':
      mountStudioHub(target);
      break;
    case 'image':
      // Section landing — a grid of every image tool (Create Image live,
      // the rest gated). Mirrors 'video' below exactly; the real composer
      // lives at its own route, 'image-create', not inline on this page.
      mountStudioSection(target, 'image');
      break;
    case 'image-create':
      mountImageStudio(target, options);
      break;
    case 'video':
      mountStudioSection(target, 'video');
      break;
    case 'sound':
      // Section landing — a grid of every Sound tool (all three fully
      // live). Mirrors 'image'/'video' above; Create Music's own composer
      // lives at its own route, 'sound-create', not inline on this page.
      mountStudioSection(target, 'sound');
      break;
    case 'sound-create':
      mountSoundStudio(target);
      break;
    case 'templates':
      mountTemplates(target, options);
      break;
    case 'video-templates':
      mountTemplates(target, { mode: 'video' });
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
          } else if (tool.section === 'video') {
            mountLiveVideoToolPage(target, tool);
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
  document.getElementById('nm-app-shell')?.classList.toggle('nm-layout-marketing', MARKETING_VIEWS.includes(view));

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
  initCursor();
  init3DCursor();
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
  const initialView = isHomePath(location.pathname) ? 'discovery' : (pathToView(location.pathname) ?? 'not-found');
  navigate(initialView, { skipHistory: true });

  // Back/forward: the browser has already changed location.pathname by the
  // time this fires, so just resolve+render — pushing again would fork history.
  window.addEventListener('popstate', () => {
    currentView = null; // force a re-render even if the resolved view name repeats
    const view = isHomePath(location.pathname) ? 'discovery' : (pathToView(location.pathname) ?? 'not-found');
    navigate(view, { skipHistory: true });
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
