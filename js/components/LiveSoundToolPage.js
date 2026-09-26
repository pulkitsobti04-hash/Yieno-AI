/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/LiveSoundToolPage.js — Text to Speech and Sound Effects
// pages. Unlike the Image edit tools (LiveImageToolPage.js), neither of
// these has a quality-tier selector — each is backed by exactly one real
// model (see api/_lib/credits.js's textToSpeech/soundEffects comments), so
// there's nothing to pick between. Backed by /api/sound-tools server-side;
// this file has no provider-specific logic.
import { generateSpeech, generateSoundEffect, getSoundToolPricing } from '../services/novaApi.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';
import { icon } from '../services/icons.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { synthesisHudHTML, startSynthesisTimer, stopSynthesisTimer } from '../services/synthesisHud.js';
import { SPEECH_TEMPLATES, SOUND_EFFECT_TEMPLATES } from '../data/soundTemplates.js';
import { previewButtonHTML, bindPreviewButtons, stopPreview } from '../services/audioPreview.js';

// Pre-generated once per voice (static files, zero API cost per play) — see
// voice-previews/. Filenames are the lowercased voice name.
const voicePreviewSrc = (voice) => `/voice-previews/${voice.toLowerCase()}.mp3`;

const TTS_CHAR_CAP = 500;
const SFX_DURATION_CAP = 10;

// Confirmed preset voices on ElevenLabs Eleven v3's fal.ai OpenAPI spec —
// same list as api/sound-tools.js's TTS_VOICES (server re-validates
// regardless, this is just what's offered in the picker).
const TTS_VOICES = [
  'Rachel', 'Aria', 'Roger', 'Sarah', 'Laura', 'Charlie', 'George', 'Callum',
  'River', 'Liam', 'Charlotte', 'Alice', 'Matilda', 'Will', 'Jessica', 'Eric',
  'Chris', 'Brian', 'Daniel', 'Lily', 'Bill',
];

// Config strings below get interpolated straight into HTML attributes (see
// `placeholder="${config.placeholder}"`) — a literal " in one of them (as
// soundEffects' originally had) truncates the attribute value at that
// character instead of erroring, which is a silent, easy-to-miss render bug
// (confirmed live: the placeholder rendered cut off mid-sentence). Escaped
// here rather than trusted as pre-safe.
function escapeAttr(str) {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

const TOOL_CONFIGS = {
  textToSpeech: {
    title: 'Text to Speech',
    tagline: 'Turn text into natural, spoken audio.',
    placeholder: 'Type or paste what you want spoken…',
    templates: SPEECH_TEMPLATES,
    cap: TTS_CHAR_CAP,
    capLabel: `${TTS_CHAR_CAP} characters`,
  },
  soundEffects: {
    title: 'Sound Effects',
    tagline: 'Generate a short effect or foley clip from a prompt.',
    placeholder: 'Describe the sound effect you want (e.g. "Cinematic whoosh transition")…',
    templates: SOUND_EFFECT_TEMPLATES,
    cap: 300,
    capLabel: `up to ${SFX_DURATION_CAP}s clip`,
  },
};

export function mountLiveSoundToolPage(container, tool) {
  const config = TOOL_CONFIGS[tool.id] || {
    title: tool.title,
    tagline: tool.desc,
    placeholder: 'Describe what you want…',
    templates: [],
    cap: 500,
    capLabel: '',
  };
  const isSpeech = tool.id === 'textToSpeech';
  stopPreview(); // a clip left playing from another Sound page shouldn't follow the user here

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Sound',
    title: `${config.title}.`,
    sub: config.tagline,
    metaLine: `AI audio generation  ·  ${config.capLabel}  ·  MP3 output`,
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'sound');

  const root = container.querySelector('#mode-workspace');
  let isProcessing = false;
  let toolCost = tool.credits || 1;

  function creditButtonText() {
    return `Generate — ${toolCost} credit${toolCost > 1 ? 's' : ''}`;
  }

  root.innerHTML = `
    <div class="image-mode-wrap">
      <div class="image-mode-controls nm-panel">
        <div class="image-prompt-field">
          <div class="image-field-label-row">
            <label class="image-field-label">${isSpeech ? 'Text to speak' : 'Describe the sound effect'}</label>
            <span class="image-field-hint" id="sound-tool-cost-hint">${toolCost} credit${toolCost > 1 ? 's' : ''}</span>
          </div>
          <textarea class="prompt-textarea" id="sound-tool-input" placeholder="${escapeAttr(config.placeholder)}" maxlength="${config.cap}" rows="5"></textarea>
          ${isSpeech ? `<p class="image-field-note" id="sound-tool-char-count">0 / ${TTS_CHAR_CAP} characters</p>` : ''}
        </div>

        ${isSpeech ? `
        <div class="field-inline" style="margin-top: 14px;">
          <div class="image-field-label-row">
            <label class="image-field-label">Voice</label>
            <span class="image-field-hint">Default: Rachel</span>
          </div>
          <div class="custom-select" id="sound-voice-select">
            <button type="button" class="custom-select-trigger" aria-haspopup="listbox" aria-expanded="false">
              <span class="custom-select-value">Rachel</span>
              ${icon('chevron-down', 14)}
            </button>
            <ul class="custom-select-menu" role="listbox" hidden>
              ${TTS_VOICES.map(v => `<li class="custom-select-option custom-select-option--voice${v === 'Rachel' ? ' selected' : ''}" role="option" data-value="${v}" aria-selected="${v === 'Rachel'}"><span>${v}</span>${previewButtonHTML({ src: voicePreviewSrc(v), ariaLabel: `Preview ${v} voice` })}</li>`).join('')}
            </ul>
          </div>
          <div style="margin-top:8px" id="sound-voice-preview-selected">
            ${previewButtonHTML({ src: voicePreviewSrc('Rachel'), label: 'Hear this voice', ariaLabel: 'Hear the selected voice' })}
          </div>
        </div>` : ''}

        <!-- Starter Presets Strip -->
        <div class="live-tool-presets-section" style="margin-top: 14px;">
          <div class="live-tool-presets-label">Or try a starter template:</div>
          <div class="studio-prompt-cards-grid">
            ${config.templates.map(t => `
              <button class="studio-prompt-card" type="button" data-sound-tpl="${t.text.replace(/"/g, '&quot;')}">
                <div class="studio-prompt-card-top">
                  <span class="studio-prompt-card-badge">${icon(isSpeech ? 'mic' : 'volume-2', 12)} ${t.title}</span>
                </div>
                <p class="studio-prompt-card-text">&ldquo;${t.text}&rdquo;</p>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="image-mode-actions" style="margin-top: 16px;">
          <button class="nm-generate" id="btn-sound-tool-generate">
            <span class="nm-surge" aria-hidden="true"></span>
            ${icon('zap', 16)} ${creditButtonText()}
          </button>
          <a class="image-template-link" href="/sound" data-view="sound">← All Sound tools</a>
        </div>
      </div>

      <div class="image-results-area nm-panel" id="sound-tool-results-area">
        <div class="image-results-empty" id="sound-tool-empty-view">
          <div class="image-results-empty-icon">${icon(tool.icon || 'mic', 28)}</div>
          <p class="image-results-empty-title">Ready for ${config.title}</p>
          <p class="image-results-empty-caption">Enter your text on the left, or pick a starter template, then generate.</p>
        </div>
        <div class="live-tool-result-display" id="sound-tool-result-view" style="display:none"></div>
      </div>
    </div>`;

  const textInput = root.querySelector('#sound-tool-input');
  const generateBtn = root.querySelector('#btn-sound-tool-generate');
  const emptyView = root.querySelector('#sound-tool-empty-view');
  const resultView = root.querySelector('#sound-tool-result-view');
  const resultsArea = root.querySelector('#sound-tool-results-area');
  const charCount = root.querySelector('#sound-tool-char-count');
  let selectedVoice = 'Rachel';

  // Real credit cost loads async — button renders first with the tool's
  // known fallback cost so the UI isn't blank, then patches in the
  // confirmed real number once fetched. Never fabricated as final truth.
  getSoundToolPricing(tool.id).then((pricing) => {
    if (typeof pricing?.standard === 'number') toolCost = pricing.standard;
    const hint = root.querySelector('#sound-tool-cost-hint');
    if (hint) hint.textContent = `${toolCost} credit${toolCost > 1 ? 's' : ''}`;
    if (!isProcessing) generateBtn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)} ${creditButtonText()}`;
  }).catch((err) => {
    console.warn('Could not load real tool pricing, using fallback estimate:', err?.message || err);
  });

  if (isSpeech && charCount) {
    textInput.addEventListener('input', () => {
      charCount.textContent = `${textInput.value.length} / ${TTS_CHAR_CAP} characters`;
      charCount.style.color = textInput.value.length > TTS_CHAR_CAP ? 'var(--danger, #e5484d)' : '';
    });
  }

  root.querySelectorAll('[data-sound-tpl]').forEach(card => {
    card.addEventListener('click', () => {
      textInput.value = card.dataset.soundTpl;
      textInput.dispatchEvent(new Event('input'));
      textInput.focus();
    });
  });

  // Themed dropdown for voice selection — same pattern as ImageStudio.js's
  // custom-select (native <select> can't be styled consistently here).
  const voiceSelect = root.querySelector('#sound-voice-select');
  if (voiceSelect) {
    const trigger = voiceSelect.querySelector('.custom-select-trigger');
    const menu = voiceSelect.querySelector('.custom-select-menu');
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = !menu.hidden;
      menu.hidden = isOpen;
      trigger.setAttribute('aria-expanded', String(!isOpen));
    });
    voiceSelect.querySelectorAll('.custom-select-option').forEach(opt => {
      opt.addEventListener('click', () => {
        selectedVoice = opt.dataset.value;
        trigger.querySelector('.custom-select-value').textContent = selectedVoice;
        // Keep the "Hear this voice" button pointed at the newly picked voice.
        stopPreview();
        const selBtn = root.querySelector('#sound-voice-preview-selected [data-preview-src]');
        if (selBtn) selBtn.dataset.previewSrc = voicePreviewSrc(selectedVoice);
        voiceSelect.querySelectorAll('.custom-select-option').forEach(o => {
          o.classList.toggle('selected', o === opt);
          o.setAttribute('aria-selected', String(o === opt));
        });
        menu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('click', () => { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); });
    bindPreviewButtons(voiceSelect.parentElement);
  }

  function setButtonState(state) {
    if (state === 'generating') {
      generateBtn.disabled = true;
      generateBtn.classList.add('is-charging');
      generateBtn.innerHTML = `
        <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
        Generating…`;
      generateBtn.insertAdjacentHTML('afterbegin', '<span class="nm-surge" aria-hidden="true"></span>');
    } else {
      generateBtn.disabled = false;
      generateBtn.classList.remove('is-charging');
      generateBtn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)} ${creditButtonText()}`;
    }
  }

  function showResult(audioUrl) {
    emptyView.style.display = 'none';
    resultView.style.display = 'block';
    resultView.innerHTML = `
      <div class="sound-result-card" style="padding:4px">
        <audio controls autoplay src="${audioUrl}" style="width:100%"></audio>
        <div class="image-result-actions" style="margin-top:10px">
          <a href="${audioUrl}" download="yieno-${tool.id}-${Date.now()}.mp3" target="_blank" rel="noopener noreferrer" class="btn-icon" title="Download" aria-label="Download">${icon('download', 15)}</a>
        </div>
      </div>`;
  }

  function showError(message) {
    emptyView.style.display = 'none';
    resultView.style.display = 'block';
    resultView.innerHTML = `
      <div class="nm-error-recovery-box">
        <h4>Generation Interrupted</h4>
        <p>${message || 'Something went wrong. Your credits were not deducted.'}</p>
        <button class="nm-retry-btn" type="button" id="btn-sound-tool-retry">${icon('zap', 13)} Retry Generation</button>
      </div>`;
    resultView.querySelector('#btn-sound-tool-retry')?.addEventListener('click', triggerGenerate);
  }

  async function triggerGenerate() {
    const text = textInput.value.trim();
    if (!text || isProcessing) return;
    if (isSpeech && text.length > TTS_CHAR_CAP) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'Text too long', message: `Max ${TTS_CHAR_CAP} characters per generation — split into multiple generations.` },
      }));
      return;
    }

    isProcessing = true;
    setButtonState('generating');
    emptyView.style.display = 'none';
    resultView.style.display = 'block';
    resultView.innerHTML = synthesisHudHTML('sound');
    startSynthesisTimer(resultsArea, () => isProcessing, () => {
      isProcessing = false;
      setButtonState('idle');
    }, 'sound');

    try {
      const res = isSpeech
        ? await generateSpeech(text, selectedVoice)
        : await generateSoundEffect(text, SFX_DURATION_CAP);
      if (res?.audioUrl) {
        showResult(res.audioUrl);
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'success', title: 'Audio ready!', message: `${res.credits_deducted ?? toolCost} credit(s) used` },
        }));
      } else {
        throw new Error('Generation failed. Credits were refunded.');
      }
    } catch (err) {
      if (err?.needsAuth) {
        document.dispatchEvent(new CustomEvent('auth:open'));
        emptyView.style.display = 'block';
        resultView.style.display = 'none';
      } else if (err?.status === 402) {
        showOutOfCreditsModal();
        emptyView.style.display = 'block';
        resultView.style.display = 'none';
      } else {
        const message = err?.error || err?.message || 'Generation failed. Please try again.';
        document.dispatchEvent(new CustomEvent('toast:show', {
          detail: { type: 'error', title: 'Generation failed', message },
        }));
        showError(message);
      }
    } finally {
      isProcessing = false;
      stopSynthesisTimer();
      setButtonState('idle');
      refreshCredits();
    }
  }

  generateBtn.addEventListener('click', triggerGenerate);
  textInput.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      triggerGenerate();
    }
  });
}
