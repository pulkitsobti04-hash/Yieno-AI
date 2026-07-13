/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { Router } from 'express'
import { supabase } from '../lib/supabase.js'
import { uploadBuffer, imageKey } from '../lib/r2.js'
import { enhancePrompt } from '../lib/groq.js'
import { getFal, VIDEO_MODEL_ID, DEFAULT_RESOLUTION } from '../lib/fal.js'
import { identify } from '../middleware/identify.js'
import { requireCredits, gateVideoGeneration } from '../middleware/credits.js'
import { generationLimiter } from '../middleware/rateLimit.js'
import { validate, videoSchema, imageSchema } from '../middleware/validate.js'
import { ESTIMATED_COST_USD } from '../lib/redis.js'
import { logger } from '../lib/logger.js'

const router = Router()

// Best-effort audit log — never lets a logging failure break generation.
async function logTransaction(userId, type, amount, action, jobId) {
  try {
    await supabase.from('transactions').insert({ user_id: userId, type, amount, action, job_id: jobId })
  } catch (err) {
    logger.error({ err, userId, type, action }, 'Transaction log failed')
  }
}

// ── Video Generation ──────────────────────────────────────────
router.post('/video',
  identify,
  generationLimiter,
  validate(videoSchema),
  gateVideoGeneration(),
  async (req, res) => {
    // gateVideoGeneration() may have forced duration to 5 for free-plan
    // requests — re-read from req.body after it runs, not the original.
    const { prompt, aspect_ratio, duration } = req.body
    const userId = req.user.id

    try {
      const enhancedPrompt = await enhancePrompt(prompt, 'video')

      // fal's async queue — returns immediately with a request_id we poll.
      const { request_id } = await getFal().queue.submit(VIDEO_MODEL_ID, {
        input: {
          prompt: enhancedPrompt,
          aspect_ratio,
          resolution: DEFAULT_RESOLUTION,
          duration: String(duration), // fal expects the string "5" or "10", not a number
          enable_safety_checker: true
        }
      })

      const { error: insertErr } = await supabase.from('generation_jobs').insert({
        id: request_id,
        user_id: userId,
        prompt,
        enhanced_prompt: enhancedPrompt,
        type: 'video',
        status: 'processing',
        aspect_ratio,
        duration,
        credits_cost: req.creditsCost,
        api_cost_usd: ESTIMATED_COST_USD[req.creditsAction]
      })
      if (insertErr) throw insertErr

      await logTransaction(userId, 'debit', req.creditsCost, req.creditsAction, request_id)

      logger.info({
        jobId: request_id,
        userId,
        prompt: prompt.slice(0, 50)
      }, 'Video job created')

      res.status(202).json({
        job_id: request_id,
        status: 'processing',
        credits_remaining: req.creditsRemaining,
        is_free_video: req.isFreeVideo,
        free_videos_remaining: req.freeVideosRemaining,
        estimated_seconds: 60,
        poll_url: `/api/jobs/${request_id}`
      })

    } catch (err) {
      await req.refundCredits()
      await logTransaction(userId, 'refund', req.creditsCost, req.creditsAction, null)
      logger.error({ err, userId }, 'Video generation failed')
      res.status(500).json({ error: 'Generation failed. Credits refunded.' })
    }
  }
)

// ── Image Generation ──────────────────────────────────────────
router.post('/image',
  identify,
  generationLimiter,
  validate(imageSchema),
  requireCredits('image'),
  async (req, res) => {
    const { prompt, aspect_ratio } = req.body
    const userId = req.user.id

    try {
      const enhancedPrompt = await enhancePrompt(prompt, 'image')

      const dimensionMap = {
        '16:9': { width: 1344, height: 768 },
        '9:16': { width: 768, height: 1344 },
        '1:1':  { width: 1024, height: 1024 }
      }
      const { width, height } = dimensionMap[aspect_ratio]

      if (!process.env.STABILITY_API_KEY) {
        throw new Error('Stability AI is not configured (STABILITY_API_KEY missing)')
      }

      const fd = new FormData()
      fd.append('prompt', enhancedPrompt)
      fd.append('output_format', 'webp')
      fd.append('width', String(width))
      fd.append('height', String(height))
      fd.append('steps', '40')

      const stabRes = await fetch(
        'https://api.stability.ai/v2beta/stable-image/generate/ultra',
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.STABILITY_API_KEY}`,
            'Accept': 'image/*'
          },
          body: fd,
          signal: AbortSignal.timeout(30000)
        }
      )

      if (!stabRes.ok) {
        const errData = await stabRes.json().catch(() => ({}))
        throw new Error(errData.errors?.[0] || `Stability API error ${stabRes.status}`)
      }

      const buffer = Buffer.from(await stabRes.arrayBuffer())
      const key = imageKey(userId, Date.now())
      const imageUrl = await uploadBuffer(buffer, key, 'image/webp')

      const jobId = `img_${Date.now()}_${userId.slice(0, 8)}`

      const { error: insertErr } = await supabase.from('generation_jobs').insert({
        id: jobId,
        user_id: userId,
        prompt,
        enhanced_prompt: enhancedPrompt,
        type: 'image',
        status: 'complete',
        video_url: imageUrl,
        aspect_ratio,
        credits_cost: req.creditsCost,
        api_cost_usd: ESTIMATED_COST_USD.image
      })
      if (insertErr) throw insertErr

      await logTransaction(userId, 'debit', req.creditsCost, 'image', jobId)

      res.json({
        image_url: imageUrl,
        credits_remaining: req.creditsRemaining
      })

    } catch (err) {
      await req.refundCredits()
      await logTransaction(userId, 'refund', req.creditsCost, 'image', null)
      logger.error({ err, userId }, 'Image generation failed')
      res.status(500).json({ error: err.message })
    }
  }
)

export default router
