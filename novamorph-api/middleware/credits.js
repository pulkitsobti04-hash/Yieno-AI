/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import {
  deductCredits, refundCredits, reserveDailyBudget, releaseDailyBudget,
  useFreeVideo, releaseFreeVideo, CREDIT_COSTS, FREE_LIFETIME_VIDEOS
} from '../lib/redis.js'
import { supabase } from '../lib/supabase.js'

// `type` can be a fixed CREDIT_COSTS key, or a function of req that
// picks one dynamically.
export function requireCredits(type) {
  return async (req, res, next) => {
    const resolvedType = typeof type === 'function' ? type(req) : type
    const cost = CREDIT_COSTS[resolvedType]
    if (!cost && cost !== 0) return res.status(400).json({ error: 'Unknown generation type' })

    // Daily cap + global spend kill-switch, checked BEFORE spending a
    // credit — a bug in the credit balance itself shouldn't be the only
    // thing standing between a client and draining the fal.ai balance.
    let budget
    try {
      budget = await reserveDailyBudget(req.user.id, resolvedType)
    } catch (err) {
      return res.status(503).json({ error: 'Generation budget system unavailable. Try again shortly.' })
    }
    if (budget.result === 'USER_CAP') {
      return res.status(429).json({ error: 'Daily free generation limit reached. Try again tomorrow or upgrade.' })
    }
    if (budget.result === 'BUDGET_CAP') {
      return res.status(503).json({ error: 'NovaMorph has hit its daily generation budget. Please try again tomorrow.' })
    }

    let deduction
    try {
      deduction = await deductCredits(req.user.id, cost)
    } catch (err) {
      await releaseDailyBudget(req.user.id, budget.estCost)
      return res.status(503).json({ error: 'Credit system unavailable. Try again shortly.' })
    }

    if (!deduction.success) {
      await releaseDailyBudget(req.user.id, budget.estCost)
      return res.status(402).json({
        error: 'Insufficient credits',
        credits_needed: cost,
        credits_available: deduction.remaining,
        upgrade_url: `${process.env.FRONTEND_URL}/pricing`
      })
    }

    req.isFreeVideo = false
    req.creditsCost = cost
    req.creditsAction = resolvedType
    req.creditsRemaining = deduction.remaining

    // Attach rollback for the route's error handler to call together.
    req.refundCredits = async () => {
      await refundCredits(req.user.id, cost)
      await releaseDailyBudget(req.user.id, budget.estCost)
    }
    next()
  }
}

// Free plan gets FREE_LIFETIME_VIDEOS videos total, EVER — a separate
// lifetime allowance, not drawn from the daily image-credit pool (video
// is ~25-45x an image's real cost, so it can't be daily-free the same
// way). Paid plans skip this entirely and spend from their monthly pool
// at the normal video_5s/video_10s rate via requireCredits. This must
// run before any credit deduction so free users never touch that path.
export function gateVideoGeneration() {
  const paidGate = requireCredits(req => req.body.duration === 10 ? 'video_10s' : 'video_5s')

  return async (req, res, next) => {
    // Max 1 concurrent generation per user — a video already mid-flight
    // (submitted, not yet resolved) is the source of truth for this,
    // rather than a separate lock that could drift out of sync with it.
    const { count } = await supabase
      .from('generation_jobs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', req.user.id)
      .eq('status', 'processing')
    if (count > 0) {
      return res.status(429).json({ error: 'You already have a video generating — wait for it to finish before starting another.' })
    }

    let plan = 'free'
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('plan')
        .eq('id', req.user.id)
        .single()
      plan = profile?.plan || 'free'
    } catch (err) {
      // No profile row (anonymous identity, or lookup failure) — treat
      // as free, the safest default for a paid-tier gate.
    }

    if (plan !== 'free') {
      return paidGate(req, res, next)
    }

    // Free-plan videos default to 5s on the cheapest model — no
    // exceptions, regardless of what the client requested.
    req.body.duration = 5

    const usage = await useFreeVideo(req.user.id)
    if (!usage.success) {
      return res.status(402).json({
        error: 'upgrade_required',
        message: `You've used all ${FREE_LIFETIME_VIDEOS} free videos. Upgrade to keep generating.`,
        videos_used: usage.used,
        videos_limit: usage.limit,
        upgrade_url: `${process.env.FRONTEND_URL}/pricing`
      })
    }

    let budget
    try {
      budget = await reserveDailyBudget(req.user.id, 'video_5s')
    } catch (err) {
      await releaseFreeVideo(req.user.id)
      return res.status(503).json({ error: 'Generation budget system unavailable. Try again shortly.' })
    }
    if (budget.result === 'USER_CAP' || budget.result === 'BUDGET_CAP') {
      await releaseFreeVideo(req.user.id)
      const message = budget.result === 'USER_CAP'
        ? 'Daily free generation limit reached. Try again tomorrow or upgrade.'
        : 'NovaMorph has hit its daily generation budget. Please try again tomorrow.'
      return res.status(budget.result === 'USER_CAP' ? 429 : 503).json({ error: message })
    }

    req.isFreeVideo = true
    req.creditsCost = 0
    req.creditsAction = 'video_5s'
    req.creditsRemaining = null // free videos don't draw from the credit balance
    req.freeVideosRemaining = usage.limit - usage.used

    req.refundCredits = async () => {
      await releaseFreeVideo(req.user.id)
      await releaseDailyBudget(req.user.id, budget.estCost)
    }
    next()
  }
}
