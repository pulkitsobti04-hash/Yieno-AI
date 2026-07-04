/**
 * NovaMorph — Express API Server
 * Handles video generation, credit management, and Supabase integration.
 *
 * Start: node server.js  (or: npm run server)
 * Requires: .env with SUPABASE_URL, SUPABASE_SERVICE_KEY, KLING_API_KEY,
 *           AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, S3_BUCKET
 */

import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import 'dotenv/config';

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ──────────────────────────────────────────────────
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*',
  methods: ['GET', 'POST', 'OPTIONS'],
}));
app.use(express.json());

// ── Supabase (service role — server-side only, never expose to client) ──
// Reads SUPABASE_URL from .env; falls back to NEXT_PUBLIC_SUPABASE_URL from .env.local
const supabase = createClient(
  process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  { auth: { persistSession: false } }
);

// ── S3 client ───────────────────────────────────────────────────
const s3    = new S3Client({
  region:      process.env.AWS_REGION,
  credentials: {
    accessKeyId:     process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

// ── Health check ────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

// ── POST /api/generate-video ────────────────────────────────────
app.post('/api/generate-video', async (req, res) => {
  const { prompt, aspectRatio = '16:9', duration = 5, toolId, userId } = req.body;

  if (!prompt || !userId) {
    return res.status(400).json({ error: 'prompt and userId are required' });
  }

  const CREDIT_COST = 15;

  // 1. Check balance
  const { data: user, error: userErr } = await supabase
    .from('users')
    .select('credits')
    .eq('id', userId)
    .single();

  if (userErr || !user) {
    return res.status(404).json({ error: 'User not found' });
  }
  if (user.credits < CREDIT_COST) {
    return res.status(402).json({ error: 'Insufficient credits', credits: user.credits });
  }

  // 2. Atomic credit deduction (returns false if balance check fails server-side)
  const { data: deducted } = await supabase.rpc('deduct_credits', {
    user_id: userId,
    amount:  CREDIT_COST,
  });

  if (!deducted) {
    return res.status(402).json({ error: 'Credit deduction failed — balance may have changed' });
  }

  try {
    // 3. Kick off generation on Kling REST API
    const job = await klingGenerate({ prompt, aspectRatio, duration });

    // 4. Poll until complete
    const result = await pollJob(job.id);

    // Kling returns works[0].resource_list[0].url for the video
    const klingVideoUrl = result.task_result?.videos?.[0]?.url ?? result.video_url;
    const klingThumbUrl = result.task_result?.videos?.[0]?.cover_image_url ?? null;

    // 5. Fetch rendered video and upload to S3
    const videoBuffer = Buffer.from(
      await fetch(klingVideoUrl).then(r => r.arrayBuffer())
    );
    const s3Key = `videos/${userId}/${Date.now()}.mp4`;

    await s3.send(new PutObjectCommand({
      Bucket:      process.env.S3_BUCKET,
      Key:         s3Key,
      Body:        videoBuffer,
      ContentType: 'video/mp4',
      ACL:         'public-read',
    }));

    const publicUrl = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

    // 6. Persist final asset to generated_videos table
    const { error: insertErr } = await supabase.from('generated_videos').insert({
      user_id:       userId,
      prompt,
      video_url:     publicUrl,
      thumbnail_url: klingThumbUrl,
      tool_id:       toolId ?? null,
      aspect_ratio:  aspectRatio,
      duration,
      is_public:     true,
    });

    if (insertErr) {
      console.error('DB insert failed:', insertErr.message);
    }

    return res.json({
      success:   true,
      video_url: publicUrl,
      job_id:    job.id,
    });

  } catch (err) {
    console.error('Generation error:', err.message);

    // Refund credits on any pipeline failure
    await supabase.rpc('add_credits', { user_id: userId, amount: CREDIT_COST });

    return res.status(500).json({ error: err.message });
  }
});

// ── Kling AI REST helpers ───────────────────────────────────────
const KLING_BASE = 'https://api.klingai.com/v1';

async function klingGenerate({ prompt, aspectRatio, duration }) {
  const res = await fetch(`${KLING_BASE}/videos/text2video`, {
    method:  'POST',
    headers: {
      'Authorization': `Bearer ${process.env.KLING_API_KEY}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      model:        'kling-v1-5',
      prompt,
      aspect_ratio: aspectRatio,
      duration,
    }),
  });
  if (!res.ok) throw new Error(`Kling start failed: ${res.status}`);
  const data = await res.json();
  return data.data;  // { id, status, ... }
}

async function pollJob(jobId, maxAttempts = 60, intervalMs = 5000) {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`${KLING_BASE}/videos/text2video/${jobId}`, {
      headers: { 'Authorization': `Bearer ${process.env.KLING_API_KEY}` },
    });
    const data = await res.json();
    const job  = data.data;
    if (job.task_status === 'succeed') return job;
    if (job.task_status === 'failed')  throw new Error('Kling generation failed');
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error('Generation timed out after 5 minutes');
}

// ── Start ───────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`NovaMorph API server running on http://localhost:${PORT}`);
});
