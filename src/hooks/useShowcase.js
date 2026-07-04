import { useState, useEffect } from 'react'
import { supabase } from '../utils/supabase/client'
import { fetchShowcase } from '../lib/api'

export function useShowcase() {
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchShowcase().then(({ videos: v }) => {
      setVideos(v || [])
      setLoading(false)
    }).catch(() => setLoading(false))

    // Realtime — new videos appear instantly like OpenArt
    const channel = supabase
      .channel('nm-showcase')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'generated_videos',
        filter: 'is_public=eq.true'
      }, ({ new: video }) => {
        setVideos(prev => [video, ...prev].slice(0, 48))
      })
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [])

  return { videos, loading }
}
