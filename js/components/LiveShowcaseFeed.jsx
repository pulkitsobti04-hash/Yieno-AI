// components/LiveShowcaseFeed.jsx
import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

export default function LiveShowcaseFeed() {
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchVideos()

    // Realtime subscription — new videos appear live
    const channel = supabase
      .channel('public-videos')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'generated_videos',
        filter: 'is_public=eq.true'
      }, payload => {
        setVideos(prev => [payload.new, ...prev].slice(0, 50))
      })
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [])

  async function fetchVideos() {
    const { data } = await supabase
      .from('generated_videos')
      .select('*')
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(20)
    
    setVideos(data || [])
    setLoading(false)
  }

  return (
    <section className="nm-showcase">
      <div className="nm-showcase-header">
        <div className="nm-live-indicator">
          <span className="nm-live-dot" />
          <span>Live generations</span>
        </div>
        <h2>See what creators are making</h2>
        <p>Real AI-generated videos from NovaMorph users</p>
      </div>

      {/* Masonry grid — OpenArt style */}
      <div className="nm-masonry">
        <AnimatePresence>
          {videos.map((video, i) => (
            <VideoCard key={video.id} video={video} index={i} />
          ))}
        </AnimatePresence>
      </div>
    </section>
  )
}

function VideoCard({ video, index }) {
  const videoRef = useRef(null)
  const [hovered, setHovered] = useState(false)

  function handleMouseEnter() {
    setHovered(true)
    videoRef.current?.play()
  }
  function handleMouseLeave() {
    setHovered(false)
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
    }
  }

  return (
    <motion.div
      className="nm-showcase-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ 
        delay: index * 0.05,
        type: 'spring',
        stiffness: 300,
        damping: 30
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      whileHover={{ y: -4, scale: 1.01 }}
    >
      {/* Thumbnail shown by default */}
      <img
        src={video.thumbnail_url || 
          'https://images.pexels.com/photos/1169754/pexels-photo-1169754.jpeg?w=400'}
        alt={video.prompt}
        style={{ opacity: hovered ? 0 : 1 }}
        className="nm-sc-thumb"
      />

      {/* Video plays on hover */}
      <video
        ref={videoRef}
        src={video.video_url}
        muted loop playsInline
        style={{ opacity: hovered ? 1 : 0 }}
        className="nm-sc-video"
      />

      {/* Gradient overlay */}
      <div className="nm-sc-overlay" />

      {/* Bottom info */}
      <motion.div
        className="nm-sc-info"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: hovered ? 1 : 0, y: hovered ? 0 : 8 }}
        transition={{ duration: 0.2 }}
      >
        <p className="nm-sc-prompt">
          {video.prompt.slice(0, 60)}...
        </p>
        <div className="nm-sc-meta">
          <span>⚡ AI Generated</span>
          <span>❤️ {video.likes}</span>
        </div>
      </motion.div>

      {/* Try this prompt button */}
      <motion.button
        className="nm-sc-try"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ 
          opacity: hovered ? 1 : 0, 
          scale: hovered ? 1 : 0.9 
        }}
        onClick={() => {
          window.navigateTo('studio', { 
            prompt: video.prompt 
          })
        }}
      >
        Try this prompt →
      </motion.button>
    </motion.div>
  )
}