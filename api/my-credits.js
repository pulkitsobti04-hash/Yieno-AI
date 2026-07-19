/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/my-credits.js — GET → the signed-in user's own image-credit balance.
// Separate from yieno-ai-api's Redis-backed /api/credits (Railway) — this
// is specifically the Cloudflare/Supabase image-credit pool that
// api/image.js and the Razorpay credit packs both read/write.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }

  const { data, error } = await getSupabase()
    .from('users')
    .select('image_credits_daily, plan')
    .eq('id', identity.userId)
    .maybeSingle();

  if (error || !data) {
    res.status(500).json({ error: 'Could not load your credit balance.' });
    return;
  }

  res.status(200).json({ credits: data.image_credits_daily, plan: data.plan });
}
