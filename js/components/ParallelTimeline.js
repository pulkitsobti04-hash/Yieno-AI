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
  const el = timelineEl?.querySelector(`#track-status-${idx}`);
  if (!el) return;
  el.className = 'track-status';
  if (status === 'rendering') { el.textContent = 'Rendering…'; el.classList.add('rendering'); }
  else if (status === 'complete') { el.textContent = 'Complete ✓'; el.classList.add('complete'); }
  else { el.textContent = 'Queued…'; }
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

function showExportButton() {
  const btn = timelineEl?.querySelector('#btn-stitch');
  const badge = timelineEl?.querySelector('.timeline-badge');
  if (!btn) return;

  if (badge) { badge.textContent = 'COMPLETE'; badge.style.background = 'var(--accent-dim)'; badge.style.color = 'var(--accent)'; badge.style.borderColor = 'var(--accent-glow)'; }

  btn.style.display = 'flex';
  btn.disabled = false;
  animate(btn, { opacity: [0, 1], y: [8, 0], scale: [0.97, 1] }, { duration: 0.5, easing: [0.34, 1.56, 0.64, 1] });

  btn.addEventListener('click', () => {
    animate(btn, { scale: [1, 0.97, 1.02, 1] }, { duration: 0.4, easing: 'ease-in-out' });
    document.dispatchEvent(new CustomEvent('timeline:export'));
    btn.textContent = '✓  Export Queued — Preparing Download…';
    btn.disabled = true;
    btn.style.opacity = '0.7';
  });
}

/**
 * Mount the timeline section into a container.
 * @param {HTMLElement} container
 */
export function mountTimeline(container) {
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

