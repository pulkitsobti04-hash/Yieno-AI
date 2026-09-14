/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/video-status.js — GET ?taskId=<id>&generationId=<id>
//
// No AI provider is wired in right now — Sharpii.ai was removed in a full
// cleanup pass (the platform is switching providers). api/video.js no
// longer issues real task IDs, so this can only ever be reached by a stale
// client-side poll loop from before this deploy; it returns an honest
// 'failed' status so that loop stops instead of polling forever.
import { applyCors } from './_lib/cors.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.status(200).json({
    status: 'failed',
    error: 'Video generation is temporarily unavailable — the AI provider is being switched.',
  });
}
