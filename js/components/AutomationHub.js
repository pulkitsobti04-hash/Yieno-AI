/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 * Version: 3.0.0
 *
 * This software is the confidential and proprietary
 * information of NovaMorph Inc. Unauthorized copying,
 * modification, distribution, or use of this software
 * is strictly prohibited.
 */
// js/components/AutomationHub.js — NovaMorph v3.0
// Global platforms — Instagram/YouTube/Facebook/Snapchat/WhatsApp/Twitter-X/LinkedIn
import { animate, stagger } from '../motion.js';
import { icon } from '../services/icons.js';
import { brandIcon } from '../services/brandIcons.js';

const AUTOMATIONS = [
  {
    id: 'reels-factory',
    icon: icon('video', 20),
    title: 'Reels Factory Autopilot',
    desc: 'Auto-generate & post 30 Reels/month to Instagram. AI picks trending topics, writes captions and adds hashtags automatically.',
    status: 'setup',
    feature: false,
    on: false,
    config: [
      { id: 'ig-account',    label: 'Instagram Account',  type: 'text',   placeholder: '@yourprofile' },
      { id: 'niche',         label: 'Niche',              type: 'select', options: ['Fashion', 'Food', 'Tech', 'Cricket', 'Finance'] },
      { id: 'post-time',     label: 'Posting Time',       type: 'time' },
      { id: 'caption-style', label: 'Caption Style',      type: 'select', options: ['Casual', 'Professional', 'Funny'] },
    ],
  },
  {
    id: 'yt-shorts',
    icon: brandIcon('youtube', 20),
    title: 'YouTube Shorts Auto-Publisher',
    desc: 'Converts your long videos into Shorts automatically and posts to YouTube channel.',
    status: 'paused',
    feature: false,
    on: false,
    config: [
      { id: 'yt-channel',      label: 'YouTube Channel',    type: 'text',   placeholder: '@yourchannel' },
      { id: 'clip-style',      label: 'Clip Selection',     type: 'select', options: ['AI Auto', 'Manual'] },
      { id: 'upload-schedule', label: 'Upload Schedule',    type: 'select', options: ['Daily', '3x week', 'Weekly'] },
    ],
  },
  {
    id: 'whatsapp-bot',
    icon: brandIcon('whatsapp', 20),
    title: 'WhatsApp Video Bot',
    desc: 'Customers message your WhatsApp Business number, AI auto-generates and sends product videos instantly.',
    status: 'setup',
    feature: false,
    on: false,
    config: [
      { id: 'wa-number',  label: 'WhatsApp Business Number', type: 'text', placeholder: '+91 98765 43210' },
      { id: 'keywords',   label: 'Trigger Keywords',         type: 'text', placeholder: 'buy, price, product' },
      { id: 'catalog',    label: 'Product Catalog',          type: 'file' },
    ],
  },
  {
    id: 'news-rss',
    icon: icon('newspaper', 20),
    title: 'Daily News to Video',
    desc: 'Pulls trending news from RSS feeds, writes scripts and generates Hindi/English news anchor videos automatically.',
    status: 'running',
    feature: true,
    on: true,
    config: [
      { id: 'news-source',      label: 'News Source',     type: 'select', options: ['NDTV', 'Times of India', 'India Today'] },
      { id: 'language',         label: 'Language',        type: 'select', options: ['Hindi', 'English', 'Both'] },
      { id: 'output-platform',  label: 'Output Platform', type: 'select', options: ['YouTube', 'Instagram', 'WhatsApp'] },
      { id: 'post-time',        label: 'Posting Time',    type: 'time' },
    ],
  },
  {
    id: 'cricket-bot',
    icon: icon('flame', 20),
    title: 'Cricket Highlights Generator',
    desc: 'Auto-generates match highlight reels with Hindi commentary after every IPL/T20 match. Posts to YouTube and Instagram automatically.',
    status: 'paused',
    feature: false,
    on: false,
    config: [
      { id: 'teams',        label: 'Team Preferences',     type: 'text',   placeholder: 'MI, CSK, RCB' },
      { id: 'commentary',   label: 'Commentary Language',  type: 'select', options: ['Hindi', 'English'] },
      { id: 'out-platform', label: 'Output Platforms',     type: 'select', options: ['YouTube', 'Instagram', 'Both'] },
    ],
  },
  {
    id: 'ecommerce-videos',
    icon: icon('shopping-cart', 20),
    title: 'Product Video Auto-Generator',
    desc: 'Connect your Meesho/Amazon/Shopify store. AI auto-creates product videos for every item and posts to Instagram and WhatsApp.',
    status: 'setup',
    feature: false,
    on: false,
    config: [
      { id: 'store-platform', label: 'Store Platform',   type: 'select', options: ['Meesho', 'Amazon', 'Shopify', 'Custom'] },
      { id: 'store-url',      label: 'Store URL / API',  type: 'text',   placeholder: 'https://your-store.com' },
      { id: 'video-style',    label: 'Video Style',      type: 'select', options: ['Minimal', 'Luxury', 'Energetic'] },
      { id: 'auto-post',      label: 'Auto-post to',     type: 'select', options: ['Instagram', 'WhatsApp', 'Both'] },
    ],
  },
  {
    id: 'wedding-bot',
    icon: icon('heart', 20),
    title: 'Wedding Video Delivery Bot',
    desc: 'Clients upload photos via WhatsApp, AI creates cinematic highlight reel and delivers back automatically.',
    status: 'setup',
    feature: false,
    on: false,
    config: [
      { id: 'wa-number',  label: 'WhatsApp Delivery Number', type: 'text',   placeholder: '+91 98765 43210' },
      { id: 'reel-style', label: 'Reel Style',               type: 'select', options: ['Cinematic', 'Bollywood', 'Classic', 'Modern'] },
      { id: 'music',      label: 'Background Music',         type: 'select', options: ['Romantic Hindi', 'Classical', 'Instrumental', 'Bollywood Beats'] },
    ],
  },
  {
    id: 'faceless-yt',
    icon: icon('bot', 20),
    title: 'Faceless YouTube Channel Bot',
    desc: 'Pick a niche, AI writes scripts, generates visuals and voiceover, uploads to YouTube — fully automated.',
    status: 'paused',
    feature: false,
    on: false,
    config: [
      { id: 'niche',        label: 'Channel Niche',       type: 'select', options: ['Finance', 'Cricket', 'Bollywood', 'Tech', 'Astrology'] },
      { id: 'frequency',    label: 'Upload Frequency',    type: 'select', options: ['Daily', '3x week', 'Weekly'] },
      { id: 'language',     label: 'Language',            type: 'select', options: ['Hindi', 'English'] },
      { id: 'monetization', label: 'Monetization Style',  type: 'select', options: ['AdSense', 'Affiliate', 'Sponsorship'] },
    ],
  },
];

// Global platforms — Instagram/YouTube/Facebook/Snapchat/WhatsApp/Twitter-X/LinkedIn
const PLATFORMS = [
  { id: 'instagram', icon: brandIcon('instagram', 18), name: 'Instagram',  status: 'connected'    },
  { id: 'youtube',   icon: brandIcon('youtube', 18),   name: 'YouTube',    status: 'connected'    },
  { id: 'facebook',  icon: brandIcon('facebook', 18),  name: 'Facebook',   status: 'warning'      },
  { id: 'snapchat',  icon: brandIcon('snapchat', 18),  name: 'Snapchat',   status: 'disconnected' },
  { id: 'whatsapp',  icon: brandIcon('whatsapp', 18),  name: 'WhatsApp',   status: 'warning'      },
  { id: 'twitter',   icon: brandIcon('x', 18),         name: 'Twitter/X',  status: 'disconnected' },
  { id: 'linkedin',  icon: brandIcon('linkedin', 18),  name: 'LinkedIn',   status: 'disconnected' },
];

const ACTIVITIES = [
  { time: '2 min ago',   icon: brandIcon('instagram', 16), text: 'Reels Factory generated 3 new Reels',    platform: 'Instagram', status: 'success' },
  { time: '15 min ago',  icon: brandIcon('youtube', 16),   text: 'YouTube Short uploaded successfully',     platform: 'YouTube',   status: 'success' },
  { time: '1 hour ago',  icon: icon('newspaper', 16),      text: 'News script generated from NDTV RSS feed', platform: 'RSS',       status: 'success' },
  { time: '2 hours ago', icon: icon('flame', 16),          text: 'Cricket highlight reel posted',           platform: 'Instagram', status: 'success' },
  { time: '3 hours ago', icon: icon('shopping-cart', 16),  text: 'Product video created for 5 Meesho items', platform: 'Meesho',    status: 'success' },
  { time: 'Yesterday',   icon: icon('alert-triangle', 16), text: 'WhatsApp Bot setup incomplete',           platform: 'WhatsApp',  status: 'warning' },
];

// Weekly schedule data (Mon=0 … Sun=6), today = Wed = index 2
const SCHEDULE = {
  0: [{ platform: brandIcon('instagram', 14), time: '9:00 AM',  type: 'Reel' }],
  1: [{ platform: brandIcon('youtube', 14),   time: '11:00 AM', type: 'Short' }],
  2: [{ platform: brandIcon('instagram', 14), time: '7:00 PM',  type: 'Reel' }, { platform: brandIcon('whatsapp', 14), time: '8:00 PM', type: 'Status' }],
  3: [],
  4: [{ platform: brandIcon('youtube', 14),   time: '10:00 AM', type: 'Short' }],
  5: [{ platform: brandIcon('instagram', 14), time: '6:00 PM',  type: 'Reel' }],
  6: [],
};

const TODAY_IDX = 2;

// ── Mutable state ──────────────────────────────────────────────────────────────
let hubEl = null;
let _liveInterval = null;
const toggleState   = Object.fromEntries(AUTOMATIONS.map(a => [a.id, a.on]));
const platformState = Object.fromEntries(PLATFORMS.map(p => [p.id, p.status]));

// ── Status pill ───────────────────────────────────────────────────────────────

function statusPill(status) {
  if (status === 'running') return `<span class="nm-hub-pill nm-hub-pill--running">● Running</span>`;
  if (status === 'paused')  return `<span class="nm-hub-pill nm-hub-pill--paused">${icon('pause', 12)} Paused</span>`;
  return `<span class="nm-hub-pill nm-hub-pill--setup">${icon('settings', 12)} Setup Required</span>`;
}

// ── Automation card ───────────────────────────────────────────────────────────

function buildAutoCard(auto) {
  const runClass = auto.status === 'running' ? ' nm-auto-card--running' : '';
  return `
    <div class="nm-auto-card${runClass}" id="nm-auto-card-${auto.id}">
      <div class="nm-auto-card-top">
        <div class="nm-auto-card-icon">${auto.icon}</div>
        <div class="nm-auto-card-info">
          <div class="nm-auto-card-title">${auto.title}</div>
          <div class="nm-auto-card-desc">${auto.desc}</div>
        </div>
        <label class="nm-toggle-switch" title="Toggle ${auto.title}">
          <input type="checkbox" data-auto="${auto.id}"
            class="nm-toggle-input" ${toggleState[auto.id] ? 'checked' : ''} />
          <span class="nm-toggle-track"></span>
        </label>
      </div>
      <div class="nm-auto-card-footer">
        ${statusPill(auto.status)}
        <button class="nm-configure-btn" data-auto="${auto.id}">${icon('settings', 13)} Configure</button>
      </div>
    </div>`;
}

// ── Configure modals ──────────────────────────────────────────────────────────

function buildField(f) {
  if (f.type === 'select') {
    return `
      <div class="nm-modal-field">
        <label class="nm-modal-label">${f.label}</label>
        <select class="nm-modal-select">
          ${f.options.map(o => `<option>${o}</option>`).join('')}
        </select>
      </div>`;
  }
  if (f.type === 'time') {
    return `
      <div class="nm-modal-field">
        <label class="nm-modal-label">${f.label}</label>
        <input type="time" class="nm-modal-input" value="08:00" />
      </div>`;
  }
  if (f.type === 'file') {
    return `
      <div class="nm-modal-field">
        <label class="nm-modal-label">${f.label}</label>
        <div class="nm-modal-file-drop">${icon('upload', 14)} Click to upload (CSV / JSON)</div>
      </div>`;
  }
  return `
    <div class="nm-modal-field">
      <label class="nm-modal-label">${f.label}</label>
      <input type="text" class="nm-modal-input" placeholder="${f.placeholder ?? ''}" />
    </div>`;
}

function buildModal(auto) {
  return `
    <div class="nm-modal-backdrop" id="nm-modal-${auto.id}" style="display:none" role="dialog" aria-modal="true">
      <div class="nm-modal-box">
        <div class="nm-modal-header">
          <div class="nm-modal-title">
            <span>${auto.icon}</span>
            <span>${auto.title}</span>
          </div>
          <button class="nm-modal-close-btn" data-close-modal="${auto.id}" aria-label="Close">${icon('x', 16)}</button>
        </div>
        <div class="nm-modal-body">
          ${auto.config.map(buildField).join('')}
        </div>
        <div class="nm-modal-footer">
          <button class="nm-btn-secondary" data-close-modal="${auto.id}">Cancel</button>
          <button class="nm-btn-primary nm-btn-save" data-save-modal="${auto.id}">Save Settings</button>
        </div>
      </div>
    </div>`;
}

// ── Platform card ─────────────────────────────────────────────────────────────

function buildPlatformCard(p) {
  const s = platformState[p.id];
  const isConnected = s === 'connected';
  const isWarning   = s === 'warning';
  const statusText  = isConnected ? 'Connected' : isWarning ? 'Setup Required' : 'Not Connected';
  const statusClass = isConnected ? 'status-connected' : isWarning ? 'status-warning' : 'status-disconnected';
  const btn         = isConnected
    ? `<button class="nm-disconnect-btn" data-platform="${p.id}">Disconnect</button>`
    : `<button class="nm-connect-btn"    data-platform="${p.id}">Connect Now</button>`;
  return `
    <div class="nm-platform-card nm-platform-glass">
      <div class="nm-platform-left">
        <div class="nm-platform-icon">${p.icon}</div>
        <div>
          <div class="nm-platform-name">${p.name}</div>
          <div class="nm-platform-status ${statusClass}">
            <span class="nm-pdot nm-pdot-${s}"></span>${statusText}
          </div>
        </div>
      </div>
      ${btn}
    </div>`;
}

// ── Activity item ─────────────────────────────────────────────────────────────

function buildActivityItem(item, idx) {
  const dotColor = item.status === 'success' ? '#4ADE80' : item.status === 'warning' ? '#FBBF24' : '#D7FF3E';
  return `
    <div class="nm-activity-item" id="nm-act-${idx}">
      <div class="nm-activity-dot" style="background:${dotColor}"></div>
      <div class="nm-activity-body">
        <span class="nm-activity-icon-cell">${item.icon}</span>
        <span class="nm-activity-text">${item.text}</span>
      </div>
      <div class="nm-activity-meta">
        <span class="nm-activity-platform">${item.platform}</span>
        <span class="nm-activity-time">${item.time}</span>
      </div>
    </div>`;
}

// ── Weekly calendar ───────────────────────────────────────────────────────────

function buildCalendar() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return `
    <div class="nm-calendar">
      <div class="nm-calendar-grid">
        ${days.map((day, idx) => `
          <div class="nm-cal-col${idx === TODAY_IDX ? ' nm-cal-today' : ''}">
            <div class="nm-cal-day-label">
              ${day}${idx === TODAY_IDX ? '<span class="nm-cal-today-pill">Today</span>' : ''}
            </div>
            ${(SCHEDULE[idx] || []).map(post => `
              <div class="nm-cal-post">
                <span class="nm-cal-plat-icon">${post.platform}</span>
                <div class="nm-cal-post-details">
                  <span class="nm-cal-time">${post.time}</span>
                  <span class="nm-cal-type">${post.type}</span>
                </div>
              </div>`).join('')}
            <button class="nm-cal-add-btn" title="Add scheduled post">+</button>
          </div>`).join('')}
      </div>
    </div>`;
}

// ── Full page ─────────────────────────────────────────────────────────────────

function buildPage() {
  const activeCount    = Object.values(toggleState).filter(Boolean).length;
  const connectedCount = Object.values(platformState).filter(v => v === 'connected').length;

  return `
    <div class="automation-wrap automation-dashboard view-enter">

      <section class="automation-hero glass">
        <div>
          <span class="section-eyebrow">${icon('bot', 13)} Automation Hub</span>
          <h1>Run the content engine in the background.</h1>
          <p>Configure routines, platform links and export activity from a single operational dashboard.</p>
        </div>
        <div class="automation-pipeline">
          <span>RSS</span><i></i><span>Script</span><i></i><span>Render</span><i></i><span>Publish</span>
        </div>
      </section>

      <div class="automation-overview-grid">
        <div class="overview-card glass">
          <span>Active automations</span>
          <strong>${activeCount}/${AUTOMATIONS.length}</strong>
          <div class="overview-bar"><i style="--w:${(activeCount / AUTOMATIONS.length) * 100}%"></i></div>
        </div>
        <div class="overview-card glass">
          <span>Connected platforms</span>
          <strong>${connectedCount}/${PLATFORMS.length}</strong>
          <div class="overview-bar indigo"><i style="--w:${(connectedCount / PLATFORMS.length) * 100}%"></i></div>
        </div>
        <div class="overview-card glass glow-card">
          <span>Today exported</span>
          <strong>04</strong>
          <div class="mini-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
      </div>

      <!-- SECTION 1: Active Automations -->
      <div class="nm-hub-section">
        <div class="nm-hub-section-header">
          <span>${icon('bot', 15)} Active Automations</span>
          <span class="nm-hub-section-count">${activeCount} running</span>
        </div>
        <div class="nm-bento-auto">
          ${AUTOMATIONS.map(buildAutoCard).join('')}
        </div>
      </div>

      <!-- Configure Modals (rendered outside grid for z-index) -->
      ${AUTOMATIONS.map(buildModal).join('')}

      <!-- SECTION 2: Connected Platforms -->
      <div class="nm-hub-section">
        <div class="nm-hub-section-header">
          <span>${icon('link-2', 15)} Connected Platforms</span>
          <span class="nm-hub-section-count">${connectedCount} connected</span>
        </div>
        <div class="nm-platform-grid" id="nm-platform-grid">
          ${PLATFORMS.map(buildPlatformCard).join('')}
        </div>
      </div>

      <!-- SECTION 3: Activity Feed -->
      <div class="nm-hub-section">
        <div class="nm-hub-section-header">
          <span>${icon('bar-chart-2', 15)} Activity Feed</span>
          <span class="nm-hub-section-count">Today</span>
        </div>
        <div class="nm-activity-list" id="nm-activity-list">
          ${ACTIVITIES.map(buildActivityItem).join('')}
        </div>
      </div>

      <!-- SECTION 4: Scheduled Content -->
      <div class="nm-hub-section">
        <div class="nm-hub-section-header">
          <span>${icon('calendar', 15)} Scheduled Content</span>
          <span class="nm-hub-section-count">This Week</span>
        </div>
        ${buildCalendar()}
      </div>

    </div>`;
}

// ── Modal open/close ──────────────────────────────────────────────────────────

function openModal(id) {
  const backdrop = hubEl?.querySelector(`#nm-modal-${id}`);
  if (!backdrop) return;
  backdrop.style.display = 'flex';
  const box = backdrop.querySelector('.nm-modal-box');
  if (box) animate(box, { opacity: [0, 1], y: [-16, 0], scale: [0.97, 1] }, { duration: 0.28, easing: [0.16, 1, 0.3, 1] });
}

function closeModal(id) {
  const backdrop = hubEl?.querySelector(`#nm-modal-${id}`);
  if (backdrop) backdrop.style.display = 'none';
}

// ── Platform grid re-render ───────────────────────────────────────────────────

function rerenderPlatforms() {
  const grid = hubEl?.querySelector('#nm-platform-grid');
  if (!grid) return;
  grid.innerHTML = PLATFORMS.map(buildPlatformCard).join('');
  bindPlatformBtns();
}

function bindPlatformBtns() {
  hubEl?.querySelectorAll('.nm-connect-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.platform;
      platformState[id] = 'connected';
      const p = PLATFORMS.find(x => x.id === id);
      rerenderPlatforms();
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: p?.name ?? id, message: 'Platform connected successfully' },
      }));
    });
  });

  hubEl?.querySelectorAll('.nm-disconnect-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.platform;
      platformState[id] = 'disconnected';
      const p = PLATFORMS.find(x => x.id === id);
      rerenderPlatforms();
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: p?.name ?? id, message: 'Platform disconnected' },
      }));
    });
  });
}

// ── Event binding ─────────────────────────────────────────────────────────────

function bindEvents() {
  if (!hubEl) return;

  // Toggle automations
  hubEl.querySelectorAll('.nm-toggle-input').forEach(input => {
    input.addEventListener('change', () => {
      const id   = input.dataset.auto;
      toggleState[id] = input.checked;
      const auto = AUTOMATIONS.find(a => a.id === id);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type:    input.checked ? 'success' : 'info',
          title:   auto?.title ?? id,
          message: input.checked ? 'Automation activated' : 'Automation paused',
        },
      }));
    });
  });

  // Configure buttons → open modal
  hubEl.querySelectorAll('.nm-configure-btn').forEach(btn => {
    btn.addEventListener('click', () => openModal(btn.dataset.auto));
  });

  // Close modal (✕ or Cancel)
  hubEl.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  // Click outside modal box → close
  hubEl.querySelectorAll('.nm-modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal(backdrop.id.replace('nm-modal-', ''));
    });
  });

  // Save modal settings
  hubEl.querySelectorAll('[data-save-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.saveModal;
      closeModal(id);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Settings saved', message: 'Automation configured successfully' },
      }));
    });
  });

  // Platform connect / disconnect
  bindPlatformBtns();

  // Calendar add buttons
  hubEl.querySelectorAll('.nm-cal-add-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'info', title: 'Schedule Post', message: 'Content scheduler coming soon.' },
      }));
    });
  });
}

// ── Activity feed entrance animation ─────────────────────────────────────────

function animateActivityFeed() {
  const items = hubEl?.querySelectorAll('.nm-activity-item');
  if (!items?.length) return;
  animate(items, { opacity: [0, 1], y: [8, 0] }, { delay: stagger(0.07), duration: 0.32, easing: [0.4, 0, 0.2, 1] });
}

// ── Mount ─────────────────────────────────────────────────────────────────────

export function mountAutomationHub(container) {
  // Clear any live-feed interval from a previous mount
  if (_liveInterval) { clearInterval(_liveInterval); _liveInterval = null; }
  hubEl = container;
  container.innerHTML = buildPage();
  bindEvents();

  animate(
    container.querySelectorAll('.automation-hero, .overview-card, .nm-hub-section'),
    { opacity: [0, 1], y: [18, 0] },
    { delay: stagger(0.07), duration: 0.42, easing: [0.16, 1, 0.3, 1] }
  );

  animate(
    container.querySelectorAll('.nm-auto-card'),
    { opacity: [0, 1], y: [12, 0] },
    { delay: stagger(0.05, { startDelay: 0.2 }), duration: 0.35, easing: [0.16, 1, 0.3, 1] }
  );

  requestAnimationFrame(() => setTimeout(animateActivityFeed, 320));

  // Live activity simulation — prepend a new item every 15s
  const LIVE_POOL = [
    { icon: brandIcon('instagram', 16), text: 'Instagram Reel published',           platform: 'Instagram', status: 'success' },
    { icon: brandIcon('youtube', 16),   text: 'YouTube Short queued for upload',     platform: 'YouTube',   status: 'success' },
    { icon: brandIcon('whatsapp', 16),  text: 'WhatsApp Status sent to your list',   platform: 'WhatsApp',  status: 'success' },
    { icon: brandIcon('facebook', 16),  text: 'Facebook Reel scheduled for 8 PM',    platform: 'Facebook',  status: 'success' },
    { icon: brandIcon('snapchat', 16),  text: 'Snapchat Story posted automatically', platform: 'Snapchat',  status: 'success' },
    { icon: icon('bot', 16),            text: 'Faceless YouTube script generated',   platform: 'YouTube',   status: 'info'    },
  ];
  let _liveIdx = 0;
  _liveInterval = setInterval(() => {
    const list = hubEl?.querySelector('#nm-activity-list');
    if (!list) { clearInterval(_liveInterval); _liveInterval = null; return; }
    const item = LIVE_POOL[_liveIdx % LIVE_POOL.length];
    _liveIdx++;
    const newEl = document.createElement('div');
    newEl.className = 'nm-activity-item nm-activity-new';
    newEl.id = 'nm-act-live-' + _liveIdx;
    const dotColor = item.status === 'success' ? '#4ADE80' : item.status === 'warning' ? '#FBBF24' : '#D7FF3E';
    newEl.innerHTML = `
      <div class="nm-activity-dot" style="background:${dotColor}"></div>
      <div class="nm-activity-body">
        <span class="nm-activity-icon-cell">${item.icon}</span>
        <span class="nm-activity-text">${item.text}</span>
      </div>
      <div class="nm-activity-meta">
        <span class="nm-activity-platform">${item.platform}</span>
        <span class="nm-activity-time">just now</span>
      </div>`;
    newEl.style.opacity = '0';
    newEl.style.transform = 'translateY(-8px)';
    list.insertBefore(newEl, list.firstChild);
    // Animate in
    requestAnimationFrame(() => {
      newEl.style.transition = 'opacity 0.4s ease, transform 0.4s ease, background 0.6s ease';
      newEl.style.opacity = '1';
      newEl.style.transform = 'translateY(0)';
      newEl.style.background = 'rgba(27,58,107,0.06)';
      setTimeout(() => { newEl.style.background = ''; }, 900);
    });
    // Remove oldest if > 8 items
    const items = list.querySelectorAll('.nm-activity-item');
    if (items.length > 8) items[items.length - 1].remove();
  }, 15000);
}
