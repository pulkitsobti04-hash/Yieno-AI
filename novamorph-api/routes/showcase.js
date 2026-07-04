import { Router } from 'express'
import { z } from 'zod'
import { supabase } from '../lib/supabase.js'
import { requireAuth } from '../middleware/auth.js'
import { validateParam } from '../middleware/validate.js'

const router = Router()

// Public — no auth required for showcase feed
router.get('/', async (req, res) => {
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
})

// Like a video — requires auth (the increment_likes RPC is a raw
// UPDATE with no ownership check, so an unauthenticated route here
// would let anyone spam likes on any video from a script).
router.post('/:videoId/like',
  requireAuth,
  validateParam('videoId', z.string().uuid()),
  async (req, res) => {
    const { videoId } = req.params

    const { error } = await supabase.rpc('increment_likes', { video_id: videoId })
    if (error) return res.status(500).json({ error: 'Failed to like video' })
    res.json({ success: true })
  }
)

export default router
