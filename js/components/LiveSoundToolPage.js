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

const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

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
    title: config.title,
    sub: config.tagline,
    metaLine: `AI audio generation  ·  ${config.capLabel}  ·  MP3 output`,
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'sound');

  const root = container.querySelector('#mode-workspace');
  let isProcessing = false;
  let toolCost = tool.credits || 1;
  let selectedVoice = 'Rachel';

  // Text to Speech is priced per character (stars per 1,000 characters, rounded up, minimum 1 — the same
  // rule the server charges by, see ttsStars() in api/_lib/falCosts.js). Every other tool has one price.
  let perThousandChars = 5; // replaced by the server's rate as soon as it loads
  const liveCost = () => {
    if (tool.id !== 'textToSpeech') return toolCost;
    const el = root?.querySelector('#sound-tool-input');
    const len = el ? el.value.trim().length : 0;
    return Math.max(1, Math.ceil((len * perThousandChars) / 1000 - 1e-9));
  };
  function creditButtonText() {
    const cost = liveCost();
    return `Generate — ${cost} star${cost > 1 ? 's' : ''}`;
  }
  const refreshCost = () => {
    const cost = liveCost();
    const hint = root.querySelector('#sound-tool-cost-hint');
    if (hint) hint.textContent = `${cost} star${cost > 1 ? 's' : ''}`;
    if (!isProcessing) generateBtn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)} ${creditButtonText()}`;
  };

  root.innerHTML = `
    <div class="image-mode-wrap">
      <div class="image-mode-controls nm-panel" style="border-radius:20px;background:#131119;border:1px solid rgba(255,255,255,0.08)">
        <!-- Studio Tabs -->
        <div class="hg-video-header-nav" style="margin-bottom:14px">
          <div class="hg-tab-item active">Text to Speech</div>
          <div class="hg-tab-item" data-audio-tab="voice-change">Voice Change</div>
          <div class="hg-tab-item" data-audio-tab="translate">Translate</div>
        </div>

        <!-- Optional Audio Upload -->
        <div class="oa-visual-ref-box" id="hg-sound-upload-trigger" role="button" tabindex="0" style="margin-bottom:14px">
          <div class="oa-visual-ref-left">
            <div class="oa-visual-ref-icon" style="background:var(--neon-lime-dim);color:var(--neon-lime)">${icon('mic', 16)}</div>
            <div>
              <div class="oa-visual-ref-title">Upload audio / voice <span class="oa-tool-badge-new" style="background:rgba(255,255,255,0.08);color:var(--text-muted);border:none">Optional</span></div>
              <div class="oa-visual-ref-hint">Up to 3 voices/audio clips or image</div>
            </div>
          </div>
          <div class="oa-visual-ref-count" id="hg-sound-upload-count">0 / 3</div>
          <input type="file" id="hg-sound-file-input" accept="audio/*" multiple style="display:none" />
        </div>

        <div class="image-prompt-field">
          <div class="image-field-label-row">
            <label class="image-field-label">${isSpeech ? 'Script to speak' : 'Describe the sound effect'}</label>
            <span class="image-field-hint" id="sound-tool-cost-hint">${liveCost()} star${liveCost() > 1 ? 's' : ''}</span>
          </div>
          <textarea class="prompt-textarea" id="sound-tool-input" placeholder="${isSpeech ? 'Write exactly what the voice will read out loud. Type @ to reference attachments…' : escapeAttr(config.placeholder)}" maxlength="${config.cap}" rows="4"></textarea>
          ${isSpeech ? `<p class="image-field-note" id="sound-tool-char-count">0 / ${TTS_CHAR_CAP} characters</p>` : ''}
        </div>

        ${isSpeech ? `
        <!-- Neural Model Card -->
        <div class="oa-model-card" style="margin-top:14px">
          <div class="oa-model-left">
            <div class="oa-model-avatar" style="background:linear-gradient(135deg, #F2C879, #8B6C93);color:#1A1405">${icon('music', 14)}</div>
            <div>
              <div class="oa-model-name">Natural speech</div>
              <div class="oa-model-badge">Real-time Latent Synthesis</div>
            </div>
          </div>
          <span style="font-size:11.5px;color:#F6E7C8;background:rgba(242,200,121,0.15);border:1px solid rgba(242,200,121,0.3);padding:2px 8px;border-radius:6px;font-weight:700">Studio HD</span>
        </div>

        <!-- Voice Details Tone & Pacing Input -->
        <div class="image-prompt-field" style="margin-top:14px">
          <div class="image-field-label-row">
            <label class="image-field-label">Voice Tone &amp; Details</label>
            <span class="image-field-hint">Pacing &amp; Accent</span>
          </div>
          <input type="text" class="prompt-textarea" id="sound-tone-input" style="height:38px;padding:8px 12px;min-height:unset" placeholder="e.g. Young female voice, warm, conversational documentary style" />
        </div>` : ''}

        <!-- Generate Button -->
        <div class="studio-command" style="margin-top:18px">
          <button class="nm-generate nm-generate--lime btn-neon-lime" id="btn-sound-tool-generate" style="width:100%;height:48px;font-size:15px">
            <span class="nm-surge" aria-hidden="true"></span>
            ${icon('zap', 16)} ${creditButtonText()}
          </button>
        </div>
      </div>

      <!-- Right Side: Yieno Voice Galaxy & Sliders or Result View -->
      <div class="image-results-area nm-panel" id="sound-tool-results-area" style="border-radius:20px;background:#131119;border:1px solid rgba(255,255,255,0.08);padding:24px">
        <div class="image-results-empty" id="sound-tool-empty-view">
          <div class="hg-audio-head-banner">
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px">
              <span class="oa-tool-badge-new" style="background:rgba(242,200,121,0.18);color:#F6E7C8;border-color:rgba(242,200,121,0.35)">TEXT TO SPEECH</span>
              <span style="font-size:12px;color:var(--text-muted)">Neural Voice Synthesis</span>
            </div>
            <h2 class="hg-audio-head-title">TURN TEXT INTO SPEECH</h2>
            <p class="hg-audio-head-sub">Lifelike speech from any script — ready for your videos, reels and commercials.</p>
          </div>

          <div class="hg-audio-split">
            <!-- Voice Galaxy Card -->
            <div class="hg-audio-card">
              <h3 class="hg-audio-card-title">Pick or clone a voice</h3>
              <p class="hg-audio-card-sub">Choose a verified preset or hear their voice timbre live:</p>
              <div class="hg-voice-galaxy">
                ${['Rachel', 'Aria', 'Charlie', 'George', 'Alice', 'Will', 'Charlotte', 'Liam', 'Sarah'].map((v) => `
                  <div class="hg-voice-bubble${v === selectedVoice ? ' active' : ''}" data-voice-bubble="${v}" role="button" tabindex="0">
                    <div class="hg-voice-avatar">${v[0]}</div>
                    <span class="hg-voice-name">${v}</span>
                    ${previewButtonHTML({ src: voicePreviewSrc(v), ariaLabel: `Preview ${v}` })}
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- Modulation Sliders Card -->
            <div class="hg-audio-card">
              <h3 class="hg-audio-card-title">Write, describe &amp; modulate</h3>
              <p class="hg-audio-card-sub">Fine-tune vocal parameters before synthesizing audio:</p>
              <div class="hg-audio-slider-group">
                <div class="hg-audio-slider-row">
                  <span class="hg-audio-slider-label">Speed</span>
                  <input type="range" class="hg-slider" min="0.5" max="2.0" step="0.1" value="1.0" id="slider-speed" />
                  <span class="hg-audio-slider-val" id="val-speed">1.0x</span>
                </div>
                <div class="hg-audio-slider-row">
                  <span class="hg-audio-slider-label">Pitch</span>
                  <input type="range" class="hg-slider" min="0.5" max="2.0" step="0.1" value="1.0" id="slider-pitch" />
                  <span class="hg-audio-slider-val" id="val-pitch">1.0</span>
                </div>
                <div class="hg-audio-slider-row">
                  <span class="hg-audio-slider-label">Volume</span>
                  <input type="range" class="hg-slider" min="0.5" max="2.0" step="0.1" value="1.0" id="slider-volume" />
                  <span class="hg-audio-slider-val" id="val-volume">1.0</span>
                </div>
              </div>
              <div style="margin-top:16px;border-top:1px solid rgba(255,255,255,0.06);padding-top:12px;display:flex;align-items:center;justify-content:space-between">
                <div>
                  <span style="font-size:12px;color:var(--text-muted)">Selected Preset:</span>
                  <span style="font-size:13px;font-weight:700;color:var(--neon-lime);margin-left:6px" id="hg-active-voice-name">${selectedVoice}</span>
                </div>
                <span class="oa-tool-badge-new" style="background:rgba(242,200,121,0.15);color:#F6E7C8;border-color:rgba(242,200,121,0.35)">Voice</span>
              </div>
            </div>
          </div>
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

  // Sliders
  const speedSlider = root.querySelector('#slider-speed');
  const speedVal = root.querySelector('#val-speed');
  speedSlider?.addEventListener('input', () => { if (speedVal) speedVal.textContent = `${speedSlider.value}x`; });

  const pitchSlider = root.querySelector('#slider-pitch');
  const pitchVal = root.querySelector('#val-pitch');
  pitchSlider?.addEventListener('input', () => { if (pitchVal) pitchVal.textContent = `${pitchSlider.value}`; });

  const volSlider = root.querySelector('#slider-volume');
  const volVal = root.querySelector('#val-volume');
  volSlider?.addEventListener('input', () => { if (volVal) volVal.textContent = `${volSlider.value}`; });

  // Audio Upload
  const audioTrigger = root.querySelector('#hg-sound-upload-trigger');
  const audioInput = root.querySelector('#hg-sound-file-input');
  audioTrigger?.addEventListener('click', () => audioInput?.click());
  audioInput?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const countEl = root.querySelector('#hg-sound-upload-count');
    if (countEl) countEl.textContent = `${files.length} / 3`;
    document.dispatchEvent(new CustomEvent('toast:show', {
      detail: { type: 'success', title: 'Audio Reference Attached', message: `${files.length} file(s) added` }
    }));
  });

  // Voice Galaxy Bubble Selection
  root.querySelectorAll('[data-voice-bubble]').forEach(bubble => {
    bubble.addEventListener('click', (e) => {
      if (e.target.closest('[data-preview-src]')) return;
      selectedVoice = bubble.dataset.voiceBubble;
      root.querySelectorAll('[data-voice-bubble]').forEach(b => b.classList.toggle('active', b === bubble));
      const activeName = root.querySelector('#hg-active-voice-name');
      if (activeName) activeName.textContent = selectedVoice;
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Voice Selected', message: `${selectedVoice} voice activated` }
      }));
    });
  });

  // Real credit cost loads async — button renders first with the tool's
  // known fallback cost so the UI isn't blank, then patches in the
  // confirmed real number once fetched. Never fabricated as final truth.
  getSoundToolPricing(tool.id).then((pricing) => {
    if (typeof pricing?.standard === 'number') toolCost = pricing.standard;
    if (typeof pricing?.perThousandChars === 'number') perThousandChars = pricing.perThousandChars;
    refreshCost();
  }).catch((err) => {
    console.warn('Could not load real tool pricing, using fallback estimate:', err?.message || err);
  });

  if (isSpeech && charCount) {
    textInput.addEventListener('input', () => {
      charCount.textContent = `${textInput.value.length} / ${TTS_CHAR_CAP} characters`;
      charCount.style.color = textInput.value.length > TTS_CHAR_CAP ? 'var(--danger, #e5484d)' : '';
      refreshCost();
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
        <p>${escHtml(message || 'Something went wrong. Your stars were not deducted.')}</p>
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
          detail: { type: 'success', title: 'Audio ready!', message: `${res.credits_deducted ?? toolCost} star(s) used` },
        }));
      } else {
        throw new Error('Generation failed. Stars were refunded.');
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
