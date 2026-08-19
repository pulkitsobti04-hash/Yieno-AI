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
    image_credits_daily: 10,
    chat: 'unlimited (fair use)',
    video: '25 credits (with top-up pack)',
  },
  supporter: {
    id: 'supporter',
    name: 'Supporter Pro',
    price_inr: 499,
    image_credits_daily: 50,
    chat: 'unlimited (priority)',
    video: 'Included (25 credits/video)',
  },
};

export function getPlan(id) {
  return PLANS[id] ?? PLANS.free;
}

// One-time credit top-ups — sold via Razorpay.
// Pricing engineered with a healthy profit margin over Sharpii/Kling compute costs.
// Credits never expire.
export const CREDIT_PACKS = {
  starter: { id: 'starter', credits: 100, amountPaise: 9900,  label: '₹99',  videos: 4,  images: 100 },
  plus:    { id: 'plus',    credits: 300, amountPaise: 24900, label: '₹249', videos: 12, images: 300 },
  pro:     { id: 'pro',     credits: 700, amountPaise: 49900, label: '₹499', videos: 28, images: 700 },
};

export function getPack(id) {
  return CREDIT_PACKS[id] ?? null;
}
