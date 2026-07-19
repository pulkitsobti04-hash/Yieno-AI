import rateLimit from 'express-rate-limit'

// Per-IP, applies to every request.
export const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({
    error: 'Too many requests. Slow down.'
  })
})

// Generation endpoints are expensive (billable third-party calls), so
// they get a much stricter limit, keyed per-user rather than per-IP.
// IMPORTANT: mount this *after* requireAuth on each route — req.user
// must already be set, or every caller collapses onto the same IP-based
// bucket and the per-user limit never actually applies.
export const generationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (req, res) => res.status(429).json({
    error: 'Generation rate limit exceeded. Max 5/minute.'
  })
})
