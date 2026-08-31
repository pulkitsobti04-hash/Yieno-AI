/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// js/services/payments.js — Razorpay credit-pack purchases. Talks only to
// our own /api/* routes; the browser never holds a secret and never
// decides an amount or credit count (that's server-side only, see
// api/_lib/pricing.js) — this file just orchestrates Checkout.js and reports
// the result to our own server for verification.
import { getAccessToken } from './supabaseClient.js';

// Kept in sync with api/_lib/pricing.js's CREDIT_PACKS for display purposes
// only (labels, "≈ N images") — the actual charge always comes from the
// server-side config when /api/billing?action=create-order is called, never from this.
export const CREDIT_PACKS = [
  { id: 'starter', name: 'Starter', credits: 2000,   label: '₹299', labelRollon: '₹399', videos: 80,  images: 2000, desc: '2,000 Credits / mo' },
  { id: 'creator', name: 'Creator', credits: 6000,   label: '₹699', labelRollon: '₹799', videos: 240, images: 6000, desc: '6,000 Credits / mo (Popular)', popular: true },
  { id: 'pro',     name: 'Pro',     credits: 15000,  label: '₹1,499', labelRollon: '₹1,699', videos: 600, images: 15000, desc: '15,000 Credits / mo' },
  { id: 'studio',  name: 'Studio',  credits: 40000,  label: '₹3,499', labelRollon: '₹3,999', videos: 1600, images: 40000, desc: '40,000 Credits / mo' },
  { id: 'business', name: 'Business', credits: 100000, label: '₹7,999', labelRollon: '₹8,999', videos: 4000, images: 100000, desc: '100,000 Credits / mo' },
];

const RAZORPAY_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

// Loaded on-demand (not from index.html's <head>) so a purchase never has to
// happen for most visitors to pay the parse/network cost of a third-party
// checkout script up front. Cached across calls within the page's lifetime —
// a second "Buy" click (or a first one after a prior successful load) never
// re-injects the tag or re-fetches the script.
let razorpayLoadPromise = null;
function loadRazorpayScript() {
  if (typeof window.Razorpay === 'function') return Promise.resolve();
  if (razorpayLoadPromise) return razorpayLoadPromise;

  razorpayLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SRC}"]`);
    const script = existing || document.createElement('script');
    script.src = RAZORPAY_SRC;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayLoadPromise = null; // allow a retry on the next "Buy" click
      reject(new Error('checkout-load-failed'));
    };
    if (!existing) document.head.appendChild(script);
  });
  return razorpayLoadPromise;
}

async function authedFetch(path, options = {}) {
  const token = await getAccessToken();
  if (!token) throw { error: 'Sign in to buy credits.', needsAuth: true };
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { ...data, status: res.status };
  return data;
}

/**
 * Buys a credit pack end to end: creates the order, opens Razorpay
 * Checkout, and verifies the result server-side on success.
 * @param {string} packId
 * @param {{ email?: string }} [profile] pre-fills the checkout form
 * @returns {Promise<{ credits: number, balance: number|null }>}
 */
export function buyCreditPack(packId, profile = {}) {
  return new Promise(async (resolve, reject) => {
    try {
      await loadRazorpayScript();
    } catch {
      reject({ error: 'Checkout could not load. Please check your connection and try again.' });
      return;
    }

    let order;
    try {
      order = await authedFetch('/api/billing?action=create-order', {
        method: 'POST',
        body: JSON.stringify({ packId }),
      });
    } catch (err) {
      reject(err);
      return;
    }

    const rzp = new window.Razorpay({
      key: order.razorpayKeyId,
      amount: order.amountPaise,
      currency: 'INR',
      name: 'Yieno AI',
      description: `${order.packLabel} — ${order.credits} image credits`,
      order_id: order.orderId,
      prefill: { email: profile.email || '' },
      theme: { color: '#8B5CF6' },
      handler: async (response) => {
        try {
          const result = await authedFetch('/api/billing?action=verify-payment', {
            method: 'POST',
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          resolve({ credits: result.credits, balance: result.balance });
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => reject({ dismissed: true }),
      },
    });

    rzp.on('payment.failed', () => reject({ error: 'Payment failed. You have not been charged credits.' }));
    rzp.open();
  });
}

/** Fetches the signed-in user's payment history (api/billing.js?action=history). */
export async function getBillingHistory() {
  const data = await authedFetch('/api/billing?action=history');
  return data.payments;
}

/** Fetches the signed-in user's real image-credit balance (api/billing.js, default GET action). */
export async function getMyCredits() {
  return authedFetch('/api/billing');
}
