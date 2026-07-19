/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/create-order.js — POST { packId } → creates a Razorpay order for a
// credit pack and logs it. Vercel serverless (Node). Requires a signed-in
// user — no anonymous purchases.
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { getPack } from './_lib/pricing.js';
import { createOrder } from './_lib/razorpay.js';
import { getSupabase } from './_lib/supabase.js';
import crypto from 'node:crypto';

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to buy credits.' });
    return;
  }
  const { userId } = identity;

  // The pack is looked up server-side by id — the client never gets to send
  // an amount or a credit count. This is the only thing that stops someone
  // paying ₹1 and claiming 600 credits.
  const pack = getPack(req.body?.packId);
  if (!pack) {
    res.status(400).json({ error: 'Unknown credit pack.' });
    return;
  }

  const supabase = getSupabase();
  const receipt = crypto.randomUUID();

  let order;
  try {
    order = await createOrder({
      amountPaise: pack.amountPaise,
      receipt,
      notes: { userId, packId: pack.id },
    });
  } catch (err) {
    res.status(502).json({ error: 'Could not start checkout. Please try again.' });
    return;
  }

  const { error: insertError } = await supabase.from('payments').insert({
    user_id: userId,
    pack_id: pack.id,
    credits: pack.credits,
    amount_paise: pack.amountPaise,
    razorpay_order_id: order.id,
    status: 'created',
  });
  if (insertError) {
    res.status(500).json({ error: 'Could not start checkout. Please try again.' });
    return;
  }

  res.status(200).json({
    orderId: order.id,
    amountPaise: pack.amountPaise,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    packLabel: pack.label,
    credits: pack.credits,
  });
}
