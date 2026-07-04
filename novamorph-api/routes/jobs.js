import { Router } from 'express'
import { supabase } from '../lib/supabase.js'
import { getReplicate } from '../lib/replicate.js'
import { finalizeCompletedJob, failJob } from '../lib/jobs.js'
import { requireAuth } from '../middleware/auth.js'
import { validateParam } from '../middleware/validate.js'
import { z } from 'zod'
import { logger } from '../lib/logger.js'

const router = Router()

router.get('/:jobId', requireAuth, validateParam('jobId', z.string().min(1).max(128)), async (req, res) => {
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
  // is the only type that needs polling against Replicate.
  let prediction
  try {
    prediction = await getReplicate().predictions.get(jobId)
  } catch (err) {
    logger.error({ err, jobId }, 'Replicate poll failed')
    return res.json({ status: 'processing', progress: null })
  }

  if (prediction.status === 'succeeded') {
    try {
      const sourceUrl = Array.isArray(prediction.output)
        ? prediction.output[0]
        : prediction.output

      const permanentUrl = await finalizeCompletedJob({ jobId, userId, job, sourceUrl })
      return res.json({ status: 'complete', video_url: permanentUrl })

    } catch (err) {
      logger.error({ err, jobId }, 'Post-processing failed')
      // Don't fail the response — video might still be accessible
      return res.json({ status: 'processing', progress: 95 })
    }
  }

  if (prediction.status === 'failed' || prediction.status === 'canceled') {
    await failJob({ jobId, userId, creditsCost: job.credits_cost })
    return res.json({ status: 'failed', error: 'Generation failed. Credits refunded.' })
  }

  // Still processing — estimate progress from logs
  const logLines = prediction.logs?.split('\n').length || 0
  const estimatedProgress = Math.min(Math.floor(logLines * 2.5), 90)

  res.json({ status: 'processing', progress: estimatedProgress })
})

export default router
