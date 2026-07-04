import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { useGeneration } from '../hooks/useGeneration'
import { ALL_TOOLS } from '../data/tools'

const PRESETS = ALL_TOOLS.map(t => ({
  id: t.id,
  label: t.preset || t.title,
  category: t.category,
  emoji: t.category === 'VIDEO' ? '🎬' : t.category === 'IMAGE' ? '🖼️' : t.category === 'AUDIO' ? '🎙️' : '🤖',
  credits: t.credits,
  badge: t.badge,
}))

const RATIOS = [
  { label: '16:9', icon: '▬', desc: 'YouTube / Desktop' },
  { label: '9:16', icon: '▮', desc: 'Reels / Shorts' },
  { label: '1:1',  icon: '■', desc: 'Instagram Feed' },
  { label: '4:5',  icon: '▩', desc: 'Portrait Feed' },
]

// The Replicate video model only supports very short clips (see
// novamorph-api/middleware/validate.js's videoSchema: duration 5-10s) —
// offering longer options here would silently get clamped server-side.
const DURATIONS = [5, 10]
const STYLES    = ['Cinematic', 'Documentary', 'Commercial', 'Music Video', 'Vlog', 'Educational']
const VOICE_LANGS = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Japanese', 'Arabic', 'Portuguese']

const CREDITS_TOTAL = 200
const creditsUsed   = 55

export default function CreatorCanvas({ navigate, preset: initialPreset, onLoginRequired }) {
  const showToast = useToast()
  const { session } = useAuth()

  const [prompt,     setPrompt]    = useState(typeof initialPreset === 'string' && !PRESETS.find(p => p.label === initialPreset) ? initialPreset : '')
  const [charCount,  setCharCount] = useState(prompt.length)
  const MAX_CHARS = 800

  const [selectedPreset, setPreset]   = useState(initialPreset || PRESETS[0].label)
  const [ratio,          setRatio]    = useState('16:9')
  const [duration,       setDuration] = useState(5)
  const [style,          setStyle]    = useState('Cinematic')
  const [voiceLang,      setVoiceLang]= useState('English')
  const [smartSeam,      setSmartSeam]= useState(true)

  const [activeTab,      setActiveTab]     = useState('Settings')

  const textareaRef = useRef(null)

  const selectedPresetObj = PRESETS.find(p => p.label === selectedPreset) || PRESETS[0]
  const genType = selectedPresetObj.category === 'IMAGE' ? 'image' : 'video'
  const { status, result, progress, error: genError, creditsRemaining, generate: runGenerate, reset: resetGeneration } = useGeneration(genType)
  const generating = status === 'submitting'
  const processing = status === 'processing'
  const complete   = status === 'complete'

  const remaining  = creditsRemaining ?? (CREDITS_TOTAL - creditsUsed)
  // Mirrors the backend's flat CREDIT_COSTS table (novamorph-api/lib/redis.js) —
  // video >5s costs more than a short clip; images are a flat 1 credit.
  const totalCost  = genType === 'image' ? 1 : (duration > 5 ? 25 : 15)

  const handlePromptChange = (e) => {
    const val = e.target.value.slice(0, MAX_CHARS)
    setPrompt(val)
    setCharCount(val.length)
  }

  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      showToast({ type: 'warning', title: 'Voice input', message: 'Speech recognition not supported in this browser.' })
      return
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    const sr = new SR()
    sr.lang = 'en-US'; sr.interimResults = false; sr.maxAlternatives = 1
    sr.onresult = (e) => {
      const t = e.results[0][0].transcript
      const combined = (prompt + ' ' + t).trim().slice(0, MAX_CHARS)
      setPrompt(combined); setCharCount(combined.length)
      textareaRef.current?.focus()
    }
    sr.onerror = () => showToast({ type: 'error', title: 'Voice error', message: 'Could not capture voice.' })
    sr.start()
    showToast({ type: 'info', title: 'Listening…', message: 'Speak your video idea now.' })
  }

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      showToast({ type: 'warning', title: 'Add a prompt', message: 'Describe your video idea first.' })
      textareaRef.current?.focus()
      return
    }
    if (!session) {
      showToast({ type: 'info', title: 'Sign in to generate', message: 'Create a free account to start generating videos.' })
      onLoginRequired?.()
      return
    }

    const params = genType === 'video'
      ? { prompt, aspect_ratio: ratio, duration: Math.min(Math.max(duration, 5), 10), preset: selectedPreset }
      : { prompt, aspect_ratio: ratio }

    await runGenerate(params)
  }

  // Surface hook-driven success/failure as toasts once per transition.
  useEffect(() => {
    if (status === 'complete') {
      showToast({ type: 'success', title: genType === 'video' ? 'Video ready!' : 'Image ready!', message: 'Your creation finished rendering.' })
    } else if (status === 'failed') {
      showToast({ type: 'error', title: 'Generation failed', message: genError || 'Please try again.' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  return (
    <div className="min-h-screen">
      {/* Studio header */}
      <div className="relative border-b border-white/[0.06] bg-surface/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-5 md:px-8 lg:px-12 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('discovery')}
              className="flex items-center gap-1.5 text-[13px] text-text-muted hover:text-white transition-colors"
            >
              ← Back
            </button>
            <div className="w-px h-4 bg-white/10" />
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-accent/20 border border-accent/30 flex items-center justify-center text-[14px]">⚡</div>
              <div>
                <div className="text-[15px] font-bold text-white leading-none">Creator Studio</div>
                <div className="text-[11px] text-text-muted mt-0.5">{totalCost} cr per render · {remaining} cr remaining</div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Credits bar */}
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg glass border border-white/[0.07]">
              <div className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-accent" style={{ width: `${(remaining / CREDITS_TOTAL) * 100}%` }} />
              </div>
              <span className="text-[11px] text-text-muted">{remaining} / {CREDITS_TOTAL}</span>
            </div>
            <button
              onClick={() => navigate('projects')}
              className="px-3 py-1.5 rounded-lg glass border border-white/[0.07] text-[12px] font-semibold text-text-muted hover:text-white transition-colors"
            >
              My Projects
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 lg:px-12 py-8">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6">

          {/* ── LEFT: main inputs ── */}
          <div className="flex flex-col gap-5">

            {/* Prompt */}
            <div className="glass rounded-2xl border border-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.05]">
                <div className="flex items-center gap-2">
                  <span className="text-accent text-[14px]">✦</span>
                  <span className="text-[13px] font-semibold text-white">Your video idea</span>
                </div>
                <button
                  onClick={handleVoiceInput}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] text-[11px] text-text-muted hover:text-white hover:border-accent/30 transition-all"
                >
                  🎙️ Voice
                </button>
              </div>
              <div className="p-4">
                <textarea
                  id="cc-prompt"
                  ref={textareaRef}
                  rows={5}
                  placeholder="Describe your video in detail — tone, audience, platform, style…&#10;e.g. 'A 30-second cinematic product reveal for a luxury watch brand, slow motion drops, dark studio lighting'"
                  value={prompt}
                  onChange={handlePromptChange}
                  className="w-full bg-transparent text-[14px] text-white placeholder:text-white/25 resize-none focus:outline-none leading-relaxed"
                />
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/[0.04]">
                  <div className="flex items-center gap-2">
                    {prompt.trim() && (
                      <span className="text-[11px] text-accent bg-accent/10 px-2 py-0.5 rounded-full">
                        {prompt.trim().split(/\s+/).length} words
                      </span>
                    )}
                  </div>
                  <span className={`text-[11px] tabular-nums ${charCount > MAX_CHARS * 0.9 ? 'text-yellow-400' : 'text-text-muted'}`}>
                    {charCount} / {MAX_CHARS}
                  </span>
                </div>
              </div>
            </div>

            {/* Tool preset selector */}
            <div className="glass rounded-2xl border border-white/[0.07] p-5">
              <div className="flex items-center justify-between mb-4">
                <span className="text-[13px] font-semibold text-white">AI Tool</span>
                <span className="text-[11px] text-text-muted">{PRESETS.length} tools available</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {PRESETS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => { setPreset(p.label); resetGeneration() }}
                    className={`relative flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all ${
                      selectedPreset === p.label
                        ? 'bg-accent/10 border-accent/40 text-accent'
                        : 'bg-white/[0.02] border-white/[0.06] text-text-muted hover:text-white hover:border-white/20 hover:bg-white/[0.04]'
                    }`}
                  >
                    {p.badge && (
                      <span className={`absolute top-1.5 right-1.5 text-[8px] font-bold px-1 py-0.5 rounded-full ${
                        p.badge === 'HOT' ? 'bg-red-500/20 text-red-400' : 'bg-accent/20 text-accent'
                      }`}>{p.badge}</span>
                    )}
                    <span className="text-[16px]">{p.emoji}</span>
                    <span className="text-[11px] font-semibold leading-tight line-clamp-2">{p.label}</span>
                    <span className={`text-[9px] ${selectedPreset === p.label ? 'text-accent/70' : 'text-white/25'}`}>{p.credits} cr</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Settings */}
            <div className="glass rounded-2xl border border-white/[0.07] p-5">
              <div className="flex items-center gap-3 mb-5">
                {['Settings', 'Style', 'Voice'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`relative px-3 py-1 rounded-full text-[12px] font-semibold transition-colors ${
                      activeTab === tab ? 'text-black' : 'text-text-muted hover:text-white'
                    }`}
                  >
                    {activeTab === tab && (
                      <motion.div layoutId="studio-tab" className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 400, damping: 35 }} />
                    )}
                    <span className="relative z-10">{tab}</span>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                {activeTab === 'Settings' && (
                  <motion.div key="settings" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
                    <div className="grid grid-cols-2 gap-5">
                      {/* Aspect ratio */}
                      <div>
                        <label className="block text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-3">Aspect Ratio</label>
                        <div className="flex flex-col gap-1.5">
                          {RATIOS.map(r => (
                            <button
                              key={r.label}
                              onClick={() => setRatio(r.label)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-all ${
                                ratio === r.label
                                  ? 'bg-accent/10 border-accent/30 text-accent'
                                  : 'border-white/[0.06] bg-white/[0.02] text-text-muted hover:text-white hover:border-white/15'
                              }`}
                            >
                              <span className="text-[15px] w-4 text-center">{r.icon}</span>
                              <div>
                                <div className="text-[12px] font-semibold leading-none">{r.label}</div>
                                <div className={`text-[10px] mt-0.5 ${ratio === r.label ? 'text-accent/60' : 'text-white/30'}`}>{r.desc}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Duration */}
                      <div>
                        <label className="block text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-3">Duration</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {DURATIONS.map(d => (
                            <button
                              key={d}
                              onClick={() => setDuration(d)}
                              className={`py-2 rounded-xl border text-[12px] font-semibold transition-all ${
                                duration === d
                                  ? 'bg-accent/10 border-accent/30 text-accent'
                                  : 'border-white/[0.06] bg-white/[0.02] text-text-muted hover:text-white hover:border-white/15'
                              }`}
                            >
                              {d}s
                            </button>
                          ))}
                        </div>
                        {/* SmartSeam */}
                        <div className="mt-4 flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <div>
                            <div className="text-[12px] font-semibold text-white">SmartSeam™</div>
                            <div className="text-[10px] text-text-muted mt-0.5">AI scene blending</div>
                          </div>
                          <button
                            role="switch"
                            aria-checked={smartSeam}
                            onClick={() => setSmartSeam(s => !s)}
                            className={`relative inline-flex w-9 h-5 rounded-full transition-colors ${smartSeam ? 'bg-accent' : 'bg-white/[0.12]'}`}
                          >
                            <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${smartSeam ? 'translate-x-4' : 'translate-x-0'}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'Style' && (
                  <motion.div key="style" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
                    <label className="block text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-3">Visual Style</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {STYLES.map(s => (
                        <button
                          key={s}
                          onClick={() => setStyle(s)}
                          className={`py-2.5 px-3 rounded-xl border text-[12px] font-semibold transition-all ${
                            style === s
                              ? 'bg-accent/10 border-accent/30 text-accent'
                              : 'border-white/[0.06] bg-white/[0.02] text-text-muted hover:text-white hover:border-white/15'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {activeTab === 'Voice' && (
                  <motion.div key="voice" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
                    <label className="block text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-3">AI Voice Language</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {VOICE_LANGS.map(l => (
                        <button
                          key={l}
                          onClick={() => setVoiceLang(l)}
                          className={`py-2.5 px-3 rounded-xl border text-[12px] font-semibold transition-all ${
                            voiceLang === l
                              ? 'bg-accent/10 border-accent/30 text-accent'
                              : 'border-white/[0.06] bg-white/[0.02] text-text-muted hover:text-white hover:border-white/15'
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Generate CTA */}
            <motion.button
              onClick={handleGenerate}
              disabled={generating || processing}
              className="w-full py-4 rounded-2xl bg-accent text-black text-[15px] font-bold hover:bg-accent-hover active:scale-[0.99] transition-all hover:shadow-glow disabled:opacity-60 flex items-center justify-center gap-2.5"
              whileHover={{ scale: (generating || processing) ? 1 : 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              {generating || processing ? (
                <>
                  <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60" />
                  </svg>
                  {generating ? 'Submitting…' : `Generating ${genType}… ${Math.round(progress)}%`}
                </>
              ) : (
                <>⚡ Generate {genType === 'video' ? 'Video' : 'Image'} — {totalCost} credits</>
              )}
            </motion.button>

            {/* Generation result */}
            <AnimatePresence>
              {(processing || complete || status === 'failed') && (
                <motion.div
                  className="glass rounded-2xl border border-accent/20 overflow-hidden p-5"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <span className={`w-1.5 h-1.5 rounded-full ${status === 'failed' ? 'bg-red-400' : 'bg-accent animate-pulse2'}`} />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      {status === 'failed' ? 'Generation failed' : complete ? `${genType === 'video' ? 'Video' : 'Image'} ready` : 'Rendering'}
                    </span>
                  </div>

                  {processing && (
                    <div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden mb-2">
                        <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${progress}%` }} transition={{ ease: 'linear' }} />
                      </div>
                      <p className="text-[12px] text-text-muted">
                        {genType === 'video'
                          ? 'Video models can take 45–90s, longer on a cold start.'
                          : 'Almost there…'}
                      </p>
                    </div>
                  )}

                  {status === 'failed' && (
                    <p className="text-[13px] text-red-400">{genError || 'Something went wrong. Credits were refunded.'}</p>
                  )}

                  {complete && result && (
                    <>
                      {genType === 'video' ? (
                        <video src={result} controls className="w-full rounded-xl bg-black" style={{ maxHeight: 360 }} />
                      ) : (
                        <img src={result} alt={prompt} className="w-full rounded-xl" />
                      )}
                      <button
                        onClick={() => navigate('projects')}
                        className="mt-4 w-full py-3 rounded-xl bg-accent text-black text-[13px] font-bold hover:bg-accent-hover transition-all"
                      >
                        Open in Projects →
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── RIGHT: sidebar ── */}
          <div className="flex flex-col gap-4">

            {/* Preview */}
            <div className="glass rounded-2xl border border-white/[0.07] overflow-hidden">
              <div className="flex items-center gap-1.5 px-4 py-3 border-b border-white/[0.05]">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
                <span className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
                <span className="text-[11px] text-text-muted ml-1.5">Preview · {ratio}</span>
              </div>
              <div
                className="relative flex items-center justify-center bg-black"
                style={{
                  aspectRatio: ratio === '9:16' ? '9/16' : ratio === '1:1' ? '1/1' : ratio === '4:5' ? '4/5' : '16/9',
                  maxHeight: 240,
                }}
              >
                {/* Background grid */}
                <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.6) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.6) 1px,transparent 1px)', backgroundSize: '24px 24px' }} />

                {complete && result ? (
                  genType === 'video' ? (
                    <video src={result} muted loop autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
                  ) : (
                    <img src={result} alt={prompt} className="absolute inset-0 w-full h-full object-cover" />
                  )
                ) : (processing || generating) ? (
                  <motion.div
                    className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div className="text-[28px] mb-2">🎬</div>
                    <div className="text-[10px] text-text-muted mt-1">{duration}s · {ratio}</div>
                    <div className="mt-2 w-3/4">
                      <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                        <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${progress}%` }} transition={{ ease: 'linear' }} />
                      </div>
                      <div className="text-[9px] text-text-muted mt-1">{Math.round(progress)}% rendered</div>
                    </div>
                  </motion.div>
                ) : (
                  <div className="text-center px-6 py-4">
                    <div className="text-[32px] mb-2 opacity-40">🎞️</div>
                    <div className="text-[11px] text-text-muted">Preview after generation</div>
                  </div>
                )}
              </div>
            </div>

            {/* Credit estimate */}
            <div className="glass rounded-2xl border border-white/[0.07] p-4">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-[13px] font-semibold text-white">Credit Estimate</span>
                <span className="ml-auto text-[11px] font-bold text-accent">{totalCost} cr total</span>
              </div>
              <div className="flex flex-col gap-2 text-[12px]">
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">{genType === 'image' ? 'Image generation' : `Video render (${duration}s)`}</span>
                  <span className="text-white font-semibold">{totalCost} cr</span>
                </div>
                <div className="border-t border-white/[0.06] mt-1 pt-2 flex justify-between items-center">
                  <span className="text-white font-semibold">Total</span>
                  <span className={`font-bold text-[13px] ${totalCost > remaining ? 'text-red-400' : 'text-accent'}`}>{totalCost} cr</span>
                </div>
                {totalCost > remaining && (
                  <div className="flex items-center gap-1.5 text-[11px] text-red-400 bg-red-400/10 px-2.5 py-1.5 rounded-lg border border-red-400/20">
                    ⚠ Not enough credits —&nbsp;
                    <button onClick={() => navigate('pricing')} className="underline underline-offset-2 hover:text-red-300">Upgrade</button>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                  {remaining} credits remaining
                </div>
              </div>
            </div>

            {/* Quick launch */}
            <div className="glass rounded-2xl border border-white/[0.07] p-4">
              <div className="text-[13px] font-semibold text-white mb-3">Trending Tools</div>
              <div className="flex flex-col gap-1.5">
                {ALL_TOOLS.filter(t => t.badge === 'HOT' || t.badge === 'NEW').slice(0, 4).map(t => (
                  <button
                    key={t.id}
                    onClick={() => { setPreset(t.preset || t.title); resetGeneration() }}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] hover:border-accent/30 hover:bg-white/[0.05] transition-all group"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-text-muted group-hover:text-white transition-colors truncate">{t.title}</div>
                      <div className="text-[10px] text-white/25 group-hover:text-text-muted transition-colors">{t.credits} cr</div>
                    </div>
                    <span className={`shrink-0 ml-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                      t.badge === 'HOT' ? 'bg-red-500/20 text-red-400' : 'bg-accent/20 text-accent'
                    }`}>{t.badge}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tips */}
            <div className="glass rounded-2xl border border-white/[0.07] p-4">
              <div className="text-[13px] font-semibold text-white mb-3">💡 Pro Tips</div>
              <ul className="flex flex-col gap-2.5">
                {[
                  'Mention tone, audience, and platform for better results',
                  'Enable SmartSeam™ for seamless scene transitions',
                  'Use Voice input to speak your idea naturally',
                  'Longer, detailed prompts yield richer breakdowns',
                ].map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-[12px] text-text-muted">
                    <span className="text-accent/60 shrink-0 mt-0.5">→</span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
