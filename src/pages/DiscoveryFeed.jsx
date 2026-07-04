import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useI18n } from '../context/I18nContext'
import Hero from '../components/Hero'
import VideoWall from '../components/VideoWall'
import LiveCommunityFeed from '../components/LiveCommunityFeed'
import { ALL_TOOLS } from '../data/tools'

// ──────────────────────────────────────────────────────────── MARQUEE STRIP ─
const MARQUEE_ITEMS = [
  '🎬 AI Video Generation','📱 Instagram Reels','📺 YouTube Shorts','💬 WhatsApp Automation',
  '🎙️ Voice Cloning','🌍 20+ Languages','⚡ 50+ AI Models','📘 Facebook Videos',
  '🎵 TikTok Content','💒 Wedding Highlights','🏆 Sports Reels','🛒 Product Ads',
]
function MarqueeStrip({ reverse = false }) {
  const items = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS]
  return (
    <div className="overflow-hidden border-y border-white/[0.04] py-3 bg-surface/20">
      <div
        className="flex w-max gap-8"
        style={{ animation: `marquee ${reverse ? '28s' : '22s'} linear infinite ${reverse ? 'reverse' : ''}` }}
        aria-hidden="true"
      >
        {items.map((text, i) => (
          <span key={i} className="text-[12px] text-text-muted font-500 whitespace-nowrap shrink-0">{text}</span>
        ))}
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────── TOOL CARD ─────
const BADGE_COLORS = {
  HOT: 'bg-red-500/20 text-red-400',
  NEW: 'bg-accent/20 text-accent',
}

function ToolCard({ tool, navigate, index }) {
  const videoRef = useRef(null)
  const [hovered, setHovered] = useState(false)

  const onEnter = () => {
    setHovered(true)
    const v = videoRef.current
    if (v && tool.previewVideo) {
      if (!v.src) v.src = tool.previewVideo
      v.play().catch(() => {})
    }
  }
  const onLeave = () => {
    setHovered(false)
    const v = videoRef.current
    if (v) { v.pause(); v.currentTime = 0 }
  }

  return (
    <motion.div
      className="nm-tool-card relative shrink-0 rounded-2xl overflow-hidden bg-surface border border-white/[0.06] cursor-pointer group"
      style={{ flex: '0 0 200px', minWidth: 200 }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onClick={() => navigate({ view: 'creator', preset: tool.preset })}
      initial={{ opacity: 0, x: 20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -4, scale: 1.02 }}
    >
      <div className="relative w-full h-[120px] overflow-hidden">
        <img src={tool.image} alt={tool.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" decoding="async" />
        {tool.previewVideo && (
          <video ref={videoRef} muted loop playsInline preload="none"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${hovered ? 'opacity-100' : 'opacity-0'}`}
            onError={e => e.currentTarget.style.display = 'none'}
          />
        )}
        {tool.badge && (
          <span className={`absolute top-2 right-2 text-[9px] font-700 px-1.5 py-0.5 rounded-full ${BADGE_COLORS[tool.badge]}`}>{tool.badge}</span>
        )}
      </div>
      <div className="p-3">
        <div className="text-[13px] font-700 text-white leading-tight line-clamp-1 mb-0.5">{tool.title}</div>
        <div className="text-[11px] text-text-muted leading-snug line-clamp-2 mb-2.5">{tool.subtitle}</div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-text-faint px-1.5 py-0.5 rounded-full bg-white/[0.04]">{tool.category}</span>
          <span className="text-[10px] text-accent font-600">{tool.credits} credits</span>
        </div>
      </div>
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        <div className="w-10 h-10 rounded-full bg-accent/90 flex items-center justify-center text-black text-[16px]">→</div>
      </div>
    </motion.div>
  )
}

function ToolRow({ heading, badge, tools, navigate }) {
  const scrollRef = useRef(null)
  const scroll = (dir) => { scrollRef.current?.scrollBy({ left: dir * 440, behavior: 'smooth' }) }
  return (
    <div className="mb-12">
      <div className="flex items-center justify-between mb-4 px-5 md:px-8 lg:px-12">
        <div className="flex items-center gap-2.5">
          <h3 className="text-[18px] font-700 text-white">{heading}</h3>
          {badge && <span className={`text-[10px] font-700 px-2 py-0.5 rounded-full ${BADGE_COLORS[badge]}`}>{badge}</span>}
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => scroll(-1)} className="w-8 h-8 rounded-full glass border border-white/10 text-white flex items-center justify-center hover:bg-white/[0.08] transition-colors" aria-label="Scroll left">←</button>
          <button onClick={() => scroll(1)}  className="w-8 h-8 rounded-full glass border border-white/10 text-white flex items-center justify-center hover:bg-white/[0.08] transition-colors" aria-label="Scroll right">→</button>
        </div>
      </div>
      <div ref={scrollRef} className="nm-h-scroll px-5 md:px-8 lg:px-12 pb-3">
        {tools.map((t, i) => <ToolCard key={t.id} tool={t} navigate={navigate} index={i} />)}
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────── BENTO FEATURES ─
const FEATURES = [
  { emoji:'⚡', title:'One-click publish',  desc:'Push to 8 platforms simultaneously. No manual uploading.',                        span:'col-span-1' },
  { emoji:'🎙️', title:'Voice cloning',     desc:'Replicate any voice in 30 seconds. 20+ languages, natural prosody.',             span:'col-span-1' },
  { emoji:'🤖', title:'AI automation',     desc:'Set workflows once. AI creates, captions, schedules, and posts while you sleep.', span:'col-span-2' },
  { emoji:'📊', title:'Analytics hub',     desc:'Track reach, engagement, and revenue across all platforms in one dashboard.',     span:'col-span-1' },
  { emoji:'🌍', title:'Multilingual',      desc:'Reach global audiences. Auto-dub and subtitle in 20+ languages.',                span:'col-span-1' },
]

function BentoFeatures() {
  return (
    <section className="px-5 md:px-8 lg:px-12 py-20 max-w-7xl mx-auto">
      <div className="text-center mb-12">
        <motion.h2
          className="text-[clamp(26px,4vw,44px)] font-800 tracking-tight text-white mb-3"
          initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          Everything you need to go viral
        </motion.h2>
        <motion.p
          className="text-[15px] text-text-muted"
          initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        >
          Built for creators who want results, not complexity.
        </motion.p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            className={`glass rounded-2xl p-5 border border-white/[0.07] hover:border-accent/20 transition-colors ${f.span === 'col-span-2' ? 'md:col-span-2' : ''}`}
            initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -3 }}
          >
            <div className="text-[28px] mb-3">{f.emoji}</div>
            <div className="text-[15px] font-700 text-white mb-1.5">{f.title}</div>
            <div className="text-[13px] text-text-muted leading-relaxed">{f.desc}</div>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────────────── TESTIMONIALS ───────
const TESTIMONIALS = [
  { name:'Sarah Mitchell',  role:'Lifestyle Creator · 2.1M followers',  text:'I went from spending 8 hours per video to 15 minutes. NovaMorph literally changed my content game.',               avatar:'S', color:'#10B981' },
  { name:'Marcus Chen',     role:'YouTube Creator · 890K subscribers',  text:"The faceless YouTube tool is incredible. I've doubled my posting frequency without any extra effort.",               avatar:'M', color:'#6366F1' },
  { name:'Priya Sharma',    role:'E-commerce Brand Owner',              text:'Auto-generated product videos boosted our conversion rate by 34%. Absolutely game-changing for the business.',       avatar:'P', color:'#F59E0B' },
  { name:'James Okafor',    role:'Sports Journalist',                   text:'Sports highlight reels used to take my team 4 hours. Now our AI does it in 3 minutes. Broadcast-ready quality.',    avatar:'J', color:'#EF4444' },
  { name:'Emma Rodriguez',  role:'Wedding Videographer',                text:'Wedding couples love the highlight reel. I deliver same-day previews now — something I could never do before.',     avatar:'E', color:'#8B5CF6' },
  { name:'Tom Nakamura',    role:'Digital Marketing Agency',            text:"We run 40+ client campaigns using NovaMorph's API. It's the backbone of our entire video production pipeline.",     avatar:'T', color:'#EC4899' },
]

function Testimonials() {
  return (
    <section className="px-5 md:px-8 lg:px-12 py-20 bg-surface/30">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <motion.h2
            className="text-[clamp(26px,4vw,44px)] font-800 tracking-tight text-white mb-3"
            initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            Loved by 50,000+ creators
          </motion.h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {TESTIMONIALS.map((t, i) => (
            <motion.div
              key={t.name}
              className="glass rounded-2xl p-5 border border-white/[0.07] flex flex-col gap-4"
              initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="flex gap-0.5">{[1,2,3,4,5].map(s => <span key={s} className="text-[13px]">⭐</span>)}</div>
              <p className="text-[13px] text-text-secondary leading-relaxed flex-1">"{t.text}"</p>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-black text-[14px] font-800 shrink-0" style={{ background: t.color }}>{t.avatar}</div>
                <div>
                  <div className="text-[13px] font-700 text-white">{t.name}</div>
                  <div className="text-[11px] text-text-muted">{t.role}</div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ──────────────────────────────────────────────────────────── FINAL CTA ─────
function FinalCTA({ navigate }) {
  return (
    <section className="px-5 md:px-8 lg:px-12 py-24 max-w-4xl mx-auto text-center">
      <motion.div
        className="glass rounded-3xl p-12 border border-white/[0.07] relative overflow-hidden"
        initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full bg-accent/10 blur-[80px]" />
        </div>
        <div className="relative z-10">
          <div className="text-[42px] mb-4">🚀</div>
          <h2 className="text-[clamp(28px,4vw,48px)] font-900 tracking-tight text-white mb-4">Start creating for free</h2>
          <p className="text-[16px] text-text-muted mb-8 max-w-lg mx-auto">200 free credits every day. No credit card required. Cancel anytime.</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => navigate('creator')}
              className="px-8 py-3.5 rounded-xl bg-accent text-black text-[15px] font-800 hover:bg-accent-hover transition-all hover:-translate-y-0.5 hover:shadow-glow"
            >
              Get started free →
            </button>
            <button
              onClick={() => navigate('pricing')}
              className="px-8 py-3.5 rounded-xl glass border border-white/10 text-[15px] font-600 text-white hover:bg-white/[0.06] transition-all"
            >
              View pricing
            </button>
          </div>
        </div>
      </motion.div>
    </section>
  )
}

// ──────────────────────────────────────────────────────────── MAIN PAGE ──────
const CATEGORIES = ['All', 'VIDEO', 'IMAGE', 'AUDIO', 'AUTO']

export default function DiscoveryFeed({ navigate }) {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState('All')

  const videoTools = ALL_TOOLS.filter(t => t.category === 'VIDEO')
  const imageTools = ALL_TOOLS.filter(t => t.category === 'IMAGE')
  const audioTools = ALL_TOOLS.filter(t => t.category === 'AUDIO')
  const autoTools  = ALL_TOOLS.filter(t => t.category === 'AUTO')
  const filtered   = activeTab === 'All' ? ALL_TOOLS : ALL_TOOLS.filter(t => t.category === activeTab)

  return (
    <div className="min-h-screen">
      {/* 1. Compact hero with prompt bar */}
      <Hero navigate={navigate} />

      {/* 2. Marquee strips */}
      <MarqueeStrip />
      <MarqueeStrip reverse />

      {/* 3. OpenArt masonry grid — HERO SECTION */}
      <VideoWall navigate={navigate} />

      {/* 3b. Real generations from the live backend — hidden until the first one exists */}
      <LiveCommunityFeed navigate={navigate} />

      {/* 4. AI Tools discovery */}
      <section className="py-16 border-t border-white/[0.04]">
        {/* Filter tabs */}
        <div className="flex items-center gap-2 px-5 md:px-8 lg:px-12 mb-8 overflow-x-auto pb-1">
          <h3 className="text-[18px] font-700 text-white shrink-0 mr-2">AI Tools</h3>
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveTab(cat)}
              className={`relative px-4 py-1.5 rounded-full text-[13px] font-600 whitespace-nowrap transition-colors ${activeTab === cat ? 'text-black' : 'text-text-muted hover:text-white'}`}
            >
              {activeTab === cat && (
                <motion.div
                  layoutId="filter-pill"
                  className="absolute inset-0 rounded-full bg-accent"
                  transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                />
              )}
              <span className="relative z-10">{cat}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'All' ? (
              <>
                <ToolRow heading="🎬 Video Tools"        badge="HOT"  tools={videoTools} navigate={navigate} />
                <ToolRow heading="🖼️ Image Generation"   badge={null} tools={imageTools} navigate={navigate} />
                <ToolRow heading="🎙️ Audio & Voice"      badge="NEW"  tools={audioTools} navigate={navigate} />
                <ToolRow heading="🤖 Automation"         badge="NEW"  tools={autoTools}  navigate={navigate} />
              </>
            ) : (
              <ToolRow heading={activeTab} badge={null} tools={filtered} navigate={navigate} />
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 5. Bento features */}
      <BentoFeatures />

      {/* 6. Testimonials */}
      <Testimonials />

      {/* 7. Final CTA */}
      <FinalCTA navigate={navigate} />
    </div>
  )
}
