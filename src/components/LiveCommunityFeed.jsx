import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useShowcase } from '../hooks/useShowcase'
import { likeVideo } from '../lib/api'

function LiveCard({ video, index, navigate }) {
  const videoRef = useRef(null)
  const [hovered, setHovered] = useState(false)
  const [liked, setLiked] = useState(false)
  const [likes, setLikes] = useState(video.likes || 0)

  const handleEnter = () => {
    setHovered(true)
    videoRef.current?.play().catch(() => {})
  }
  const handleLeave = () => {
    setHovered(false)
    const v = videoRef.current
    if (v) { v.pause(); v.currentTime = 0 }
  }
  const handleLike = async (e) => {
    e.stopPropagation()
    if (liked) return
    setLiked(true)
    setLikes(c => c + 1)
    try { await likeVideo(video.id) } catch { /* optimistic — a failed like isn't worth surfacing */ }
  }

  return (
    <motion.div
      className="relative rounded-2xl overflow-hidden cursor-pointer group bg-surface w-full aspect-[3/4]"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={() => navigate({ view: 'creator', preset: video.prompt })}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay: (index % 6) * 0.05 }}
    >
      {video.thumbnail_url && (
        <img src={video.thumbnail_url} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
      )}
      <video
        ref={videoRef}
        src={video.video_url}
        muted loop playsInline preload="none"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${hovered ? 'opacity-100' : video.thumbnail_url ? 'opacity-0' : 'opacity-100'}`}
      />
      <div className={`absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent transition-opacity duration-300 ${hovered ? 'opacity-100' : 'opacity-60'}`} />
      <div className={`absolute inset-x-0 bottom-0 p-3 transition-all duration-300 ${hovered ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-90'}`}>
        <p className="text-[11px] text-white/90 leading-snug line-clamp-2 mb-2 font-500">{video.prompt}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-white/50">⚡ Made with NovaMorph</span>
          <button onClick={handleLike} className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-700">
            <span className={liked ? 'text-red-400' : 'text-white/60'}>♥</span>
            <span className={liked ? 'text-white' : 'text-white/60'}>{likes}</span>
          </button>
        </div>
      </div>
    </motion.div>
  )
}

export default function LiveCommunityFeed({ navigate }) {
  const { videos, loading } = useShowcase()

  if (!loading && videos.length === 0) return null

  return (
    <section className="py-16 border-t border-white/[0.04]">
      <div className="px-5 md:px-8 lg:px-12 mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-[11px] font-600 text-accent mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
          Live from the community
        </div>
        <h2 className="text-[clamp(22px,3vw,32px)] font-800 text-white">Made by real NovaMorph creators</h2>
      </div>

      <div className="px-5 md:px-8 lg:px-12">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] rounded-2xl bg-white/[0.04] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            <AnimatePresence>
              {videos.map((video, i) => (
                <LiveCard key={video.id} video={video} index={i} navigate={navigate} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  )
}
