/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/pricing.js — single source of truth for plan pricing AND credit
// pack pricing, matching the official Yieno AI billing matrix.

// Roll-on disabled 2026-09-27 — no real credit-expiry mechanism exists
// anywhere in this backend (add_credits() below only ever adds to
// image_credits_daily; nothing ever expires it), so charging extra for
// "keeps your credits from expiring" was charging for something that
// doesn't functionally happen. getPack() below returns null for any
// rollon:true pack while this is false, which makes handleCreateOrder()
// in api/billing.js reject it with "Unknown credit pack." — the actual
// purchase blocker, not just a UI hide. Matching flag on the client:
// js/app.js's ROLLON_ENABLED (that one keeps the Pricing page copy honest;
// this one is what actually stops the charge). Flip both back to true
// once real expiry is either built to match the pricing, or the Roll-on
// pricing itself is revisited to match the no-expiry reality — don't flip
// only this one without the client copy, or the page would advertise
// something it can't sell.
const ROLLON_ENABLED = false;

export const PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    priceNoRollover: 0,
    priceRollon: null,
    credits: 150,
    creditsFormatted: '150',
    rolloverDesc: 'Standard daily free allocation (150/mo)',
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    priceNoRollover: 299,
    priceRollon: 399,
    credits: 2000,
    creditsFormatted: '2,000',
    rolloverDesc: 'Unused credits valid for 1 additional month with Roll-on',
  },
  creator: {
    id: 'creator',
    name: 'Creator',
    priceNoRollover: 699,
    priceRollon: 799,
    credits: 6000,
    creditsFormatted: '6,000',
    popular: true,
    rolloverDesc: 'Unused credits valid for 1 additional month with Roll-on',
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceNoRollover: 1499,
    priceRollon: 1699,
    credits: 15000,
    creditsFormatted: '15,000',
    rolloverDesc: 'Unused credits valid for 1 additional month with Roll-on',
  },
  studio: {
    id: 'studio',
    name: 'Studio',
    priceNoRollover: 3499,
    priceRollon: 3999,
    credits: 40000,
    creditsFormatted: '40,000',
    rolloverDesc: 'Unused credits valid for 1 additional month with Roll-on',
  },
  business: {
    id: 'business',
    name: 'Business',
    priceNoRollover: 7999,
    priceRollon: 8999,
    credits: 100000,
    creditsFormatted: '100,000',
    rolloverDesc: 'Unused credits valid for 1 additional month with Roll-on',
  },
};

export function getPlan(id) {
  return PLANS[id] ?? PLANS.free;
}

// Razorpay-backed packages (both standard and 1-month roll-on variants)
export const CREDIT_PACKS = {
  // Standard (No Rollover)
  'starter':          { id: 'starter',          name: 'Starter',  credits: 2000,   amountPaise: 29900,  label: '₹299',  rollon: false },
  'creator':          { id: 'creator',          name: 'Creator',  credits: 6000,   amountPaise: 69900,  label: '₹699',  rollon: false },
  'pro':              { id: 'pro',              name: 'Pro',      credits: 15000,  amountPaise: 149900, label: '₹1,499', rollon: false },
  'studio':           { id: 'studio',           name: 'Studio',   credits: 40000,  amountPaise: 349900, label: '₹3,499', rollon: false },
  'business':         { id: 'business',         name: 'Business', credits: 100000, amountPaise: 799900, label: '₹7,999', rollon: false },

  // 1 Month Roll-on Variants
  'starter-rollon':   { id: 'starter-rollon',   name: 'Starter (1 Mo Roll-on)',  credits: 2000,   amountPaise: 39900,  label: '₹399',  rollon: true },
  'creator-rollon':   { id: 'creator-rollon',   name: 'Creator (1 Mo Roll-on)',  credits: 6000,   amountPaise: 79900,  label: '₹799',  rollon: true },
  'pro-rollon':       { id: 'pro-rollon',       name: 'Pro (1 Mo Roll-on)',      credits: 15000,  amountPaise: 169900, label: '₹1,699', rollon: true },
  'studio-rollon':    { id: 'studio-rollon',    name: 'Studio (1 Mo Roll-on)',   credits: 40000,  amountPaise: 399900, label: '₹3,999', rollon: true },
  'business-rollon':  { id: 'business-rollon',  name: 'Business (1 Mo Roll-on)', credits: 100000, amountPaise: 899900, label: '₹8,999', rollon: true },
};

export function getPack(id) {
  const pack = CREDIT_PACKS[id] ?? null;
  if (pack?.rollon && !ROLLON_ENABLED) return null; // see ROLLON_ENABLED comment above
  return pack;
}
