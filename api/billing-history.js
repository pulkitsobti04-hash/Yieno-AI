/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/billing-history.js — GET → the signed-in user's own payment history
// (every credit-pack purchase, whatever its status). Vercel serverless (Node).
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
    .from('payments')
    .select('id, pack_id, credits, amount_paise, status, created_at')
    .eq('user_id', identity.userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    res.status(500).json({ error: 'Could not load billing history.' });
    return;
  }

  res.status(200).json({ payments: data ?? [] });
}
