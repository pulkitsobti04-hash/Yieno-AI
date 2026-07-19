/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/video-status.js — video generation is not wired up (see api/video.js
// for why). Nothing ever creates a job for this to poll, but it's kept as
// a clean, honest endpoint rather than left to 404/crash if hit directly.
import { applyCors } from './_lib/cors.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  res.status(503).json({ error: 'Video generation is not available yet. Join the waitlist via /api/notify-video.' });
}
