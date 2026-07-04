import { Router } from 'express'
import { supabase } from '../lib/supabase.js'
import { uploadBuffer, imageKey } from '../lib/r2.js'
import { enhancePrompt } from '../lib/claude.js'
import { getReplicate, VIDEO_MODEL_VERSION } from '../lib/replicate.js'
import { requireAuth } from '../middleware/auth.js'
import { requireCredits } from '../middleware/credits.js'
import { generationLimiter } from '../middleware/rateLimit.js'
import { validate, videoSchema, imageSchema } from '../middleware/validate.js'
import { logger } from '../lib/logger.js'

const router = Router()

// ── Video Generation ──────────────────────────────────────────
router.post('/video',
  requireAuth,
  generationLimiter,
  validate(videoSchema),
  requireCredits(req => req.body.duration > 5 ? 'video-10s' : 'video-5s'),
  async (req, res) => {
    const { prompt, aspect_ratio, duration } = req.body
    const userId = req.user.id

    try {
      const enhancedPrompt = await enhancePrompt(prompt, 'video')

      // Replicate async prediction — returns immediately with ID
      const prediction = await getReplicate().predictions.create({
        model: VIDEO_MODEL_VERSION,
        input: {
          prompt: enhancedPrompt,
          num_frames: Math.min(duration * 16, 81),
          aspect_ratio,
          sample_steps: 30,
          sample_guide_scale: 6,
          seed: Math.floor(Math.random() * 2147483647)
        },
        webhook: process.env.PUBLIC_API_URL
          ? `${process.env.PUBLIC_API_URL}/api/webhooks/replicate`
          : undefined,
        webhook_events_filter: ['completed']
      })

      const { error: insertErr } = await supabase.from('generation_jobs').insert({
        id: prediction.id,
        user_id: userId,
        prompt,
        enhanced_prompt: enhancedPrompt,
        type: 'video',
        status: 'processing',
        aspect_ratio,
        duration,
        credits_cost: req.creditsCost
      })
      if (insertErr) throw insertErr

      logger.info({
        jobId: prediction.id,
        userId,
        prompt: prompt.slice(0, 50)
      }, 'Video job created')

      res.status(202).json({
        job_id: prediction.id,
        status: 'processing',
        credits_remaining: req.creditsRemaining,
        estimated_seconds: 45,
        poll_url: `/api/jobs/${prediction.id}`
      })

    } catch (err) {
      await req.refundCredits()
      logger.error({ err, userId }, 'Video generation failed')
      res.status(500).json({ error: 'Generation failed. Credits refunded.' })
    }
  }
)

// ── Image Generation ──────────────────────────────────────────
router.post('/image',
  requireAuth,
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
        credits_cost: req.creditsCost
      })
      if (insertErr) throw insertErr

      res.json({
        image_url: imageUrl,
        credits_remaining: req.creditsRemaining
      })

    } catch (err) {
      await req.refundCredits()
      logger.error({ err, userId }, 'Image generation failed')
      res.status(500).json({ error: err.message })
    }
  }
)

export default router
