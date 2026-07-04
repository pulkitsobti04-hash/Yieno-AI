import Anthropic from '@anthropic-ai/sdk'

// Same lazy-construction pattern as lib/redis.js / lib/replicate.js.
let _client = null
function client() {
  if (_client) return _client
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('Anthropic is not configured (ANTHROPIC_API_KEY missing)')
  }
  _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  return _client
}

// "claude-sonnet-4-6" (as originally specified) is not a real model id —
// pinned to the current Claude 5 family instead.
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5'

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
  const msg = await client().messages.create({
    model: MODEL,
    max_tokens: 300,
    system: INSTRUCTIONS[type] || INSTRUCTIONS.video,
    messages: [{ role: 'user', content: prompt }]
  })

  return msg.content[0].text.trim()
}
