import { supabase } from '../utils/supabase/client'

const API = import.meta.env.VITE_API_URL

async function authHeader() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw { error: 'Not authenticated' }
  return { 'Authorization': `Bearer ${session.access_token}` }
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw data
  return data
}

export async function generateVideo(params) {
  return apiFetch('/api/generate/video', {
    method: 'POST',
    headers: await authHeader(),
    body: JSON.stringify(params)
  })
}

export async function generateImage(params) {
  return apiFetch('/api/generate/image', {
    method: 'POST',
    headers: await authHeader(),
    body: JSON.stringify(params)
  })
}

export async function pollJob(jobId) {
  return apiFetch(`/api/jobs/${jobId}`, {
    headers: await authHeader()
  })
}

export async function fetchCredits() {
  return apiFetch('/api/credits', {
    headers: await authHeader()
  })
}

export async function fetchShowcase(limit = 24, offset = 0) {
  return apiFetch(`/api/showcase?limit=${limit}&offset=${offset}`)
}

export async function likeVideo(videoId) {
  return apiFetch(`/api/showcase/${videoId}/like`, {
    method: 'POST',
    headers: await authHeader()
  })
}
