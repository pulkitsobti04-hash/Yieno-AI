/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/notify-video.js — POST { email } → joins the video-launch waitlist.
// Vercel serverless (Node). No credits/identity required — this is a
// zero-friction capture, not a gated action.
import { applyCors } from './_lib/cors.js';
import { getSupabase } from './_lib/supabase.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'A valid email is required' });
    return;
  }

  try {
    const { error } = await getSupabase()
      .from('video_waitlist')
      .upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
    if (error) throw error;
    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not save your email. Please try again.' });
  }
}
