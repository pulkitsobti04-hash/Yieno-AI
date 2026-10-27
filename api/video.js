/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/video.js — Text to Video and Image to Video.
//
//   GET   → { models: [...], soundCredits, musicEnabled, input: {...limits} }
//           per-model options (durations, resolutions, aspect ratios, audio) and the
//           finished credit price tables, for both modes
//   POST { mode: 'text'|'image', model, prompt, aspectRatio, duration, resolution,
//          withAudio, soundType, soundPrompt, imageUrl }
//         → 202 { generationId, credits_deducted }
//   POST { action: 'upload-url', contentType, size }
//         → 200 { uploadUrl, publicUrl, path }   a signed URL to send the user's start
//           image straight to storage (see api/_lib/signedUploads.js; kept inside this
//           function because the project is at Vercel Hobby's 12-function cap)
//   POST { action: 'upload-url', kind: 'video' | 'audio' | 'image', contentType, size }   (video tools)
//   POST { action: 'inspect', kind: 'video' | 'audio' | 'image', url }
//         → 200 { seconds, billedSeconds, width, height, ... } what the server really found in an uploaded
//           file, so the page can show the true length and price before anything is charged
//   POST { tool: 'edit-video'|'motion-sync'|'lip-sync'|'relight', videoUrl, imageUrl, audioUrl,
//          referenceImageUrl, prompt, options: {...} }
//         → 202 { generationId, credits_deducted }   the uploaded-clip tools (api/_lib/videoTools.js)
//   (then poll GET /api/video-status?generationId=… — see api/video-status.js)
//
// Prices come straight from VIDEO_MODELS in api/_lib/credits.js (the same table
// that is charged), so the UI can never drift from the bill. The provider's name
// never appears in any response. Job creation, billing order, the start-image
// check and refunds live in api/_lib/videoJobs.js / videoImages.js.
import { applyCors } from './_lib/cors.js';
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { VIDEO_MODELS, VIDEO_SOUND_CREDITS, isVideoMusicEnabled, isVideoModelEnabled } from './_lib/credits.js';
import { startVideo, startToolJob, resolveStaleVideoJobs, publicVideoModel } from './_lib/videoJobs.js';
import { VIDEO_TOOLS, VIDEO_TOOL_LIMITS, isVideoTool, publicVideoTool } from './_lib/videoTools.js';
import { checkInputVideo, checkInputAudio, TOOL_MAX_VIDEO_BYTES, TOOL_MAX_AUDIO_BYTES, TOOL_VIDEO_TYPES, TOOL_AUDIO_TYPES } from './_lib/videoMedia.js';
import { checkInputImage } from './_lib/videoImages.js';
import {
  MAX_INPUT_IMAGE_BYTES, MIN_INPUT_IMAGE_SIDE, MAX_INPUT_IMAGE_SIDE, INPUT_IMAGE_TYPES,
} from './_lib/videoImages.js';
import { createSignedUpload } from './_lib/signedUploads.js';
import { getSupabase } from './_lib/supabase.js';
import { checkDailyVideoCaps } from './_lib/videoCaps.js';
import { limitsEnforced } from './_lib/limits.js';

// A user can have at most this many unfinished video jobs at once — stops a
// double-click or a second tab from queueing duplicate paid generations.
const MAX_PENDING_PER_USER = 2;

/**
 * Per-user and site-wide limits that apply before any paid job starts: settle this user's own
 * abandoned jobs (refunds stuck credits), at most 2 unfinished jobs at once, and the daily caps.
 * Writes the error response itself and returns false when the request must stop.
 */
async function passesGuards(userId, res) {
  // Settle this user's own abandoned jobs first (refunds stuck credits).
  await resolveStaleVideoJobs(userId);

  try {
    const { count, error } = await getSupabase()
      .from('generations').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('type', 'video').eq('status', 'pending');
    if (error) throw error;
    if (limitsEnforced() && (count ?? 0) >= MAX_PENDING_PER_USER) {
      res.status(429).json({ error: 'You already have videos generating. Wait for them to finish before starting another.' });
      return false;
    }
  } catch (err) {
    console.error('[video] pending-job check failed —', err?.message || err);
    res.status(503).json({ error: 'Video service unavailable right now. You have not been charged.' });
    return false;
  }

  try {
    const caps = await checkDailyVideoCaps(getSupabase(), userId);
    if (!caps.ok) {
      res.status(caps.httpStatus).json({ error: caps.error });
      return false;
    }
  } catch (err) {
    console.error('[video] daily-cap check failed —', err?.message || err);
    res.status(503).json({ error: 'Video service unavailable right now. You have not been charged.' });
    return false;
  }
  return true;
}

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method === 'GET') {
    res.status(200).json({
      models: Object.keys(VIDEO_MODELS).map(publicVideoModel),
      tools: Object.keys(VIDEO_TOOLS).map(publicVideoTool),
      toolLimits: {
        ...VIDEO_TOOL_LIMITS,
        videoMaxBytes: TOOL_MAX_VIDEO_BYTES, videoTypes: TOOL_VIDEO_TYPES,
        audioMaxBytes: TOOL_MAX_AUDIO_BYTES, audioTypes: TOOL_AUDIO_TYPES,
      },
      soundCredits: VIDEO_SOUND_CREDITS,
      musicEnabled: isVideoMusicEnabled(),
      input: {
        maxBytes: MAX_INPUT_IMAGE_BYTES,
        minSide: MIN_INPUT_IMAGE_SIDE,
        maxSide: MAX_INPUT_IMAGE_SIDE,
        types: INPUT_IMAGE_TYPES,
      },
    });
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to generate videos.' });
    return;
  }
  const { userId } = identity;
  if (await limited(req, res, `gen:${userId}`, { windowSeconds: 60, max: 20 })) return;

  const body = req.body || {};
  if (body.action === 'upload-url') {
    const kind = body.kind === 'video' || body.kind === 'audio' ? body.kind : 'image';
    const prefix = kind === 'video' ? 'tool-video' : kind === 'audio' ? 'tool-audio' : 'video-input';
    const r = await createSignedUpload(userId, { ...body, kind }, { prefix });
    res.status(r.ok ? 200 : r.httpStatus).json(r.ok ? r.data : { error: r.error });
    return;
  }
  if (body.action === 'inspect') {
    const checked = body.kind === 'video' ? await checkInputVideo(body.url, userId)
      : body.kind === 'audio' ? await checkInputAudio(body.url, userId)
        : await checkInputImage(body.url, userId);
    if (!checked.ok) { res.status(checked.httpStatus).json({ error: checked.error }); return; }
    res.status(200).json(checked);
    return;
  }

  // The uploaded-clip tools (Edit Video, Motion Sync, Lip Sync, Relight).
  if (body.tool !== undefined) {
    if (!isVideoTool(body.tool)) { res.status(400).json({ error: 'Unknown tool.' }); return; }
    const t = VIDEO_TOOLS[body.tool];
    let toolPrompt = '';
    if (t.prompt !== 'none' && typeof body.prompt === 'string' && body.prompt.trim()) {
      const m = moderatePrompt(body.prompt);
      if (!m.ok) { res.status(400).json({ error: m.error }); return; }
      toolPrompt = m.prompt;
    }
    if (!(await passesGuards(userId, res))) return;
    const started = await startToolJob({
      userId, tool: body.tool, prompt: toolPrompt,
      videoUrl: typeof body.videoUrl === 'string' ? body.videoUrl : null,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : null,
      audioUrl: typeof body.audioUrl === 'string' ? body.audioUrl : null,
      referenceImageUrl: typeof body.referenceImageUrl === 'string' ? body.referenceImageUrl : null,
      options: body.options && typeof body.options === 'object' ? body.options : {},
    });
    if (!started.ok) { res.status(started.httpStatus).json({ error: started.error }); return; }
    res.status(202).json({ generationId: started.generationId, credits_deducted: started.credits_deducted });
    return;
  }
  const mode = body.mode === 'image' ? 'image' : 'text';
  const model = body.model;
  if (typeof model !== 'string' || !VIDEO_MODELS[model]) {
    res.status(400).json({ error: 'Choose a valid video model.' });
    return;
  }
  if (!isVideoModelEnabled(model, mode)) {
    res.status(400).json({ error: 'This model is currently unavailable. Please choose another.' });
    return;
  }
  const mod = moderatePrompt(body.prompt);
  if (!mod.ok) {
    res.status(400).json({ error: mod.error });
    return;
  }
  const withAudio = body.withAudio === true;
  const soundType = body.soundType === 'music' ? 'music' : 'effects';

  // The sound prompt only matters for sound-feature models with audio on.
  let soundPrompt = '';
  if (VIDEO_MODELS[model].audioMode === 'sound-feature' && withAudio && body.soundPrompt) {
    const sMod = moderatePrompt(body.soundPrompt);
    if (!sMod.ok) {
      res.status(400).json({ error: `Sound: ${sMod.error}` });
      return;
    }
    soundPrompt = sMod.prompt;
  }

  if (!(await passesGuards(userId, res))) return;

  const result = await startVideo({
    userId, model, mode, prompt: mod.prompt,
    aspectRatio: body.aspectRatio || '16:9',
    duration: body.duration, resolution: body.resolution,
    imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : null,
    withAudio, soundType, soundPrompt,
  });
  if (!result.ok) {
    res.status(result.httpStatus).json({ error: result.error });
    return;
  }
  res.status(202).json({ generationId: result.generationId, credits_deducted: result.credits_deducted });
}
