/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { Router } from 'express'
import { z } from 'zod'
import { supabase } from '../lib/supabase.js'
import { identify } from '../middleware/identify.js'
import { validateParam } from '../middleware/validate.js'
import { asyncHandler } from '../lib/asyncHandler.js'

const router = Router()

// Public — no auth required for showcase feed
router.get('/', asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 24, 48)
  const offset = parseInt(req.query.offset) || 0

  const { data, error } = await supabase
    .from('generated_videos')
    .select('id, prompt, video_url, thumbnail_url, likes, created_at')
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) return res.status(500).json({ error: 'Failed to fetch showcase' })
  res.json({ videos: data, total: data?.length })
}))

// Like a video — requires an identity (auth or anon id) so the
// increment_likes RPC (a raw UPDATE with no ownership check) isn't
// wide open to anonymous script spam with zero rate-limiting signal.
router.post('/:videoId/like',
  identify,
  validateParam('videoId', z.string().uuid()),
  asyncHandler(async (req, res) => {
    const { videoId } = req.params

    const { error } = await supabase.rpc('increment_likes', { video_id: videoId })
    if (error) return res.status(500).json({ error: 'Failed to like video' })
    res.json({ success: true })
  })
)

export default router
