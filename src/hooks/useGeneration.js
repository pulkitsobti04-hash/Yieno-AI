import { useState, useEffect, useCallback, useRef } from 'react'
import { generateVideo, generateImage, pollJob } from '../lib/api'

export function useGeneration(type = 'video') {
  const [status, setStatus] = useState('idle')
  const [jobId, setJobId] = useState(null)
  const [result, setResult] = useState(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const [creditsRemaining, setCreditsRemaining] = useState(null)
  const pollRef = useRef(null)

  const generate = useCallback(async (params) => {
    setStatus('submitting')
    setError(null)
    setProgress(0)
    setResult(null)

    try {
      const fn = type === 'video' ? generateVideo : generateImage
      const data = await fn(params)

      if (data.credits_remaining != null) setCreditsRemaining(data.credits_remaining)

      if (type === 'image' && data.image_url) {
        setResult(data.image_url)
        setStatus('complete')
        setProgress(100)
        return
      }

      setJobId(data.job_id)
      setStatus('processing')
    } catch (err) {
      setError(err.error || 'Generation failed')
      setStatus('failed')
    }
  }, [type])

  // Poll with exponential backoff awareness
  // O(1) per tick, stops automatically on terminal states
  useEffect(() => {
    if (status !== 'processing' || !jobId) return

    let attempt = 0
    const POLL_MS = 4000

    pollRef.current = setInterval(async () => {
      attempt++
      try {
        const data = await pollJob(jobId)

        if (data.status === 'complete') {
          setResult(data.video_url)
          setStatus('complete')
          setProgress(100)
          clearInterval(pollRef.current)
        } else if (data.status === 'failed') {
          setError(data.error || 'Generation failed')
          setStatus('failed')
          clearInterval(pollRef.current)
        } else {
          // Progress from server or synthetic increment
          setProgress(data.progress ?? Math.min(attempt * 5, 88))
        }
      } catch {
        // Network blip — continue polling
        if (attempt > 60) {
          setError('Timeout — please check My Projects')
          setStatus('failed')
          clearInterval(pollRef.current)
        }
      }
    }, POLL_MS)

    return () => clearInterval(pollRef.current)
  }, [status, jobId])

  const reset = useCallback(() => {
    clearInterval(pollRef.current)
    setStatus('idle')
    setJobId(null)
    setResult(null)
    setProgress(0)
    setError(null)
  }, [])

  return { status, result, progress, error, creditsRemaining, generate, reset }
}
