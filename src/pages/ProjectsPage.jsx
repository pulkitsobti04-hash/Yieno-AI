import { useState } from 'react'
import { motion } from 'framer-motion'
import { useToast } from '../context/ToastContext'

const STATUS = {
  done:       { label:'Done',         color:'text-accent',       bg:'bg-accent/10'       },
  processing: { label:'Processing',   color:'text-yellow-400',   bg:'bg-yellow-400/10'   },
  failed:     { label:'Failed',       color:'text-red-400',      bg:'bg-red-400/10'       },
  draft:      { label:'Draft',        color:'text-text-muted',   bg:'bg-white/[0.04]'    },
}

const SAMPLE_PROJECTS = [
  { id:1,  title:'Summer Campaign Reel',         tool:'Reels Factory',       status:'done',       duration:'0:47', credits:10, date:'2026-07-03', thumb:'https://images.pexels.com/photos/3178818/pexels-photo-3178818.jpeg?w=200&auto=compress' },
  { id:2,  title:'Product Launch Video',         tool:'E-Commerce AI',       status:'done',       duration:'1:12', credits:8,  date:'2026-07-03', thumb:'https://images.pexels.com/photos/5632402/pexels-photo-5632402.jpeg?w=200&auto=compress' },
  { id:3,  title:'News Intro — Tech Story',      tool:'AI News Studio VFX',  status:'processing', duration:'—',    credits:15, date:'2026-07-04', thumb:'https://images.pexels.com/photos/3944454/pexels-photo-3944454.jpeg?w=200&auto=compress' },
  { id:4,  title:'Wedding Highlight — Chen',     tool:'Wedding Video AI',    status:'done',       duration:'3:24', credits:20, date:'2026-07-02', thumb:'https://images.pexels.com/photos/1024993/pexels-photo-1024993.jpeg?w=200&auto=compress' },
  { id:5,  title:'Sports Highlights — Finals',   tool:'Sports Highlights AI',status:'done',       duration:'2:01', credits:10, date:'2026-07-01', thumb:'https://images.pexels.com/photos/3718490/pexels-photo-3718490.jpeg?w=200&auto=compress' },
  { id:6,  title:'Faceless YouTube — Finance',   tool:'Faceless YouTube',    status:'failed',     duration:'—',    credits:0,  date:'2026-07-01', thumb:'https://images.pexels.com/photos/1005473/pexels-photo-1005473.jpeg?w=200&auto=compress' },
  { id:7,  title:'AI Dubbing — Spanish',         tool:'AI Dubbing Studio',   status:'done',       duration:'2:43', credits:8,  date:'2026-06-30', thumb:'https://images.pexels.com/photos/3784221/pexels-photo-3784221.jpeg?w=200&auto=compress' },
  { id:8,  title:'Music Video — Summer Vibes',   tool:'Music Video Sync',    status:'draft',      duration:'—',    credits:0,  date:'2026-06-29', thumb:'https://images.pexels.com/photos/1540406/pexels-photo-1540406.jpeg?w=200&auto=compress' },
]

const FILTERS = ['All','Done','Processing','Failed','Draft']

export default function ProjectsPage({ navigate }) {
  const showToast = useToast()
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')

  const filtered = SAMPLE_PROJECTS.filter(p => {
    const matchFilter = filter === 'All' || p.status === filter.toLowerCase()
    const matchSearch = p.title.toLowerCase().includes(search.toLowerCase()) || p.tool.toLowerCase().includes(search.toLowerCase())
    return matchFilter && matchSearch
  })

  const handleDelete = (id, title) => {
    showToast({ type:'warning', title:`"${title}" deleted`, message:'Project removed from your workspace.' })
  }

  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-10 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-[28px] font-800 text-white tracking-tight">Projects</h1>
          <p className="text-[14px] text-text-muted mt-0.5">{SAMPLE_PROJECTS.length} total · {SAMPLE_PROJECTS.filter(p => p.status === 'done').length} completed</p>
        </div>
        <button
          onClick={() => navigate('creator')}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-all hover:-translate-y-0.5"
        >
          + New Project
        </button>
      </div>

      {/* Filters + search */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex items-center gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-600 transition-colors ${filter === f ? 'bg-accent text-black' : 'glass border border-white/10 text-text-muted hover:text-white'}`}
            >{f}</button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search projects…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 max-w-xs px-4 py-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-[13px] text-white placeholder:text-text-faint focus:outline-none focus:border-accent transition-colors"
        />
      </div>

      {/* Project list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="text-[48px] mb-4">🎬</div>
          <h3 className="text-[18px] font-700 text-white mb-2">No projects found</h3>
          <p className="text-[14px] text-text-muted mb-6">Try a different filter or create a new project.</p>
          <button onClick={() => navigate('creator')} className="px-6 py-2.5 rounded-xl bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-all">
            Create your first video →
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((p, i) => {
            const st = STATUS[p.status]
            return (
              <motion.div
                key={p.id}
                className="glass rounded-2xl border border-white/[0.06] flex items-center gap-4 p-4 hover:border-white/[0.12] transition-colors group"
                initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }}
                transition={{ duration:0.3, delay:i*0.04, ease:[0.16,1,0.3,1] }}
              >
                {/* Thumbnail */}
                <div className="relative w-[80px] h-[52px] rounded-xl overflow-hidden shrink-0 bg-white/[0.04]">
                  <img src={p.thumb} alt="" className="w-full h-full object-cover" loading="lazy" />
                  {p.status === 'processing' && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <svg className="animate-spin w-4 h-4 text-yellow-400" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-700 text-white truncate">{p.title}</div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-[11px] text-text-muted">{p.tool}</span>
                    <span className="text-[11px] text-text-faint">·</span>
                    <span className="text-[11px] text-text-faint">{p.date}</span>
                    {p.duration !== '—' && <>
                      <span className="text-[11px] text-text-faint">·</span>
                      <span className="text-[11px] text-text-muted">{p.duration}</span>
                    </>}
                  </div>
                </div>

                {/* Status */}
                <span className={`shrink-0 text-[11px] font-700 px-2.5 py-1 rounded-full ${st.bg} ${st.color}`}>{st.label}</span>

                {/* Credits */}
                <span className="shrink-0 text-[12px] text-text-muted hidden sm:block">{p.credits > 0 ? `${p.credits} cr` : '—'}</span>

                {/* Actions */}
                <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  {p.status === 'done' && (
                    <button className="w-7 h-7 rounded-lg glass border border-white/10 flex items-center justify-center text-text-muted hover:text-white transition-colors text-[13px]" title="Download">⬇</button>
                  )}
                  {p.status === 'failed' && (
                    <button onClick={() => navigate('creator')} className="w-7 h-7 rounded-lg glass border border-white/10 flex items-center justify-center text-text-muted hover:text-accent transition-colors text-[13px]" title="Retry">↻</button>
                  )}
                  <button onClick={() => handleDelete(p.id, p.title)} className="w-7 h-7 rounded-lg glass border border-white/10 flex items-center justify-center text-text-muted hover:text-red-400 transition-colors text-[13px]" title="Delete">🗑</button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
