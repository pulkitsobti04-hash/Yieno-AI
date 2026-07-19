/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/admin-usage.js — GET → today's global generation usage vs the
// Cloudflare capacity cap, so the founder can see real headroom before it's
// exhausted. Restricted to ADMIN_EMAIL (set in Vercel env vars) — there's
// no real admin-role system in this app yet, so this is a simple,
// zero-budget-appropriate gate rather than a full RBAC build.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { getGlobalImageUsageToday } from './_lib/credits.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!identity || !adminEmail || identity.email !== adminEmail) {
    res.status(404).json({ error: 'Not found' }); // 404, not 401 — don't confirm this route exists to non-admins
    return;
  }

  const { count, cap } = await getGlobalImageUsageToday();

  const supabase = getSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const { count: paymentsToday } = await supabase
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'paid')
    .gte('created_at', `${today}T00:00:00Z`);

  res.status(200).json({
    date: today,
    image_generations_today: count,
    image_generation_cap: cap,
    headroom_pct: cap > 0 ? Math.round(((cap - count) / cap) * 100) : null,
    payments_today: paymentsToday ?? 0,
  });
}
