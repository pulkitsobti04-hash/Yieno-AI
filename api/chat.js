/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// api/chat.js — POST { messages: [{role, content}, ...] } → streams a Groq
// chat completion back to the client as SSE. Vercel serverless (Node).
import { applyCors } from './_lib/cors.js';
import { resolveIdentity } from './_lib/identify.js';
import { streamChat } from './_lib/groq.js';

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LEN = 4000;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const identityInfo = await resolveIdentity(req);
  if (!identityInfo) {
    res.status(401).json({ error: 'Missing identity (sign in or anonymous id required)' });
    return;
  }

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
    res.write(`data: ${JSON.stringify({ error: err.message || 'Chat failed' })}\n\n`);
  } finally {
    res.end();
  }
}
