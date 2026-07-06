/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { Router } from 'express'
import { getCredits, CREDIT_DEFAULTS } from '../lib/redis.js'
import { identify } from '../middleware/identify.js'
import { asyncHandler } from '../lib/asyncHandler.js'
import { supabase } from '../lib/supabase.js'

const router = Router()

router.get('/', identify, asyncHandler(async (req, res) => {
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
}))

export default router
