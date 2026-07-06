/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
import { fal } from '@fal-ai/client'

// Same lazy-construction reasoning as lib/redis.js — don't crash the
// whole process at import time if FAL_KEY isn't set yet.
let _configured = false
export function getFal() {
  if (!process.env.FAL_KEY) {
    throw new Error('fal.ai is not configured (FAL_KEY missing)')
  }
  if (!_configured) {
    fal.config({ credentials: process.env.FAL_KEY })
    _configured = true
  }
  return fal
}

// Confirmed live against fal.ai docs on 2026-07-06 — model id, input
// schema and pricing all change over time on fal, so re-verify before
// bumping this rather than trusting memory.
export const VIDEO_MODEL_ID = 'fal-ai/wan-25-preview/text-to-video'

// Cheapest tier ($0.05/s at time of writing vs $0.10/s@720p, $0.15/s@1080p)
// — a 5s clip costs ~$0.25. Keep this the default; only raise it as a
// deliberate pricing decision, not an accident.
export const DEFAULT_RESOLUTION = '480p'
