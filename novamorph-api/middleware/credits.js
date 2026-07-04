import { deductCredits, refundCredits, CREDIT_COSTS } from '../lib/redis.js'

// `type` can be a fixed CREDIT_COSTS key, or a function of req that
// picks one dynamically (e.g. video-5s vs video-10s based on requested
// duration — the cost charged must match what's actually generated).
export function requireCredits(type) {
  return async (req, res, next) => {
    const resolvedType = typeof type === 'function' ? type(req) : type
    const cost = CREDIT_COSTS[resolvedType]
    if (!cost) return res.status(400).json({ error: 'Unknown generation type' })

    let deduction
    try {
      deduction = await deductCredits(req.user.id, cost)
    } catch (err) {
      return res.status(503).json({ error: 'Credit system unavailable. Try again shortly.' })
    }

    if (!deduction.success) {
      return res.status(402).json({
        error: 'Insufficient credits',
        credits_needed: cost,
        credits_available: deduction.remaining,
        upgrade_url: `${process.env.FRONTEND_URL}/pricing`
      })
    }

    req.creditsCost = cost
    req.creditsRemaining = deduction.remaining

    // Attach refund function for error handlers
    req.refundCredits = () => refundCredits(req.user.id, cost)
    next()
  }
}
