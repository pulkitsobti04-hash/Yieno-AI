/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/_lib/razorpay.js — Razorpay Orders API + signature verification.
// Verified live against razorpay.com/docs at build time:
//   - Orders API auth: HTTP Basic, base64(key_id:key_secret)
//   - POST https://api.razorpay.com/v1/orders — { amount, currency, receipt }
//   - Payment signature: HMAC-SHA256(order_id + "|" + payment_id, key_secret)
//   - Webhook signature: HMAC-SHA256(RAW request body, webhook_secret),
//     carried in the X-Razorpay-Signature header
import crypto from 'node:crypto';

const ORDERS_URL = 'https://api.razorpay.com/v1/orders';

function authHeader() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error('Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing)');
  }
  return 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
}

/**
 * Creates a Razorpay order. Returns the order object (id, amount, currency,
 * status, ...). amount/currency/receipt come from the caller, which must
 * source them from api/_lib/pricing.js — never from the client.
 */
export async function createOrder({ amountPaise, receipt, notes }) {
  const res = await fetch(ORDERS_URL, {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt,
      notes,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.description || `Razorpay order creation failed (${res.status})`);
  }
  return data;
}

function timingSafeEqualStrings(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  // timingSafeEqual throws if lengths differ — compare a length-independent
  // hash first so a length mismatch doesn't itself leak timing information,
  // then fall through to a real timing-safe compare for equal-length inputs.
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(crypto.createHash('sha256').update(bufA).digest(), crypto.createHash('sha256').update(bufB).digest());
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a Checkout.js payment response server-side. This is the ONLY
 * source of truth for whether a payment actually succeeded — the browser
 * callback can be forged, so credits must never be granted without this
 * passing.
 */
export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) throw new Error('Razorpay is not configured (RAZORPAY_KEY_SECRET missing)');

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  return timingSafeEqualStrings(expected, signature || '');
}

/**
 * Verifies a Razorpay webhook signature. rawBody MUST be the raw,
 * unparsed request body — hashing a re-serialized JSON object produces a
 * different string than what Razorpay signed and verification will always
 * fail.
 */
export function verifyWebhookSignature({ rawBody, signature }) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) throw new Error('Razorpay webhook is not configured (RAZORPAY_WEBHOOK_SECRET missing)');

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  return timingSafeEqualStrings(expected, signature || '');
}
