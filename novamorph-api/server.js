import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import generateRouter from './routes/generate.js'
import jobsRouter from './routes/jobs.js'
import creditsRouter from './routes/credits.js'
import showcaseRouter from './routes/showcase.js'
import webhooksRouter from './routes/webhooks.js'
import { globalLimiter } from './middleware/rateLimit.js'
import { logger } from './lib/logger.js'

const app = express()

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}))

// CORS — strict origin whitelist
app.use(cors({
  origin: (origin, cb) => {
    const allowed = [
      process.env.FRONTEND_URL,
      'http://localhost:5173',
      'http://localhost:3000'
    ].filter(Boolean)
    if (!origin || allowed.includes(origin)) return cb(null, true)
    cb(new Error(`CORS blocked: ${origin}`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

// Capture the exact raw request bytes alongside the parsed body — the
// Replicate webhook signature is computed over the raw payload, and
// re-serializing req.body would almost never byte-match it.
app.use(express.json({
  limit: '16kb',
  verify: (req, _res, buf) => { req.rawBody = buf.toString('utf8') }
}))

// Global rate limit — per IP
app.use(globalLimiter)

// Routes
app.use('/api/generate', generateRouter)
app.use('/api/jobs', jobsRouter)
app.use('/api/credits', creditsRouter)
app.use('/api/showcase', showcaseRouter)
app.use('/api/webhooks', webhooksRouter)

// Health + readiness
app.get('/health', (_, res) => res.json({
  ok: true,
  ts: new Date().toISOString()
}))

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Global error handler
app.use((err, req, res, _next) => {
  logger.error({ err, path: req.path }, 'Unhandled error')
  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message
  })
})

const PORT = parseInt(process.env.PORT) || 3001
app.listen(PORT, () => {
  logger.info({ port: PORT }, 'NovaMorph API running')
})
