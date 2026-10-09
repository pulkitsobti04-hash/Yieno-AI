/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/pricing.js — the ONLY place a credit pack's price and credit count are decided.
// api/billing.js looks the pack up here by id for both the Razorpay order amount and the
// credits granted; the pricing page and the out-of-credits modal show a mirror of this table
// (js/services/payments.js), and scripts/video-dryrun-test.mjs fails if the two ever differ.
//
// These are one-time purchases, not subscriptions: purchased credits are added to the balance
// and never expire (add_credits / deduct_credits in supabase/schema.sql).

// 1 credit = ₹5 on Starter, falling to ₹4 on Mega.
export const CREDIT_PACKS = {
  'starter': { id: 'starter', name: 'Starter', credits: 100,  amountPaise: 50000,  label: '₹500' },
  'creator': { id: 'creator', name: 'Creator', credits: 300,  amountPaise: 140000, label: '₹1,400' },
  'pro':     { id: 'pro',     name: 'Pro',     credits: 750,  amountPaise: 330000, label: '₹3,300' },
  'mega':    { id: 'mega',    name: 'Mega',    credits: 1600, amountPaise: 640000, label: '₹6,400' },
};

export function getPack(id) {
  return Object.prototype.hasOwnProperty.call(CREDIT_PACKS, id) ? CREDIT_PACKS[id] : null;
}
