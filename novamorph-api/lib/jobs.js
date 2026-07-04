import { supabase } from './supabase.js'
import { uploadFromUrl, videoKey } from './r2.js'
import { refundCredits } from './redis.js'
import { logger } from './logger.js'

// Shared between the polling route (routes/jobs.js) and the Replicate
// webhook receiver (routes/webhooks.js) — both need to do the exact same
// thing once a prediction succeeds: pull the (temporary) Replicate output
// URL down, re-host it permanently in R2, and publish it to the showcase.
export async function finalizeCompletedJob({ jobId, userId, job, sourceUrl }) {
  if (!sourceUrl) throw new Error('No output URL from Replicate')

  const key = videoKey(userId, jobId)
  const permanentUrl = await uploadFromUrl(sourceUrl, key)

  const [jobUpdate, showcaseInsert] = await Promise.all([
    supabase.from('generation_jobs')
      .update({ status: 'complete', video_url: permanentUrl })
      .eq('id', jobId),
    supabase.from('generated_videos').insert({
      job_id: jobId,
      user_id: userId,
      prompt: job.prompt,
      video_url: permanentUrl,
      is_public: true,
      created_at: new Date().toISOString()
    })
  ])

  if (jobUpdate.error) throw jobUpdate.error
  if (showcaseInsert.error) {
    // The job itself succeeded — don't fail the caller over the
    // showcase insert, just log it for follow-up.
    logger.error({ err: showcaseInsert.error, jobId }, 'Showcase insert failed')
  }

  logger.info({ jobId, userId }, 'Video job completed')
  return permanentUrl
}

export async function failJob({ jobId, userId, creditsCost }) {
  await Promise.all([
    supabase.from('generation_jobs')
      .update({ status: 'failed' })
      .eq('id', jobId),
    refundCredits(userId, creditsCost)
  ])
  logger.warn({ jobId }, 'Video job failed — credits refunded')
}
