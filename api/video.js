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
//   (then poll GET /api/video-status?generationId=… — see api/video-status.js)
//
// Prices come straight from VIDEO_MODELS in api/_lib/credits.js (the same table
// that is charged), so the UI can never drift from the bill. The provider's name
// never appears in any response. Job creation, billing order, the start-image
// check and refunds live in api/_lib/videoJobs.js / videoImages.js.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';
import { VIDEO_MODELS, VIDEO_SOUND_CREDITS, isVideoMusicEnabled, isVideoModelEnabled } from './_lib/credits.js';
import { startVideo, resolveStaleVideoJobs, publicVideoModel } from './_lib/videoJobs.js';
import {
  MAX_INPUT_IMAGE_BYTES, MIN_INPUT_IMAGE_SIDE, MAX_INPUT_IMAGE_SIDE, INPUT_IMAGE_TYPES,
} from './_lib/videoImages.js';
import { createSignedImageUpload } from './_lib/signedUploads.js';
import { getSupabase } from './_lib/supabase.js';
import { checkDailyVideoCaps } from './_lib/videoCaps.js';

// A user can have at most this many unfinished video jobs at once — stops a
// double-click or a second tab from queueing duplicate paid generations.
const MAX_PENDING_PER_USER = 2;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method === 'GET') {
    res.status(200).json({
      models: Object.keys(VIDEO_MODELS).map(publicVideoModel),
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

  const body = req.body || {};
  if (body.action === 'upload-url') {
    const r = await createSignedImageUpload(userId, body, { prefix: 'video-input' });
    res.status(r.ok ? 200 : r.httpStatus).json(r.ok ? r.data : { error: r.error });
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

  // Settle this user's own abandoned jobs first (refunds stuck credits).
  await resolveStaleVideoJobs(userId);

  try {
    const { count, error } = await getSupabase()
      .from('generations').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('type', 'video').eq('status', 'pending');
    if (error) throw error;
    if ((count ?? 0) >= MAX_PENDING_PER_USER) {
      res.status(429).json({ error: 'You already have videos generating. Wait for them to finish before starting another.' });
      return;
    }
  } catch (err) {
    console.error('[video] pending-job check failed —', err?.message || err);
    res.status(503).json({ error: 'Video service unavailable right now. You have not been charged.' });
    return;
  }

  try {
    const caps = await checkDailyVideoCaps(getSupabase(), userId);
    if (!caps.ok) {
      res.status(caps.httpStatus).json({ error: caps.error });
      return;
    }
  } catch (err) {
    console.error('[video] daily-cap check failed —', err?.message || err);
    res.status(503).json({ error: 'Video service unavailable right now. You have not been charged.' });
    return;
  }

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
