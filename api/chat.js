/**
 * Yieno AI Platform — Proprietary Source Code
 * Copyright © 2025 Yieno AI. All Rights Reserved.
 */
// api/chat.js — POST { messages: [{role, content}, ...] } → streams a Groq
// chat completion back to the client as SSE. Vercel serverless (Node).
import { applyCors } from './_lib/cors.js';
import { limited, clientIp } from './_lib/rateLimit.js';
import { resolveIdentity } from './_lib/identify.js';
import { streamChat } from './_lib/groq.js';
import { reserveChatQuota, releaseChatQuota } from './_lib/credits.js';

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LEN = 4000;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identity = await resolveIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Sign in to chat with the assistant.' });
    return;
  }
  const { userId } = identity;
  if (await limited(req, res, `chat:${userId}`, { windowSeconds: 60, max: 20 })) return;

  const messages = req.body?.messages;
  if (!Array.isArray(messages) || !messages.length) {
    res.status(400).json({ error: 'messages array is required' });
    return;
  }
  if (messages.length > MAX_MESSAGES) {
    res.status(400).json({ error: `Too many messages (max ${MAX_MESSAGES})` });
    return;
  }
  const clean = [];
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string' || !m.content.trim()) {
      res.status(400).json({ error: 'Invalid message in messages array' });
      return;
    }
    if (m.content.length > MAX_MESSAGE_LEN) {
      res.status(400).json({ error: `Message too long (max ${MAX_MESSAGE_LEN} characters)` });
      return;
    }
    clean.push({ role: m.role, content: m.content.trim() });
  }

  // Chat costs 0 credits, but still needs a per-user daily cap — free for
  // the user doesn't mean free to abuse (this protects Groq's own rate
  // limits on our account, shared across every visitor).
  let quota;
  try {
    quota = await reserveChatQuota(userId);
  } catch (err) {
    res.status(503).json({ error: 'Chat is temporarily unavailable. Please try again shortly.' });
    return;
  }
  if (quota === 'USER_CAP') {
    res.status(429).json({ error: 'You’ve reached today’s chat limit. It resets at midnight UTC.' });
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });

  try {
    await streamChat(clean, (token) => {
      res.write(`data: ${JSON.stringify({ token })}\n\n`);
    });
    res.write('data: [DONE]\n\n');
  } catch (err) {
    await releaseChatQuota(userId).catch(() => {});
    const message = err.status === 429
      ? 'Chat is getting a lot of traffic right now. Please try again in a moment.'
      : 'Chat failed. Please try again.';
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
  } finally {
    res.end();
  }
}
