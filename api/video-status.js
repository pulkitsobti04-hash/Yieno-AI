/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/video-status.js — GET ?taskId=<id>&generationId=<id>
// Polls the status of an ongoing video generation from Sharpii.ai and re-hosts
// completed video MP4s permanently to Supabase Storage.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { refundCredits } from './_lib/credits.js';
import { pollVideoTask } from './_lib/sharpii.js';
import { uploadBuffer, generationKey } from './_lib/storage.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const taskId = req.query?.taskId || req.query?.task_id;
  const generationId = req.query?.generationId || req.query?.generation_id;

  if (!taskId) {
    res.status(400).json({ error: 'Missing required taskId parameter' });
    return;
  }

  try {
    const task = await pollVideoTask(taskId);

    if (task.status === 'completed' && task.videoUrl) {
      let finalUrl = task.videoUrl;

      // Try re-hosting permanently to Supabase Storage
      try {
        const vidRes = await fetch(task.videoUrl);
        if (vidRes.ok) {
          const arrBuf = await vidRes.arrayBuffer();
          const buffer = Buffer.from(arrBuf);
          const identity = await resolveIdentity(req);
          const userId = identity?.userId || 'guest_user';
          const key = generationKey(userId, 'video', 'mp4');
          finalUrl = await uploadBuffer(buffer, key, 'video/mp4');
        }
      } catch (uploadErr) {
        console.warn('Could not re-host video to Supabase Storage, falling back to direct URL:', uploadErr.message);
        finalUrl = task.videoUrl;
      }

      if (generationId) {
        try {
          const supabase = getSupabase();
          await supabase.from('generations').update({
            status: 'completed',
            image_url: finalUrl,
          }).eq('id', generationId);
        } catch (dbErr) {
          console.error('Failed to update generation row in Supabase:', dbErr.message);
        }
      }

      res.status(200).json({
        status: 'completed',
        videoUrl: finalUrl,
        outputs: [finalUrl],
        generationTimeMs: task.generationTimeMs,
      });
      return;
    }

    if (task.status === 'failed') {
      const identity = await resolveIdentity(req);
      if (identity?.userId) {
        try {
          await refundCredits(identity.userId, 5, generationId);
        } catch (refErr) {
          console.error('Failed to refund credits for failed video:', refErr.message);
        }
      }

      if (generationId) {
        try {
          await getSupabase().from('generations').update({
            status: 'failed',
          }).eq('id', generationId);
        } catch (dbErr) {
          console.error('Failed to mark generation row failed in Supabase:', dbErr.message);
        }
      }

      res.status(200).json({
        status: 'failed',
        error: task.error || 'Video generation failed in engine cluster.',
      });
      return;
    }

    // Queued or Processing
    res.status(200).json({
      status: task.status || 'processing',
      model: task.model,
    });
  } catch (err) {
    console.error('Error polling video task:', err);
    res.status(500).json({ error: err.message || 'Failed to poll video generation task.' });
  }
}
