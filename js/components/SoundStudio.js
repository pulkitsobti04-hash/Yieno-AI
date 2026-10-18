/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// js/components/SoundStudio.js — the /sound/create page (Create Music
// studio): composer (fields depend on the selected tier — see below) +
// result area with an <audio> player. Backed by /api/sound server-side —
// this file has no provider-specific logic, and the real model names never
// appear anywhere here, only the "Standard" / "Premium Quality" tier labels
// (deliberately different from Image's current tier selector, which does
// show real brand names — Sound's brief explicitly asked for labels only).
//
// Reuses the same layout classes as ImageStudio.js (image-mode-wrap,
// field-inline, aspect-chip, nm-generate, ...) on purpose — those are
// generic two-column composer/result-panel layout classes, not literally
// image-specific styling, and reusing them keeps Sound visually consistent
// with Image/Video without a new stylesheet.
import { animate } from '../motion.js';
import { submitMusic, pollMusic, getSoundQualityPricing } from '../services/novaApi.js';
import { refreshCredits } from './HeaderPanel.js';
import { showOutOfCreditsModal } from '../services/creditsModal.js';
import { icon } from '../services/icons.js';
import { synthesisStepperHTML } from '../services/synthesisHud.js';
import { MUSIC_TEMPLATES_STANDARD, MUSIC_TEMPLATES_PREMIUM } from '../data/soundTemplates.js';
import { buildToolPageShell, bindToolPageBack } from './ToolPageShell.js';

// Escapes text for HTML text AND attribute positions. Prompts, file names and error text can contain
// anything the user (or a model) typed, so they never go into innerHTML raw.
const escHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// `id` must match a key in api/sound.js's QUALITY_TIERS. `fallbackCost` is
// only shown until the real, server-configured price loads (see
// getSoundQualityPricing() below) — musicTierCost() always prefers the
// fetched real number once available. No real model name shown, per the
// Sound section's brief.
const QUALITY_TIERS = [
  { id: 'standard', label: 'Standard', fallbackCost: 2 },
  { id: 'premium',  label: 'Premium Quality', fallbackCost: 30 },
];

let pageEl          = null;
let musicQuality    = 'standard';
let musicPricing    = null; // real server-fetched { standard, premium } once loaded
let musicLyrics     = '';
let musicStyle      = '';
let musicPrompt     = '';
let musicInstrumental = false;
let musicGenerating = false;
let musicResults    = []; // [{ url, label }]
let musicError      = null; // { message, noRetry? } shown in place of the results
let musicJob        = null; // the job currently being watched: { generationId, quality, label, credits, startedAt }
let watchToken      = 0;    // bumped to cancel a running watchJob() (stop watching / new job / leaving the page)
let hudTimer        = null;
let hudStage        = 'queued';

// A Create Music job runs on the server for 15s–2min, so the browser only
// watches it. Remembering the job id lets a refresh or a return visit pick the
// track back up instead of losing it (see resumeSavedJob()).
const JOB_KEY = 'yieno:sound:music-job';
function saveJob(job) { try { localStorage.setItem(JOB_KEY, JSON.stringify(job)); } catch {} }
function clearJob() { try { localStorage.removeItem(JOB_KEY); } catch {} }
function loadJob() {
  try {
    const job = JSON.parse(localStorage.getItem(JOB_KEY) || 'null');
    return job && typeof job.generationId === 'string' ? job : null;
  } catch { return null; }
}

function musicTierCost(tierId) {
  const real = musicPricing?.[tierId];
  if (typeof real === 'number') return real;
  return QUALITY_TIERS.find(t => t.id === tierId)?.fallbackCost ?? 2;
}

function musicCostLabel() {
  const cost = musicTierCost(musicQuality);
  return ` Generate — ${cost} star${cost > 1 ? 's' : ''}`;
}

function musicCostHint() {
  const cost = musicTierCost(musicQuality);
  return `${cost} star${cost > 1 ? 's' : ''}`;
}

function buildFieldsForTier() {
  if (musicQuality === 'standard') {
    return `
      <div class="image-prompt-field">
        <div class="image-field-label-row">
          <label class="image-field-label">Lyrics</label>
          <span class="image-field-hint">Section tags supported, e.g. [verse] [chorus]</span>
        </div>
        <textarea class="prompt-textarea" id="sound-lyrics-input" placeholder="[verse]&#10;Write your lyrics here…&#10;[chorus]&#10;Something to sing along to" maxlength="600">${musicLyrics}</textarea>
      </div>
      <div class="image-prompt-field" style="margin-top:14px">
        <div class="image-field-label-row">
          <label class="image-field-label">Style / Genre</label>
          <span class="image-field-hint" id="sound-cost-hint">${musicCostHint()}</span>
        </div>
        <textarea class="prompt-textarea" id="sound-style-input" placeholder="Describe the sound — genre, mood, tempo… (e.g. &quot;Upbeat pop, bright synths, 120 BPM&quot;)" maxlength="3000" style="min-height:64px">${musicStyle}</textarea>
      </div>`;
  }
  return `
    <div class="image-prompt-field">
      <div class="image-field-label-row">
        <label class="image-field-label">Describe your song</label>
        <span class="image-field-hint" id="sound-cost-hint">${musicCostHint()}</span>
      </div>
      <textarea class="prompt-textarea" id="sound-prompt-input" placeholder="Describe the music you want — genre, mood, instrumentation, tempo…" maxlength="2000">${musicPrompt}</textarea>
    </div>
    <label class="sound-instrumental-toggle" style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:13px;color:var(--muted)">
      <input type="checkbox" id="sound-instrumental-toggle" ${musicInstrumental ? 'checked' : ''}>
      Instrumental only (no vocals)
    </label>`;
}

function buildMusicMode() {
  const templates = musicQuality === 'standard' ? MUSIC_TEMPLATES_STANDARD : MUSIC_TEMPLATES_PREMIUM;
  return `
    <div class="image-mode-wrap">
      <div class="image-mode-controls nm-panel">
        <div class="field-inline">
          <div class="image-field-label-row">
            <label class="image-field-label">Quality</label>
            <span class="image-field-hint">Pick a tier before generating</span>
          </div>
          <div class="aspect-picker-grid" id="sound-quality-picker" role="radiogroup" aria-label="Quality tier">
            ${QUALITY_TIERS.map(t => `
              <button class="aspect-chip${t.id === musicQuality ? ' active' : ''}" data-quality="${t.id}" type="button" role="radio" aria-checked="${t.id === musicQuality}">
                <span class="aspect-chip-ratio">${t.label}</span>
                <span class="aspect-chip-sub" data-quality-cost="${t.id}">${musicTierCost(t.id)} star${musicTierCost(t.id) > 1 ? 's' : ''}</span>
              </button>`).join('')}
          </div>
        </div>

        <div class="image-mode-divider"></div>

        <div id="sound-fields">${buildFieldsForTier()}</div>

        <div class="image-mode-divider"></div>

        <div class="image-mode-actions">
          <button class="nm-generate" id="btn-music-generate">
            <span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)}${musicCostLabel()}
          </button>
        </div>
      </div>

      <div class="image-results-area nm-panel" id="music-results-area"></div>
    </div>

    <div class="studio-inspiration-section">
      <div class="studio-inspiration-header">
        <div>
          <span class="studio-inspiration-eyebrow">CREATIVE INSPIRATION</span>
          <h2 class="studio-inspiration-title">Starter Templates</h2>
        </div>
      </div>
      <div class="studio-prompt-cards-grid" id="sound-template-grid">
        ${templates.map(t => `
          <button class="studio-prompt-card" type="button" data-music-tpl="${t.id}">
            <div class="studio-prompt-card-top">
              <span class="studio-prompt-card-badge">${icon('music', 12)} Music</span>
            </div>
            <p class="studio-prompt-card-text">&ldquo;${t.title}&rdquo;</p>
          </button>
        `).join('')}
      </div>
    </div>`;
}

function setMusicButtonState(state) {
  const btn = pageEl?.querySelector('#btn-music-generate');
  if (!btn) return;
  if (state === 'generating') {
    btn.disabled = true;
    btn.classList.add('is-charging');
    btn.innerHTML = `
      <svg class="spin-anim" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
      Generating…`;
    btn.insertAdjacentHTML('afterbegin', '<span class="nm-surge" aria-hidden="true"></span>');
  } else {
    btn.disabled = false;
    btn.classList.remove('is-charging');
    btn.innerHTML = `<span class="nm-surge" aria-hidden="true"></span>${icon('zap', 16)}${musicCostLabel()}`;
  }
}

// Loading screen for a music job. Same look as the shared synthesis HUD (see
// js/services/synthesisHud.js) but driven by this page's real poll stage —
// queued / composing — instead of a timer, since a song takes 15s–2min.
function musicHudHTML() {
  const eta = musicJob?.quality === 'premium'
    ? 'Usually about 15–30 seconds.'
    : 'Usually 1–2 minutes — you can keep this page open.';
  return `
    <div class="nm-synthesis-hud" id="nm-synthesis-hud">
      <div class="nm-synthesis-scanline" aria-hidden="true"></div>
      <div class="nm-synthesis-radar" aria-hidden="true"></div>
      <h3 class="nm-synthesis-title" id="music-hud-title">Sending your brief…</h3>
      <p class="nm-synthesis-sub" id="music-hud-sub">${eta}</p>
      <span class="nm-synthesis-elapsed" id="music-hud-elapsed">0s elapsed</span>
      ${synthesisStepperHTML('music')}
      <div class="nm-synthesis-warning-wrap" id="music-hud-warn"></div>
    </div>`;
}

function updateMusicHud() {
  const hud = pageEl?.querySelector('#nm-synthesis-hud');
  if (!hud) return;
  const startedAt = musicJob?.startedAt || Date.now();
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const title = pageEl.querySelector('#music-hud-title');
  const elapsed = pageEl.querySelector('#music-hud-elapsed');
  if (title && musicJob?.generationId) {
    title.textContent = hudStage === 'queued' ? 'Waiting in line…' : 'Composing your track…';
  }
  if (elapsed) elapsed.textContent = `${seconds}s elapsed`;
  // Step 2 lights when the provider reports the job is running; step 3 late in
  // the expected window (Premium ~15–30s, Standard 1–2 min).
  const composing = !!musicJob?.generationId && hudStage !== 'queued';
  const finishing = composing && seconds >= (musicJob?.quality === 'premium' ? 20 : 75);
  pageEl.querySelector('.nm-synthesis-step-pill[data-step="2"]')?.classList.toggle('active', composing);
  pageEl.querySelector('.nm-synthesis-step-pill[data-step="3"]')?.classList.toggle('active', finishing);

  const warn = pageEl.querySelector('#music-hud-warn');
  if (warn && !warn.innerHTML && seconds >= 25) {
    warn.innerHTML = `
      <div class="nm-synthesis-warning">
        <span>Music takes a little while. If it fails, your stars are refunded automatically.</span>
        <button type="button" class="nm-synthesis-cancel-btn" id="btn-music-stop-watching">Stop watching</button>
      </div>`;
    warn.querySelector('#btn-music-stop-watching')?.addEventListener('click', stopWatching);
  }
}

function startHudTimer() {
  stopHudTimer();
  hudStage = 'queued';
  hudTimer = setInterval(updateMusicHud, 1000);
}
function stopHudTimer() {
  if (hudTimer) { clearInterval(hudTimer); hudTimer = null; }
}

// "Stop watching" only stops THIS page polling — the job keeps running on the
// server (it can't be cancelled from here), so say so, keep the job id saved,
// and let the user pick the track up later.
function stopWatching() {
  watchToken++;
  stopHudTimer();
  musicGenerating = false;
  setMusicButtonState('idle');
  renderMusicResults();
  document.dispatchEvent(new CustomEvent('toast:show', {
    detail: { type: 'info', title: 'Still generating', message: 'Your track keeps generating in the background. Reopen this page to pick it up — if it fails, your stars are refunded automatically.' },
  }));
}

function renderMusicResults() {
  const area = pageEl?.querySelector('#music-results-area');
  if (!area) return;

  if (musicGenerating) {
    area.innerHTML = musicHudHTML();
    updateMusicHud();
    return;
  }

  if (musicError) {
    area.innerHTML = `
      <div class="nm-error-recovery-box">
        <h4>${musicError.noRetry ? 'Still Generating' : 'Generation Failed'}</h4>
        <p>${escHtml(musicError.message)}</p>
        ${musicError.noRetry ? '' : `
        <button class="nm-retry-btn" type="button" id="btn-music-retry">
          ${icon('zap', 13)} Try Again
        </button>`}
      </div>`;
    area.querySelector('#btn-music-retry')?.addEventListener('click', triggerMusicGenerate);
    return;
  }

  if (!musicResults.length) {
    area.innerHTML = `
      <div class="nm-empty-dashboard-wrap">
        <h3 class="nm-empty-dashboard-title">No tracks yet</h3>
        <p class="nm-empty-dashboard-sub">Fill in the fields on the left, or click a starter template below, then generate.</p>
      </div>`;
    return;
  }

  area.innerHTML = musicResults.map((r, i) => `
    <div class="sound-result-card nm-panel" style="padding:14px;margin-bottom:12px">
      <audio controls src="${r.url}" style="width:100%"></audio>
      <div class="image-result-actions" style="margin-top:10px">
        <a href="${r.url}" download="yieno-music-${Date.now()}-${i}.mp3" target="_blank" rel="noopener noreferrer" class="btn-icon" title="Download" aria-label="Download">${icon('download', 15)}</a>
      </div>
      <p class="image-result-prompt">${r.label}</p>
    </div>`).join('');
}

/**
 * Watches one submitted job until it finishes. Shared by a fresh generate and
 * by resuming a saved job after a refresh/return visit (`resumed: true`, which
 * stays quiet when it can't help — never pops a sign-in modal on page load).
 */
async function watchJob(job, { resumed = false } = {}) {
  const token = ++watchToken;
  musicJob = job;
  musicError = null;
  musicGenerating = true;
  setMusicButtonState('generating');
  startHudTimer();
  renderMusicResults();

  try {
    const res = await pollMusic(job.generationId, {
      onStage: (stage) => { if (token === watchToken) { hudStage = stage; updateMusicHud(); } },
      shouldContinue: () => token === watchToken,
    });
    if (token !== watchToken) return; // stopped watching, or superseded by a newer job
    if (res?.audioUrl) {
      clearJob();
      musicResults = [{ url: res.audioUrl, label: job.label }, ...musicResults].slice(0, 12);
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'success', title: 'Track ready!', message: `${job.credits ?? musicTierCost(job.quality)} star(s) used` },
      }));
    }
  } catch (err) {
    if (token !== watchToken) return;
    if (err?.jobFailed) {
      clearJob(); // server already refunded
      musicError = { message: err.error };
      document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'error', title: 'Generation failed', message: err.error } }));
    } else if (err?.timedOut) {
      musicError = { message: err.error, noRetry: true }; // job id stays saved so a return visit resumes it
    } else if (err?.needsAuth) {
      if (!resumed) document.dispatchEvent(new CustomEvent('auth:open')); // keep the saved job; they may sign in
    } else if (err?.status === 404) {
      clearJob(); // not this account's job (or gone) — nothing to resume
    } else if (!resumed) {
      musicError = { message: err?.error || err?.message || "We couldn't check on your track. It may still be generating — reopen this page in a moment.", noRetry: true };
    }
  } finally {
    if (token === watchToken) {
      musicGenerating = false;
      stopHudTimer();
      setMusicButtonState('idle');
      renderMusicResults();
      refreshCredits();
    }
  }
}

// Picks a track back up after a refresh or return visit. The server decides
// what happened while the user was away: finished (shown now), failed (already
// refunded), or still going.
function resumeSavedJob() {
  const saved = loadJob();
  if (saved && !musicGenerating) watchJob(saved, { resumed: true });
}

async function triggerMusicGenerate() {
  if (musicGenerating) return;

  let genArgs;
  if (musicQuality === 'standard') {
    const lyrics = pageEl?.querySelector('#sound-lyrics-input')?.value?.trim() || '';
    const style = pageEl?.querySelector('#sound-style-input')?.value?.trim() || '';
    if (lyrics.length < 10 || style.length < 10) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'More detail needed', message: 'Lyrics and Style must each be at least 10 characters.' },
      }));
      return;
    }
    musicLyrics = lyrics;
    musicStyle = style;
    genArgs = { quality: 'standard', lyrics, style };
  } else {
    const prompt = pageEl?.querySelector('#sound-prompt-input')?.value?.trim() || '';
    if (prompt.length < 10) {
      document.dispatchEvent(new CustomEvent('toast:show', {
        detail: { type: 'error', title: 'More detail needed', message: 'Describe your song in at least 10 characters.' },
      }));
      return;
    }
    musicPrompt = prompt;
    musicInstrumental = !!pageEl?.querySelector('#sound-instrumental-toggle')?.checked;
    genArgs = { quality: 'premium', prompt, instrumental: musicInstrumental };
  }

  const token = ++watchToken;
  const label = genArgs.quality === 'standard' ? musicLyrics.split('\n')[0] : musicPrompt;
  musicJob = { quality: genArgs.quality, label, startedAt: Date.now() }; // no generationId yet — HUD says "Sending your brief…"
  musicError = null;
  musicGenerating = true;
  setMusicButtonState('generating');
  startHudTimer();
  renderMusicResults();

  let sub;
  try {
    sub = await submitMusic(genArgs);
  } catch (err) {
    if (token !== watchToken) return;
    stopHudTimer();
    musicGenerating = false;
    musicJob = null;
    if (err?.needsAuth) {
      document.dispatchEvent(new CustomEvent('auth:open'));
    } else if (err?.status === 402) {
      showOutOfCreditsModal();
    } else {
      const message = err?.error || err?.message || 'Something went wrong. You have not been charged.';
      musicError = { message };
      document.dispatchEvent(new CustomEvent('toast:show', { detail: { type: 'error', title: 'Generation failed', message } }));
    }
    setMusicButtonState('idle');
    renderMusicResults();
    refreshCredits();
    return;
  }

  if (token !== watchToken) return;
  const job = { generationId: sub.generationId, quality: genArgs.quality, label, credits: sub.credits_deducted, startedAt: musicJob.startedAt };
  saveJob(job);
  refreshCredits(); // credits were deducted at submit
  await watchJob(job);
}

function bindMusicModeEvents() {
  pageEl.querySelectorAll('#sound-quality-picker .aspect-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      musicQuality = btn.dataset.quality;
      pageEl.querySelectorAll('#sound-quality-picker .aspect-chip').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-checked', String(active));
      });
      const fields = pageEl.querySelector('#sound-fields');
      if (fields) fields.innerHTML = buildFieldsForTier();
      const templateGrid = pageEl.querySelector('#sound-template-grid');
      if (templateGrid) {
        const templates = musicQuality === 'standard' ? MUSIC_TEMPLATES_STANDARD : MUSIC_TEMPLATES_PREMIUM;
        templateGrid.innerHTML = templates.map(t => `
          <button class="studio-prompt-card" type="button" data-music-tpl="${t.id}">
            <div class="studio-prompt-card-top"><span class="studio-prompt-card-badge">${icon('music', 12)} Music</span></div>
            <p class="studio-prompt-card-text">&ldquo;${t.title}&rdquo;</p>
          </button>`).join('');
        bindTemplateCards();
      }
      setMusicButtonState('idle');
    });
  });

  pageEl.querySelector('#btn-music-generate')?.addEventListener('click', triggerMusicGenerate);
  bindTemplateCards();
}

function bindTemplateCards() {
  pageEl.querySelectorAll('[data-music-tpl]').forEach(card => {
    card.addEventListener('click', () => {
      const templates = musicQuality === 'standard' ? MUSIC_TEMPLATES_STANDARD : MUSIC_TEMPLATES_PREMIUM;
      const tpl = templates.find(t => t.id === card.dataset.musicTpl);
      if (!tpl) return;
      if (musicQuality === 'standard') {
        musicLyrics = tpl.lyrics;
        musicStyle = tpl.style;
        const lyricsTa = pageEl.querySelector('#sound-lyrics-input');
        const styleTa = pageEl.querySelector('#sound-style-input');
        if (lyricsTa) lyricsTa.value = tpl.lyrics;
        if (styleTa) styleTa.value = tpl.style;
      } else {
        musicPrompt = tpl.prompt;
        const promptTa = pageEl.querySelector('#sound-prompt-input');
        if (promptTa) promptTa.value = tpl.prompt;
      }
    });
  });
}

export function mountSoundStudio(container) {
  pageEl = container;

  container.innerHTML = buildToolPageShell({
    eyebrow: 'Sound',
    title: 'Create Music',
    sub: 'Describe a song or instrumental, pick a tier, and generate.',
    metaLine: 'AI music generation  ·  Standard: lyrics + style, length varies with your prompt  ·  Premium Quality: one prompt, fixed 60-second track',
    bodyId: 'mode-workspace',
  });
  bindToolPageBack(container, 'sound');

  const workspace = container.querySelector('#mode-workspace');
  workspace.innerHTML = buildMusicMode();
  bindMusicModeEvents();

  renderMusicResults();
  // Coming back mid-job (refresh, or navigated away and returned): a watcher
  // that's still running just needs its button state restored on the new DOM;
  // otherwise pick a saved job back up from where the server left it.
  if (musicGenerating) setMusicButtonState('generating');
  else resumeSavedJob();

  animate(container.querySelectorAll('.studio-header'), { opacity: [0, 1], y: [18, 0] }, { duration: 0.42, easing: [0.16, 1, 0.3, 1] });

  // Real per-tier credit costs load async (server round-trip) — the chips
  // render first with the hand-written fallback estimate above so the UI
  // isn't blank, then patch in the confirmed real numbers once fetched.
  getSoundQualityPricing().then((pricing) => {
    if (pageEl !== container) return; // navigated away before this resolved
    musicPricing = pricing;
    pageEl.querySelectorAll('#sound-quality-picker [data-quality-cost]').forEach(el => {
      const cost = musicTierCost(el.dataset.qualityCost);
      el.textContent = `${cost} star${cost > 1 ? 's' : ''}`;
    });
    const hint = pageEl.querySelector('#sound-cost-hint');
    if (hint) hint.textContent = musicCostHint();
    if (!musicGenerating) setMusicButtonState('idle');
  }).catch((err) => {
    console.warn('Could not load real Create Music pricing, using fallback estimates:', err?.message || err);
  });
}
