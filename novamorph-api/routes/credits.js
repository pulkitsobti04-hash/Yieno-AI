import { Router } from 'express'
import { getCredits, CREDIT_DEFAULTS } from '../lib/redis.js'
import { requireAuth } from '../middleware/auth.js'
import { supabase } from '../lib/supabase.js'

const router = Router()

router.get('/', requireAuth, async (req, res) => {
  const [credits, { data: profile }] = await Promise.all([
    getCredits(req.user.id),
    supabase.from('profiles').select('plan').eq('id', req.user.id).single()
  ])

  const plan = profile?.plan || 'free'
  const max = CREDIT_DEFAULTS[plan] || CREDIT_DEFAULTS.free

  res.json({
    credits,
    max,
    plan,
    percentage: Math.round((credits / max) * 100)
  })
})

export default router
