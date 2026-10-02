/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/synthesisHud.js — the generating screen (radar spinner + elapsed
// timer + 3 step pills), shared by every page that runs a real generation:
// Create Image and its tools, Text to Video and its tools, Text to Speech,
// Sound Effects and Create Music. One loading experience across the app.
//
// The step pills reflect elapsed time, not real per-step API signal — every
// generation here is one opaque request/poll cycle (see api/_lib/falai.js),
// there's no actual per-stage callback to show. Elapsed time is real, so the
// pills piggyback on it: step 2 lights at `t2` seconds, step 3 at `t3`, and
// the "taking longer" notice (with a cancel button) at `warnAt`. Each kind
// (image / video / sound / music) has its own wording and timings, sized to
// how long that medium actually takes.
import { icon } from './icons.js';

export const SYNTHESIS_KINDS = {
  image: {
    steps: [['zap', 'Prompt Optimization'], ['cpu', 'Latent Diffusion'], ['sparkles', 'High-Res Detail Pass']],
    phases: [
      ['Synthesizing prompt tokens...', 'Analyzing syntax and preparing the generation grid...'],
      ['Rendering high-resolution details...', 'Applying texture synthesis and lighting passes...'],
      ['Finalizing output...', 'Final post-processing and packaging the image...'],
    ],
    t2: 6, t3: 15, warnAt: 15,
  },
  video: {
    steps: [['film', 'Scene Planning'], ['layers', 'Frame Synthesis'], ['sparkles', 'Motion & Encode']],
    phases: [
      ['Reading your prompt...', 'Planning the scene, subject and camera movement...'],
      ['Rendering video frames...', 'Building motion frame by frame. Video takes a little while...'],
      ['Encoding your video...', 'Final pass and packaging the clip...'],
    ],
    t2: 10, t3: 45, warnAt: 60,
  },
  sound: {
    steps: [['mic', 'Reading Your Text'], ['volume-2', 'Generating Audio'], ['sparkles', 'Final Polish']],
    phases: [
      ['Reading your brief...', 'Preparing the audio request...'],
      ['Generating audio...', 'Turning your text into sound...'],
      ['Final polish...', 'Packaging the audio file...'],
    ],
    t2: 3, t3: 10, warnAt: 20,
  },
  music: {
    steps: [['music', 'Reading Your Brief'], ['volume-2', 'Composing'], ['sparkles', 'Mixing & Mastering']],
    phases: [
      ['Sending your brief...', 'Getting your track queued...'],
      ['Composing your track...', 'Building the melody, arrangement and vocals...'],
      ['Mixing your track...', 'Final mix and packaging the audio file...'],
    ],
    t2: 5, t3: 60, warnAt: 25,
  },
};

let synthesisTimer = null;
let synthesisSeconds = 0;

/** The step pills — exported so a page with its own real signal (Create Music) can drive them. */
export function synthesisStepperHTML(kind = 'image') {
  const cfg = SYNTHESIS_KINDS[kind] || SYNTHESIS_KINDS.image;
  return `
      <div class="nm-synthesis-stepper">
        ${cfg.steps.map(([ic, label], i) => `<span class="nm-synthesis-step-pill${i === 0 ? ' active' : ''}" data-step="${i + 1}">${icon(ic, 11)} ${i + 1}/3 ${label}</span>`).join('')}
      </div>`;
}

/** The HUD markup — insert into any container in place of a result view. */
export function synthesisHudHTML(kind = 'image') {
  const cfg = SYNTHESIS_KINDS[kind] || SYNTHESIS_KINDS.image;
  return `
    <div class="nm-synthesis-hud" id="nm-synthesis-hud">
      <div class="nm-synthesis-scanline" aria-hidden="true"></div>
      <div class="nm-synthesis-radar" aria-hidden="true"></div>
      <h3 class="nm-synthesis-title">${cfg.phases[0][0]}</h3>
      <p class="nm-synthesis-sub">${cfg.phases[0][1]}</p>
      <span class="nm-synthesis-elapsed">0s elapsed</span>
      ${synthesisStepperHTML(kind)}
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
 *   that appears once the job runs long — the caller resets its own
 *   generating/processing flag and re-renders its own idle state
 * @param {'image'|'video'|'sound'|'music'} [kind]
 */
export function startSynthesisTimer(container, isStillGenerating, onCancel, kind = 'image') {
  stopSynthesisTimer();
  synthesisSeconds = 0;
  synthesisTimer = setInterval(() => {
    if (!isStillGenerating()) {
      stopSynthesisTimer();
      return;
    }
    synthesisSeconds++;
    updateSynthesisHud(container, onCancel, kind);
  }, 1000);
}

export function stopSynthesisTimer() {
  if (synthesisTimer) {
    clearInterval(synthesisTimer);
    synthesisTimer = null;
  }
}

function updateSynthesisHud(container, onCancel, kind) {
  const cfg = SYNTHESIS_KINDS[kind] || SYNTHESIS_KINDS.image;
  const hud = container?.querySelector('#nm-synthesis-hud');
  if (!hud) return;

  const titleEl = hud.querySelector('.nm-synthesis-title');
  const subEl = hud.querySelector('.nm-synthesis-sub');
  const elapsedEl = hud.querySelector('.nm-synthesis-elapsed');
  const warnEl = hud.querySelector('.nm-synthesis-warning-wrap');
  const step2El = hud.querySelector('.nm-synthesis-step-pill[data-step="2"]');
  const step3El = hud.querySelector('.nm-synthesis-step-pill[data-step="3"]');

  const phase = synthesisSeconds < cfg.t2 ? 0 : synthesisSeconds < cfg.t3 ? 1 : 2;
  if (titleEl) titleEl.textContent = cfg.phases[phase][0];
  if (subEl) subEl.textContent = cfg.phases[phase][1];
  step2El?.classList.toggle('active', phase >= 1);
  step3El?.classList.toggle('active', phase >= 2);

  if (synthesisSeconds >= cfg.warnAt && warnEl && !warnEl.innerHTML) {
    warnEl.innerHTML = `
      <div class="nm-synthesis-warning">
        <span>${icon('alert-triangle', 13)} Taking longer than usual. Still working on it.</span>
        <button type="button" class="nm-synthesis-cancel-btn" id="btn-cancel-synthesis">Cancel &amp; try again</button>
      </div>`;
    warnEl.querySelector('#btn-cancel-synthesis')?.addEventListener('click', () => {
      stopSynthesisTimer();
      onCancel?.();
    });
  }

  if (elapsedEl) {
    elapsedEl.textContent = `${synthesisSeconds}s elapsed`;
  }
}
