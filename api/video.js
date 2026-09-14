/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/video.js — POST { prompt, aspectRatio, duration, model } → initiates video generation.
//
// No AI provider is wired in right now — Sharpii.ai was removed in a full
// cleanup pass (the platform is switching providers). This is an honest
// stub, not a half-built integration: it validates the request and returns
// a clear 503 rather than crashing on a missing dependency or silently
// returning nothing.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { moderatePrompt } from './_lib/moderate.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to generate videos.' });
    return;
  }

  const mod = moderatePrompt(req.body?.prompt);
  if (!mod.ok) {
    res.status(400).json({ error: mod.error });
    return;
  }

  res.status(503).json({ error: 'Video generation is temporarily unavailable — the AI provider is being switched. No credits were charged.' });
}
