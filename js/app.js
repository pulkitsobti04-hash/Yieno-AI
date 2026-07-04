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

// js/app.js — NovaMorph Application Root v3.0
import { animate } from './motion.js';
import { mountAuthPortal }              from './components/AuthPortal.js';
import { mountHeader }                  from './components/HeaderPanel.js';
import { mountSidebar, setActiveNav }   from './components/NavigationSidebar.js';
import { mountDiscovery }               from './components/DiscoveryFeed.js';
import { mountCreatorCanvas }           from './components/CreatorCanvas.js';
import { mountAutomationHub }           from './components/AutomationHub.js';
import { t }                            from './services/i18n.js';
import { showToast, initToastListener } from './services/toastManager.js';

// ---------------------------------------------------------------- Pricing Page v3.0 (USD Global)

function buildPricingPage() {
  const TIERS = [
    {
      name: 'FREE',
      emoji: '',
      priceMonthly: 0,
      priceAnnual: 0,
      credits: '200 daily credits',
      popular: false,
      features: [
        '200 credits / day',
        '5 video generations / day',
        'Watermark on exports',
        'Basic tools only',
      ],
    },
    {
      name: 'STARTER',
      emoji: '⭐',
      priceMonthly: 9,
      priceAnnual: 6,
      credits: '4,000 credits / mo',
      popular: false,
      features: [
        '4,000 credits / month',
        'No watermark',
        'All basic tools',
        'WhatsApp export',
        'Email support',
      ],
    },
    {
      name: 'PRO',
      emoji: '🔥',
      priceMonthly: 29,
      priceAnnual: 20,
      credits: '12,000 credits / mo',
      popular: true,
      badge: 'MOST POPULAR',
      features: [
        '12,000 credits / month',
        'Priority rendering',
        'All tools unlocked',
        '20+ language AI voices',
        'Reels Autopilot',
        'API access',
      ],
    },
    {
      name: 'STUDIO',
      emoji: '👑',
      priceMonthly: 79,
      priceAnnual: 55,
      credits: '24,000 credits / mo',
      popular: false,
      features: [
        '24,000 credits / month',
        'Team collaboration (5 seats)',
        'White label exports',
        'Custom AI training',
        'Dedicated support',
        'Brand Kit AI',
      ],
    },
  ];

  const COSTS = [
    { icon: '🖼️', label: '1 Image generation',   value: '1 Credit'  },
    { icon: '🎙️', label: '10s Talking Head',       value: '5 Credits' },
    { icon: '🎬', label: '10s Advanced Video',     value: '15 Credits' },
    { icon: '🎤', label: 'Voice Clone',             value: '3 Credits' },
    { icon: '🌐', label: 'AI Dubbing (per min)',    value: '8 Credits' },
  ];

  const FAQS = [
    {
      q: 'What platforms can I publish to?',
      a: 'Instagram Reels, YouTube Shorts, Facebook Reels, Snapchat Stories, Twitter/X, LinkedIn, and WhatsApp. One click publishes to all connected platforms simultaneously.',
    },
    {
      q: 'What happens when my credits run out?',
      a: 'Free users get 200 credits daily — they reset every midnight UTC. Paid plans have a monthly credit pool with rollover. We send a warning at 20% remaining.',
    },
    {
      q: 'Do you support multiple languages?',
      a: 'Yes — 20+ languages for AI voiceovers including English, Spanish, French, German, Japanese, Portuguese, Arabic, Hindi, and more.',
    },
    {
      q: 'What is the Parallel Render Engine?',
      a: 'Our proprietary technology splits long video renders into 5 simultaneous 10-second segments. Zero GPU crashes. Zero timeouts. Up to 50-second videos without breaking a sweat.',
    },
    {
      q: 'Can I cancel anytime?',
      a: 'Yes, cancel anytime from settings with zero cancellation fees. Your plan stays active until the end of the billing period.',
    },
    {
      q: 'Is there a free trial?',
      a: 'The Free plan includes 200 credits every day — no credit card required. Upgrade only when you\'re ready.',
    },
  ];

  const checkIcon = `<svg class="pricing-feature-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  const tiersHtml = TIERS.map((tier, idx) => `
    <div class="pricing-card${tier.popular ? ' popular' : ''}">
      ${tier.popular ? `<div class="popular-badge">${tier.badge}</div>` : ''}
      <div class="pricing-card-top">
        <div class="pricing-tier-name">${tier.emoji ? tier.emoji + ' ' : ''}${tier.name}</div>
        <div class="pricing-price">
          <span class="pricing-amount" data-monthly="${tier.priceMonthly}" data-annual="${tier.priceAnnual}">
            ${tier.priceMonthly === 0 ? 'Free' : `$${tier.priceMonthly}`}
          </span>
          ${tier.priceMonthly > 0 ? `<span class="pricing-period">/mo</span>` : ''}
        </div>
        <div class="pricing-credits">${tier.credits}</div>
      </div>
      <div class="pricing-features">
        ${tier.features.map(f => `<div class="pricing-feature">${checkIcon}<span>${f}</span></div>`).join('')}
      </div>
      <button class="btn ${tier.popular ? 'btn-primary' : 'btn-outline'} btn-full pricing-cta-btn" data-tier="${tier.name}" style="margin-top:auto">
        ${tier.priceMonthly === 0 ? 'Current Plan' : `Get ${tier.name}`}
      </button>
    </div>`).join('');

  const costsHtml = COSTS.map(c => `
    <div class="credit-cost-item">
      <div class="credit-cost-icon">${c.icon}</div>
      <div>
        <div class="credit-cost-label">${c.label}</div>
        <div class="credit-cost-value">${c.value}</div>
      </div>
    </div>`).join('');

  const faqHtml = FAQS.map((faq, i) => `
    <div class="faq-item" id="faq-${i}">
      <button class="faq-q" data-faq="${i}" type="button">
        <span>${faq.q}</span>
        <svg class="faq-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="faq-a" id="faq-ans-${i}" style="display:none">${faq.a}</div>
    </div>`).join('');

  return `
    <div class="pricing-wrap view-enter">
      <section class="pricing-hero glass">
        <span class="section-eyebrow">Plans &amp; Credits</span>
        <h1>World-class AI. Creator-friendly pricing.</h1>
        <p>50+ AI tools starting at just $9/mo. No hidden fees. Cancel anytime.</p>
        <div class="pricing-proof-row">
          <span>✓ 4K exports</span>
          <span>✓ Priority rendering</span>
          <span>✓ Multi-currency supported</span>
          <span>✓ From $9/mo only</span>
        </div>
      </section>

      <div class="pricing-toggle-row">
        <span class="pricing-toggle-label active" id="toggle-monthly">Monthly</span>
        <label class="toggle-switch" style="cursor:pointer">
          <input type="checkbox" id="billing-toggle" />
          <span class="toggle-track"></span>
        </label>
        <span class="pricing-toggle-label" id="toggle-annual">Annual</span>
        <span class="pricing-badge-save">Save 30%</span>
      </div>

      <div class="pricing-grid">${tiersHtml}</div>

      <div class="nm-payment-row">
        <span>Accepted payments:</span>
        <div class="nm-payment-icons">
          <span class="nm-pay-pill">Visa</span>
          <span class="nm-pay-pill">Mastercard</span>
          <span class="nm-pay-pill">Stripe</span>
          <span class="nm-pay-pill">PayPal</span>
          <span class="nm-pay-pill">Apple Pay</span>
          <span class="nm-pay-pill">Google Pay</span>
          <span class="nm-pay-pill">+ More</span>
        </div>
      </div>
      <p style="text-align:center;font-size:12px;color:var(--text-muted);margin-top:8px">Multi-currency supported — USD, EUR, GBP, INR &amp; more</p>

      <div class="credit-costs premium-section">
        <div class="credit-costs-title">Credit Cost Reference</div>
        <div class="credit-cost-grid">${costsHtml}</div>
      </div>

      <div class="faq-section premium-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          Frequently Asked Questions
        </div>
        <div class="faq-list">${faqHtml}</div>
      </div>

      <section class="pricing-cta glass">
        <div>
          <span class="section-eyebrow">Ready to create?</span>
          <h2>Start free. Upgrade when you need more.</h2>
          <p>200 free credits every day. No credit card. No watermark hassle on free tools.</p>
        </div>
        <button class="btn btn-primary btn-lg btn-glow" id="pricing-cta-btn">⚡ Start Free Today</button>
      </section>
    </div>`;
}

function bindPricingEvents(container) {
  const toggle  = container.querySelector('#billing-toggle');
  const monthly = container.querySelector('#toggle-monthly');
  const annual  = container.querySelector('#toggle-annual');

  toggle?.addEventListener('change', () => {
    const isAnnual = toggle.checked;
    monthly?.classList.toggle('active', !isAnnual);
    annual?.classList.toggle('active', isAnnual);
    container.querySelectorAll('.pricing-amount').forEach(el => {
      const m = parseInt(el.dataset.monthly, 10);
      const a = parseInt(el.dataset.annual, 10);
      el.textContent = (isAnnual ? a : m) === 0 ? 'Free' : `$${isAnnual ? a : m}`;
    });
  });

  container.querySelectorAll('.pricing-cta-btn, #pricing-cta-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.textContent.trim() === 'Current Plan') return;
      showToast({ type: 'info', title: 'Upgrade', message: 'Redirecting to secure checkout…' });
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

function buildSettingsPage() {
  const PREFS = [
    { key: 'email',    on: true  },
    { key: 'motion',   on: false },
    { key: 'autosave', on: true  },
  ];
  return `
    <div class="automation-wrap view-enter" style="max-width:680px;margin:0 auto">
      <div>
        <h1 style="font-size:22px;font-weight:800;letter-spacing:-0.4px">${t('settings.title')}</h1>
        <p style="font-size:13px;color:var(--text-muted);margin-top:3px">${t('settings.sub')}</p>
      </div>

      <div class="auto-section">
        <div class="auto-section-header">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          ${t('settings.profile')}
        </div>
        <div class="auto-section-body" style="padding-bottom:16px">
          <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px">
            <div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,var(--accent),#059669);display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#000;flex-shrink:0">A</div>
            <div>
              <div style="font-size:16px;font-weight:700">Creator Account</div>
              <div style="font-size:13px;color:var(--text-muted)">novamorph@gmail.com</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="field"><label class="field-label">${t('settings.displayName')}</label><input class="input" value="Creator Account" /></div>
            <div class="field"><label class="field-label">${t('settings.username')}</label><input class="input" value="@creator" /></div>
          </div>
          <button class="btn btn-primary" data-action="save" style="margin-top:14px">${t('settings.save')}</button>
        </div>
      </div>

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

// ---------------------------------------------------------------- Projects Page v3.0

function buildProjectsPage() {
  const SAMPLE_PROJECTS = [
    {
      title: 'AI News Roundup — June 27',
      type: 'Video', duration: '50s', status: 'Complete',
      date: 'Today', img: 'seed/10/420/260',
    },
    {
      title: 'Product Launch Reel — Q2',
      type: 'Video', duration: '30s', status: 'Draft',
      date: 'Yesterday', img: 'seed/20/420/260',
    },
    {
      title: 'Brand Identity Kit — D2C',
      type: 'Image', duration: '—', status: 'Complete',
      date: 'Jun 24', img: 'seed/30/420/260',
    },
    {
      title: 'Music Video — Summer 2025',
      type: 'Video', duration: '40s', status: 'Rendering',
      date: 'Jun 23', img: 'seed/40/420/260',
    },
  ];

  const STATUS_CONFIG = {
    Complete:  { color: 'var(--accent)',  bg: 'var(--accent-dim)',  pulse: false },
    Draft:     { color: 'var(--text-muted)', bg: 'rgba(107,114,128,0.1)', pulse: false },
    Rendering: { color: 'var(--amber)', bg: 'var(--amber-dim)', pulse: true },
    Failed:    { color: 'var(--red)',   bg: 'var(--red-dim)',   pulse: false },
  };

  return `
    <div class="projects-wrap view-enter">
      <div class="projects-page-header">
        <div>
          <h1 class="projects-title">My Projects</h1>
          <span class="projects-count">${SAMPLE_PROJECTS.length} projects</span>
        </div>
        <button class="btn btn-primary btn-glow" id="btn-new-project">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          + New Project
        </button>
      </div>

      <div class="project-stats-grid">
        <div class="project-stat glass"><span>Complete</span><strong>02</strong></div>
        <div class="project-stat glass"><span>Rendering</span><strong>01</strong></div>
        <div class="project-stat glass"><span>Drafts</span><strong>01</strong></div>
      </div>

      <div class="project-rows">
        ${SAMPLE_PROJECTS.map((proj, i) => {
          const cfg = STATUS_CONFIG[proj.status] ?? STATUS_CONFIG.Draft;
          return `
            <div class="project-row glass" id="proj-${i}" tabindex="0" role="button" aria-label="Open ${proj.title}">
              <div class="project-row-thumb">
                <img src="https://picsum.photos/${proj.img}" alt="${proj.title}"
                  onerror="this.src='https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=420'" />
                <span class="project-row-type">${proj.type}</span>
              </div>
              <div class="project-row-info">
                <h3>${proj.title}</h3>
                <p>${proj.duration} &middot; ${proj.date}</p>
              </div>
              <div class="project-row-status" style="color:${cfg.color};background:${cfg.bg}">
                ${cfg.pulse ? '<span class="status-pulse"></span>' : ''}
                ${proj.status}
              </div>
              <button class="btn-icon project-row-arrow" title="Open">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>`;
        }).join('')}
      </div>
    </div>`;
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
          <p>NovaMorph Inc. ("NovaMorph", "we", "us" or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose and safeguard your information when you use the NovaMorph platform and services. By using NovaMorph, you agree to the practices described in this policy.</p>
        </section>
        <section class="nm-legal-section">
          <h2>2. Information We Collect</h2>
          <p>We collect information you provide directly — including your name, email address and payment information when you register or subscribe. We also collect usage data such as the content you create, features you use and how you interact with the platform. Device and technical data — including your IP address, browser type, operating system and session identifiers — are collected automatically when you use our services.</p>
        </section>
        <section class="nm-legal-section">
          <h2>3. How We Use Your Information</h2>
          <p>We use your information to provide, improve and personalise NovaMorph services; to process payments and manage your account; and to send you important service updates and security alerts. Where you have opted in, we may send marketing communications. We analyse anonymised, aggregated usage data to improve our AI models and product experience. We do not sell your personal information to third parties.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Data Storage &amp; Security</h2>
          <p>Your data is stored on secure, encrypted servers. We use TLS/SSL encryption for data in transit and AES-256 encryption for data at rest. We conduct regular security audits and enforce strict access controls to limit data exposure. While we take commercially reasonable measures, no transmission over the Internet can be guaranteed to be completely secure.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. Third-Party Services</h2>
          <p>NovaMorph integrates with third-party services including payment processors (Stripe, PayPal), cloud infrastructure providers and analytics platforms. These services have their own privacy policies and we encourage you to review them. We share only the minimum data necessary for these integrations to function and we do not allow third-party advertising networks to track users on our platform.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. Your Rights</h2>
          <p>Depending on your jurisdiction, you may have the right to access, correct or delete your personal data; to restrict or object to certain processing; and to data portability. To exercise any of these rights, please contact us at <a href="mailto:privacy@novamorph.com" class="nm-legal-link">privacy@novamorph.com</a>. We will respond within 30 days of receiving your request.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Cookies</h2>
          <p>We use essential cookies to keep you signed in and remember your preferences. Analytics cookies are used to understand platform usage in anonymised form. You can control non-essential cookies through your browser settings, though disabling essential cookies may impair core functionality.</p>
        </section>
        <section class="nm-legal-section">
          <h2>8. Changes to This Policy</h2>
          <p>We may update this Privacy Policy periodically. Material changes will be communicated via email or a prominent notice on the platform at least 14 days before they take effect. Continued use of NovaMorph after changes take effect constitutes acceptance of the revised policy.</p>
        </section>
        <section class="nm-legal-section">
          <h2>9. Contact Us</h2>
          <p>For questions or concerns about this Privacy Policy, please email <a href="mailto:privacy@novamorph.com" class="nm-legal-link">privacy@novamorph.com</a>. For general enquiries, email <a href="mailto:hello@novamorph.com" class="nm-legal-link">hello@novamorph.com</a>.</p>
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
          <p>By accessing or using the NovaMorph platform, you confirm that you have read, understood and agree to be bound by these Terms &amp; Conditions and our Privacy Policy. If you do not agree with any part of these terms, you must discontinue use of the platform immediately. These terms apply to all visitors, users and others who access the service.</p>
        </section>
        <section class="nm-legal-section">
          <h2>2. Description of Service</h2>
          <p>NovaMorph provides a cloud-based AI media creation platform that enables users to generate, edit and publish video, image and audio content using artificial intelligence. The service includes Creator Studio, Automation Hub, AI model access and social media publishing tools. We reserve the right to modify, suspend or discontinue any part of the service at any time with reasonable notice.</p>
        </section>
        <section class="nm-legal-section">
          <h2>3. User Accounts</h2>
          <p>You must create an account to access the platform. You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account. You must notify us immediately of any unauthorised use. You must be at least 13 years old (or the minimum digital age of consent in your jurisdiction) to register. Accounts may not be transferred to another person without our written consent.</p>
        </section>
        <section class="nm-legal-section">
          <h2>4. Acceptable Use</h2>
          <p>You agree not to use NovaMorph to generate illegal, abusive, defamatory, sexually explicit, or harmful content; to impersonate any person or entity; to violate any applicable law or regulation; to interfere with the service's security or integrity; or to use automated means to access the platform in excess of API rate limits. Violations may result in immediate account termination.</p>
        </section>
        <section class="nm-legal-section">
          <h2>5. Content Ownership &amp; Licence</h2>
          <p>You retain ownership of any original content you upload to the platform. By uploading content, you grant NovaMorph a non-exclusive, royalty-free licence to process, store and transmit that content solely to provide the service. You own all AI-generated outputs created from your prompts, subject to the limitations in Section 6. NovaMorph retains ownership of the platform, its models and all underlying technology.</p>
        </section>
        <section class="nm-legal-section">
          <h2>6. AI-Generated Content</h2>
          <p>AI-generated outputs are provided "as is." NovaMorph does not guarantee that outputs are accurate, free from bias or suitable for any particular purpose. You are solely responsible for reviewing and using AI-generated content appropriately. You must not use AI-generated content to deceive, defraud or mislead others. Copyright status of AI-generated content varies by jurisdiction and NovaMorph makes no legal warranty regarding intellectual property in outputs.</p>
        </section>
        <section class="nm-legal-section">
          <h2>7. Payments &amp; Subscriptions</h2>
          <p>Paid plans are billed on a monthly or annual basis as selected at checkout. All prices are inclusive of applicable taxes unless stated otherwise. Credits not used within a billing period do not carry forward unless specifically stated in your plan. Refunds are issued at our discretion and only for clear billing errors. Subscriptions may be cancelled at any time; paid credits remain accessible until the end of the current billing period.</p>
        </section>
        <section class="nm-legal-section">
          <h2>8. Intellectual Property</h2>
          <p>The NovaMorph name, logo, platform design and all underlying AI models, software and technology are the exclusive intellectual property of NovaMorph Inc. and are protected by applicable copyright, trademark and trade secret laws. You may not copy, modify, distribute, sell or create derivative works based on the platform or its technology without our express written permission.</p>
        </section>
        <section class="nm-legal-section">
          <h2>9. Limitation of Liability</h2>
          <p>To the maximum extent permitted by law, NovaMorph shall not be liable for any indirect, incidental, special, consequential or punitive damages arising from your use of or inability to use the service. Our total liability for any claim shall not exceed the amount you paid to NovaMorph in the three months preceding the event giving rise to the claim. Some jurisdictions do not allow certain limitations on liability, so these may not apply to you.</p>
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
          <p>For questions about these Terms &amp; Conditions, please email <a href="mailto:legal@novamorph.com" class="nm-legal-link">legal@novamorph.com</a> or contact us at <a href="mailto:hello@novamorph.com" class="nm-legal-link">hello@novamorph.com</a>.</p>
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
      <p class="nm-contact-mailto">Or email us directly: <a href="mailto:hello@novamorph.com" class="nm-legal-link">hello@novamorph.com</a></p>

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
          <div class="nm-success-icon">&#x2705;</div>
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

// ---------------------------------------------------------------- Footer event binding

function bindFooterEvents(container) {
  container.querySelector('.footer-logo-btn')?.addEventListener('click', () => navigate('discovery'));
  container.querySelector('.footer-logo-btn')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate('discovery'); }
  });
  container.querySelectorAll('.footer-link[data-view]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });
}

// ---------------------------------------------------------------- Footer

function buildFooter() {
  const COLS = [
    { title: 'Product', links: [
      { label: 'Discovery Feed',  view: 'discovery' },
      { label: 'Creator Studio',  view: 'studio' },
      { label: 'Automation Hub',  view: 'automation' },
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
      { label: 'Contact',              view: 'contact' },
    ]},
  ];

  const SOCIALS = [
      { name: 'YouTube',   url: 'https://youtube.com/@novamorph',             path: 'M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.41 19.1C5.12 19.56 12 19.56 12 19.56s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.34z M9.75 15.02l5.75-3.27-5.75-3.27v6.54z' },
      { name: 'Discord',   url: 'https://discord.gg/novamorph',               path: 'M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057.1 18.08.114 18.103.132 18.116a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z' },
      { name: 'Instagram', url: 'https://instagram.com/novamorph',            path: 'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z' },
      { name: 'X (Twitter)', url: 'https://x.com/novamorph',                 path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
      { name: 'LinkedIn',  url: 'https://linkedin.com/company/novamorph',    path: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z M4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' },
    ];

  return `
    <div class="footer-inner">
      <div class="footer-top">
        <div>
          <div class="logo-mark footer-logo-btn" role="button" tabindex="0" id="footer-logo">
            <div class="logo-icon">N</div>
            <span>NovaMorph</span>
          </div>
          <p class="footer-brand-desc">${t('footer.desc')}</p>
          <div class="footer-socials">
            ${SOCIALS.map(s => `
              <a class="social-icon" href="${s.url}" target="_blank" rel="noopener noreferrer" title="${s.name}" aria-label="${s.name}">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="${s.path}"/></svg>
              </a>`).join('')}
          </div>
        </div>
        ${COLS.map(col => `
          <div>
            <div class="footer-col-title">${col.title}</div>
            ${col.links.map(l => `<button class="footer-link" data-view="${l.view}" type="button">${l.label}</button>`).join('')}
          </div>`).join('')}
      </div>
      <div class="footer-bottom">
        <span>${t('footer.rights')}</span>
        <div style="display:flex;gap:16px;flex-wrap:wrap">
          <button class="footer-link" data-view="privacy" type="button">Privacy Policy</button>
          <button class="footer-link" data-view="terms"   type="button">Terms &amp; Conditions</button>
          <button class="footer-link" data-view="contact" type="button">Contact</button>
        </div>
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Router

const VIEWS = [
  'discovery', 'creator', 'automation', 'projects', 'pricing', 'billing', 'settings',
  'api-access', 'model-video-engine', 'model-image-generation', 'model-voice-clone',
  'model-music-sync', 'model-avatar-ai', 'studio',
  'docs', 'docs-api', 'changelog', 'blog', 'status',
  'about', 'careers', 'privacy', 'terms', 'contact', 'not-found',
];

const STUB_PAGES = {
  'studio':                 { title: 'Creator Studio',        desc: 'The heart of NovaMorph. Create stunning videos with AI-powered tools.' },
  'api-access':             { title: 'API Access',            desc: "Connect your apps to NovaMorph's AI pipeline via REST and webhook APIs. Full documentation coming soon." },
  'model-video-engine':     { title: 'Video Engine',          desc: 'Our proprietary video generation model — cinematic quality, tuned for short-form and broadcast content.' },
  'model-image-generation': { title: 'Image Generation',      desc: 'Generate studio-quality images from text prompts, with photorealistic and artistic style options.' },
  'model-voice-clone':      { title: 'Voice Clone',           desc: 'Clone any voice with just 30 seconds of audio. Generate AI narration in English, Spanish, French, Japanese and 20+ languages.' },
  'model-music-sync':       { title: 'Music Sync',            desc: 'AI that synchronises your visuals to music beats automatically — mood, tempo and genre detection built in.' },
  'model-avatar-ai':        { title: 'Avatar AI',             desc: 'Create a photorealistic AI presenter avatar from a single photo. Drop it into any video format.' },
  'docs':                   { title: 'Documentation',         desc: 'Guides, tutorials and API references for building with NovaMorph. Full documentation launching soon.' },
  'docs-api':               { title: 'API Reference',         desc: 'Explore every endpoint, parameter and response schema for the NovaMorph AI API.' },
  'changelog':              { title: 'Changelog',             desc: 'Every update, fix and new feature shipped to NovaMorph. Updated with every release.' },
  'blog':                   { title: 'Blog',                  desc: 'Creator stories, AI tips, product announcements and deep dives from the NovaMorph team.' },
  'status':                 { title: 'Platform Status',       desc: 'Real-time uptime and incident reports for all NovaMorph services and APIs.' },
  'about':                  { title: 'About NovaMorph',       desc: "We're building the world's most powerful AI video platform for creators and studios everywhere." },
  'careers':                { title: 'Careers at NovaMorph',  desc: 'Help us build the future of AI-powered media. Were hiring across engineering, design and growth.' },
};

let currentView = null;

function renderView(view, options = {}) {
  if (!VIEWS.includes(view)) view = 'not-found';

  VIEWS.forEach(v => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.style.display = 'none';
  });

  const target = document.getElementById(`view-${view}`);
  if (!target) return;
  target.style.display = 'block';

  setActiveNav(view);

  // Clear previous content for dynamic views
  if (!['discovery', 'creator', 'automation'].includes(view)) {
      target.innerHTML = '';
  }

  switch (view) {
    case 'discovery':
      mountDiscovery(target);
      break;
    case 'creator':
      mountCreatorCanvas(target, options);
      break;
    case 'automation':
      mountAutomationHub(target);
      break;
    case 'projects': {
      target.innerHTML = buildProjectsPage();
      target.querySelector('#btn-new-project')?.addEventListener('click', () => navigate('creator'));
      target.querySelectorAll('.project-row').forEach(el => {
        el.addEventListener('click', () => navigate('creator'));
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate('creator'); }
        });
      });
      animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
      break;
    }
    case 'pricing':
    case 'billing': {
      target.innerHTML = buildPricingPage();
      bindPricingEvents(target);
      animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
      break;
    }
    case 'settings': {
      target.innerHTML = buildSettingsPage();
      animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
      target.querySelectorAll('[data-action="danger"]').forEach(btn => {
        btn.addEventListener('click', () => {
          showToast({ type: 'warning', title: t('toast.danger'), message: t('toast.danger.msg') });
        });
      });
      target.querySelectorAll('[data-action="save"]').forEach(btn => {
        btn.addEventListener('click', () => {
          showToast({ type: 'success', title: t('toast.saved'), message: t('toast.saved.msg') });
        });
      });
      break;
    }
    case 'privacy':
      target.innerHTML = buildPrivacyPage();
      bindStubBack(target);
      animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
      break;
    case 'terms':
      target.innerHTML = buildTermsPage();
      bindStubBack(target);
      animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
      break;
    case 'contact':
      target.innerHTML = buildContactPage();
      bindContactForm(target);
      animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
      break;
    case 'not-found':
        target.innerHTML = buildNotFoundPage();
        bindStubBack(target);
        animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
        break;
    default:
        if (STUB_PAGES[view]) {
            const { title, desc } = STUB_PAGES[view];
            target.innerHTML = buildStubPage(title, desc);
            bindStubBack(target);
            animate(target, { opacity: [0, 1], y: [10, 0] }, { duration: 0.32 });
        }
        break;
  }

  if (window._nmLenis) {
    window._nmLenis.scrollTo(0, { immediate: true });
  } else {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function navigate(detail) {
  let view    = detail;
  let options = {};

  if (detail && typeof detail === 'object') {
    view    = detail.view;
    options = detail;
  }

  if (!VIEWS.includes(view)) view = 'not-found';
  // Allow re-navigating to the same view, especially for 'creator' with different options
  // if (view === currentView && view !== 'creator') return;
  currentView = view;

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
  let mx = 0, my = 0, rx = 0, ry = 0;
  document.addEventListener('mousemove', e => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + 'px';
    dot.style.top  = my + 'px';
  });
  (function loop() {
    rx += (mx - rx) * 0.15;
    ry += (my - ry) * 0.15;
    ring.style.left = rx + 'px';
    ring.style.top  = ry + 'px';
    requestAnimationFrame(loop);
  })();
  document.addEventListener('mouseover', e => {
    if (e.target.closest('button, a, [role=button], .nm-card, .nm-tool-card, .nm-bento-plat-card, .workflow-card')) {
      document.body.classList.add('nm-hovering');
    } else {
      document.body.classList.remove('nm-hovering');
    }
  });
}

function initLenis() {
  const Lenis = window.Lenis;
  if (!Lenis) return;
  const lenis = new Lenis({ lerp: 0.14, smoothWheel: true });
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

  navigate('discovery');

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

// Start app only after auth succeeds, but also prevent "black screen" in live mode
// when auth flow doesn't dispatch (e.g. blocked scripts / missing storage / runtime error).
let _appStarted = false;
function startAppOnce() {
  if (_appStarted) return;
  _appStarted = true;
  initApp();
}

document.addEventListener('auth:success', () => {
  startAppOnce();
});

mountAuthPortal(document.getElementById('auth-portal-root'));

// Fallback: if auth:success never fires, mount the UI after a short delay.
// This keeps the page usable instead of staying hidden.
setTimeout(() => {
  if (_appStarted) return;

  // Ensure main app becomes visible even if initApp fails halfway.
  const mainApp = document.getElementById('main-app');
  if (mainApp) mainApp.style.display = 'block';

  try {
    startAppOnce();
  } catch (e) {
    console.error("Critical: App initialization failed", e);
    // Hard fail-safe: at least unhide main container.
    const mainApp = document.getElementById('main-app');
    if (mainApp) mainApp.style.display = 'block';
  }

}, 1500);
