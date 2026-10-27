/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025-2026 Yieno AI. All Rights Reserved.
 */
// api/_lib/limits.js — ONE switch for every usage limit that can stop a request.
//
// TESTING MODE (default): limits are OFF, so nothing blocks a tester — no daily image/music/chat/video caps,
// no site-wide caps, no "videos already generating" guard, no per-minute request limiter.
// Stars are still charged and failures still refunded; only the *stoppages* are removed.
//
// BEFORE LAUNCH set ENFORCE_LIMITS=1 in Vercel. That brings back, with their own env knobs:
//   DAILY_FREE_GENERATIONS (per-user images/day), MAX_DAILY_IMAGE_GENERATIONS / MAX_DAILY_AUDIO_GENERATIONS /
//   MAX_DAILY_VIDEO_GENERATIONS (site-wide), MAX_DAILY_VIDEOS_PER_USER, DAILY_FREE_CHAT_MESSAGES,
//   the 2-videos-at-once guard, and the request rate limits in api/_lib/rateLimit.js.
export const limitsEnforced = (env = process.env) => env.ENFORCE_LIMITS === '1';
