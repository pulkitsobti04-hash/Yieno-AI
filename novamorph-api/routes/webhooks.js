import { Router } from 'express'
import crypto from 'node:crypto'
import { supabase } from '../lib/supabase.js'
import { finalizeCompletedJob, failJob } from '../lib/jobs.js'
import { logger } from '../lib/logger.js'

const router = Router()

// Replicate signs webhooks using the same scheme as Svix: the body
// (exact raw bytes, not the re-serialized JSON) is HMAC-SHA256'd with the
// webhook secret and compared against the `webhook-signature` header.
// Requires REPLICATE_WEBHOOK_SECRET (from `replicate.com/account/webhooks`)
// and req.rawBody to be captured upstream (see server.js's express.json
// verify hook) — without the raw bytes, re-serializing the parsed body
// almost never byte-matches what was actually signed.
function verifyReplicateSignature(req) {
  const secret = process.env.REPLICATE_WEBHOOK_SECRET
  if (!secret) {
    logger.warn('REPLICATE_WEBHOOK_SECRET not set — rejecting webhook')
    return false
  }

  const id = req.get('webhook-id')
  const timestamp = req.get('webhook-timestamp')
  const signatureHeader = req.get('webhook-signature')
  if (!id || !timestamp || !signatureHeader || !req.rawBody) return false

  // Reject stale deliveries/replays outside a 5 minute window.
  const age = Math.abs(Date.now() / 1000 - Number(timestamp))
  if (!Number.isFinite(age) || age > 300) return false

  const secretBytes = Buffer.from(secret.split('_').pop(), 'base64')
  const signedContent = `${id}.${timestamp}.${req.rawBody}`
  const expected = crypto.createHmac('sha256', secretBytes)
    .update(signedContent)
    .digest('base64')

  return signatureHeader
    .split(' ')
    .map(part => part.split(',')[1])
    .filter(Boolean)
    .some(sig => {
      try {
        return crypto.timingSafeEqual(Buffer.from(sig, 'base64'), Buffer.from(expected, 'base64'))
      } catch {
        return false
      }
    })
}

router.post('/replicate', async (req, res) => {
  if (!verifyReplicateSignature(req)) {
    return res.status(401).json({ error: 'Invalid webhook signature' })
  }

  const prediction = req.body
  const jobId = prediction?.id

  // Always 200 once verified — Replicate retries on non-2xx, and a bad
  // jobId/lookup here is our problem to fix, not something retrying helps.
  if (!jobId) return res.status(200).json({ ok: true })

  const { data: job, error } = await supabase
    .from('generation_jobs')
    .select('*')
    .eq('id', jobId)
    .single()

  if (error || !job) {
    logger.warn({ jobId }, 'Webhook for unknown job')
    return res.status(200).json({ ok: true })
  }

  // Poll-based finalization may have already landed first — idempotent.
  if (job.status !== 'processing') {
    return res.status(200).json({ ok: true })
  }

  try {
    if (prediction.status === 'succeeded') {
      const sourceUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output
      await finalizeCompletedJob({ jobId, userId: job.user_id, job, sourceUrl })
    } else if (prediction.status === 'failed' || prediction.status === 'canceled') {
      await failJob({ jobId, userId: job.user_id, creditsCost: job.credits_cost })
    }
  } catch (err) {
    logger.error({ err, jobId }, 'Webhook finalization failed — polling will retry')
  }

  res.status(200).json({ ok: true })
})

export default router
