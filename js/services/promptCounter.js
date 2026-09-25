/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/services/promptCounter.js — the prompt length limit and live "1847 / 4000"
// counter for Create Image and the image tool pages. The server accepts a
// little more (api/_lib/moderate.js IMAGE_PROMPT_MAX_SERVER = 4500) so the
// style / aspect text the client appends after typing can never push an
// allowed prompt over the server limit.

export const IMAGE_PROMPT_MAX = 4000;

/** Counter markup: a right-aligned "0 / 4000" under the textarea. */
export function promptCounterHTML(id) {
  return `<div class="studio-count-row"><span class="studio-count" id="${id}" aria-live="polite">0 / ${IMAGE_PROMPT_MAX}</span></div>`;
}

/**
 * Keeps the counter in step with the textarea. Returns `sync()` — call it after
 * any programmatic change to the textarea's value (typing is handled here).
 * @param {HTMLTextAreaElement} textarea
 * @param {HTMLElement} counter
 */
export function bindPromptCounter(textarea, counter) {
  const sync = () => {
    if (!textarea || !counter) return;
    const n = textarea.value.length;
    counter.textContent = `${n.toLocaleString('en-US')} / ${IMAGE_PROMPT_MAX.toLocaleString('en-US')}`;
    counter.classList.toggle('is-near', n >= IMAGE_PROMPT_MAX * 0.9 && n < IMAGE_PROMPT_MAX);
    counter.classList.toggle('is-full', n >= IMAGE_PROMPT_MAX);
  };
  textarea?.addEventListener('input', sync);
  sync();
  return sync;
}

/** True when appending `extra` to the current text would exceed the limit. */
export function wouldExceedPromptLimit(current, extra) {
  return (current + extra).length > IMAGE_PROMPT_MAX;
}
