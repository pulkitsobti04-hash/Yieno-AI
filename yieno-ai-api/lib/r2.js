import {
  S3Client,
  PutObjectCommand
} from '@aws-sdk/client-s3'

// S3Client (used against R2's S3-compatible endpoint) doesn't validate
// credentials at construction — it only resolves them when a command is
// actually sent — so this is safe to import even before R2 is provisioned.
const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY,
    secretAccessKey: process.env.R2_SECRET_KEY
  }
})

const BUCKET = process.env.R2_BUCKET
const PUBLIC_URL = process.env.R2_PUBLIC_URL

function assertConfigured() {
  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_ACCESS_KEY || !process.env.R2_SECRET_KEY || !BUCKET || !PUBLIC_URL) {
    throw new Error('Cloudflare R2 is not configured (R2_ACCOUNT_ID / R2_ACCESS_KEY / R2_SECRET_KEY / R2_BUCKET / R2_PUBLIC_URL missing)')
  }
}

export async function uploadBuffer(buffer, key, contentType) {
  assertConfigured()
  await r2.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable'
  }))
  return `${PUBLIC_URL}/${key}`
}

export async function uploadFromUrl(sourceUrl, key) {
  const res = await fetch(sourceUrl, {
    signal: AbortSignal.timeout(30000)
  })
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`)

  const contentType = res.headers.get('content-type') || 'video/mp4'
  const buffer = Buffer.from(await res.arrayBuffer())

  return uploadBuffer(buffer, key, contentType)
}

export function videoKey(userId, jobId) {
  return `videos/${userId}/${jobId}.mp4`
}

export function imageKey(userId, timestamp) {
  return `images/${userId}/${timestamp}.webp`
}
