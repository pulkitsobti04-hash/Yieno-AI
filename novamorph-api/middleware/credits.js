/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { deductCredits, refundCredits, reserveDailyBudget, releaseDailyBudget, CREDIT_COSTS } from '../lib/redis.js'

// `type` can be a fixed CREDIT_COSTS key, or a function of req that
// picks one dynamically.
export function requireCredits(type) {
  return async (req, res, next) => {
    const resolvedType = typeof type === 'function' ? type(req) : type
    const cost = CREDIT_COSTS[resolvedType]
    if (!cost) return res.status(400).json({ error: 'Unknown generation type' })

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

    req.creditsCost = cost
    req.creditsRemaining = deduction.remaining

    // Attach rollback for the route's error handler to call together.
    req.refundCredits = async () => {
      await refundCredits(req.user.id, cost)
      await releaseDailyBudget(req.user.id, budget.estCost)
    }
    next()
  }
}
