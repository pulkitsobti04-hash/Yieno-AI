/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { Router } from 'express'
import { supabase } from '../lib/supabase.js'
import { getFal, VIDEO_MODEL_ID } from '../lib/fal.js'
import { finalizeCompletedJob, failJob } from '../lib/jobs.js'
import { identify } from '../middleware/identify.js'
import { validateParam } from '../middleware/validate.js'
import { asyncHandler } from '../lib/asyncHandler.js'
import { z } from 'zod'
import { logger } from '../lib/logger.js'

const router = Router()

router.get('/:jobId', identify, validateParam('jobId', z.string().min(1).max(128)), asyncHandler(async (req, res) => {
  const { jobId } = req.params
  const userId = req.user.id

  // Validate ownership — prevents IDOR
  const { data: job, error } = await supabase
    .from('generation_jobs')
    .select('*')
    .eq('id', jobId)
    .eq('user_id', userId)
    .single()

  if (error || !job) {
    return res.status(404).json({ error: 'Job not found' })
  }

  // Already resolved — return cached result
  if (job.status === 'complete') {
    return res.json({ status: 'complete', video_url: job.video_url })
  }
  if (job.status === 'failed') {
    return res.json({ status: 'failed' })
  }

  // Image jobs resolve synchronously in routes/generate.js and are never
  // left in 'processing' — anything reaching here is a video job, which
  // is the only type that needs polling against fal's queue.
  let status
  try {
    status = await getFal().queue.status(VIDEO_MODEL_ID, { requestId: jobId, logs: true })
  } catch (err) {
    logger.error({ err, jobId }, 'fal queue status poll failed')
    return res.json({ status: 'processing', progress: null })
  }

  if (status.status === 'COMPLETED') {
    try {
      const result = await getFal().queue.result(VIDEO_MODEL_ID, { requestId: jobId })
      const sourceUrl = result?.data?.video?.url

      const permanentUrl = await finalizeCompletedJob({ jobId, userId, job, sourceUrl })
      return res.json({ status: 'complete', video_url: permanentUrl })

    } catch (err) {
      // fal's queue has no distinct FAILED state — a COMPLETED status
      // whose result fetch throws (missing output, safety-checker
      // rejection, etc.) is the only signal we get that it failed.
      logger.error({ err, jobId }, 'Job completed but result fetch/finalize failed — treating as failed')
      await failJob({ jobId, userId, creditsCost: job.credits_cost, duration: job.duration })
      return res.json({ status: 'failed', error: 'Generation failed. Credits refunded.' })
    }
  }

  // IN_QUEUE or IN_PROGRESS — estimate progress from log line count
  const logLines = status.logs?.length || 0
  const estimatedProgress = status.status === 'IN_PROGRESS'
    ? Math.min(20 + logLines * 5, 90)
    : 5

  res.json({ status: 'processing', progress: estimatedProgress })
}))

export default router
