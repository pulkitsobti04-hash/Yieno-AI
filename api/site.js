/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/site.js — two small, low-traffic, anonymous-or-simple endpoints
// merged into one function to stay under Vercel Hobby's 12-function cap
// (see the note at the top of api/billing.js for the full reasoning).
// Routed by HTTP method, since the two never overlap:
//   GET  — public, safe-to-expose config for the browser's Supabase client
//   POST { email } — joins the video-launch waitlist
import { applyCors } from './_lib/cors.js';
import { getSupabase } from './_lib/supabase.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function handleConfig(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    res.status(503).json({ error: 'Auth is not configured yet' });
    return;
  }

  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({ supabaseUrl, supabaseAnonKey });
}

async function handleNotifyVideo(req, res) {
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

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method === 'GET') return handleConfig(req, res);
  if (req.method === 'POST') return handleNotifyVideo(req, res);

  res.status(405).json({ error: 'Method not allowed' });
}
