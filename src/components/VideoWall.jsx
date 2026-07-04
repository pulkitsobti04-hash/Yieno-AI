import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { WALL_ITEMS } from '../data/tools'

const WALL_TABS = ['Trending', 'New', 'Featured', 'Video', 'Image']

const ASPECT_CLASS = {
  portrait:  'aspect-[3/4]',
  tall:      'aspect-[2/3]',
  square:    'aspect-square',
  landscape: 'aspect-video',
}

function formatLikes(n) {
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

function WallCard({ item, index, navigate }) {
  const videoRef    = useRef(null)
  const [playing,   setPlaying]   = useState(false)
  const [overlay,   setOverlay]   = useState(false)
  const [liked,     setLiked]     = useState(false)
  const [likes,     setLikes]     = useState(item.likes)

  const handleEnter = () => {
    setOverlay(true)
    const v = videoRef.current
    if (!v) return
    if (!v.src) v.src = item.src
    v.play().catch(() => {})
    setPlaying(true)
  }

  const handleLeave = () => {
    setOverlay(false)
    const v = videoRef.current
    if (!v) return
    v.pause()
    v.currentTime = 0
    setPlaying(false)
  }

  const handleLike = (e) => {
    e.stopPropagation()
    setLikes(c => liked ? c - 1 : c + 1)
    setLiked(l => !l)
  }

  const handleUse = (e) => {
    e.stopPropagation()
    navigate({ view: 'creator', preset: item.prompt })
  }

  return (
    <motion.div
      className={`relative rounded-2xl overflow-hidden cursor-pointer group bg-surface w-full ${ASPECT_CLASS[item.aspect] || 'aspect-[3/4]'}`}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={() => navigate({ view: 'creator', preset: item.prompt })}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: (index % 5) * 0.07, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ scale: 1.02 }}
    >
      {/* Poster */}
      <img
        src={item.poster}
        alt={item.prompt}
        className="absolute inset-0 w-full h-full object-cover"
        loading="lazy"
        decoding="async"
      />

      {/* Video */}
      <video
        ref={videoRef}
        muted loop playsInline preload="none"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${playing ? 'opacity-100' : 'opacity-0'}`}
        onError={e => { e.currentTarget.style.display = 'none' }}
      />

      {/* Model badge — always visible, top right */}
      <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[9px] font-700 bg-black/70 backdrop-blur-sm text-white/60 border border-white/[0.08]">
        {item.model}
      </div>

      {/* Playing indicator — top left */}
      <AnimatePresence>
        {playing && (
          <motion.div
            className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded-full bg-accent/90 backdrop-blur-sm"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.2 }}
          >
            <div className="flex gap-0.5 items-end h-2.5">
              {[1, 2, 3].map(i => (
                <motion.div
                  key={i}
                  className="w-[2px] bg-black rounded-sm"
                  animate={{ height: ['2px', '10px', '2px'] }}
                  transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
                />
              ))}
            </div>
            <span className="text-[9px] font-800 text-black tracking-wide">LIVE</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gradient overlay */}
      <div className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent transition-opacity duration-300 ${overlay ? 'opacity-100' : 'opacity-0'}`} />

      {/* Bottom info — slides up on hover */}
      <div className={`absolute inset-x-0 bottom-0 p-3 transition-all duration-300 ${overlay ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
        <p className="text-[11px] text-white/90 leading-snug line-clamp-2 mb-2.5 font-500">{item.prompt}</p>

        <div className="flex items-center justify-between gap-2">
          {/* Creator */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-900 text-black shrink-0"
              style={{ background: item.creator.color }}
            >
              {item.creator.initial}
            </div>
            <span className="text-[10px] text-white/60 truncate">{item.creator.name}</span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleUse}
              className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-700 text-white hover:bg-accent hover:text-black transition-all"
            >
              Use →
            </button>
            <motion.button
              onClick={handleLike}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-700 transition-colors"
              whileTap={{ scale: 1.4 }}
            >
              <span className={`transition-colors ${liked ? 'text-red-400' : 'text-white/60'}`}>♥</span>
              <span className={liked ? 'text-white' : 'text-white/60'}>{formatLikes(likes)}</span>
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function VideoWall({ navigate }) {
  const [activeTab, setActiveTab] = useState('Trending')

  return (
    <section className="py-16">
      {/* Section header */}
      <div className="px-5 md:px-8 lg:px-12 mb-8">
        <div className="flex items-end justify-between mb-5">
          <div>
            <motion.div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-[11px] font-600 text-accent mb-3"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
              Created with NovaMorph AI
            </motion.div>
            <motion.h2
              className="text-[clamp(24px,3.5vw,40px)] font-800 tracking-tight text-white leading-tight"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            >
              Hover any card to watch
            </motion.h2>
          </div>
          <motion.button
            onClick={() => navigate('creator')}
            className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-all hover:-translate-y-0.5"
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          >
            + Create
          </motion.button>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {WALL_TABS.map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative px-4 py-1.5 rounded-full text-[13px] font-600 whitespace-nowrap transition-colors ${
                activeTab === tab ? 'text-black' : 'text-text-muted hover:text-white'
              }`}
            >
              {activeTab === tab && (
                <motion.div
                  layoutId="wall-tab-pill"
                  className="absolute inset-0 rounded-full bg-accent"
                  transition={{ type: 'spring', stiffness: 400, damping: 35 }}
                />
              )}
              <span className="relative z-10">{tab}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Masonry grid */}
      <div className="px-5 md:px-8 lg:px-12">
        <div
          className="columns-2 sm:columns-3 lg:columns-4 xl:columns-5"
          style={{ columnGap: '12px' }}
        >
          {WALL_ITEMS.map((item, i) => (
            <div key={i} className="break-inside-avoid mb-3">
              <WallCard item={item} index={i} navigate={navigate} />
            </div>
          ))}
        </div>
      </div>

      {/* Load more */}
      <div className="flex justify-center mt-10">
        <motion.button
          className="flex items-center gap-2 px-6 py-2.5 rounded-xl glass border border-white/10 text-[13px] font-600 text-white hover:bg-white/[0.06] transition-all hover:-translate-y-0.5"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          Explore all creations →
        </motion.button>
      </div>
    </section>
  )
}
