/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/synthesisHud.js — the "Synthesizing prompt tokens..." loading
// HUD (radar spinner + elapsed timer + step pills), shared by every page
// that runs a real generation (Create Image, and every tool on
// LiveImageToolPage.js — Upscale, Change Background, Face Swap, etc.) so
// there's one loading experience across the app instead of this rich one
// on Create Image and a plain shimmer skeleton everywhere else.
//
// The step pills reflect elapsed time, not real per-step API signal — every
// generation here is one opaque request/poll cycle (see api/_lib/falai.js),
// there's no actual "prompt optimization" vs "latent diffusion" callback to
// show. Elapsed time is real and already paces the title/subtitle text, so
// the pills piggyback on the same three tiers instead of being hardcoded
// active (which was a real bug — see git history) or claiming a false
// per-step signal that doesn't exist.
import { icon } from './icons.js';

let synthesisTimer = null;
let synthesisSeconds = 0;

/** The HUD markup — insert into any container in place of a result view. */
export function synthesisHudHTML() {
  return `
    <div class="nm-synthesis-hud" id="nm-synthesis-hud">
      <div class="nm-synthesis-scanline" aria-hidden="true"></div>
      <div class="nm-synthesis-radar" aria-hidden="true"></div>
      <h3 class="nm-synthesis-title">Synthesizing prompt tokens...</h3>
      <p class="nm-synthesis-sub">Analyzing syntax and preparing latent diffusion grid...</p>
      <span class="nm-synthesis-elapsed">0s elapsed</span>
      <div class="nm-synthesis-stepper" style="margin-top:16px">
        <span class="nm-synthesis-step-pill active" data-step="1">${icon('zap', 11)} 1/3 Prompt Optimization</span>
        <span class="nm-synthesis-step-pill" data-step="2">${icon('cpu', 11)} 2/3 Latent Diffusion</span>
        <span class="nm-synthesis-step-pill" data-step="3">${icon('sparkles', 11)} 3/3 High-Res Detail Pass</span>
      </div>
      <div class="nm-synthesis-warning-wrap"></div>
    </div>`;
}

/**
 * Starts the elapsed-time timer driving the HUD's title/subtitle/elapsed
 * text and step-pill progression, scoped to whatever container the HUD was
 * just rendered into.
 * @param {HTMLElement} container element containing #nm-synthesis-hud
 * @param {() => boolean} isStillGenerating called each tick; timer
 *   self-stops the moment this returns false (the caller's request
 *   finished or was cancelled elsewhere)
 * @param {() => void} onCancel wired to the "Cancel & try again" button
 *   that appears past 15s — the caller resets its own generating/processing
 *   flag and re-renders its own empty/idle state
 */
export function startSynthesisTimer(container, isStillGenerating, onCancel) {
  stopSynthesisTimer();
  synthesisSeconds = 0;
  synthesisTimer = setInterval(() => {
    if (!isStillGenerating()) {
      stopSynthesisTimer();
      return;
    }
    synthesisSeconds++;
    updateSynthesisHud(container, onCancel);
  }, 1000);
}

export function stopSynthesisTimer() {
  if (synthesisTimer) {
    clearInterval(synthesisTimer);
    synthesisTimer = null;
  }
}

function updateSynthesisHud(container, onCancel) {
  const hud = container?.querySelector('#nm-synthesis-hud');
  if (!hud) return;

  const titleEl = hud.querySelector('.nm-synthesis-title');
  const subEl = hud.querySelector('.nm-synthesis-sub');
  const elapsedEl = hud.querySelector('.nm-synthesis-elapsed');
  const warnEl = hud.querySelector('.nm-synthesis-warning-wrap');
  const step2El = hud.querySelector('.nm-synthesis-step-pill[data-step="2"]');
  const step3El = hud.querySelector('.nm-synthesis-step-pill[data-step="3"]');

  if (synthesisSeconds < 6) {
    if (titleEl) titleEl.textContent = 'Synthesizing prompt tokens...';
    if (subEl) subEl.textContent = 'Analyzing syntax and preparing latent diffusion grid...';
    step2El?.classList.remove('active');
    step3El?.classList.remove('active');
  } else if (synthesisSeconds <= 15) {
    if (titleEl) titleEl.textContent = 'Rendering high-resolution details...';
    if (subEl) subEl.textContent = 'Applying neural texture synthesis and studio lighting passes...';
    step2El?.classList.add('active');
    step3El?.classList.remove('active');
  } else {
    step2El?.classList.add('active');
    step3El?.classList.add('active');
    if (titleEl) titleEl.textContent = 'Finalizing output tensors...';
    if (subEl) subEl.textContent = 'Final post-processing and packaging image buffer...';
    if (warnEl && !warnEl.innerHTML) {
      warnEl.innerHTML = `
        <div class="nm-synthesis-warning">
          <span>⚠️ Server load is high. Still processing your render.</span>
          <button type="button" class="nm-synthesis-cancel-btn" id="btn-cancel-synthesis">Cancel & try again</button>
        </div>`;
      warnEl.querySelector('#btn-cancel-synthesis')?.addEventListener('click', () => {
        stopSynthesisTimer();
        onCancel?.();
      });
    }
  }

  if (elapsedEl) {
    elapsedEl.textContent = `${synthesisSeconds}s elapsed`;
  }
}
