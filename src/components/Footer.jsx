import { motion } from 'framer-motion'

const COLS = [
  {
    heading: 'Product',
    links: [
      { label:'Creator Canvas',    view:'creator'     },
      { label:'Automation Hub',    view:'automation'  },
      { label:'Discovery Feed',    view:'discovery'   },
      { label:'Pricing',           view:'pricing'     },
      { label:'Projects',          view:'projects'    },
      { label:'API Access',        view:'api-access'  },
    ],
  },
  {
    heading: 'AI Models',
    links: [
      { label:'Video Engine',      view:'model-video-engine'      },
      { label:'Image Generation',  view:'model-image-generation'  },
      { label:'Voice Clone',       view:'model-voice-clone'       },
      { label:'Music Sync',        view:'model-music-sync'        },
      { label:'Avatar AI',         view:'model-avatar-ai'         },
    ],
  },
  {
    heading: 'Developers',
    links: [
      { label:'Documentation',     view:'docs'       },
      { label:'API Reference',     view:'docs-api'   },
      { label:'Changelog',         view:'changelog'  },
      { label:'Status',            view:'status'     },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label:'About',     view:'about'    },
      { label:'Blog',      view:'blog'     },
      { label:'Careers',   view:'careers'  },
      { label:'Contact',   view:'contact'  },
      { label:'Privacy',   view:'privacy'  },
      { label:'Terms',     view:'terms'    },
    ],
  },
]

const PLATFORMS = [
  { label:'Instagram', emoji:'📸' },
  { label:'YouTube',   emoji:'📺' },
  { label:'WhatsApp',  emoji:'💬' },
  { label:'Facebook',  emoji:'📘' },
  { label:'TikTok',    emoji:'🎵' },
  { label:'Snapchat',  emoji:'👻' },
  { label:'X',         emoji:'🐦' },
  { label:'LinkedIn',  emoji:'💼' },
]

export default function Footer({ navigate }) {
  return (
    <footer className="border-t border-white/[0.06] bg-base mt-24">
      {/* Platform strip */}
      <div className="border-b border-white/[0.05] py-5 px-5 md:px-8">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span className="text-[12px] text-text-muted font-500">Publish to 8+ platforms with one click</span>
          <div className="flex items-center gap-3 flex-wrap">
            {PLATFORMS.map(p => (
              <span key={p.label} title={p.label} className="text-[20px] opacity-60 hover:opacity-100 transition-opacity cursor-default select-none">{p.emoji}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-14">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <button onClick={() => navigate('discovery')} className="flex items-center gap-2 mb-4 hover:opacity-90 transition-opacity">
              <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center text-black text-[14px] font-900">N</div>
              <span className="text-[15px] font-700 text-white">NovaMorph</span>
            </button>
            <p className="text-[13px] text-text-muted leading-relaxed mb-5">
              AI-powered video creation for every creator, every platform, every story.
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
              All systems operational
            </div>
          </div>

          {/* Link columns */}
          {COLS.map(col => (
            <div key={col.heading}>
              <div className="text-[11px] font-700 text-text-faint uppercase tracking-widest mb-4">{col.heading}</div>
              <ul className="flex flex-col gap-2.5">
                {col.links.map(l => (
                  <li key={l.label}>
                    <button
                      onClick={() => navigate(l.view)}
                      className="text-[13px] text-text-muted hover:text-white transition-colors text-left"
                    >
                      {l.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/[0.05] py-5 px-5 md:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-text-faint">
          <span>© {new Date().getFullYear()} NovaMorph, Inc. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <button onClick={() => navigate('privacy')} className="hover:text-text-muted transition-colors">Privacy</button>
            <button onClick={() => navigate('terms')}   className="hover:text-text-muted transition-colors">Terms</button>
            <button onClick={() => navigate('contact')} className="hover:text-text-muted transition-colors">Contact</button>
          </div>
        </div>
      </div>
    </footer>
  )
}
