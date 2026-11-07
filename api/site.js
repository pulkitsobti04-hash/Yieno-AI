/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/site.js — two small, low-traffic, anonymous-or-simple endpoints
// merged into one function to stay under Vercel Hobby's 12-function cap
// (see the note at the top of api/billing.js for the full reasoning).
// Routed by HTTP method, since the two never overlap:
//   GET  — public, safe-to-expose config for the browser's Supabase client
//   POST { email, tool? } — joins a gated tool's "notify me" waitlist
import { applyCors } from './_lib/cors.js';
import { limited, clientIp } from './_lib/rateLimit.js';
import { getSupabase } from './_lib/supabase.js';
import { FREE_DAILY_STARS } from './_lib/allowance.js';
import handleAgent from './_lib/agentApi.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Matches toolsConfig.js view ids (e.g. 'video-frame', 'image-upscale').
// 'video' is the default for callers that predate per-tool tracking.
const TOOL_RE = /^[a-z0-9-]{1,40}$/;

async function handleConfig(req, res) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    res.status(503).json({ error: 'Auth is not configured yet' });
    return;
  }

  // The daily free allowance is shown to visitors who are not signed in yet, so it
  // has to come from the same env value api/billing.js tops balances up to.
  const freeDaily = FREE_DAILY_STARS;
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({
    supabaseUrl,
    supabaseAnonKey,
    freeDailyStars: freeDaily,
  });
}

async function handleNotifyVideo(req, res) {
  if (await limited(req, res, `waitlist:${clientIp(req)}`, { windowSeconds: 3600, max: 8 }, 'Too many sign-ups from this connection. Please try again later.')) return;
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'A valid email is required' });
    return;
  }
  const toolRaw = typeof req.body?.tool === 'string' ? req.body.tool.trim().toLowerCase() : '';
  const tool = TOOL_RE.test(toolRaw) ? toolRaw : 'video';

  try {
    const { error } = await getSupabase()
      .from('video_waitlist')
      .upsert({ email, tool }, { onConflict: 'email,tool', ignoreDuplicates: true });
    if (error) throw error;
    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not save your email. Please try again.' });
  }
}

export default async function handler(req, res) {
  // The private Agent API (server to server, see api/_lib/agentApi.js). vercel.json rewrites /api/agent/* to this file
  // because the project is at Vercel Hobby's 12-function cap. Answered before CORS on purpose: it sends no CORS headers,
  // so a browser can never call it cross-origin, and it needs the shared secret either way.
  if (req.query?.agent !== undefined) return handleAgent(req, res);

  if (applyCors(req, res)) return;

  if (req.method === 'GET') return handleConfig(req, res);
  if (req.method === 'POST') return handleNotifyVideo(req, res);

  res.status(405).json({ error: 'Method not allowed' });
}
