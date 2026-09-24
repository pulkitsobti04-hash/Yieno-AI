/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/services/audioPreview.js — "listen to a sample" buttons for places where
// a user has to pick between options they can't judge from a name alone (TTS
// voices, Create Music quality tiers). Every clip is a pre-generated static
// file (voice-previews/, sound-previews/) — playing one never calls a paid
// API, so browsing previews costs nothing per play.
//
// One shared <audio> element: starting a preview stops whichever one was
// already playing, so clips never overlap and there's one source of truth for
// which button shows its "playing" state.
import { icon } from './icons.js';

let audio = null;
let activeBtn = null;

function paint(btn, playing) {
  const label = btn.dataset.label ? `<span>${btn.dataset.label}</span>` : '';
  btn.classList.toggle('is-playing', playing);
  btn.setAttribute('aria-pressed', String(playing));
  btn.innerHTML = `${icon(playing ? 'pause' : 'play', 11)}${label}`;
}

export function stopPreview() {
  if (audio) audio.pause();
  if (activeBtn) paint(activeBtn, false);
  activeBtn = null;
}

function togglePreview(btn) {
  const src = btn.dataset.previewSrc;
  if (!src) return;
  if (activeBtn === btn) { stopPreview(); return; }
  stopPreview();
  if (!audio) audio = new Audio();
  audio.src = src;
  audio.onended = () => { if (activeBtn === btn) stopPreview(); };
  audio.onerror = () => { if (activeBtn === btn) stopPreview(); };
  activeBtn = btn;
  paint(btn, true);
  audio.play().catch(() => { if (activeBtn === btn) stopPreview(); });
}

/** Markup for one preview button; wire it up with bindPreviewButtons(). */
export function previewButtonHTML({ src, label = 'Preview', ariaLabel }) {
  return `<button type="button" class="sound-preview-btn" data-preview-src="${src}" data-label="${label}" aria-pressed="false" aria-label="${ariaLabel || label}">${icon('play', 11)}<span>${label}</span></button>`;
}

/**
 * Wires every [data-preview-src] button under `root`. Clicks are stopped from
 * bubbling so a preview button inside a dropdown option neither selects that
 * option nor closes the menu.
 */
export function bindPreviewButtons(root) {
  root.querySelectorAll('[data-preview-src]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePreview(btn);
    });
  });
}
