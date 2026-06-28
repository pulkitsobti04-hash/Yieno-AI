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
// js/components/ParallelTimeline.js
import { animate, stagger } from '../motion.js';

const TRACKS = [
  { label: 'Track 1', range: '0s – 10s',  delay: 0    },
  { label: 'Track 2', range: '9s – 20s',  delay: 1500 },
  { label: 'Track 3', range: '19s – 31s', delay: 3000 },
  { label: 'Track 4', range: '30s – 41s', delay: 4500 },
  { label: 'Track 5', range: '40s – 50s', delay: 6000 },
];

const THUMB_IMGS = [10, 20, 30, 40, 50];

let timelineEl   = null;
let allComplete  = false;
let renderTimers = [];

function buildTrackRow(track, idx) {
  return `
    <div class="track-row" id="track-row-${idx}" style="opacity:0;transform:translateX(24px)">
      <div class="track-label">
        <div style="font-size:11px;font-weight:700;color:var(--text-muted)">${track.label}</div>
        <div style="font-size:10px;color:var(--text-faint);margin-top:2px">${track.range}</div>
      </div>
      <div>
        <div class="track-bar-wrap">
          <div class="track-bar-fill" id="track-fill-${idx}"></div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
          <div class="track-thumb" id="track-thumb-${idx}">
            <img src="https://picsum.photos/seed/${THUMB_IMGS[idx]}/72/48" alt="Segment thumbnail" loading="lazy" />
          </div>
        </div>
      </div>
      <div class="track-status" id="track-status-${idx}">Queued…</div>
    </div>`;
}

function buildTimeline() {
  return `
    <div class="timeline-header">
      <div>
        <div class="timeline-title">Parallel Render Engine</div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:2px">Anti-Burst Mode — 5 concurrent segments</div>
      </div>
      <div class="timeline-badge">RENDERING</div>
    </div>
    <div class="track-list" id="track-list">
      ${TRACKS.map((t, i) => buildTrackRow(t, i)).join('')}
    </div>
    <div class="timeline-footer">
      <button class="btn btn-primary btn-full btn-lg" id="btn-stitch" style="display:none;opacity:0" disabled>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Stitch &amp; Export Master Video
      </button>
    </div>`;
}

function clearTimers() {
  renderTimers.forEach(t => clearTimeout(t));
  renderTimers = [];
}

function setTrackStatus(idx, status) {
  const el  = timelineEl?.querySelector(`#track-status-${idx}`);
  const row = timelineEl?.querySelector(`#track-row-${idx}`);
  if (!el) return;
  el.className = 'track-status';
  if (status === 'rendering') {
    el.textContent = 'Rendering…';
    el.classList.add('rendering');
    row?.classList.add('nm-track-active');
  } else if (status === 'complete') {
    el.textContent = 'Complete ✓';
    el.classList.add('complete');
    row?.classList.remove('nm-track-active');
  } else {
    el.textContent = 'Queued…';
    row?.classList.remove('nm-track-active');
  }
}

function animateFill(idx, onComplete) {
  const fill  = timelineEl?.querySelector(`#track-fill-${idx}`);
  const thumb = timelineEl?.querySelector(`#track-thumb-${idx}`);
  if (!fill) return;

  setTrackStatus(idx, 'rendering');

  // Smooth fill animation over ~3.5s
  const duration = 3200 + Math.random() * 600;
  const start    = performance.now();

  const step = () => {
    const elapsed  = performance.now() - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease-in-out progress
    const eased    = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
    fill.style.width = `${eased * 100}%`;

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      fill.classList.add('complete');
      setTrackStatus(idx, 'complete');
      if (thumb) {
        thumb.classList.add('visible');
        animate(thumb, { opacity: [0, 1], scale: [0.85, 1] }, { duration: 0.35, easing: [0.34, 1.56, 0.64, 1] });
      }
      onComplete?.();
    }
  };
  requestAnimationFrame(step);
}

function buildExportModal() {
  // Global platform set — no TikTok, no Moj/Josh/ShareChat
  const EXPORT_PLATFORMS = [
    { id: 'instagram', label: '📸 Instagram Reels',   color: '#E1306C' },
    { id: 'youtube',   label: '📺 YouTube Shorts',    color: '#FF0000' },
    { id: 'facebook',  label: '📘 Facebook Reels',    color: '#1877F2' },
    { id: 'snapchat',  label: '👻 Snapchat Story',    color: '#FFFC00' },
    { id: 'whatsapp',  label: '💬 WhatsApp Status',   color: '#25D366' },
    { id: 'twitter',   label: '🐦 Twitter / X',       color: '#1DA1F2' },
    { id: 'linkedin',  label: '💼 LinkedIn Video',    color: '#0A66C2' },
  ];

  return `
    <div class="nm-export-modal" id="nm-export-modal">
      <div class="nm-confetti-canvas" id="nm-confetti" aria-hidden="true"></div>
      <h3>🎉 Your video is ready!</h3>

      <div class="nm-export-preview">
        <video autoplay muted loop playsinline
          src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4">
        </video>
      </div>

      <h4>Share to platforms</h4>
      <div class="nm-export-platforms">
        ${EXPORT_PLATFORMS.map(p => `
          <button class="nm-export-btn" data-platform="${p.id}"
            style="--brand:${p.color}" type="button">
            ${p.label}
          </button>`).join('')}
        <button class="nm-export-btn download" id="nm-export-download" type="button">
          ⬇️ Download MP4
        </button>
      </div>

      <div class="nm-caption-editor">
        <label>Caption (AI generated)</label>
        <textarea class="nm-caption-input" rows="3">🚀 Just created this with NovaMorph AI!
#AIVideo #NovaMorph #Viral</textarea>
        <div class="nm-hashtag-row">
          <span>#AIVideo</span>
          <span>#Trending</span>
          <span>#Viral</span>
          <span>#Reels</span>
          <span class="nm-hashtag-add">+ Add</span>
        </div>
      </div>

      <div class="nm-schedule-row">
        <span>Schedule for later</span>
        <input type="datetime-local" class="nm-date-input" />
        <button class="nm-btn-schedule" type="button">Schedule Post</button>
      </div>
    </div>`;
}

function launchConfetti(modal) {
  const wrap = modal.querySelector('#nm-confetti');
  if (!wrap) return;
  const COLORS = ['#10B981', '#FF9900', '#6366F1', '#F59E0B', '#EF4444', '#fff'];
  const COUNT  = 38;
  for (let i = 0; i < COUNT; i++) {
    const dot = document.createElement('div');
    dot.className = 'nm-confetti-dot';
    const size  = 5 + Math.random() * 7;
    const angle = Math.random() * 360;
    const dist  = 60 + Math.random() * 100;
    const rad   = (angle * Math.PI) / 180;
    dot.style.cssText = `
      width:${size}px;height:${size}px;
      background:${COLORS[i % COLORS.length]};
      border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
      position:absolute;top:50%;left:50%;
      transform:translate(-50%,-50%);
      pointer-events:none;
      animation: confettiBurst 0.8s ease-out ${i * 0.015}s both;
      --tx:${Math.cos(rad) * dist}px;
      --ty:${Math.sin(rad) * dist}px;
    `;
    wrap.appendChild(dot);
  }
  setTimeout(() => { wrap.innerHTML = ''; }, 1200);
}

function showExportButton() {
  const btn   = timelineEl?.querySelector('#btn-stitch');
  const badge = timelineEl?.querySelector('.timeline-badge');
  if (!btn) return;

  if (badge) {
    badge.textContent = 'COMPLETE';
    badge.style.background  = 'var(--accent-dim)';
    badge.style.color       = 'var(--accent)';
    badge.style.borderColor = 'var(--accent-glow)';
  }

  btn.style.display = 'flex';
  btn.disabled = false;
  animate(btn, { opacity: [0, 1], y: [8, 0], scale: [0.97, 1] }, { duration: 0.5, easing: [0.34, 1.56, 0.64, 1] });

  btn.addEventListener('click', () => {
    animate(btn, { scale: [1, 0.97, 1.02, 1] }, { duration: 0.4, easing: 'ease-in-out' });
    document.dispatchEvent(new CustomEvent('timeline:export'));
    btn.textContent = '✓  Export Queued — Preparing Download…';
    btn.disabled    = true;
    btn.style.opacity = '0.7';

    // Inject export modal below the timeline
    const footer = timelineEl?.querySelector('.timeline-footer');
    if (footer) {
      footer.insertAdjacentHTML('afterend', buildExportModal());
      const modal = timelineEl.querySelector('#nm-export-modal');
      if (modal) {
        animate(modal, { opacity: [0, 1], y: [24, 0], scale: [0.96, 1] }, { duration: 0.5, easing: [0.16, 1, 0.3, 1] });
        bindExportModal(modal);
        setTimeout(() => launchConfetti(modal), 250);
      }
    }
  });
}

function bindExportModal(modal) {
  // Brand-color hover on platform buttons
  modal.querySelectorAll('.nm-export-btn:not(.download)').forEach(btn => {
    const brand = btn.style.getPropertyValue('--brand') || '#10B981';
    btn.addEventListener('mouseenter', () => {
      btn.style.borderColor = brand + '55';
      btn.style.background  = brand + '18';
      btn.style.color       = brand;
    });
    btn.addEventListener('mouseleave', () => {
      if (!btn.dataset.selected) {
        btn.style.borderColor = '';
        btn.style.background  = '';
        btn.style.color       = '';
      }
    });
    btn.addEventListener('click', () => {
      const platform = btn.dataset.platform;
      btn.dataset.selected = 'true';
      btn.style.borderColor = brand + '55';
      btn.style.background  = brand + '18';
      btn.style.color       = brand;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Queued for publish', message: `Uploading to ${platform}…` },
      }));
    });
  });

  modal.querySelector('#nm-export-download')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Download started', message: 'Your MP4 is being prepared.' },
    }));
  });

  modal.querySelector('.nm-btn-schedule')?.addEventListener('click', () => {
    const dt = modal.querySelector('.nm-date-input')?.value;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'info', title: 'Scheduled', message: dt ? `Post scheduled for ${dt}` : 'Please pick a date & time.' },
    }));
  });

  modal.querySelectorAll('.nm-hashtag-row span').forEach(tag => {
    tag.addEventListener('click', () => {
      if (tag.classList.contains('nm-hashtag-add')) {
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'info', title: 'Hashtags', message: 'Custom hashtag input coming soon.' },
        }));
      }
    });
  });
}

/**
 * Mount the timeline section into a container.
 * @param {HTMLElement} container
 */
export function mountTimeline(container) {
  clearTimers();
  allComplete = false;
  timelineEl = container;
  container.innerHTML = buildTimeline();
}

/**
 * Show timeline with slide-up animation, then start simulated rendering.
 */
export function startRendering() {
  if (!timelineEl) return;
  clearTimers();
  allComplete = false;

  // Show timeline
  timelineEl.style.display = 'block';
  animate(timelineEl, { opacity: [0, 1], y: [32, 0] }, { duration: 0.5, easing: [0.4, 0, 0.2, 1] });

  // Stagger-reveal track rows
  const rows = timelineEl.querySelectorAll('.track-row');
  animate(rows, { opacity: [0, 1], x: [24, 0] }, { delay: stagger(0.1), duration: 0.38, easing: [0.4, 0, 0.2, 1] });

  let completedCount = 0;

  TRACKS.forEach((track, idx) => {
    const t = setTimeout(() => {
      animateFill(idx, () => {
        completedCount++;
        if (completedCount === TRACKS.length) {
          allComplete = true;
          setTimeout(showExportButton, 400);
        }
      });
    }, track.delay);
    renderTimers.push(t);
  });
}

/**
 * Hide and reset the timeline.
 */
export function resetTimeline() {
  clearTimers();
  allComplete = false;
  if (!timelineEl) return;
  timelineEl.style.display = 'none';
  timelineEl.innerHTML = buildTimeline();
}

/** @returns {boolean} Whether all tracks have completed. */
export function isComplete() {
  return allComplete;
}

