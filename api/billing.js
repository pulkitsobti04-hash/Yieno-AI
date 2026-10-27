/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/billing.js — every credit/payment endpoint that isn't the Razorpay
// webhook, merged into one function and routed by `?action=`. Vercel's
// Hobby plan caps a deployment at 12 Serverless Functions; this project's
// api/ folder was overflowing that cap with one file per endpoint, so the
// low-traffic account/billing surface (as opposed to the hot image/video/
// chat paths, which stay as their own functions) was consolidated here.
// razorpay-webhook.js stays separate — its URL is registered directly in
// the Razorpay dashboard and its raw-body requirement doesn't mix well with
// these JSON-body handlers.
//
// Routes:
//   GET  ?action=credits      (default GET) — signed-in user's image-credit balance
//   GET  ?action=history                    — signed-in user's payment history
//   GET  ?action=admin-usage                — ADMIN_EMAIL-gated usage dashboard
//   POST ?action=create-order               — { packId } -> Razorpay order
//   POST ?action=verify-payment             — { razorpay_order_id, razorpay_payment_id, razorpay_signature }
import crypto from 'node:crypto';
import { applyCors } from './_lib/cors.js';
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { getSupabase } from './_lib/supabase.js';
import { getPack } from './_lib/pricing.js';
import { createOrder, verifyPaymentSignature } from './_lib/razorpay.js';
import { getGlobalImageUsageToday, nextUtcMidnightIso } from './_lib/credits.js';
import { FREE_DAILY_STARS, PRO_DAILY_STARS } from './_lib/allowance.js';

async function handleCredits(req, res, identity) {
  try {
    const supabase = getSupabase();
    const defaultDailyCredits = FREE_DAILY_STARS;

    let { data, error } = await supabase
      .from('users')
      .select('image_credits_daily, plan, daily_reset_at')
      .eq('id', identity.userId)
      .maybeSingle();

    if (!data && !error) {
      const resetAt = nextUtcMidnightIso();
      const { data: newUser } = await supabase
        .from('users')
        .upsert({
          id: identity.userId,
          email: identity.email || null,
          image_credits_daily: defaultDailyCredits,
          plan: 'free',
          daily_reset_at: resetAt,
        }, { onConflict: 'id' })
        .select('image_credits_daily, plan, daily_reset_at')
        .maybeSingle();

      if (newUser) {
        data = newUser;
      }
    }

    const plan = data?.plan || 'free';
    const planAllowance = plan === 'pro' ? PRO_DAILY_STARS : defaultDailyCredits;
    let credits = typeof data?.image_credits_daily === 'number' ? data.image_credits_daily : planAllowance;
    const now = new Date();
    const resetAt = data?.daily_reset_at ? new Date(data.daily_reset_at) : null;

    // Refresh credits once the reset time (next 00:00 UTC) has passed, or if it is missing
    if (!resetAt || now >= resetAt) {
      const nextReset = nextUtcMidnightIso();
      if (credits < planAllowance) {
        credits = planAllowance;
      }
      await supabase
        .from('users')
        .update({
          image_credits_daily: credits,
          daily_reset_at: nextReset,
        })
        .eq('id', identity.userId);
      data = { ...data, image_credits_daily: credits, daily_reset_at: nextReset };
    } else if (credits < planAllowance && process.env.TESTING_ALLOWANCE_TOPUP === '1') {
      // Testing only (off by default): refills to the allowance on every balance check.
      // In production this would let anyone spend down to zero and refill instantly, which
      // defeats both the daily limit and paid credit packs — the refill belongs to the daily reset.
      credits = planAllowance;
      await supabase
        .from('users')
        .update({
          image_credits_daily: credits,
        })
        .eq('id', identity.userId);
      data = { ...data, image_credits_daily: credits };
    }

    const max = Math.max(credits, planAllowance);
    res.status(200).json({
      credits,
      max,
      plan,
      daily_allowance: planAllowance, // what a free day tops the balance up to (shown as "stars every day")
      daily_reset_at: data?.daily_reset_at || nextUtcMidnightIso(),
    });
  } catch (err) {
    res.status(200).json({ credits: FREE_DAILY_STARS, max: FREE_DAILY_STARS, plan: 'free' });
  }
}

async function handleHistory(req, res, identity) {
  const { data, error } = await getSupabase()
    .from('payments')
    .select('id, pack_id, credits, amount_paise, status, created_at')
    .eq('user_id', identity.userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    res.status(500).json({ error: 'Could not load billing history.' });
    return;
  }
  res.status(200).json({ payments: data ?? [] });
}

async function handleAdminUsage(req, res, identity) {
  if (await limited(req, res, `admin:${clientIp(req)}`, { windowSeconds: 3600, max: 30 })) return;
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!identity || !adminEmail || !identity.emailVerified || identity.email?.toLowerCase() !== adminEmail.trim().toLowerCase()) {
    res.status(404).json({ error: 'Not found' }); // 404, not 401 — don't confirm this route exists to non-admins
    return;
  }

  const { count, cap } = await getGlobalImageUsageToday();

  const supabase = getSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const { count: paymentsToday } = await supabase
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'paid')
    .gte('created_at', `${today}T00:00:00Z`);

  res.status(200).json({
    date: today,
    image_generations_today: count,
    image_generation_cap: cap,
    headroom_pct: cap > 0 ? Math.round(((cap - count) / cap) * 100) : null,
    payments_today: paymentsToday ?? 0,
  });
}

async function handleCreateOrder(req, res, identity) {
  const { userId } = identity;
  if (await limited(req, res, `order:${userId}`, { windowSeconds: 600, max: 10 })) return;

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

async function handleVerifyPayment(req, res, identity) {
  const { userId } = identity;
  if (await limited(req, res, `verify:${userId}`, { windowSeconds: 600, max: 20 })) return;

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
    // Leave the order 'created': a bad/forged callback must not be able to poison a
    // genuine payment that the webhook is about to confirm for this same order.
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

// api/checkout.js used to live here as a stub for a payment-plan flow that
// was never wired to the frontend (no caller anywhere in js/) — removed
// rather than ported forward. Real purchases go through create-order +
// verify-payment above.
export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  const action = req.query?.action || (req.method === 'GET' ? 'credits' : null);

  if (req.method === 'GET') {
    const identity = await resolveIdentity(req);
    if (action === 'admin-usage') {
      await handleAdminUsage(req, res, identity);
      return;
    }
    if (!identity) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    if (action === 'history') return handleHistory(req, res, identity);
    if (action === 'credits') return handleCredits(req, res, identity);
    res.status(400).json({ error: 'Unknown action.' });
    return;
  }

  if (req.method === 'POST') {
    const identity = await resolveIdentity(req);
    if (!identity) {
      res.status(401).json({ error: 'Sign in to buy credits.' });
      return;
    }
    if (action === 'create-order') return handleCreateOrder(req, res, identity);
    if (action === 'verify-payment') return handleVerifyPayment(req, res, identity);
    res.status(400).json({ error: 'Unknown action.' });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
