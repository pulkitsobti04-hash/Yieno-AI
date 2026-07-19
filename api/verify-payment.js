/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/verify-payment.js — POST { razorpay_order_id, razorpay_payment_id,
// razorpay_signature } → verifies the payment server-side and grants
// credits. Vercel serverless (Node).
//
// SECURITY: credits are granted ONLY if the HMAC signature verifies. A
// client-side "success" callback can be forged by anyone with devtools
// open, so it is never trusted on its own — this signature check is the
// only thing standing between "the browser said so" and "Razorpay actually
// captured the payment."
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { verifyPaymentSignature } from './_lib/razorpay.js';
import { getSupabase } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const { userId } = identity;

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    res.status(400).json({ error: 'Missing payment verification fields.' });
    return;
  }

  const supabase = getSupabase();

  const { data: payment } = await supabase
    .from('payments')
    .select('*')
    .eq('razorpay_order_id', razorpay_order_id)
    .eq('user_id', userId)
    .maybeSingle();

  if (!payment) {
    res.status(404).json({ error: 'Unknown order.' });
    return;
  }

  // Idempotency: if the webhook already processed this payment (or this is
  // a retried browser callback), don't grant credits a second time — just
  // report success. razorpay_payment_id is UNIQUE in the table, so this
  // check and the webhook's equivalent check can never both "win" a race.
  if (payment.status === 'paid') {
    const { data: userRow } = await supabase.from('users').select('image_credits_daily').eq('id', userId).maybeSingle();
    res.status(200).json({ ok: true, credits: payment.credits, balance: userRow?.image_credits_daily ?? null });
    return;
  }

  const validSignature = verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!validSignature) {
    await supabase.from('payments').update({ status: 'failed' }).eq('id', payment.id);
    res.status(400).json({ error: 'Payment could not be verified.' });
    return;
  }

  // .eq('status', 'created') means this update affects 0 rows if the
  // webhook already flipped it to 'paid' first — Supabase does NOT error on
  // a zero-row update, so .select() is required to tell "I won the race" apart
  // from "someone else already did this." Without it, both this path and
  // the webhook could each see no error and both call add_credits, granting
  // credits twice for one payment.
  const { data: updatedRows, error: updateError } = await supabase
    .from('payments')
    .update({ status: 'paid', razorpay_payment_id })
    .eq('id', payment.id)
    .eq('status', 'created')
    .select('id');
  if (updateError) {
    res.status(500).json({ error: 'Could not finalize payment. Contact support if you were charged.' });
    return;
  }

  if (!updatedRows?.length) {
    // Lost the race to the webhook (or another retry) — it already granted
    // credits. Report success without granting again.
    const { data: userRow } = await supabase.from('users').select('image_credits_daily').eq('id', userId).maybeSingle();
    res.status(200).json({ ok: true, credits: payment.credits, balance: userRow?.image_credits_daily ?? null });
    return;
  }

  const { error: grantError } = await supabase.rpc('add_credits', {
    p_user_id: userId,
    p_amount: payment.credits,
  });
  if (grantError) {
    res.status(500).json({ error: 'Payment verified but crediting failed. Contact support — you will not lose this payment.' });
    return;
  }

  const { data: userRow } = await supabase.from('users').select('image_credits_daily').eq('id', userId).maybeSingle();
  res.status(200).json({ ok: true, credits: payment.credits, balance: userRow?.image_credits_daily ?? null });
}
