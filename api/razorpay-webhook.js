/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/razorpay-webhook.js — Razorpay's reliability net for payment.captured/
// payment.failed events. A user can close the tab before the Checkout.js
// success callback fires (network blip, phone locks, etc.) — this endpoint
// still credits them because Razorpay retries webhooks independently of
// the browser. Both this and api/billing.js (?action=verify-payment) converge on the same
// idempotency guard (payments.razorpay_payment_id is UNIQUE + a status
// check), so whichever path runs first "wins" and the other is a no-op.
//
// bodyParser MUST be disabled here — the webhook signature is computed over
// the RAW request body, and hashing a re-serialized JSON.stringify() of the
// parsed body produces a different string than what Razorpay signed,
// which would make every verification fail.
import { applyCors } from './_lib/cors.js';
import { verifyWebhookSignature } from './_lib/razorpay.js';
import { getSupabase } from './_lib/supabase.js';

export const config = {
  api: { bodyParser: false },
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawBody = await readRawBody(req);
  const signature = req.headers['x-razorpay-signature'];

  let validSignature;
  try {
    validSignature = verifyWebhookSignature({ rawBody, signature });
  } catch (err) {
    res.status(503).json({ error: 'Webhook not configured' });
    return;
  }
  if (!validSignature) {
    res.status(400).json({ error: 'Invalid signature' });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch (err) {
    res.status(400).json({ error: 'Invalid payload' });
    return;
  }

  const event = payload.event;
  const paymentEntity = payload.payload?.payment?.entity;
  if (!paymentEntity) {
    res.status(200).json({ ok: true }); // unrelated event type — ack and ignore
    return;
  }

  const supabase = getSupabase();
  const orderId = paymentEntity.order_id;
  const paymentId = paymentEntity.id;

  const { data: payment } = await supabase
    .from('payments')
    .select('*')
    .eq('razorpay_order_id', orderId)
    .maybeSingle();

  if (!payment) {
    // Order not in our table — not one of ours, or arrived before
    // api/billing.js (?action=create-order)'s insert committed. Ack so Razorpay doesn't
    // retry forever; api/billing.js (?action=verify-payment)'s browser-side path (or a
    // Razorpay dashboard reconciliation) is the fallback for that race.
    res.status(200).json({ ok: true });
    return;
  }

  if (event === 'payment.failed') {
    if (payment.status === 'created') {
      await supabase.from('payments').update({ status: 'failed' }).eq('id', payment.id);
    }
    res.status(200).json({ ok: true });
    return;
  }

  if (event === 'payment.captured') {
    if (payment.status === 'paid') {
      res.status(200).json({ ok: true }); // already granted via the other path
      return;
    }
    // The captured amount must be exactly what this order was created for.
    if (Number(paymentEntity.amount) !== Number(payment.amount_paise) || (paymentEntity.currency && paymentEntity.currency !== 'INR')) {
      console.error('[razorpay-webhook] amount mismatch for order', orderId);
      res.status(200).json({ ok: true }); // ack so Razorpay stops retrying; needs manual review
      return;
    }

    // .select() is required here — without it, a zero-row update (lost the
    // race to api/billing.js (?action=verify-payment)) looks identical to a successful one
    // (no error either way), and both paths would call add_credits.
    const { data: updatedRows, error: updateError } = await supabase
      .from('payments')
      .update({ status: 'paid', razorpay_payment_id: paymentId })
      .eq('id', payment.id)
      .in('status', ['created', 'failed']) // a late capture after an earlier failed attempt still counts
      .select('id');

    if (!updateError && updatedRows?.length) {
      await supabase.rpc('add_credits', { p_user_id: payment.user_id, p_amount: payment.credits });
    }
    res.status(200).json({ ok: true });
    return;
  }

  res.status(200).json({ ok: true }); // other event types — ack, no action needed
}
