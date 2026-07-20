/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/pricing.js — single source of truth for plan pricing AND credit
// pack pricing, so a real payment gateway integration never has to hunt
// numbers across the codebase — and so the browser can never set its own
// price (see api/billing.js (?action=create-order), which reads amounts from here only).
//
// RULE FOR WHOEVER ADDS A NEW PLAN/PACK: price must stay comfortably above
// est_cost × realistic usage, or every sale loses money. The previously-
// floated "₹49 for 10 videos" idea failed this — 10 fal.ai-class video
// generations cost roughly ₹500+, so that plan would have lost money on
// every single customer. Image credit packs are safe because Cloudflare
// Workers AI's free tier covers the underlying generation cost — see
// api/_lib/credits.js's MAX_DAILY_CLOUDFLARE_IMAGES cap for how that's kept
// safely inside the free allowance regardless of how many packs sell.
export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    price_inr: 0,
    image_credits_daily: 20,
    chat: 'unlimited (fair use)',
    video: 'not available yet',
  },
  // Placeholder for a future recurring plan (not credit packs — see
  // CREDIT_PACKS below for the thing that's actually for sale today). Not
  // active, not charged, not shown as purchasable anywhere in the UI.
  supporter: {
    id: 'supporter',
    name: 'Supporter',
    price_inr: null,       // set once video (or another real cost driver) ships
    image_credits_daily: null,
    chat: 'unlimited (fair use)',
    video: 'not available yet',
  },
};

export function getPlan(id) {
  return PLANS[id] ?? PLANS.free;
}

// One-time image-credit top-ups — sold via Razorpay (api/billing.js (?action=create-order),
// api/billing.js (?action=verify-payment)). Credits never expire. Video credits are
// deliberately NOT sold — see the cost-math note above.
export const CREDIT_PACKS = {
  starter: { id: 'starter', credits: 100, amountPaise: 4900,  label: '₹49'  },
  plus:    { id: 'plus',    credits: 250, amountPaise: 9900,  label: '₹99'  },
  pro:     { id: 'pro',     credits: 600, amountPaise: 19900, label: '₹199' },
};

export function getPack(id) {
  return CREDIT_PACKS[id] ?? null;
}
