/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/checkout.js — stubbed on purpose. No payment gateway (Razorpay/
// Stripe) is wired up: there's no paid feature to sell yet (image gen
// already runs free, video isn't built), and gateway onboarding needs
// KYC/business docs this project doesn't have yet. This exists as the seam
// a real integration drops into later — POST { planId } against
// api/_lib/pricing.js's PLANS — rather than something the frontend has to
// be rewritten around once payments do ship.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { getPlan } from './_lib/pricing.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in first.' });
    return;
  }

  const plan = getPlan(req.body?.planId);
  if (plan.price_inr === null) {
    res.status(503).json({
      error: 'Paid plans aren’t available yet — this account stays on the free plan.',
      plan: plan.id,
    });
    return;
  }

  // Unreachable today (every configured plan.price_inr is either 0 or null
  // above), but kept honest: even the free "plan" doesn't go through a
  // payment step.
  res.status(503).json({ error: 'Checkout is not wired up yet.' });
}
