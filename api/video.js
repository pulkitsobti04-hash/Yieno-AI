/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/video.js — video generation is not wired up. Gemini/Veo's free tier
// has 0 quota for video, and there's no other video provider on the
// zero-budget stack this app runs on (fal.ai/RunPod-class APIs cost real
// money per clip). The frontend never calls this — the type selector shows
// "Coming soon" instead — but it's blocked here too so it can't be hit
// directly to spend real credits on a generation that can't succeed.
import { applyCors } from './_lib/cors.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.status(503).json({ error: 'Video generation is not available yet. Join the waitlist via /api/notify-video.' });
}
