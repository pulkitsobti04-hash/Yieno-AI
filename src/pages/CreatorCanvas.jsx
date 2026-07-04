import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { generateSceneBreakdown } from '../services/aiService'
import { ALL_TOOLS } from '../data/tools'

const PRESETS = ALL_TOOLS.map(t => ({
  id: t.id,
  label: t.preset || t.title,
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

const DURATIONS = [15, 30, 60, 90, 120, 180]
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
  const [duration,       setDuration] = useState(30)
  const [style,          setStyle]    = useState('Cinematic')
  const [voiceLang,      setVoiceLang]= useState('English')
  const [smartSeam,      setSmartSeam]= useState(true)

  const [generating,     setGenerating]    = useState(false)
  const [breakdown,      setBreakdown]     = useState(null)
  const [rendered,       setRendered]      = useState(false)
  const [renderProgress, setRenderProgress]= useState(0)
  const [activeTab,      setActiveTab]     = useState('Settings')

  const textareaRef = useRef(null)

  const selectedPresetObj = PRESETS.find(p => p.label === selectedPreset) || PRESETS[0]
  const remaining  = CREDITS_TOTAL - creditsUsed
  const totalCost  = selectedPresetObj.credits + 2 + (smartSeam ? 2 : 0)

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
    setGenerating(true); setBreakdown(null)
    try {
      const result = await generateSceneBreakdown(prompt, { preset: selectedPreset, duration, ratio, smartSeam })
      setBreakdown(result)
      showToast({ type: 'success', title: 'Scene breakdown ready!', message: `${result.scenes.length} scenes generated.` })
    } catch {
      showToast({ type: 'error', title: 'Generation failed', message: 'Please try again.' })
    } finally {
      setGenerating(false)
    }
  }

  const handleRender = () => {
    if (!breakdown) { showToast({ type: 'warning', title: 'Generate first', message: 'Create a scene breakdown before rendering.' }); return }
    setRendered(false); setRenderProgress(0)
    const iv = setInterval(() => {
      setRenderProgress(p => {
        if (p >= 100) {
          clearInterval(iv); setRendered(true)
          showToast({ type: 'success', title: 'Video rendered!', message: 'Your video is ready to preview.' })
          return 100
        }
        return p + 4 + Math.random() * 6
      })
    }, 120)
  }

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
                <div className="text-[11px] text-text-muted mt-0.5">{selectedPresetObj.credits} cr per render · {remaining} cr remaining</div>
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
                    onClick={() => setPreset(p.label)}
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
              disabled={generating}
              className="w-full py-4 rounded-2xl bg-accent text-black text-[15px] font-bold hover:bg-accent-hover active:scale-[0.99] transition-all hover:shadow-glow disabled:opacity-60 flex items-center justify-center gap-2.5"
              whileHover={{ scale: generating ? 1 : 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              {generating ? (
                <>
                  <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60" />
                  </svg>
                  Generating scene breakdown…
                </>
              ) : (
                <>⚡ Generate AI Scene Breakdown — {selectedPresetObj.credits + 2} credits</>
              )}
            </motion.button>

            {/* Breakdown output */}
            <AnimatePresence>
              {breakdown && (
                <motion.div
                  className="glass rounded-2xl border border-accent/20 overflow-hidden"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                >
                  {/* Breakdown header */}
                  <div className="flex items-start justify-between gap-3 p-5 border-b border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
                        <span className="text-[11px] font-semibold text-accent uppercase tracking-wider">Scene Breakdown</span>
                      </div>
                      <h3 className="text-[17px] font-bold text-white">{breakdown.title}</h3>
                      <p className="text-[12px] text-text-muted mt-1">{breakdown.summary}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <span className="text-[10px] text-text-muted bg-white/[0.04] px-2 py-1 rounded-full border border-white/[0.06]">
                        {breakdown.scenes.length} scenes
                      </span>
                      <span className="text-[10px] text-text-muted">{breakdown.tokens} tokens</span>
                    </div>
                  </div>

                  {/* Scenes */}
                  <div className="p-5 flex flex-col gap-3">
                    {breakdown.scenes.map((scene, i) => (
                      <motion.div
                        key={scene.index}
                        className="flex items-start gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:border-accent/20 transition-colors"
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: i * 0.07 }}
                      >
                        <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                          <div className="w-7 h-7 rounded-full bg-accent/20 border border-accent/40 flex items-center justify-center text-[11px] font-bold text-accent">{scene.index}</div>
                          {i < breakdown.scenes.length - 1 && <div className="w-px flex-1 min-h-[14px] bg-accent/15 mt-1" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-[13px] font-semibold text-white">{scene.title}</span>
                            <span className="text-[10px] text-text-muted bg-white/[0.04] px-1.5 py-0.5 rounded border border-white/[0.06]">{scene.duration}</span>
                            {scene.smSeam && <span className="text-[10px] text-accent bg-accent/10 px-1.5 py-0.5 rounded border border-accent/20">SmartSeam™</span>}
                          </div>
                          <p className="text-[12px] text-text-muted leading-snug mb-2">{scene.desc}</p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {scene.visual && <span className="text-[10px] text-indigo-400 bg-indigo-400/10 px-1.5 py-0.5 rounded">{scene.visual}</span>}
                            {scene.grade  && <span className="text-[10px] text-yellow-400 bg-yellow-400/10 px-1.5 py-0.5 rounded">{scene.grade}</span>}
                            {scene.music  && <span className="text-[10px] text-text-muted">♪ {scene.music}</span>}
                            {scene.voiceover && <span className="text-[10px] text-accent/70 italic">{scene.voiceover}</span>}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Render bar */}
                  <div className="p-5 pt-0">
                    <button
                      onClick={handleRender}
                      disabled={renderProgress > 0 && renderProgress < 100}
                      className="w-full relative py-3.5 rounded-xl border font-semibold text-[14px] transition-all overflow-hidden disabled:opacity-60
                        bg-white/[0.04] border-white/10 text-white hover:bg-white/[0.08] hover:border-accent/30"
                    >
                      {renderProgress > 0 && renderProgress < 100 ? (
                        <>
                          <span className="relative z-10">Rendering… {Math.round(renderProgress)}%</span>
                          <motion.div
                            className="absolute inset-y-0 left-0 bg-accent/15"
                            initial={{ width: 0 }}
                            animate={{ width: `${renderProgress}%` }}
                            transition={{ ease: 'linear' }}
                          />
                        </>
                      ) : rendered ? (
                        '✅ Video Ready — open in Projects'
                      ) : (
                        '🎬 Render Video'
                      )}
                    </button>
                    {rendered && (
                      <button
                        onClick={() => navigate('projects')}
                        className="mt-2 w-full py-3 rounded-xl bg-accent text-black text-[13px] font-bold hover:bg-accent-hover transition-all"
                      >
                        Open in Projects →
                      </button>
                    )}
                  </div>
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

                {breakdown ? (
                  <motion.div
                    className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div className="text-[28px] mb-2">🎬</div>
                    <div className="text-[12px] font-semibold text-white">{breakdown.title}</div>
                    <div className="text-[10px] text-text-muted mt-1">{breakdown.scenes.length} scenes · {duration}s · {ratio}</div>
                    {rendered && (
                      <div className="mt-2.5 px-3 py-1 rounded-full bg-accent/20 border border-accent/30 text-accent text-[11px] font-semibold">
                        ✅ Rendered
                      </div>
                    )}
                    {renderProgress > 0 && renderProgress < 100 && (
                      <div className="mt-2 w-3/4">
                        <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                          <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${renderProgress}%` }} transition={{ ease: 'linear' }} />
                        </div>
                        <div className="text-[9px] text-text-muted mt-1">{Math.round(renderProgress)}% rendered</div>
                      </div>
                    )}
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
                  <span className="text-text-muted">Scene breakdown</span>
                  <span className="text-white font-semibold">2 cr</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Video render</span>
                  <span className="text-white font-semibold">{selectedPresetObj.credits} cr</span>
                </div>
                {smartSeam && (
                  <div className="flex justify-between items-center">
                    <span className="text-text-muted">SmartSeam™</span>
                    <span className="text-white font-semibold">2 cr</span>
                  </div>
                )}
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
                    onClick={() => setPreset(t.preset || t.title)}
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
