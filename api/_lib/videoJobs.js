/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/videoJobs.js — Text to Video: job creation + the state machine
// behind api/video.js (start) and api/video-status.js (every client poll).
// Same shape as api/_lib/soundJobs.js, extended to a staged job.
//
// A job is a `generations` row (type 'video', status 'pending') whose
// `provider_job` JSON holds the model, the options, the credit split and the
// current fal queue handle. Stages:
//
//   starting → video                          (every model)
//   video → sound → merge → done              (sound-feature models + "With audio")
//   video → done                              (toggle / always-audio models, or no audio)
//
// Order on start, so a crash can never leave money taken with nothing to
// track it: (1) insert the job row, (2) deduct credits, (3) call fal. A row
// that never got its fal handle is swept by the stale check below.
//
// Failure rules:
//   - the VIDEO step fails or times out   → status 'failed', full refund.
//   - the SOUND or MERGE step fails       → the silent video is still
//     delivered (status 'complete', audio: 'failed'); only the sound credits
//     are refunded.
// Every terminal transition is an atomic "update … where status = 'pending'";
// refund_credits() is not idempotent, so only the caller whose update flipped
// the row may refund. Stage hand-offs (video→sound, sound→merge) are atomic
// compare-and-set on provider_job->>stage, so two concurrent polls can never
// submit the same paid fal call twice.
//
// Real provider errors are logged server-side only; clients get the generic
// messages below (no provider name, no raw error text).
import {
  VIDEO_MODELS, videoCreditBreakdown, isVideoMusicEnabled, isVideoModelEnabled, modelHasMode,
  normalizeVideoOptions, videoPriceTable, deductCreditsAmount, refundCredits,
} from './credits.js';
import {
  isFalDryRun, startVideoJob, startSoundEffectsJob, startMiniMaxMusic, startMergeAudioVideo,
  checkFalVideoJob, checkFalAudioJob, cancelFalJob,
} from './falai.js';
import { rehostFalResult } from './storage.js';
import { checkInputImage } from './videoImages.js';
import { checkInputVideo, checkInputAudio } from './videoMedia.js';
import { VIDEO_TOOLS, isVideoToolEnabled, normalizeToolOptions, toolCredits } from './videoTools.js';
import { getSupabase } from './supabase.js';

/** A job still unfinished after this long is cancelled and settled. */
export const STALE_MS = 20 * 60 * 1000;

export const MSG_FAILED = 'Video generation failed. Your credits have been refunded.';
export const MSG_POLICY = "Your prompt was flagged by our content policy. Please try different wording — you haven't been charged.";
export const MSG_TIMEOUT = 'Video generation took too long and was cancelled. Your credits have been refunded.';
export const MSG_UNREACHABLE = "The generated video could not be retrieved. Please try again — you haven't been charged.";
export const MSG_AUDIO_FAILED = 'The sound could not be added, so your video is delivered without it. The sound credits have been refunded.';

export const JOB_COLUMNS = 'id, user_id, status, output_url, credits_spent, created_at, provider_job';

// Instrumental-only lyrics for the Music option: MiniMax Music v1.5 requires a
// 10–600 char `prompt` of lyrics, and the section tags make it render
// instrumental. Unverified against the live model — see the Step 1 report.
const MUSIC_PLACEHOLDER_LYRICS = '[Intro]\n[Inst]\n[Outro]';

function realDeps() {
  return {
    db: getSupabase(),
    deduct: deductCreditsAmount,
    refund: refundCredits,
    startVideo: startVideoJob,
    startSound: startSoundEffectsJob,
    startMusic: startMiniMaxMusic,
    startMerge: startMergeAudioVideo,
    checkVideo: checkFalVideoJob,
    checkAudio: checkFalAudioJob,
    cancel: cancelFalJob,
    // A dry-run URL is fake; re-hosting it would be a real fetch to nowhere.
    checkImage: (url, userId) => checkInputImage(url, userId),
    checkClip: (url, userId, limits) => checkInputVideo(url, userId, {}, limits),
    checkVoice: (url, userId) => checkInputAudio(url, userId),
    rehost: (url, userId) => (isFalDryRun() ? Promise.resolve(url) : rehostFalResult(url, userId, 'video', 'video-status')),
    now: () => Date.now(),
    log: (...a) => console.error(...a),
    info: (...a) => console.log(...a),
  };
}

// One line per paid fal submit, written immediately after the submit returns,
// so a job the DB loses track of can still be matched to fal's usage history.
function logSubmit(deps, jobId, model, step, handle) {
  deps.info?.(`[video-submit] request_id=${handle.requestId} job=${jobId} model=${model} step=${step}`);
}

function friendlyError(err) {
  if (err?.code === 'STALE') return MSG_TIMEOUT;
  if (err?.code === 'FAL_RESULT_UNREACHABLE') return MSG_UNREACHABLE;
  const text = String(err?.message || err || '');
  if (/safety|content_policy|nsfw|copyright|moderation|prohibited|flagged/i.test(text)) return MSG_POLICY;
  return MSG_FAILED;
}

/**
 * The part of a model's config that is safe to show a client — including the
 * finished price tables, so the browser never does price maths of its own.
 * `prices.<mode>` maps "<duration>|<resolution or ->|<0/1 audio>" -> credits.
 */
export function publicVideoModel(id) {
  const m = VIDEO_MODELS[id];
  return {
    id,
    label: m.label,
    tier: m.tier || null,
    audioMode: m.audioMode,
    aspects: m.aspects,
    durations: m.durations,
    defaultDuration: m.defaultDuration,
    resolutions: m.resolutions,
    defaultResolution: m.defaultResolution,
    available: { text: isVideoModelEnabled(id, 'text'), image: isVideoModelEnabled(id, 'image') },
    prices: { text: videoPriceTable(id, 'text'), image: m.i2v ? videoPriceTable(id, 'image') : null },
  };
}

// ── Start ───────────────────────────────────────────────────────────────

/**
 * Creates the job: row → deduct → fal submit. `args` are already moderated.
 * @returns {Promise<{ ok: true, generationId, credits_deducted, status: 'pending' } | { ok: false, httpStatus, error }>}
 */
export async function startVideo(args, deps = realDeps()) {
  const {
    userId, model, prompt, mode = 'text', aspectRatio, duration, resolution, imageUrl = null,
    withAudio = false, soundType = 'effects', soundPrompt = '',
  } = args;
  const bad = (error, httpStatus = 400) => ({ ok: false, httpStatus, error });
  const cfg = VIDEO_MODELS[model];
  if (!cfg) return bad(`Unknown model "${model}".`);
  if (mode !== 'text' && mode !== 'image') return bad('Unknown mode.');
  if (!modelHasMode(model, mode) || !isVideoModelEnabled(model, mode)) return bad('This model is currently unavailable. Please choose another.');

  // Image to video follows the picture's own shape, so it takes no aspect ratio.
  const opts = normalizeVideoOptions(model, { duration, resolution, aspectRatio: mode === 'image' ? '16:9' : aspectRatio });
  if (!opts) return bad('That duration, resolution or aspect ratio is not available for this model.');

  if (soundType === 'music' && !isVideoMusicEnabled()) return bad('That sound option is not available yet.');

  const wantsSound = cfg.audioMode === 'sound-feature' && !!withAudio;
  const breakdown = videoCreditBreakdown(model, { mode, withAudio: !!withAudio, duration: opts.duration, resolution: opts.resolution, soundType });
  if (!breakdown) return bad('Unknown sound type.');

  // The start image is checked from its real bytes BEFORE anything is created or
  // charged: a bad image is a plain 400 with no job row, no credit and no fal call.
  let image = null;
  if (mode === 'image') {
    if (!imageUrl) return bad('Choose an image to animate.');
    image = await deps.checkImage(imageUrl, userId);
    if (!image.ok) return bad(image.error, image.httpStatus);
  }

  const providerJob = {
    model, mode,
    aspectRatio: mode === 'image' ? null : opts.aspectRatio,
    duration: opts.duration, resolution: opts.resolution,
    imageUrl: mode === 'image' ? imageUrl : null,
    withAudio: !!withAudio,
    // "Without audio" on an always-audio model is a muted player, nothing more.
    muted: cfg.audioMode === 'always' && !withAudio,
    soundType: wantsSound ? soundType : null,
    soundPrompt: wantsSound ? (soundPrompt || prompt).slice(0, 500) : null,
    credits: { video: breakdown.video, sound: breakdown.sound },
    stage: 'starting',
    handle: null,
  };

  // 1. job row first — so every later failure has something to settle against.
  const { data: row, error: insertErr } = await deps.db.from('generations').insert({
    user_id: userId, type: 'video', status: 'pending', prompt,
    credits_spent: breakdown.total, provider_job: providerJob,
  }).select('id').single();
  if (insertErr || !row?.id) {
    deps.log('[video-start] job row insert failed —', insertErr?.message || insertErr);
    return { ok: false, httpStatus: 503, error: 'Video service unavailable right now. You have not been charged.' };
  }
  const jobRow = { id: row.id, user_id: userId, credits_spent: breakdown.total, status: 'pending', provider_job: providerJob, created_at: new Date(deps.now()).toISOString() };

  // 2. credits.
  let deducted;
  try {
    deducted = await deps.deduct(userId, breakdown.total, `video_${model}`);
  } catch (err) {
    deps.log('[video-start] credits system error —', err?.message || err);
    await flip(deps, jobRow, { status: 'failed' });
    return { ok: false, httpStatus: 503, error: 'Credits system unavailable. You have not been charged.' };
  }
  if (!deducted.success) {
    await flip(deps, jobRow, { status: 'failed' });
    return { ok: false, httpStatus: 402, error: 'Not enough credits' };
  }

  // 3. fal. Any failure from here refunds the whole job.
  let handle;
  try {
    const route = mode === 'image' ? cfg.i2v : cfg.t2v;
    handle = await deps.startVideo(route.endpoint, route.input({
      prompt, aspectRatio: opts.aspectRatio, imageUrl, withAudio: !!withAudio, duration: opts.duration, resolution: opts.resolution,
    }));
  } catch (err) {
    await failJob(deps, jobRow, err);
    return { ok: false, httpStatus: 502, error: 'Video generation failed to start. Your credits have been refunded.' };
  }
  logSubmit(deps, jobRow.id, model, 'video', handle);
  const saved = { ...providerJob, stage: 'video', handle };
  const { error: saveErr } = await deps.db.from('generations').update({ provider_job: saved }).eq('id', jobRow.id).eq('status', 'pending');
  if (saveErr) {
    // Without the saved handle nothing could ever finish or refund this job.
    await deps.cancel(handle.cancelUrl);
    await failJob(deps, jobRow, saveErr);
    return { ok: false, httpStatus: 502, error: 'Video generation failed to start. Your credits have been refunded.' };
  }
  return { ok: true, status: 'pending', generationId: jobRow.id, credits_deducted: breakdown.total };
}

/**
 * Starts one of the uploaded-clip tools (Edit Video, Motion Sync, Lip Sync, Relight). Same order as
 * startVideo — row, then credits, then the provider — and the same refund rules. Every uploaded file
 * is checked on the server from its real bytes BEFORE anything is created or charged, and the price
 * comes from the clip's real length, never from the request.
 * @returns {Promise<{ ok: true, generationId, credits_deducted, status: 'pending' } | { ok: false, httpStatus, error }>}
 */
export async function startToolJob(args, deps = realDeps()) {
  const { userId, tool, prompt = '', videoUrl = null, imageUrl = null, audioUrl = null, referenceImageUrl = null } = args;
  const bad = (error, httpStatus = 400) => ({ ok: false, httpStatus, error });
  const cfg = VIDEO_TOOLS[tool];
  if (!cfg) return bad('Unknown tool.');
  if (!isVideoToolEnabled(tool)) return bad('This tool is currently unavailable. Please try again later.');
  const options = normalizeToolOptions(tool, args.options || {});
  if (!options) return bad('One of the chosen options is not available for this tool.');
  if (cfg.prompt === 'required' && !prompt) return bad('Describe the change you want first.');

  // Checked from the stored bytes; any failure is a plain 4xx with no job row, no credit and no provider call.
  const maxSeconds = cfg.maxSecondsFor ? cfg.maxSecondsFor(options) : undefined;
  const clip = await deps.checkClip(videoUrl, userId, maxSeconds ? { maxSeconds } : undefined);
  if (!clip.ok) return bad(clip.error, clip.httpStatus);
  if (cfg.needs.includes('image')) {
    const im = await deps.checkImage(imageUrl, userId);
    if (!im.ok) return bad(im.error, im.httpStatus);
  }
  if (cfg.needs.includes('reference')) {
    const im = await deps.checkImage(referenceImageUrl, userId);
    if (!im.ok) return bad(im.error, im.httpStatus);
  }
  if (cfg.needs.includes('audio')) {
    const au = await deps.checkVoice(audioUrl, userId);
    if (!au.ok) return bad(au.error, au.httpStatus);
  }

  const seconds = clip.billedSeconds;
  const credits = toolCredits(tool, seconds, options);
  if (credits == null) return bad('That clip cannot be priced. Use a clip between 3 and 15 seconds.');

  const providerJob = {
    model: tool, mode: 'tool', tool: true, seconds, ...options,
    credits: { video: credits, sound: 0 },
    stage: 'starting', handle: null,
  };
  const { data: row, error: insertErr } = await deps.db.from('generations').insert({
    user_id: userId, type: 'video', status: 'pending', prompt: prompt || cfg.label,
    credits_spent: credits, provider_job: providerJob,
  }).select('id').single();
  if (insertErr || !row?.id) {
    deps.log('[video-start] tool job row insert failed —', insertErr?.message || insertErr);
    return { ok: false, httpStatus: 503, error: 'Video service unavailable right now. You have not been charged.' };
  }
  const jobRow = { id: row.id, user_id: userId, credits_spent: credits, status: 'pending', provider_job: providerJob, created_at: new Date(deps.now()).toISOString() };

  let deducted;
  try {
    deducted = await deps.deduct(userId, credits, `video_tool_${tool}`);
  } catch (err) {
    deps.log('[video-start] credits system error —', err?.message || err);
    await flip(deps, jobRow, { status: 'failed' });
    return { ok: false, httpStatus: 503, error: 'Credits system unavailable. You have not been charged.' };
  }
  if (!deducted.success) {
    await flip(deps, jobRow, { status: 'failed' });
    return { ok: false, httpStatus: 402, error: 'Not enough credits' };
  }

  let handle;
  try {
    handle = await deps.startVideo(cfg.endpoint, cfg.input({ prompt, videoUrl, imageUrl, audioUrl, referenceImageUrl, ...options }));
  } catch (err) {
    await failJob(deps, jobRow, err);
    return { ok: false, httpStatus: 502, error: 'Video generation failed to start. Your credits have been refunded.' };
  }
  logSubmit(deps, jobRow.id, tool, 'video', handle);
  const saved = { ...providerJob, stage: 'video', handle };
  const { error: saveErr } = await deps.db.from('generations').update({ provider_job: saved }).eq('id', jobRow.id).eq('status', 'pending');
  if (saveErr) {
    await deps.cancel(handle.cancelUrl);
    await failJob(deps, jobRow, saveErr);
    return { ok: false, httpStatus: 502, error: 'Video generation failed to start. Your credits have been refunded.' };
  }
  return { ok: true, status: 'pending', generationId: jobRow.id, credits_deducted: credits };
}

// ── State machine ───────────────────────────────────────────────────────

// Atomic pending -> `patch`. True only for the single caller that won.
async function flip(deps, row, patch) {
  const { data, error } = await deps.db
    .from('generations').update(patch).eq('id', row.id).eq('status', 'pending').select('id');
  if (error) throw error;
  return Array.isArray(data) && data.length > 0;
}

// Atomic stage hand-off. True only for the one poll that moves from→to; that
// poll alone then makes the next fal call.
async function claimStage(deps, row, from, to) {
  const next = { ...row.provider_job, stage: to, handle: null };
  const { data, error } = await deps.db
    .from('generations').update({ provider_job: next })
    .eq('id', row.id).eq('status', 'pending').eq('provider_job->>stage', from).select('id');
  if (error) throw error;
  const won = Array.isArray(data) && data.length > 0;
  if (won) row.provider_job = next;
  return won;
}

async function saveHandle(deps, row, handle) {
  const next = { ...row.provider_job, handle };
  const { error } = await deps.db
    .from('generations').update({ provider_job: next }).eq('id', row.id).eq('status', 'pending');
  if (error) throw error;
  row.provider_job = next;
}

async function refundSafely(deps, row, amount, label) {
  if (amount <= 0) return;
  try {
    await deps.refund(row.user_id, amount, row.id);
  } catch (err) {
    // Flip came first, so this must never be retried blindly — log loudly so
    // it can be reconciled by hand.
    deps.log(`[video-job ${row.id}] ${label} REFUND FAILED for user ${row.user_id}, ${amount} credits —`, err?.message || err);
  }
}

// VIDEO step failed (or never started): the whole job is refunded.
async function failJob(deps, row, err) {
  deps.log(`[video-job ${row.id}] failed —`, err?.message || err);
  const won = await flip(deps, row, { status: 'failed' });
  if (won) await refundSafely(deps, row, row.credits_spent, 'full');
  return { status: 'failed', error: friendlyError(err) };
}

// Video is done; deliver it. `audio` says what happened to the sound:
//   'none' | 'included' (always-audio / toggle on) | 'added' | 'failed'
async function completeJob(deps, row, videoUrl, audio, err = null) {
  let url;
  try {
    url = await deps.rehost(videoUrl, row.user_id);
  } catch (rehostErr) {
    return failJob(deps, row, rehostErr);
  }
  const pj = row.provider_job;
  const patch = { status: 'complete', output_url: url, provider_job: { ...pj, stage: 'done', audioResult: audio } };
  const won = await flip(deps, row, patch);
  if (won) {
    if (audio === 'failed') {
      deps.log(`[video-job ${row.id}] sound step failed, delivering silent video —`, err?.message || err);
      await refundSafely(deps, row, pj.credits?.sound || 0, 'sound');
    }
    return resultFor({ ...row, status: 'complete', output_url: url, provider_job: patch.provider_job });
  }
  // Lost the race to a concurrent poll — report whatever the winner recorded.
  const { data } = await deps.db.from('generations').select(JOB_COLUMNS).eq('id', row.id).maybeSingle();
  return data ? resultFor(data) : { status: 'pending', stage: 'rendering' };
}

/** Maps a row to the client-facing response shape. */
export function resultFor(row) {
  const pj = row.provider_job || {};
  if (row.status === 'complete' && row.output_url) {
    const audio = pj.audioResult || 'none';
    return {
      status: 'complete', videoUrl: row.output_url, audio, muted: !!pj.muted,
      model: pj.model, mode: pj.mode || 'text', duration: pj.duration, resolution: pj.resolution,
      ...(pj.tool ? { tool: pj.model, seconds: pj.seconds } : {}),
      ...(audio === 'failed' ? { audioError: MSG_AUDIO_FAILED } : {}),
    };
  }
  if (row.status === 'failed') return { status: 'failed', error: MSG_FAILED };
  return { status: 'pending', stage: pj.stage === 'sound' ? 'sound' : pj.stage === 'merge' ? 'merging' : 'rendering' };
}

async function submitSound(deps, row) {
  const pj = row.provider_job;
  if (pj.soundType === 'music') {
    return deps.startMusic({ lyrics: MUSIC_PLACEHOLDER_LYRICS, style: pj.soundPrompt });
  }
  return deps.startSound({ text: pj.soundPrompt, durationSeconds: pj.duration });
}

/**
 * Looks at one job's provider state once and moves it along. Polling is
 * read-only except for the single winner of a stage hand-off.
 * @returns {Promise<{status:'pending',stage}|{status:'complete',videoUrl,audio,muted,audioError?}|{status:'failed',error}>}
 */
export async function settleVideo(row, deps = realDeps()) {
  if (row.status !== 'pending') return resultFor(row);

  const pj = row.provider_job;
  const stale = deps.now() - Date.parse(row.created_at) > STALE_MS;
  const staleErr = Object.assign(new Error('job exceeded the server-side time limit'), { code: 'STALE' });

  // Never got a fal handle: the server died between deduct and submit.
  if (!pj?.handle?.statusUrl) {
    if (stale) return failJob(deps, row, staleErr);
    return { status: 'pending', stage: 'queued' };
  }

  // After the video exists, a stuck sound/merge step must not hold the video
  // hostage — deliver it silent and refund just the sound part.
  const deliverSilent = (err) => completeJob(deps, row, row.provider_job.videoUrl, 'failed', err);

  if (pj.stage === 'video') {
    const check = await deps.checkVideo(pj.handle);
    if (check.state === 'failed') return failJob(deps, row, check.error);
    if (check.state !== 'completed') {
      if (stale) { await deps.cancel(pj.handle.cancelUrl); return failJob(deps, row, staleErr); }
      return { status: 'pending', stage: check.stage || 'rendering' };
    }
    const videoUrl = check.video.url;
    // An uploaded-clip tool has exactly one provider step: deliver what it returned.
    if (pj.tool) return completeJob(deps, row, videoUrl, 'included');
    const cfg = VIDEO_MODELS[pj.model];
    if (!(cfg.audioMode === 'sound-feature' && pj.soundType)) {
      const audio = cfg.audioMode === 'always' || (cfg.audioMode === 'toggle' && pj.withAudio) ? 'included' : 'none';
      return completeJob(deps, row, videoUrl, audio);
    }
    // Sound-feature model with "With audio": hand off to the sound step.
    row.provider_job = { ...pj, videoUrl };
    if (!(await claimStage(deps, row, 'video', 'sound'))) return { status: 'pending', stage: 'sound' };
    try {
      const h = await submitSound(deps, row);
      logSubmit(deps, row.id, row.provider_job.model, 'sound', h);
      await saveHandle(deps, row, h);
    } catch (err) {
      return deliverSilent(err);
    }
    return { status: 'pending', stage: 'sound' };
  }

  if (pj.stage === 'sound') {
    if (!pj.handle) return stale ? deliverSilent(staleErr) : { status: 'pending', stage: 'sound' };
    const check = await deps.checkAudio(pj.handle);
    if (check.state === 'failed') return deliverSilent(check.error);
    if (check.state !== 'completed') {
      if (stale) { await deps.cancel(pj.handle.cancelUrl); return deliverSilent(staleErr); }
      return { status: 'pending', stage: 'sound' };
    }
    if (!(await claimStage(deps, row, 'sound', 'merge'))) return { status: 'pending', stage: 'merging' };
    try {
      const h = await deps.startMerge({ videoUrl: pj.videoUrl, audioUrl: check.audio.url });
      logSubmit(deps, row.id, pj.model, 'merge', h);
      await saveHandle(deps, row, h);
    } catch (err) {
      return deliverSilent(err);
    }
    return { status: 'pending', stage: 'merging' };
  }

  if (pj.stage === 'merge') {
    if (!pj.handle) return stale ? deliverSilent(staleErr) : { status: 'pending', stage: 'merging' };
    const check = await deps.checkVideo(pj.handle);
    if (check.state === 'failed') return deliverSilent(check.error);
    if (check.state !== 'completed') {
      if (stale) { await deps.cancel(pj.handle.cancelUrl); return deliverSilent(staleErr); }
      return { status: 'pending', stage: 'merging' };
    }
    return completeJob(deps, row, check.video.url, 'added');
  }

  return { status: 'pending', stage: 'queued' };
}

/**
 * Best-effort: settles the caller's own stale pending video jobs before a new
 * submit (closed the tab mid-generation). Never throws.
 */
export async function resolveStaleVideoJobs(userId, deps = realDeps()) {
  try {
    const cutoff = new Date(deps.now() - STALE_MS).toISOString();
    const { data: rows, error } = await deps.db
      .from('generations').select(JOB_COLUMNS)
      .eq('user_id', userId).eq('type', 'video').eq('status', 'pending')
      .lt('created_at', cutoff).limit(3);
    if (error) throw error;
    for (const row of rows || []) {
      try { await settleVideo(row, deps); } catch (err) { deps.log(`[video-job ${row.id}] stale sweep failed —`, err?.message || err); }
    }
  } catch (err) {
    deps.log('[video-jobs] stale sweep failed —', err?.message || err);
  }
}
