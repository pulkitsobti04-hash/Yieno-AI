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
import { animate, stagger } from '../motion.js';

const ROUTINES = [
  {
    id:   'rss-scrape',
    name: 'Daily RSS News Scrape to Script',
    desc: 'Fetches top headlines and auto-generates a newscast script at 6 AM',
    on:   true,
  },
  {
    id:   'reels-autopilot',
    name: 'Reels Autopilot',
    desc: 'Auto-generates and posts daily Reels to connected Instagram accounts',
    on:   false,
  },
  {
    id:   'whatsapp-bot',
    name: 'WhatsApp Video Bot',
    desc: 'Sends AI-generated video replies to WhatsApp Business messages automatically',
    on:   false,
  },
  {
    id:   'ecommerce-sync',
    name: 'E-Commerce Product Sync',
    desc: 'Auto-creates product videos from Meesho/Amazon listings daily',
    on:   false,
  },
  {
    id:   'trend-monitor',
    name: 'Trend Monitor',
    desc: 'Monitors YouTube Trends and suggests new video topics daily',
    on:   true,
  },
  {
    id:   'social-sync',
    name: 'Social Sync Engine',
    desc: 'Auto-publishes generated content to all connected platforms on schedule',
    on:   false,
  },
];

const PLATFORMS = [
  {
    id:        'youtube',
    name:      'YouTube Shorts',
    handle:    '@yourchannel',
    connected: true,
    color:     '#FF0000',
    iconPath:  'M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.41 19.1C5.12 19.56 12 19.56 12 19.56s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.34z M9.75 15.02l5.75-3.27-5.75-3.27v6.54z',
  },
  {
    id:        'instagram',
    name:      'Instagram Reels',
    handle:    '@yourprofile',
    connected: false,
    color:     '#E1306C',
    iconPath:  'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z',
  },
  {
    id:        'tiktok',
    name:      'TikTok API',
    handle:    '@yourtiktok',
    connected: false,
    color:     '#010101',
    iconPath:  'M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.3 6.3 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V9.18a8.27 8.27 0 0 0 4.84 1.55V7.3a4.85 4.85 0 0 1-1.07-.61z',
  },
  {
    id:        'whatsapp',
    name:      'WhatsApp Business',
    handle:    '+91 98765 43210',
    connected: false,
    color:     '#25D366',
    iconPath:  'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z M12 0C5.373 0 0 5.373 0 12c0 2.106.547 4.087 1.508 5.813L0 24l6.343-1.484A11.942 11.942 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z',
  },
  {
    id:        'meesho',
    name:      'Meesho / Amazon',
    handle:    'Auto product videos',
    connected: false,
    color:     '#FF9900',
    iconPath:  'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z',
  },
];

const ACTIVITY_LOG = [
  { time: '08:42 AM', text: 'RSS scrape complete — 12 headlines parsed → 1 script generated', type: 'success' },
  { time: '08:43 AM', text: 'AI News Broadcast script queued for render (AI News Studio)', type: 'info' },
  { time: '08:45 AM', text: 'Render engine completed 5-segment parallel job in 47s', type: 'success' },
  { time: '09:00 AM', text: 'YouTube Shorts export uploaded: "AI Roundup — June 27"', type: 'success' },
  { time: '09:15 AM', text: 'Trend Monitor: "AI chip shortage" trending — new script draft saved', type: 'info' },
  { time: '09:30 AM', text: 'Social Sync Engine paused — TikTok API not connected', type: 'warning' },
  { time: '10:00 AM', text: 'Daily quota: 145 / 200 credits consumed', type: 'warning' },
];

let hubEl = null;
const toggleState   = Object.fromEntries(ROUTINES.map(r  => [r.id, r.on]));
const platformState = Object.fromEntries(PLATFORMS.map(p => [p.id, p.connected]));

// ---------------------------------------------------------------- Builders

function platformIcon(p) {
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="${p.color}"><path d="${p.iconPath}"/></svg>`;
}

function buildRoutineToggle(routine) {
  return `
    <div class="toggle-row">
      <div class="toggle-info">
        <div class="toggle-name">${routine.name}</div>
        <div class="toggle-desc">${routine.desc}</div>
      </div>
      <label class="toggle-switch" title="Toggle ${routine.name}">
        <input type="checkbox" data-routine="${routine.id}" ${toggleState[routine.id] ? 'checked' : ''} />
        <span class="toggle-track"></span>
      </label>
    </div>`;
}

function buildPlatformItem(platform) {
  const connected = platformState[platform.id];
  return `
    <div class="platform-item">
      <div class="platform-info">
        <div class="platform-icon" style="background:rgba(255,255,255,0.05)">
          ${platformIcon(platform)}
        </div>
        <div>
          <div class="platform-name">${platform.name}</div>
          <div class="platform-handle">${platform.handle}</div>
        </div>
      </div>
      <button class="platform-status ${connected ? 'connected' : 'disconnected'}" data-platform="${platform.id}">
        ${connected ? '● Connected' : '+ Connect'}
      </button>
    </div>`;
}

const ACT_DOT_COLORS = { success: 'var(--accent)', info: 'var(--indigo)', warning: 'var(--amber)' };

function buildActivityItem(item, idx) {
  const dotColor = ACT_DOT_COLORS[item.type] ?? 'var(--text-muted)';
  return `
    <div class="activity-item" id="act-${idx}">
      <div class="activity-dot" style="background:${dotColor}"></div>
      <div style="flex:1">
        <span class="activity-time">${item.time}</span>
        <div class="activity-text">${item.text}</div>
      </div>
    </div>`;
}

function buildPage() {
  const activeRoutineCount    = Object.values(toggleState).filter(Boolean).length;
  const connectedPlatformCount = Object.values(platformState).filter(Boolean).length;

  return `
    <div class="automation-wrap automation-dashboard view-enter">
      <section class="automation-hero glass">
        <div>
          <span class="section-eyebrow">Automation Hub</span>
          <h1>Run the content engine in the background.</h1>
          <p>Configure routines, platform links and export activity from a single operational dashboard.</p>
        </div>
        <div class="automation-pipeline">
          <span>RSS</span><i></i><span>Script</span><i></i><span>Render</span><i></i><span>Publish</span>
        </div>
      </section>

      <div class="automation-overview-grid">
        <div class="overview-card glass">
          <span>Active routines</span>
          <strong>${activeRoutineCount}/${ROUTINES.length}</strong>
          <div class="overview-bar"><i style="--w:${(activeRoutineCount / ROUTINES.length) * 100}%"></i></div>
        </div>
        <div class="overview-card glass">
          <span>Connected platforms</span>
          <strong>${connectedPlatformCount}/${PLATFORMS.length}</strong>
          <div class="overview-bar indigo"><i style="--w:${(connectedPlatformCount / PLATFORMS.length) * 100}%"></i></div>
        </div>
        <div class="overview-card glass glow-card">
          <span>Today exported</span>
          <strong>04</strong>
          <div class="mini-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        </div>
      </div>

      <div class="automation-grid-layout">
        <div class="automation-column">

          <div class="auto-section premium-section">
            <div class="auto-section-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              Background Routines
            </div>
            <div class="auto-section-body">
              ${ROUTINES.map(buildRoutineToggle).join('')}
            </div>
          </div>

          <div class="auto-section premium-section">
            <div class="auto-section-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
              Connected Platforms
            </div>
            <div class="platform-grid">
              ${PLATFORMS.map(buildPlatformItem).join('')}
            </div>
          </div>

        </div>

        <div class="auto-section activity-panel premium-section">
          <div class="auto-section-header">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            Activity Log
            <span style="margin-left:auto;font-size:10px;font-weight:500;color:var(--text-faint)">Today, June 27</span>
          </div>
          <div style="padding:0 20px">
            <div class="activity-list" id="activity-list">
              ${ACTIVITY_LOG.map(buildActivityItem).join('')}
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

// ---------------------------------------------------------------- Events

function bindEvents() {
  if (!hubEl) return;

  hubEl.querySelectorAll('[data-routine]').forEach(input => {
    input.addEventListener('change', () => {
      const id   = input.dataset.routine;
      toggleState[id] = input.checked;
      const name = ROUTINES.find(r => r.id === id)?.name ?? id;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type: input.checked ? 'success' : 'info',
          title: name,
          message: input.checked ? 'Routine activated' : 'Routine paused',
        },
      }));
    });
  });

  hubEl.querySelectorAll('.platform-status').forEach(btn => {
    btn.addEventListener('click', () => {
      const id        = btn.dataset.platform;
      platformState[id] = !platformState[id];
      const connected   = platformState[id];
      btn.className   = `platform-status ${connected ? 'connected' : 'disconnected'}`;
      btn.textContent = connected ? '● Connected' : '+ Connect';
      const name      = PLATFORMS.find(p => p.id === id)?.name ?? id;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: {
          type: connected ? 'success' : 'info',
          title: name,
          message: connected ? 'Platform connected successfully' : 'Platform disconnected',
        },
      }));
    });
  });
}

function animateActivityLog() {
  const items = hubEl?.querySelectorAll('.activity-item');
  if (!items?.length) return;
  animate(items, { opacity: [0, 1], y: [8, 0] }, { delay: stagger(0.07), duration: 0.32, easing: [0.4, 0, 0.2, 1] });
}

export function mountAutomationHub(container) {
  hubEl = container;
  container.innerHTML = buildPage();
  bindEvents();

  animate(
    container.querySelectorAll('.automation-hero, .overview-card, .premium-section'),
    { opacity: [0, 1], y: [18, 0] },
    { delay: stagger(0.07), duration: 0.42, easing: [0.16, 1, 0.3, 1] }
  );

  requestAnimationFrame(() => setTimeout(animateActivityLog, 200));
}
