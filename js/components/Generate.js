// server/routes/generate.js
import express from 'express'
import { KlingAI } from '@kling-ai/sdk'
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { createClient } from '@supabase/supabase-js'

const router = express.Router()
const kling = new KlingAI({ apiKey: process.env.KLING_API_KEY })
const s3 = new S3Client({ region: process.env.AWS_REGION })
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

router.post('/video', async (req, res) => {
  const { prompt, aspectRatio, duration, userId } = req.body

  // Deduct credits before generation
  const { data: user, error } = await supabase
    .from('users')
    .select('credits')
    .eq('id', userId)
    .single()

  if (error || user.credits < 15) {
    return res.status(402).json({ 
      error: 'Insufficient credits' 
    })
  }

  // Deduct credits atomically
  await supabase.rpc('deduct_credits', { 
    user_id: userId, 
    amount: 15 
  })

  try {
    // Start generation on Kling
    const job = await kling.videos.generate({
      prompt,
      aspect_ratio: aspectRatio || '16:9',
      duration: duration || 5,
      model: 'kling-v1-5'
    })

    // Poll for completion
    let result = await pollJob(kling, job.id)

    // Upload to S3
    const key = `videos/${userId}/${Date.now()}.mp4`
    await s3.send(new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      Body: await fetch(result.video_url)
        .then(r => r.arrayBuffer()),
      ContentType: 'video/mp4',
      ACL: 'public-read'
    }))

    const publicUrl = 
      `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`

    // Save to DB for showcase feed
    await supabase.from('generated_videos').insert({
      user_id: userId,
      prompt,
      video_url: publicUrl,
      thumbnail_url: result.thumbnail_url,
      is_public: true, // shows in global feed
      created_at: new Date().toISOString()
    })

    res.json({ 
      success: true, 
      video_url: publicUrl,
      job_id: job.id
    })

  } catch (err) {
    // Refund credits on failure
    await supabase.rpc('add_credits', { 
      user_id: userId, 
      amount: 15 
    })
    res.status(500).json({ error: err.message })
  }
})

async function pollJob(client, jobId, maxAttempts = 60) {
  for (let i = 0; i < maxAttempts; i++) {
    const job = await client.videos.get(jobId)
    if (job.status === 'completed') return job
    if (job.status === 'failed') 
      throw new Error('Generation failed')
    await new Promise(r => setTimeout(r, 5000))
  }
  throw new Error('Generation timeout')
}

export default router
