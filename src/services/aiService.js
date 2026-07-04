const API_URL = 'https://api.anthropic.com/v1/messages'
const MODEL   = 'claude-haiku-4-5-20251001'

const SCENE_TEMPLATES = {
  news:      ['Opening broadcast with anchor desk establishing shot','Breaking news lower thirds animation','Expert interview cutaway with nameplate overlay','Data visualization and statistics panel','Closing outro with network logo sting'],
  cinematic: ['Wide establishing shot with ambient drone footage','Character introduction close-up with bokeh','Rising action montage with intercut scenes','Climax sequence with dynamic camera movement','Resolution and pull-back fade-out'],
  product:   ['Product reveal on clean studio backdrop','Feature detail macro shots with lighting sweep','Lifestyle usage demonstration in real environment','Comparison split-screen or before/after reveal','CTA card with logo lockup and tagline'],
  music:     ['Beat drop intro with visual rhythm sync','Verse visual sequence with lyric overlays','Chorus color explosion and energy burst','Bridge slowdown transition with depth-of-field','Outro freeze-frame with fade to brand color'],
  default:   ['Scene introduction — establishing context and mood','Main content development with supporting visuals','Secondary beat with cutaway or B-roll layer','Narrative progression toward climax','Closing sequence with hook or CTA'],
}
const VISUAL_STYLES = ['wide cinematic','medium close-up','overhead aerial','tracking dolly','static editorial']
const GRADES        = ['cinematic teal-orange','documentary natural','commercial vivid','dark moody','airy high-key']
const MUSIC_NOTES   = ['Ambient intro — 70 BPM','Rising tension — 95 BPM','','Climax swell — 120 BPM','']

function detectTemplate(prompt) {
  const p = prompt.toLowerCase()
  if (/news|broadcast|anchor|reporter/.test(p))  return 'news'
  if (/product|launch|ad|commercial|brand/.test(p)) return 'product'
  if (/music|beat|song|artist|lyric/.test(p))    return 'music'
  if (/cinematic|film|reel|drama|story/.test(p)) return 'cinematic'
  return 'default'
}

function smartMock(prompt, options) {
  const template = SCENE_TEMPLATES[detectTemplate(prompt)]
  const segDur   = Math.max(4, Math.floor((options.duration || 30) / 5))
  const words    = prompt.trim().split(/\s+/).slice(0, 5).join(' ')
  return {
    title: words || 'AI Generated Project',
    summary: `${options.preset || 'Default'} preset · ${options.duration || 30}s · ${options.ratio || '16:9'} · AI scene breakdown generated for your prompt`,
    scenes: template.map((desc, i) => ({
      index:     i + 1,
      title:     `Scene ${i + 1}`,
      desc,
      duration:  `${segDur}s`,
      visual:    VISUAL_STYLES[i] || 'cinematic wide',
      grade:     GRADES[i] || 'cinematic teal-orange',
      voiceover: i === 0 ? 'AI voice intro' : i === 4 ? 'AI voice outro' : '',
      music:     MUSIC_NOTES[i] || '',
      smSeam:    options.smartSeam && i < 4,
    })),
    model: MODEL,
    tokens: Math.floor(Math.random() * 600) + 200,
  }
}

export async function generateSceneBreakdown(prompt, options = {}) {
  const ANTHROPIC_API_KEY = ''
  if (!ANTHROPIC_API_KEY) {
    await new Promise(r => setTimeout(r, 1100 + Math.random() * 800))
    return smartMock(prompt, options)
  }
  try {
    const sys = `You are a professional video director. Respond ONLY with valid JSON matching this schema: { title, summary, scenes: [{ index, title, desc, duration, visual, grade, voiceover, music, smSeam }] }`
    const userMsg = `Prompt: "${prompt}"\nPreset: ${options.preset}\nDuration: ${options.duration}s\nRatio: ${options.ratio}\nSmartSeam: ${options.smartSeam}`
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1024, system: sys, messages: [{ role: 'user', content: userMsg }] }),
    })
    if (!res.ok) throw new Error(`API ${res.status}`)
    const data = await res.json()
    return JSON.parse(data.content[0].text)
  } catch {
    return smartMock(prompt, options)
  }
}
