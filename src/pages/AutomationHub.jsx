import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useToast } from '../context/ToastContext'

const AUTOMATIONS = [
  { id:'reels-autopilot',  emoji:'📱', title:'Reels Autopilot',          desc:'Auto-create and post 30 Reels/month to Instagram',            credits:15, active:true,  runs:28 },
  { id:'yt-shorts',        emoji:'📺', title:'YouTube Shorts AI',        desc:'Daily Shorts from your long-form content',                    credits:10, active:true,  runs:12 },
  { id:'whatsapp-bot',     emoji:'💬', title:'WhatsApp Video Bot',       desc:'Auto video reply to customer enquiries',                      credits:8,  active:false, runs:0  },
  { id:'tiktok-autopilot', emoji:'🎵', title:'TikTok Autopilot',         desc:'Trending audio + AI visuals — posted daily',                  credits:12, active:true,  runs:45 },
  { id:'news-brief',       emoji:'📰', title:'Daily News Brief',         desc:'AI-generated news video posted every morning',                credits:15, active:false, runs:0  },
  { id:'product-ads',      emoji:'🛒', title:'Product Ad Generator',     desc:'Auto-generate ads from your e-commerce catalogue',            credits:8,  active:false, runs:7  },
  { id:'sports-clips',     emoji:'🏆', title:'Sports Clip Aggregator',   desc:'Auto-generate match clips from live scores data',             credits:10, active:true,  runs:19 },
  { id:'email-outreach',   emoji:'✉️', title:'Email Video Campaigns',    desc:'Personalised video thumbnails for cold outreach',             credits:5,  active:false, runs:3  },
]

const PLATFORMS = [
  { emoji:'📸', name:'Instagram',  status:'connected', handle:'@novamorph_ai'  },
  { emoji:'📺', name:'YouTube',    status:'connected', handle:'NovaMorph AI'   },
  { emoji:'💬', name:'WhatsApp',   status:'warning',   handle:'+1 (888) 668-2674' },
  { emoji:'📘', name:'Facebook',   status:'disconnected', handle:'—'           },
  { emoji:'🎵', name:'TikTok',     status:'connected', handle:'@novamorph'    },
  { emoji:'👻', name:'Snapchat',   status:'disconnected', handle:'—'           },
  { emoji:'🐦', name:'X',          status:'connected', handle:'@novamorph_ai' },
  { emoji:'💼', name:'LinkedIn',   status:'disconnected', handle:'—'          },
]

const STATUS_COLORS = {
  connected:    'text-accent bg-accent/10',
  warning:      'text-yellow-400 bg-yellow-400/10',
  disconnected: 'text-text-faint bg-white/[0.04]',
}

const DAY_LABELS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const generateWeekData = () =>
  Array.from({ length:7 }, (_, d) =>
    Array.from({ length:8 }, (_, h) => ({
      day:d, hour:h*3,
      count: Math.random() > 0.6 ? Math.floor(Math.random()*4)+1 : 0,
    }))
  )

const ACTIVITY_TEMPLATES = [
  (r) => `📱 Reels Autopilot posted "${r}" to Instagram`,
  (r) => `⚡ Sports Clip generated for "${r}"`,
  (r) => `📺 YouTube Short published — "${r}"`,
  (r) => `🎵 TikTok video created — "${r}"`,
  (r) => `✅ Automation workflow "${r}" completed`,
  (r) => `🛒 Product ad generated for "${r}"`,
]

const RANDOM_TITLES = [
  'Summer Reel #28','Sports Clip — Finals','Morning Brief','TikTok Dance #45',
  'Product Spotlight','Cinematic Reel','AI Voiceover Test','Brand Video',
]

export default function AutomationHub({ navigate }) {
  const showToast = useToast()
  const [automations, setAutomations] = useState(AUTOMATIONS)
  const [activity, setActivity] = useState([
    { id:1, msg:'📱 Reels Autopilot posted "Summer Reel #27" to Instagram', time:'2m ago' },
    { id:2, msg:'⚡ Sports Clip generated for "Finals Highlights"', time:'8m ago' },
    { id:3, msg:'📺 YouTube Short published — "AI Tech Review"', time:'15m ago' },
    { id:4, msg:'🎵 TikTok video created — "Dance Tutorial"', time:'32m ago' },
    { id:5, msg:'✅ Automation workflow "Morning News Brief" completed', time:'1h ago' },
  ])
  const [weekData] = useState(generateWeekData)
  const idRef = useRef(100)

  const toggleAutomation = (id) => {
    setAutomations(prev => prev.map(a => {
      if (a.id !== id) return a
      const next = { ...a, active: !a.active }
      showToast({ type: next.active ? 'success' : 'info', title: `${next.title} ${next.active ? 'enabled' : 'paused'}` })
      return next
    }))
  }

  useEffect(() => {
    const interval = setInterval(() => {
      const tmpl = ACTIVITY_TEMPLATES[Math.floor(Math.random() * ACTIVITY_TEMPLATES.length)]
      const title = RANDOM_TITLES[Math.floor(Math.random() * RANDOM_TITLES.length)]
      const newItem = { id: ++idRef.current, msg: tmpl(title), time: 'just now' }
      setActivity(prev => [newItem, ...prev.slice(0, 14)])
    }, 15000)
    return () => clearInterval(interval)
  }, [])

  const activeCount = automations.filter(a => a.active).length

  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-10 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-[28px] font-800 text-white tracking-tight">Automation Hub</h1>
          <p className="text-[14px] text-text-muted mt-0.5">{activeCount} of {automations.length} automations active</p>
        </div>
        <button
          onClick={() => showToast({ type:'info', title:'New Automation', message:'Workflow builder coming soon.' })}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-all hover:-translate-y-0.5"
        >
          + New Automation
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6">
        <div className="flex flex-col gap-6">
          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label:'Active automations', value:activeCount,                         emoji:'⚡' },
              { label:'Videos this month',  value:automations.reduce((s,a)=>s+a.runs,0), emoji:'🎬' },
              { label:'Platforms connected', value:PLATFORMS.filter(p=>p.status==='connected').length, emoji:'🌐' },
              { label:'Credits used today', value:'155',                                emoji:'💎' },
            ].map(s => (
              <div key={s.label} className="glass rounded-2xl p-4 border border-white/[0.07]">
                <div className="text-[22px] mb-1">{s.emoji}</div>
                <div className="text-[24px] font-800 text-white leading-none">{s.value}</div>
                <div className="text-[11px] text-text-muted mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Automation grid */}
          <div>
            <h2 className="text-[16px] font-700 text-white mb-4">Workflows</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {automations.map((a, i) => (
                <motion.div
                  key={a.id}
                  className={`glass rounded-2xl p-4 border transition-colors ${a.active ? 'border-accent/20' : 'border-white/[0.06]'}`}
                  initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }}
                  transition={{ duration:0.32, delay:i*0.04, ease:[0.16,1,0.3,1] }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="text-[22px] shrink-0">{a.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-700 text-white">{a.title}</div>
                        <div className="text-[11px] text-text-muted mt-0.5 leading-snug">{a.desc}</div>
                        <div className="flex items-center gap-2 mt-2 text-[11px]">
                          <span className="text-accent">{a.credits} cr/run</span>
                          {a.runs > 0 && <span className="text-text-faint">· {a.runs} runs</span>}
                          {a.active && <span className="text-accent/60 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />Running</span>}
                        </div>
                      </div>
                    </div>
                    <button
                      role="switch" aria-checked={a.active}
                      onClick={() => toggleAutomation(a.id)}
                      className={`relative inline-flex w-10 h-6 rounded-full transition-colors shrink-0 mt-0.5 focus:outline-none focus:ring-2 focus:ring-accent/40 ${a.active ? 'bg-accent' : 'bg-white/[0.12]'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${a.active ? 'translate-x-4' : 'translate-x-0'}`} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Weekly calendar heatmap */}
          <div className="glass rounded-2xl p-5 border border-white/[0.07]">
            <h2 className="text-[15px] font-700 text-white mb-4">Weekly activity</h2>
            <div className="flex gap-1.5">
              <div className="flex flex-col gap-1.5 text-[10px] text-text-faint pr-1.5 pt-[22px]">
                {DAY_LABELS.map(d => <span key={d} className="h-6 flex items-center">{d}</span>)}
              </div>
              <div className="flex-1 overflow-x-auto">
                <div className="grid grid-cols-8 gap-1.5" style={{ minWidth:240 }}>
                  {['3am','6am','9am','12pm','3pm','6pm','9pm','12am'].map(h => (
                    <div key={h} className="text-[9px] text-text-faint text-center mb-1">{h}</div>
                  ))}
                  {weekData.flat().map((cell, i) => (
                    <div
                      key={i}
                      title={cell.count > 0 ? `${cell.count} video${cell.count>1?'s':''} created` : 'No activity'}
                      className="h-6 rounded-sm transition-colors"
                      style={{ background: cell.count === 0 ? 'rgba(255,255,255,0.04)' : `rgba(16,185,129,${cell.count*0.2+0.1})` }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-3 text-[11px] text-text-faint">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-sm" style={{ background:'rgba(255,255,255,0.04)' }} /><span>No activity</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-sm" style={{ background:'rgba(16,185,129,0.5)' }} /><span>Active</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Platforms + Activity feed */}
        <div className="flex flex-col gap-4">
          {/* Platform grid */}
          <div className="glass rounded-2xl p-5 border border-white/[0.07]">
            <h2 className="text-[15px] font-700 text-white mb-4">Connected platforms</h2>
            <div className="flex flex-col gap-2">
              {PLATFORMS.map(p => (
                <div key={p.name} className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[18px]">{p.emoji}</span>
                    <div>
                      <div className="text-[13px] font-600 text-white leading-none">{p.name}</div>
                      <div className="text-[11px] text-text-faint mt-0.5">{p.handle}</div>
                    </div>
                  </div>
                  <span className={`text-[10px] font-700 px-2 py-0.5 rounded-full ${STATUS_COLORS[p.status]}`}>
                    {p.status === 'connected' ? '● Live' : p.status === 'warning' ? '⚠ Warn' : '○ Off'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Live activity feed */}
          <div className="glass rounded-2xl p-5 border border-white/[0.07] flex-1">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[15px] font-700 text-white">Live activity</h2>
              <span className="flex items-center gap-1.5 text-[11px] text-accent">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />Live
              </span>
            </div>
            <div className="flex flex-col gap-2 max-h-[360px] overflow-y-auto pr-1 scrollbar-thin">
              <AnimatePresence initial={false}>
                {activity.map(item => (
                  <motion.div
                    key={item.id}
                    className="text-[12px] py-2 border-b border-white/[0.04] last:border-0"
                    initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}
                    transition={{ duration:0.3 }}
                  >
                    <div className="text-text-secondary leading-snug">{item.msg}</div>
                    <div className="text-text-faint text-[10px] mt-0.5">{item.time}</div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
