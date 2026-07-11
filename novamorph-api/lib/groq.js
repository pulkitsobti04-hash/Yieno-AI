/**
 * NovaMorph Platform — Proprietary Source Code
 * Copyright © 2025 NovaMorph Inc. All Rights Reserved.
 */
// Prompt enhancement via Groq's OpenAI-compatible chat completions API
// (confirmed against Groq's live docs — base URL and model ids drift
// over time, re-verify before bumping rather than trusting memory).
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions'
const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'

const INSTRUCTIONS = {
  video: `You are a cinematic AI video prompt engineer.
    Transform the user's prompt into a detailed,
    cinematic video generation prompt.
    Include: camera movement, lighting style,
    color grading, pacing, visual style.
    Return ONLY the enhanced prompt. Max 200 words.`,
  image: `You are a professional AI image prompt engineer.
    Transform the user's prompt into a detailed image prompt.
    Include: composition, lighting, style, mood, technical details.
    Return ONLY the enhanced prompt. Max 150 words.`
}

export async function enhancePrompt(prompt, type = 'video') {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Groq is not configured (GROQ_API_KEY missing)')
  }

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 300,
      messages: [
        { role: 'system', content: INSTRUCTIONS[type] || INSTRUCTIONS.video },
        { role: 'user', content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(15000)
  })

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}))
    throw new Error(errData.error?.message || `Groq API error ${res.status}`)
  }

  const data = await res.json()
  const text = data.choices?.[0]?.message?.content
  if (!text) throw new Error('Groq returned no content')
  return text.trim()
}
