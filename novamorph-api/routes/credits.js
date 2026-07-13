/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { Router } from 'express'
import { getCredits, getFreeVideoUsage, CREDIT_DEFAULTS, CREDIT_COSTS, FREE_LIFETIME_VIDEOS } from '../lib/redis.js'
import { identify } from '../middleware/identify.js'
import { asyncHandler } from '../lib/asyncHandler.js'
import { supabase } from '../lib/supabase.js'

const router = Router()

function nextMidnightUTC() {
  const d = new Date()
  d.setUTCHours(24, 0, 0, 0)
  return d.toISOString()
}

router.get('/', identify, asyncHandler(async (req, res) => {
  const [credits, freeVideosUsed, { data: profile }] = await Promise.all([
    getCredits(req.user.id),
    getFreeVideoUsage(req.user.id),
    supabase.from('profiles').select('plan').eq('id', req.user.id).single()
  ])

  const plan = profile?.plan || 'free'
  const max = CREDIT_DEFAULTS[plan] || CREDIT_DEFAULTS.free

  const payload = {
    credits,
    max,
    plan,
    percentage: Math.round((credits / max) * 100),
    rates: CREDIT_COSTS, // single source of truth — the UI must read this, never hardcode its own copy
    daily_reset_at: plan === 'free' ? nextMidnightUTC() : null
  }

  if (plan === 'free') {
    payload.free_videos_used = freeVideosUsed
    payload.free_videos_limit = FREE_LIFETIME_VIDEOS
    payload.free_videos_remaining = Math.max(FREE_LIFETIME_VIDEOS - freeVideosUsed, 0)
  }

  res.json(payload)
}))

export default router
