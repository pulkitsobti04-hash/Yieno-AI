/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/components/YienoPages.js — page builders for the informational / account
// pages, laid out from the design boards: Stars (pricing), Help, About, Contact,
// 404, Account, Dream Journal, Status, Docs and the shared footer.
//
// Markup hooks that older code (app.js) still binds are kept on purpose:
//   pricing   .pricing-cta-btn[data-pack]
//   account   #nm-settings-balance #nm-settings-plan #nm-settings-billing-list
//             #btn-sign-out #btn-open-signin #btn-settings-topup
//   journal   .library-card[data-id] .nm-lib-card-remix #btn-library-signin #btn-library-retry
// Copy rule: every number or claim is either read from code/server config or left out.
import { icon } from '../services/icons.js';
import { viewToPath } from '../services/routes.js';
import { TOOLS } from '../services/toolsConfig.js';
import { CREDIT_PACKS } from '../services/payments.js';
import { videoFromStars, loadStarLabels, loadPackLines, packLineText } from '../services/stars.js';
import { freeDailySpan, FREE_RESET_LABEL, loadFreeDaily, applyFreeDaily } from '../services/copy.js';
import { getCalmPreference, setCalmPreference } from '../services/yienoFx.js';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const SUPPORT_EMAIL = 'yieno.ai@gmail.com'; // the address already used across the site (Privacy / Terms / Contact)
const PRIVACY_EMAIL = 'yieno.ai@gmail.com';

function starfield(count, seed0 = 3, maxTop = 90) {
  let seed = seed0;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  let out = '';
  for (let i = 0; i < count; i += 1) {
    out += `<span class="nm-star" style="left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * maxTop).toFixed(1)}%;width:1.5px;height:1.5px;animation-delay:${(rnd() * 5).toFixed(1)}s;${rnd() < 0.15 ? 'background:#F2C879;' : ''}"></span>`;
  }
  return `<div class="nm-d-stars" aria-hidden="true">${out}</div>`;
}

// ── shared footer ───────────────────────────────────────────────────────
export function buildFooter() {
  const col = (title, links) => `
    <div class="nm-foot-col">
      <span class="nm-foot-title">${title}</span>
      ${links.map(([label, view]) => `<a class="footer-link" href="${viewToPath(view)}" data-view="${view}">${label}</a>`).join('')}
    </div>`;
  return `
    <div class="nm-foot">
      <div class="nm-foot-top">
        <div class="nm-foot-brand">
          <span class="nm-serif nm-foot-logo">Yieno</span>
          <span class="nm-foot-tag">Where dreams wake up.</span>
          <a class="nm-foot-yt" href="https://www.youtube.com/@Yieno-AI" target="_blank" rel="noopener noreferrer"><svg class="nm-foot-yt-icon" width="28" height="20" viewBox="0 0 28.57 20" aria-hidden="true" focusable="false"><path d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324Z" fill="#FF0000"/><path d="M11.4253 14.2854L18.8477 10.0004L11.4253 5.71533V14.2854Z" fill="#FFFFFF"/></svg><span>Watch us on YouTube</span></a>
        </div>
        <div class="nm-foot-cols">
          ${col('Create', [['Pictures', 'image'], ['Video', 'video'], ['Sound', 'sound'], ['Guide', 'chat']])}
          ${col('Yours', [['Ideas', 'templates'], ['Dream Journal', 'library'], ['Stars', 'pricing']])}
          ${col('Help', [['How it works', 'help'], ['About', 'about'], ['Contact us', 'contact'], ['Docs', 'docs'], ['Status', 'status']])}
          ${col('Small print', [['Privacy Policy', 'privacy'], ['Terms', 'terms'], ['Refunds', 'refund']])}
        </div>
      </div>
      <p class="nm-foot-copy">© 2026 Yieno. What you make is yours.</p>
    </div>`;
}

// ── Stars (pricing) ─────────────────────────────────────────────────────
const PACK_NAMES = {
  // The description line of every card is generated from the live prices (see packLineText in stars.js).
  starter: { name: 'A Handful' },
  creator: { name: 'A Pocketful', badge: 'Most chosen' },
  pro: { name: 'A Night Sky' },
  mega: { name: 'The Galaxy', badge: 'Best value', lowest: true },
};

function rateRows() {
  const t = (id) => TOOLS[id]?.credits;
  return [
    ['A picture', '<span class="js-img-from">from 3 ✦</span>'],
    ['Edit a picture or change its background', `${t('editImage')} ✦`],
    ['Sharpen a photo (upscale)', `${t('upscale')} ✦`],
    ['Swap a face', `${t('faceSwap')} ✦`],
    ['A short video', `<span class="js-v-stars">${esc(videoFromStars())}</span>`],
    ['A song', `from ${t('createMusic')} ✦`],
    ['A voice (text to speech)', 'from 1 ✦ · by length'],
    ['A sound effect', `${t('soundEffects')} ✦`],
    ['A chat with the Guide', 'free'],
  ];
}

const STARS_FAQ = [
  ['Do my stars expire?', 'No. Stars you buy are one-time purchases, not a subscription. They stay in your balance until you use them.'],
  ['How do the free daily stars work?', `Every signed-in account is refilled to ${freeDailySpan()} stars automatically whenever it reaches 0. The refill never removes stars you have bought.`],
  ['What if something fails?', 'The stars for that creation are returned to your balance automatically.'],
  ['Is this a subscription?', 'No. You pay once, only when you want more stars.'],
  ['Can I use what I make for work?', 'Yes. Under our Terms you own what is created from your prompts.'],
];

export function buildPricingPage(account = {}) {
  const balance = account.credits !== undefined
    ? `<div class="nm-d-pill nm-stars-balance"><span class="nm-star-glyph">✦</span> You have <strong>${account.credits}</strong> stars</div>` : '';
  return `
  <div class="nm-dsn nm-stars-page">
    <section class="nm-d-hero nm-d-hero--stars">
      ${starfield(50, 3)}
      <div class="nm-d-hero-inner">
        <span class="nm-d-eyebrow nm-rise">Stars</span>
        <h1 class="nm-d-h1 nm-d-h1--xl nm-rise" style="animation-delay:.1s">Stars that <span class="nm-d-gold-i">never fade.</span></h1>
        <p class="nm-d-lead nm-rise" style="animation-delay:.2s">Buy once. Use them tonight, next month or next year. No subscription. No monthly bills.</p>
        <div class="nm-d-chips nm-rise" style="animation-delay:.3s;justify-content:center">
          <span class="nm-d-pill">✦ Stay until used</span>
          <span class="nm-d-pill">Added instantly</span>
          <span class="nm-d-pill">UPI, cards or netbanking</span>
        </div>
        ${balance}
      </div>
    </section>

    <section class="nm-d-page nm-packs-sec">
      <div class="nm-packs" id="nm-packs">
        ${CREDIT_PACKS.map((p) => {
          const meta = PACK_NAMES[p.id] || { name: p.name, line: '' };
          const on = p.popular;
          return `
          <div class="nm-d-card nm-pack nm-rv${on ? ' is-on' : ''}" data-tier="${p.id}">
            <div class="nm-pack-top">
              <span class="nm-pack-tier">${esc(p.name)}</span>
              ${meta.badge ? `<span class="nm-d-badge nm-d-badge--gold nm-d-badge--static">${meta.badge}</span>` : ''}
            </div>
            <span class="nm-serif nm-pack-name">${meta.name}</span>
            <div class="nm-pack-cost"><span class="nm-pack-amount">${esc(p.label)}</span><span class="nm-pack-per">one time</span></div>
            <span class="nm-pack-stars">✦ ${p.credits.toLocaleString('en-IN')} stars <span class="nm-pack-sub">· ${esc(p.perCredit)} a star<span data-pack-credits="${p.credits}"></span></span></span>
            <span class="nm-d-card-line" data-pack-line="${p.credits}"${meta.lowest ? ' data-pack-lowest' : ''}>${packLineText(p.credits, { pictureStars: 6, clipStars: 35 }, !!meta.lowest)}</span>
            <button class="nm-d-btn nm-pack-btn pricing-cta-btn ${on ? 'nm-d-btn--gold' : ''}" type="button" data-pack="${p.id}">
              <span class="cta-label">Get ${p.credits.toLocaleString('en-IN')} stars</span>
            </button>
          </div>`;
        }).join('')}
      </div>
      <p class="nm-packs-note">Every pack: pictures, edits, video and songs · Paid securely through Razorpay</p>
    </section>

    <section class="nm-d-page nm-stars-two">
      <div class="nm-d-panel nm-rv">
        <h2 class="nm-d-h3" style="font-size:32px;margin-bottom:22px">What can your stars make?</h2>
        <div class="nm-rates">
          ${rateRows().map(([what, cost]) => `<div class="nm-rate"><span>${what}</span><span class="nm-rate-cost">${cost}</span></div>`).join('')}
        </div>
        <p class="nm-d-sub" style="margin-top:18px;font-size:14px;color:var(--y-muted-2)">The exact number is always on the button before you press it.</p>
      </div>
      <div class="nm-stars-side">
      <div class="nm-d-panel nm-d-panel--dawn nm-rv">
        <div style="display:flex;flex-direction:column;gap:14px">
          <span class="nm-d-eyebrow" style="color:var(--y-gold-soft)">Morning stars</span>
          <h2 class="nm-d-h2" style="font-size:34px;line-height:1.15">${freeDailySpan()} free stars, <span class="nm-d-i">always topped up.</span></h2>
          <p style="margin:0;font-size:16px;line-height:1.6;color:#E4DDF0">No card needed. When your balance reaches 0 it refills to ${freeDailySpan()} automatically. Stars you buy are never taken away by the refill.</p>
        </div>
        <button class="nm-d-btn nm-d-btn--gold" type="button" id="nm-stars-start" style="align-self:flex-start">Start dreaming — free</button>
      </div>
      <div class="nm-d-panel nm-stars-know nm-rv">
        <span class="nm-d-eyebrow">Good to know</span>
        <ul class="nm-stars-know-list">
          <li><span class="nm-stars-know-ico" aria-hidden="true">✦</span><span><strong>Bought stars never expire.</strong> Use them next week or next year.</span></li>
          <li><span class="nm-stars-know-ico" aria-hidden="true">✦</span><span><strong>You see the price first.</strong> The cost is on the button before you press it.</span></li>
          <li><span class="nm-stars-know-ico" aria-hidden="true">✦</span><span><strong>Failed? Refunded.</strong> If a video or song doesn't finish, the stars come back.</span></li>
          <li><span class="nm-stars-know-ico" aria-hidden="true">✦</span><span><strong>The Guide is free.</strong> Ask it for ideas as often as you like.</span></li>
        </ul>
      </div>
      </div>
    </section>

    <section class="nm-d-page nm-faq-sec">
      <h2 class="nm-d-h2 nm-rv" style="font-size:40px;margin-bottom:24px">Questions about stars</h2>
      <div class="nm-d-faq" id="nm-stars-faq">${faqItems(STARS_FAQ)}</div>
    </section>
  </div>`;
}

function faqItems(list, openIndex = 0, prefix = 'nm-faq') {
  return list.map(([q, a], i) => `
    <div class="nm-d-faq-item${i === openIndex ? ' is-open' : ''}">
      <button class="nm-d-faq-q" type="button" aria-expanded="${i === openIndex}" aria-controls="${prefix}-a-${i}"><span>${esc(q)}</span><span class="nm-d-faq-sign" aria-hidden="true">+</span></button>
      <div class="nm-d-faq-a" id="${prefix}-a-${i}" role="region"><div><p>${a}</p></div></div>
    </div>`).join('');
}

export function bindFaq(root) {
  root.querySelectorAll('.nm-d-faq').forEach((list) => {
    list.addEventListener('click', (e) => {
      const q = e.target.closest('.nm-d-faq-q');
      if (!q) return;
      const item = q.closest('.nm-d-faq-item');
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      q.setAttribute('aria-expanded', String(open));
    });
  });
}

/** Everything on the pricing page except the Razorpay buttons (app.js's bindPricingEvents owns those). */
export function bindPricingExtras(root, { navigate, openAuth }) {
  bindFaq(root);
  loadFreeDaily().then(() => applyFreeDaily(root));
  loadStarLabels(root);
  loadPackLines(root);
  // choosing a card only moves the highlight; the button inside buys
  root.querySelectorAll('.nm-pack').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      root.querySelectorAll('.nm-pack').forEach((c) => c.classList.toggle('is-on', c === card));
    });
  });
  root.querySelector('#nm-stars-start')?.addEventListener('click', () => {
    if (openAuth) openAuth(); else navigate('studio');
  });
}

// ── Help ────────────────────────────────────────────────────────────────
const HELP_STEPS = [
  ['1', 'Sign in', 'With Google or email. Your free daily stars arrive straight away.'],
  ['2', 'Describe it', 'In your own words, or start from an idea.'],
  ['3', 'See the cost, then create', 'The button shows the stars it uses. Most pictures take a few seconds.'],
  ['4', 'Keep it', 'Download it, or find it later in your Dream Journal.'],
];

const HELP_FAQS = () => [
  ['What is Yieno?', 'A place to turn what you imagine into pictures, short videos and songs, by describing it in plain words.'],
  ['Do I need design skills?', 'No. If you can describe it, you can make it.'],
  ['What are stars?', 'How Yieno counts. Each creation uses a few, and you always see how many first.'],
  ['How many free stars do I get?', `${freeDailySpan()}, refilled automatically when you reach 0. No card needed.`],
  ['Do bought stars expire?', 'No. They stay in your balance until you use them.'],
  ['What if a creation fails?', 'Your stars come back automatically.'],
  ['Can I use my own photos?', 'Yes. Sharpen them, change the background, edit them, or make them move.'],
  ['Who owns what I make?', 'You do. Our Terms say you own the outputs created from your prompts.'],
  ['What shapes can I make?', 'Square, tall (reels and stories), wide (YouTube), portrait, vertical and cinema — pick the shape before you create.'],
  ['Where do my creations go?', 'Everything you make while signed in is saved to your Dream Journal, where you can download, try again or delete it.'],
  ['Can I make pictures of other people?', 'Only with their permission. Never use someone’s face to mislead or hurt.'],
  ['How do I pay?', 'UPI, cards or netbanking through Razorpay. Packs are one-time purchases.'],
  ['How do I get a refund?', 'See the Refund Policy for the full terms.'],
];

export function buildHelpPage() {
  return `
  <div class="nm-dsn">
    <section class="nm-d-page nm-help-hero">
      <span class="nm-d-eyebrow nm-rise">How it works</span>
      <h1 class="nm-d-h1 nm-d-h1--xl nm-rise" style="animation-delay:.1s;margin:14px 0 50px">Four steps. <span class="nm-d-i">Nothing to learn.</span></h1>
      <ol class="nm-steps">
        ${HELP_STEPS.map(([n, t, b]) => `
          <li class="nm-d-panel nm-step nm-rv">
            <span class="nm-serif-i nm-step-n">${n}</span>
            <span class="nm-step-title">${t}</span>
            <span class="nm-d-sub">${b}</span>
          </li>`).join('')}
      </ol>
    </section>

    <section class="nm-d-page nm-faq-sec" style="max-width:860px">
      <h2 class="nm-d-h2" style="margin-bottom:14px">Questions</h2>
      <label class="nm-d-label" for="nm-q" style="display:block;color:var(--y-muted-2);margin-bottom:8px">Search the answers</label>
      <input id="nm-q" class="nm-d-input" type="search" placeholder="Try “stars” or “photo”" autocomplete="off" style="margin-bottom:18px;background:var(--y-panel)" />
      <div class="nm-d-faq" id="nm-help-faq">${faqItems(HELP_FAQS(), 0, 'nm-help')}</div>
      <p class="nm-d-sub" id="nm-help-empty" hidden style="margin:18px 0">Nothing found. Try another word, or <a href="${viewToPath('contact')}" data-view="contact" style="color:var(--y-gold)">write to us</a>.</p>
    </section>

    <section class="nm-d-page nm-help-end">
      <p class="nm-d-lead" style="margin-bottom:18px">Still wondering about something?</p>
      <div class="nm-d-chips" style="justify-content:center;gap:12px">
        <a class="nm-d-btn nm-d-btn--gold" href="${viewToPath('chat')}" data-view="chat">Ask the Guide</a>
        <a class="nm-d-btn" href="${viewToPath('contact')}" data-view="contact">Contact us</a>
      </div>
    </section>
  </div>`;
}

export function bindHelpPage(root, { navigate }) {
  bindFaq(root);
  loadFreeDaily().then(() => applyFreeDaily(root));
  const items = [...root.querySelectorAll('#nm-help-faq .nm-d-faq-item')];
  const empty = root.querySelector('#nm-help-empty');
  root.querySelector('#nm-q')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    let shown = 0;
    items.forEach((item) => {
      const hit = !q || item.textContent.toLowerCase().includes(q);
      item.hidden = !hit;
      if (hit) shown += 1;
    });
    if (empty) empty.hidden = shown > 0;
  });
  root.querySelectorAll('a[data-view]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(a.dataset.view);
    });
  });
}

// ── About ───────────────────────────────────────────────────────────────
export function buildAboutPage() {
  return `
  <div class="nm-dsn">
    <section class="nm-d-hero nm-d-hero--about">
      ${starfield(60, 11, 95)}
      <div class="nm-d-hero-inner nm-d-hero-inner--left">
        <span class="nm-d-eyebrow nm-rise">About Yieno</span>
        <h1 class="nm-d-h1 nm-d-h1--xl nm-rise" style="animation-delay:.1s;margin-top:18px">We built Yieno for <span class="nm-d-gold-i">the pictures in your head.</span></h1>
      </div>
    </section>
    <section class="nm-d-page nm-about-copy">
      <p class="nm-serif-i nm-ab-lead nm-rv">Everyone carries pictures they can't show anyone — a grandparent's village, a childhood street, an idea for a shop, a world from a bedtime story.</p>
      <p class="nm-about-p nm-rv">Most people never get to see them, because making them needed skills, software or money.</p>
      <p class="nm-about-p nm-rv">Yieno changes that. Describe it in your own words and watch it appear. No subscriptions, no jargon, and the price is shown before you press anything.</p>
    </section>
    <section class="nm-d-page nm-ab-values">
      ${[
        ['Honest by default', 'Every price is on the button. Transparent pricing. No invented numbers.'],
        ['Made for everyone', 'Plain words, no design skills needed.'],
        ['Yours to keep', 'What you make belongs to you — for family, friends or work.'],
      ].map(([t, b]) => `
        <div class="nm-d-panel nm-rv">
          <span class="nm-d-eyebrow" style="font-size:20px;letter-spacing:0;text-transform:none" aria-hidden="true">✦</span>
          <span class="nm-step-title">${t}</span>
          <span class="nm-d-sub">${b}</span>
        </div>`).join('')}
    </section>
    <section class="nm-d-page" style="text-align:center;padding-bottom:120px">
      <button class="nm-d-btn nm-d-btn--gold nm-d-btn--lg" type="button" id="nm-about-start">Start dreaming</button>
    </section>
  </div>`;
}

export function bindAboutPage(root, { navigate, openAuth, isSignedIn }) {
  root.querySelector('#nm-about-start')?.addEventListener('click', async () => {
    if (await isSignedIn()) navigate('studio'); else openAuth();
  });
}

// ── Contact ─────────────────────────────────────────────────────────────
export function buildContactPage() {
  return `
  <div class="nm-dsn">
    <section class="nm-d-page nm-contact">
      <div class="nm-contact-copy">
        <span class="nm-d-eyebrow">Contact</span>
        <h1 class="nm-d-h1 nm-d-h1--xl">Say <span class="nm-d-i">hello.</span></h1>
        <p class="nm-d-lead">A question, an idea, or something that didn't work? Write to us.</p>
        <p class="nm-d-sub" style="margin-top:10px">Or email <a href="mailto:${SUPPORT_EMAIL}" style="color:var(--y-gold)">${SUPPORT_EMAIL}</a></p>
      </div>
      <div class="nm-d-panel nm-contact-card">
        <div id="nm-contact-form-wrap">
          <form class="nm-contact-form nm-contact-form--d" id="nm-contact-form" aria-label="Contact form" novalidate>
            <div class="nm-d-field">
              <label class="nm-d-label" for="contact-name">Your name</label>
              <input class="nm-d-input" id="contact-name" type="text" placeholder="Your name" autocomplete="name" />
              <span class="nm-d-err" id="err-name" role="alert"></span>
            </div>
            <div class="nm-d-field">
              <label class="nm-d-label" for="contact-email">Your email</label>
              <input class="nm-d-input" id="contact-email" type="email" placeholder="you@example.com" autocomplete="email" />
              <span class="nm-d-err" id="err-email" role="alert"></span>
            </div>
            <div class="nm-d-field">
              <label class="nm-d-label" for="contact-message">Your message</label>
              <textarea class="nm-d-textarea" id="contact-message" rows="5" placeholder="Tell us what's on your mind…"></textarea>
              <span class="nm-d-err" id="err-msg" role="alert"></span>
            </div>
            <button class="nm-d-btn nm-d-btn--gold nm-d-btn--lg nm-d-btn--block" id="contact-submit" type="submit">Send</button>
          </form>
        </div>
        <div id="nm-contact-success" hidden aria-live="polite">
          <div class="nm-contact-done">
            <span style="font-size:34px;color:var(--y-gold)" aria-hidden="true">✦</span>
            <span class="nm-serif-i" style="font-size:36px">Almost there.</span>
            <span class="nm-d-lead" style="font-size:17px">Your email app should have opened with your message ready to send. If it did not, write to <a href="mailto:${SUPPORT_EMAIL}" style="color:var(--y-gold)">${SUPPORT_EMAIL}</a> directly.</span>
            <button class="nm-d-btn" type="button" id="nm-contact-reset">Write another</button>
          </div>
        </div>
      </div>
    </section>
  </div>`;
}

// There is no mail-sending backend on this site, so the form hands the message to
// the visitor's own mail app (mailto:) addressed to the support address — and says
// so, instead of pretending it was delivered.
export function bindContactForm(root) {
  const form = root.querySelector('#nm-contact-form');
  if (!form) return;
  const wrap = root.querySelector('#nm-contact-form-wrap');
  const done = root.querySelector('#nm-contact-success');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = root.querySelector('#contact-name').value.trim();
    const email = root.querySelector('#contact-email').value.trim();
    const msg = root.querySelector('#contact-message').value.trim();
    ['err-name', 'err-email', 'err-msg'].forEach((id) => { root.querySelector(`#${id}`).textContent = ''; });
    let ok = true;
    if (!name) { root.querySelector('#err-name').textContent = 'Please enter your name.'; ok = false; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { root.querySelector('#err-email').textContent = 'Please enter a valid email address.'; ok = false; }
    if (msg.length < 10) { root.querySelector('#err-msg').textContent = 'Message must be at least 10 characters.'; ok = false; }
    if (!ok) return;
    const body = `${msg}\n\n— ${name} (${email})`;
    const href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    wrap.hidden = true;
    done.hidden = false;
  });
  root.querySelector('#nm-contact-reset')?.addEventListener('click', () => {
    form.reset();
    done.hidden = true;
    wrap.hidden = false;
  });
}

// ── 404 + stub ──────────────────────────────────────────────────────────
export function buildNotFoundPage() {
  return `
  <div class="nm-dsn nm-404">
    <div class="nm-404-glow nm-drift" aria-hidden="true"></div>
    <div class="nm-404-inner">
      <span class="nm-serif-i nm-404-code">404</span>
      <h1 class="nm-d-h1" style="font-size:clamp(36px,5vw,60px);letter-spacing:-.02em">This page <span class="nm-d-i">drifted away.</span></h1>
      <p class="nm-d-lead">It may have moved, or it never existed.</p>
      <div class="nm-d-chips" style="justify-content:center;gap:12px;margin-top:10px">
        <button class="nm-d-btn nm-d-btn--gold nm-stub-back" data-view="discovery" type="button">Go home</button>
        <button class="nm-d-btn nm-stub-back" data-view="studio" type="button">Open the Studio</button>
      </div>
    </div>
  </div>`;
}

export function buildStubPage(title, desc) {
  return `
  <div class="nm-dsn nm-404">
    <div class="nm-404-inner">
      <span class="nm-d-pill">Coming soon</span>
      <h1 class="nm-d-h1" style="font-size:clamp(36px,5vw,60px)">${esc(title)}</h1>
      <p class="nm-d-lead" style="max-width:560px">${esc(desc)}</p>
      <button class="nm-d-btn nm-stub-back" data-view="discovery" type="button">← Back to home</button>
    </div>
  </div>`;
}

// ── Status + Docs (no invented metrics) ─────────────────────────────────
export function buildStatusPage() {
  const systems = [
    ['Pictures', 'Create Image and the photo tools'],
    ['Video', 'Text to Video, Image to Video and the video tools'],
    ['Sound', 'Music, text to speech and sound effects'],
    ['Guide', 'The chat assistant'],
    ['Sign in and payments', 'Accounts and Razorpay checkout'],
  ];
  return `
  <div class="nm-dsn">
    <section class="nm-d-page nm-legal-d">
      <span class="nm-d-eyebrow">Status</span>
      <h1 class="nm-d-h1">What's running</h1>
      <p class="nm-d-lead" style="margin-top:14px">Yieno does not publish live uptime figures. If something is not working for you, tell us and we will look into it.</p>
      <div class="nm-d-panel" style="margin-top:32px">
        ${systems.map(([n, d]) => `<div class="nm-rate"><span><strong style="font-weight:500">${n}</strong><br><span class="nm-d-sub" style="font-size:14px">${d}</span></span></div>`).join('')}
      </div>
      <div class="nm-d-chips" style="margin-top:28px;gap:12px">
        <a class="nm-d-btn nm-d-btn--gold" href="mailto:${SUPPORT_EMAIL}">Report a problem</a>
        <button class="nm-d-btn nm-stub-back" data-view="discovery" type="button">← Back to home</button>
      </div>
    </section>
  </div>`;
}

export function buildDocsPage() {
  const cards = [
    ['wand', 'Writing good prompts', 'Describe the subject, the place, the light and the mood in plain sentences. Short, concrete words work better than long lists. Add the shape you want (tall, wide, square) before you create.'],
    ['image', 'Pictures and photo tools', 'Create Image makes a picture from words. Variations, Upscale, Expand, Edit, Change Background and Face Swap start from a photo you upload. The star cost is shown on every button.'],
    ['video', 'Video', 'Text to Video and Image to Video make a short clip. Pick a model, length and shape; some models let you turn sound on or off. Prices come from the server and are shown before you create.'],
    ['credit-card', 'Stars and billing', 'Stars you buy stay until used. Your balance also refills automatically when it reaches 0. If a creation fails, its stars are returned. Purchases and refunds appear in your Account.'],
  ];
  return `
  <div class="nm-dsn">
    <section class="nm-d-page nm-legal-d">
      <span class="nm-d-eyebrow">Docs</span>
      <h1 class="nm-d-h1">Guides</h1>
      <p class="nm-d-lead" style="margin-top:14px">Short answers on how things work. For anything else, <a href="${viewToPath('help')}" data-view="help" style="color:var(--y-gold)">see Help</a> or <a href="${viewToPath('contact')}" data-view="contact" style="color:var(--y-gold)">write to us</a>.</p>
      <div class="nm-docs-d">
        ${cards.map(([ic, t, b]) => `
          <div class="nm-d-panel nm-rv">
            <span class="nm-door-glyph" aria-hidden="true">${icon(ic, 22)}</span>
            <span class="nm-step-title">${t}</span>
            <span class="nm-d-sub">${b}</span>
          </div>`).join('')}
      </div>
      <button class="nm-d-btn nm-stub-back" data-view="discovery" type="button" style="margin-top:32px">← Back to home</button>
    </section>
  </div>`;
}

// ── Account ─────────────────────────────────────────────────────────────
export function buildSettingsPage(user) {
  const email = user?.email ?? null;
  const name = user?.user_metadata?.full_name || user?.user_metadata?.name || (email ? email.split('@')[0] : '');
  const provider = user?.app_metadata?.provider;
  const how = provider === 'google' ? 'Signed in with Google' : 'Signed in with email';
  const initial = (name || email || '?').trim()[0]?.toUpperCase() || '?';
  const calm = getCalmPreference();
  return `
  <div class="nm-dsn nm-d-main">
    <div class="nm-account">
      <div class="nm-account-head">
        <h1 class="nm-d-h1" style="font-size:clamp(36px,4.6vw,54px);letter-spacing:-.02em">Account</h1>
        <span class="nm-d-sub">Your profile, your stars, your settings.</span>
      </div>

      <section class="nm-d-panel nm-acc-profile" aria-label="Profile">
        ${email ? `
          <span class="nm-acc-avatar" aria-hidden="true">${esc(initial)}</span>
          <div class="nm-acc-who">
            <span class="nm-acc-name">${esc(name)}</span>
            <span class="nm-d-sub" style="font-size:15px;color:var(--y-muted-2)">${esc(email)} · ${how}</span>
          </div>
          <button class="nm-d-btn" id="btn-sign-out" type="button">Sign out</button>
        ` : `
          <div class="nm-acc-who">
            <span class="nm-acc-name">You're not signed in</span>
            <span class="nm-d-sub" style="font-size:15px;color:var(--y-muted-2)">Sign in to see your stars and everything you've made.</span>
          </div>
          <button class="nm-d-btn nm-d-btn--gold" id="btn-open-signin" type="button">Sign in</button>
        `}
      </section>

      ${email ? `
      <section class="nm-d-panel nm-d-panel--stars nm-acc-stars" aria-label="Stars">
        <div class="nm-acc-star-num">
          <span class="nm-d-sub" style="font-size:13px;color:var(--y-text-soft)">Your stars</span>
          <span class="nm-acc-big"><span class="nm-star-glyph">✦</span> <span id="nm-settings-balance">…</span></span>
          <span class="nm-d-sub" style="font-size:12px">Plan: <strong id="nm-settings-plan" style="font-weight:500">…</strong> · refills to ${freeDailySpan()} when it reaches 0</span>
        </div>
        <button class="nm-d-btn nm-d-btn--gold" id="btn-settings-topup" type="button">Get stars</button>
      </section>

      <section class="nm-d-panel" aria-label="Purchases">
        <h2 class="nm-acc-h">Purchases</h2>
        <p class="nm-d-sub" style="font-size:13px;color:var(--y-muted-3);margin:0 0 12px">Every star-pack purchase and refund, with its status.</p>
        <div id="nm-settings-billing-list"><p class="nm-d-sub" style="font-size:14px">Loading…</p></div>
      </section>` : ''}

      <section class="nm-d-panel" aria-label="Preferences">
        <h2 class="nm-acc-h">Preferences</h2>
        <div class="nm-pref">
          <span class="nm-pref-text"><span class="nm-pref-label">Calmer screen</span><span class="nm-pref-hint">Fewer animations everywhere. Saved on this device.</span></span>
          <button class="nm-switch${calm ? ' is-on' : ''}" id="nm-pref-calm" type="button" role="switch" aria-checked="${calm}" aria-label="Calmer screen"><span></span></button>
        </div>
      </section>

      <section class="nm-d-panel nm-d-panel--danger" aria-label="Leave Yieno">
        <h2 class="nm-acc-h">Leave Yieno</h2>
        <div class="nm-pref">
          <span class="nm-pref-text"><span class="nm-pref-label">Delete my account or my creations</span><span class="nm-pref-hint">Email us from the address on your account and we will remove them. You can also delete single creations in your Dream Journal.</span></span>
          <a class="nm-d-btn nm-d-btn--danger" href="mailto:${PRIVACY_EMAIL}?subject=${encodeURIComponent('Delete my Yieno account')}">Email us</a>
        </div>
      </section>
    </div>
  </div>`;
}

export function bindSettingsExtras(root) {
  loadFreeDaily().then(() => applyFreeDaily(root));
  const sw = root.querySelector('#nm-pref-calm');
  sw?.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    sw.classList.toggle('is-on', on);
    setCalmPreference(on);
  });
}

// ── Dream Journal ───────────────────────────────────────────────────────
const KIND_LABEL = { image: 'Picture', video: 'Video', audio: 'Sound' };
const STATUS = {
  complete: { label: 'Ready', cls: 'ok' },
  pending: { label: 'Still working', cls: 'busy' },
  failed: { label: 'Didn’t work · stars returned', cls: 'fail' },
};

function journalArt(item) {
  if (item.status === 'complete' && item.output_url) {
    if (item.type === 'video') return `<video src="${esc(item.output_url)}" muted loop playsinline preload="metadata"></video>`;
    if (item.type === 'audio') return `<div class="nm-journal-art-icon" aria-hidden="true">${icon('music', 30)}</div>`;
    return `<img src="${esc(item.output_url)}" alt="${esc((item.prompt || '').slice(0, 80))}" loading="lazy" decoding="async" />`;
  }
  return `<div class="nm-journal-art-icon" aria-hidden="true">${icon(item.status === 'pending' ? 'zap' : 'alert-triangle', 28)}</div>`;
}

export function buildLibraryPage(state) {
  // state: null (signed out) | 'loading' | 'error' | array of generations
  const list = Array.isArray(state) ? state : [];
  let body;
  if (state === null) {
    body = `
      <div class="nm-d-empty">
        <span class="nm-serif-i" style="font-size:30px">Sign in to see your journal.</span>
        <span class="nm-d-sub">Every picture, video and song you make while signed in is kept here.</span>
        <button class="nm-d-btn nm-d-btn--gold" id="btn-library-signin" type="button">Sign in</button>
      </div>`;
  } else if (state === 'loading') {
    body = `<div class="nm-journal-grid">${Array(8).fill('<div class="nm-d-card"><div class="nm-d-skel" style="aspect-ratio:4/5;border-radius:0"></div><div class="nm-d-card-body"><div class="nm-d-skel" style="height:14px;width:80%"></div><div class="nm-d-skel" style="height:11px;width:40%"></div></div></div>').join('')}</div>`;
  } else if (state === 'error') {
    body = `
      <div class="nm-d-empty">
        <span class="nm-serif-i" style="font-size:30px">Couldn't load your journal.</span>
        <span class="nm-d-sub">We couldn't reach your history just now. Please try again.</span>
        <button class="nm-d-btn nm-d-btn--gold" id="btn-library-retry" type="button">Try again</button>
      </div>`;
  } else if (!list.length) {
    body = `
      <div class="nm-d-empty">
        <span class="nm-serif-i" style="font-size:30px">Nothing here yet.</span>
        <span class="nm-d-sub">Your first creation is waiting — what's been on your mind?</span>
        <div class="nm-d-chips" style="justify-content:center">
          <a class="nm-d-btn nm-d-btn--gold" href="${viewToPath('image')}" data-view="image">Start a picture</a>
          <a class="nm-d-btn" href="${viewToPath('templates')}" data-view="templates">Browse ideas</a>
        </div>
      </div>`;
  } else {
    body = `
      <div class="nm-d-seg nm-journal-filters" role="tablist" aria-label="Filter">
        ${[['all', 'All'], ['image', 'Pictures'], ['video', 'Videos'], ['audio', 'Sounds']].map(([k, l], i) => `<button type="button" role="tab" data-filter="${k}" aria-selected="${i === 0}">${l}</button>`).join('')}
      </div>
      <div class="nm-journal-grid" id="nm-journal-grid">
        ${list.map((item) => {
          const st = STATUS[item.status] || STATUS.pending;
          const date = new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
          const ready = item.status === 'complete' && item.output_url;
          const ext = item.type === 'video' ? 'mp4' : item.type === 'audio' ? 'mp3' : 'png';
          const own = item.type === 'image' && String(item.output_url || '').includes('/storage/v1/object/public/generations/');
          return `
          <div class="nm-d-card library-card nm-journal-card" data-id="${esc(item.id)}" data-kind="${esc(item.type || 'image')}" tabindex="0" role="button" aria-label="Open details for this creation">
            <div class="nm-journal-art${item.status === 'pending' ? ' nm-pulse' : ''}">
              ${journalArt(item)}
              <span class="nm-journal-tag nm-journal-tag--${st.cls}">${st.label}</span>
              <span class="nm-d-badge" style="right:10px;top:10px">${KIND_LABEL[item.type] || 'Picture'}</span>
            </div>
            <div class="nm-d-card-body" style="gap:10px;padding:14px 16px 16px">
              <span class="library-card-title nm-journal-words" title="${esc(item.prompt || '')}">${esc(item.prompt || '(no words saved)')}</span>
              <span class="nm-journal-meta">${item.credits_spent ?? 0} ✦ · ${date}</span>
              <div class="nm-journal-actions">
                ${ready ? `<a class="nm-journal-act" href="${esc(item.output_url)}" download="yieno-${esc(item.id)}.${ext}" target="_blank" rel="noopener noreferrer">Download</a>` : ''}
                ${ready && own ? `<button class="nm-journal-act" type="button" data-animate="${esc(item.id)}">Make it move</button>` : ''}
                <button class="nm-journal-act nm-lib-card-remix" type="button" data-id="${esc(item.id)}">Try again</button>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>`;
  }

  const count = list.length;
  return `
  <div class="nm-dsn nm-d-main projects-wrap">
    <div class="nm-journal-head">
      <div style="display:flex;flex-direction:column;gap:10px">
        <span class="nm-d-eyebrow">Dream Journal</span>
        <h1 class="nm-d-h1" style="line-height:1">Everything <span class="nm-d-i">you've made.</span></h1>
        ${Array.isArray(state) ? `<span class="nm-d-sub" style="font-size:15px;color:var(--y-muted-2)">${count} creation${count === 1 ? '' : 's'}</span>` : ''}
      </div>
      <a class="nm-d-btn nm-d-btn--gold" href="${viewToPath('studio')}" data-view="studio">+ New</a>
    </div>
    ${body}
  </div>`;
}

/** Filter chips + "Make it move" on the journal (the rest is bound by app.js). */
export function bindJournalExtras(root, { navigate, getItem }) {
  const grid = root.querySelector('#nm-journal-grid');
  root.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      root.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
      const k = btn.dataset.filter;
      grid?.querySelectorAll('.nm-journal-card').forEach((c) => { c.hidden = k !== 'all' && c.dataset.kind !== k; });
    });
  });
  root.querySelectorAll('[data-animate]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const item = getItem(btn.dataset.animate);
      if (item?.output_url) navigate({ view: 'video-image', initialImageUrl: item.output_url });
    });
  });
}
