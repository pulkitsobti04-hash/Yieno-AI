import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const CYCLING_WORDS = ['Dominate.', 'Go Viral.', 'Stand Out.', 'Break Through.']

const QUICK_PROMPTS = [
  'Astronaut in neon jungle',
  'Dragon breathing violet fire',
  'Cyberpunk city in rain',
  'Tiger on the moon',
  'Wedding highlight reel',
]

const STATS = [
  { value: '2M+',   label: 'Videos created' },
  { value: '50K+',  label: 'Creators' },
  { value: '50+',   label: 'AI models' },
  { value: '4.9★',  label: 'Rating' },
]

export default function Hero({ navigate }) {
  const heroRef   = useRef(null)
  const spotRef   = useRef(null)
  const [wordIdx, setWordIdx]   = useState(0)
  const [prompt,  setPrompt]    = useState('')
  const [focused, setFocused]   = useState(false)

  // Cycle headline word
  useEffect(() => {
    const id = setInterval(() => setWordIdx(i => (i + 1) % CYCLING_WORDS.length), 2200)
    return () => clearInterval(id)
  }, [])

  // Cursor spotlight
  useEffect(() => {
    const hero = heroRef.current
    const spot = spotRef.current
    if (!hero || !spot || 'ontouchstart' in window) return
    const onMove = (e) => {
      const r = hero.getBoundingClientRect()
      spot.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;opacity:1`
    }
    const onLeave = () => { spot.style.opacity = '0' }
    hero.addEventListener('mousemove', onMove)
    hero.addEventListener('mouseleave', onLeave)
    return () => {
      hero.removeEventListener('mousemove', onMove)
      hero.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  const handleGenerate = () => {
    navigate({ view: 'creator', preset: prompt.trim() || undefined })
  }

  return (
    <section
      ref={heroRef}
      className="relative min-h-[clamp(60vh,72vh,720px)] pt-8 pb-8 sm:pt-10 sm:pb-10 px-5 text-center overflow-hidden"
    >
      {/* Background orbs */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="nm-orb absolute top-[-15%] left-[10%] w-[500px] h-[500px] bg-accent/8 animate-aurora" />
        <div className="nm-orb absolute bottom-[-10%] right-[5%] w-[400px] h-[400px] bg-indigo-500/6 animate-aurora" style={{ animationDelay: '4s' }} />
        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(16,185,129,0.06) 0%, transparent 70%)' }} />
        {/* Fine grid */}
        <div className="absolute inset-0 opacity-[0.025]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.8) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.8) 1px,transparent 1px)', backgroundSize: '48px 48px' }} />
      </div>

      {/* Cursor spotlight */}
      <div
        ref={spotRef}
        aria-hidden="true"
        className="absolute pointer-events-none z-0 opacity-0 transition-opacity duration-200"
        style={{ width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle,rgba(16,185,129,0.06) 0%,transparent 70%)', transform: 'translate(-50%,-50%)', left: 0, top: 0 }}
      />

      <div className="relative z-10 max-w-4xl mx-auto">
        {/* Badge */}
        <motion.div
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass border border-white/10 text-[12px] font-600 text-text-secondary mb-6 sm:mb-8"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="text-accent">✦</span>
          <span>50+ AI Models · 8 Platforms · Now in Beta</span>
          <span className="w-px h-3 bg-white/10" />
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
          <span className="text-accent font-700">Live</span>
        </motion.div>

        {/* Headline */}
        <h1 className="text-[clamp(40px,7.5vw,88px)] font-900 tracking-[-0.04em] leading-[0.95] mb-4 sm:mb-5">
          {['The AI platform', 'for creators who'].map((line, i) => (
            <motion.span
              key={line}
              className="block text-white"
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
            >
              {line}
            </motion.span>
          ))}
          <motion.span
            className="block"
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={wordIdx}
                className="inline-block bg-gradient-to-r from-accent via-emerald-300 to-teal-400 bg-clip-text text-transparent"
                initial={{ y: 36, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -36, opacity: 0 }}
                transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              >
                {CYCLING_WORDS[wordIdx]}
              </motion.span>
            </AnimatePresence>
          </motion.span>
        </h1>

        {/* Subtitle */}
        <motion.p
          className="text-[17px] text-text-muted mb-6 sm:mb-8 max-w-xl mx-auto leading-relaxed"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          Generate stunning AI videos in seconds. Zero editing skills needed.
        </motion.p>

        {/* Prompt bar */}
        <motion.div
          className="max-w-2xl mx-auto mb-3 sm:mb-4"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
        >
          <div
            className={`flex items-center glass rounded-2xl px-4 py-3 gap-3 border transition-all duration-200 ${
              focused ? 'border-accent/50 shadow-[0_0_0_3px_rgba(16,185,129,0.08)]' : 'border-white/[0.09]'
            }`}
          >
            <span className="text-[20px] shrink-0 select-none">✨</span>
            <input
              type="text"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleGenerate()}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Describe your video… e.g. astronaut in a neon jungle"
              className="flex-1 bg-transparent text-[15px] text-white placeholder:text-text-muted focus:outline-none"
            />
            <button
              onClick={handleGenerate}
              className="shrink-0 flex items-center gap-1.5 px-5 py-2 rounded-xl bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-colors"
            >
              Generate <span className="text-[16px] leading-none">⚡</span>
            </button>
          </div>
        </motion.div>

        {/* Quick prompts */}
        <motion.div
          className="flex flex-wrap gap-2 justify-center mb-8 sm:mb-10"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
        >
          {QUICK_PROMPTS.map(q => (
            <button
              key={q}
              onClick={() => setPrompt(q)}
              className="px-3 py-1 rounded-full text-[12px] font-500 text-text-muted bg-white/[0.04] border border-white/[0.06] hover:border-accent/30 hover:text-white hover:bg-white/[0.07] transition-all"
            >
              {q}
            </button>
          ))}
        </motion.div>

        {/* Stats */}
        <motion.div
          className="flex items-center justify-center gap-6 sm:gap-10 flex-wrap"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.75, ease: [0.16, 1, 0.3, 1] }}
        >
          {STATS.map((s, i) => (
            <div key={s.label} className="flex items-center gap-6 sm:gap-10">
              {i > 0 && <div className="w-px h-8 bg-white/[0.08] hidden sm:block" />}
              <div className="text-center">
                <div className="text-[22px] font-900 text-white tracking-tight leading-none mb-0.5">{s.value}</div>
                <div className="text-[11px] text-text-muted">{s.label}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Bottom fade into masonry */}
      <div className="absolute bottom-0 left-0 right-0 h-14 sm:h-16 bg-gradient-to-t from-base to-transparent pointer-events-none" aria-hidden="true" />
    </section>
  )
}
