import { useState, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ToastProvider } from './context/ToastContext'
import { I18nProvider } from './context/I18nContext'
import { AuthProvider } from './context/AuthContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import AuthPortal from './components/AuthPortal'
import DiscoveryFeed from './pages/DiscoveryFeed'
import CreatorCanvas from './pages/CreatorCanvas'
import AutomationHub from './pages/AutomationHub'
import PricingPage from './pages/PricingPage'
import ProjectsPage from './pages/ProjectsPage'
import SettingsPage from './pages/SettingsPage'
import StubPage from './pages/StubPage'
import PrivacyPage from './pages/PrivacyPage'
import TermsPage from './pages/TermsPage'
import ContactPage from './pages/ContactPage'

const STUB_PAGES = {
  studio:                 { title:'Creator Studio',        desc:'The heart of NovaMorph. Create stunning videos with AI-powered tools.' },
  'api-access':           { title:'API Access',            desc:"Connect your apps to NovaMorph's AI pipeline via REST and webhook APIs." },
  'model-video-engine':   { title:'Video Engine',          desc:'Our proprietary video generation model — cinematic quality, tuned for short-form and broadcast content.' },
  'model-image-generation':{ title:'Image Generation',     desc:'Generate studio-quality images from text prompts, with photorealistic and artistic style options.' },
  'model-voice-clone':    { title:'Voice Clone',           desc:'Clone any voice with just 30 seconds of audio. 20+ languages.' },
  'model-music-sync':     { title:'Music Sync',            desc:'AI that synchronises your visuals to music beats automatically.' },
  'model-avatar-ai':      { title:'Avatar AI',             desc:'Create a photorealistic AI presenter avatar from a single photo.' },
  docs:                   { title:'Documentation',         desc:'Guides, tutorials and API references for building with NovaMorph.' },
  'docs-api':             { title:'API Reference',         desc:'Explore every endpoint, parameter and response schema for the NovaMorph AI API.' },
  changelog:              { title:'Changelog',             desc:'Every update, fix and new feature shipped to NovaMorph.' },
  blog:                   { title:'Blog',                  desc:'Creator stories, AI tips, product announcements from the NovaMorph team.' },
  status:                 { title:'Platform Status',       desc:'Real-time uptime and incident reports for all NovaMorph services and APIs.' },
  about:                  { title:'About NovaMorph',       desc:"We're building the world's most powerful AI video platform for creators everywhere." },
  careers:                { title:'Careers at NovaMorph',  desc:"We're hiring across engineering, design and growth." },
  billing:                { title:'Billing',               desc:'Manage your subscription, invoices and payment methods.' },
}

const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0  },
  exit:    { opacity: 0, y: -8 },
  transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
}

function AppContent() {
  const [view,   setView]         = useState('discovery')
  const [viewOpts, setViewOpts]   = useState({})
  const [authOpen, setAuthOpen]   = useState(false)
  const dotRef    = useRef(null)
  const ringRef   = useRef(null)
  const rafRef    = useRef(null)
  const mouseRef  = useRef({ x: -200, y: -200 })
  const smoothRef = useRef({ x: -200, y: -200 })

  const navigate = (detail) => {
    let next = detail, opts = {}
    if (detail && typeof detail === 'object') { next = detail.view; opts = detail }
    setViewOpts(opts)
    setView(next || 'discovery')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => {
    // skip on touch-only devices
    if (window.matchMedia('(hover:none) and (pointer:coarse)').matches) return

    const dot  = dotRef.current
    const ring = ringRef.current
    if (!dot || !ring) return

    // hide system cursor
    document.documentElement.style.cursor = 'none'

    // apply base inline styles once — no CSS file dependency
    Object.assign(dot.style, {
      position: 'fixed', width: '7px', height: '7px', borderRadius: '50%',
      background: '#10B981', pointerEvents: 'none', zIndex: '999999',
      transform: 'translate(-50%,-50%)', left: '-200px', top: '-200px',
      willChange: 'left,top',
    })
    Object.assign(ring.style, {
      position: 'fixed', width: '34px', height: '34px', borderRadius: '50%',
      border: '1.5px solid rgba(16,185,129,0.55)', pointerEvents: 'none', zIndex: '999998',
      transform: 'translate(-50%,-50%)', left: '-200px', top: '-200px',
      willChange: 'left,top', transition: 'width .18s ease, height .18s ease, border-color .18s ease, background .18s ease',
    })

    const onMove = (e) => {
      mouseRef.current = { x: e.clientX, y: e.clientY }
      dot.style.left = e.clientX + 'px'
      dot.style.top  = e.clientY + 'px'
    }

    const onOver = (e) => {
      const hovering = !!e.target.closest('button,a,[role=button],input,textarea,select,.nm-tool-card')
      if (hovering) {
        ring.style.width  = '46px'
        ring.style.height = '46px'
        ring.style.borderColor = '#10B981'
        ring.style.background  = 'rgba(16,185,129,0.07)'
      } else {
        ring.style.width  = '34px'
        ring.style.height = '34px'
        ring.style.borderColor = 'rgba(16,185,129,0.55)'
        ring.style.background  = 'transparent'
      }
    }

    const loop = () => {
      smoothRef.current.x += (mouseRef.current.x - smoothRef.current.x) * 0.14
      smoothRef.current.y += (mouseRef.current.y - smoothRef.current.y) * 0.14
      ring.style.left = smoothRef.current.x + 'px'
      ring.style.top  = smoothRef.current.y + 'px'
      rafRef.current  = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseover', onOver)

    return () => {
      cancelAnimationFrame(rafRef.current)
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseover', onOver)
      document.documentElement.style.cursor = ''
    }
  }, [])

  const renderPage = () => {
    if (view === 'discovery')  return <DiscoveryFeed navigate={navigate} />
    if (view === 'creator')    return <CreatorCanvas navigate={navigate} preset={viewOpts.preset} onLoginRequired={() => setAuthOpen(true)} />
    if (view === 'automation') return <AutomationHub navigate={navigate} />
    if (view === 'pricing' || view === 'billing') return <PricingPage navigate={navigate} />
    if (view === 'projects')   return <ProjectsPage navigate={navigate} />
    if (view === 'settings')   return <SettingsPage navigate={navigate} />
    if (view === 'privacy')    return <PrivacyPage  navigate={navigate} />
    if (view === 'terms')      return <TermsPage    navigate={navigate} />
    if (view === 'contact')    return <ContactPage  navigate={navigate} />
    if (STUB_PAGES[view])      return <StubPage     navigate={navigate} {...STUB_PAGES[view]} />
    return <StubPage navigate={navigate} title="Page Not Found" desc="The page you're looking for doesn't exist or has been moved." notFound />
  }

  return (
    <>
      <div id="nm-cursor-dot"  ref={dotRef}  aria-hidden="true" />
      <div id="nm-cursor-ring" ref={ringRef} aria-hidden="true" />
      <div id="noise-overlay"  aria-hidden="true" />

      <Navbar currentView={view} navigate={navigate} onLoginClick={() => setAuthOpen(true)} />

      <main className="pt-[var(--navbar-h)]">
        <AnimatePresence mode="wait">
          <motion.div key={view} {...PAGE_TRANSITION}>
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer navigate={navigate} />

      {/* Mobile bottom CTA */}
      <div className="nm-mob-cta">
        <div>
          <div className="text-[13px] font-700 text-white">Start Free Today</div>
          <div className="text-[11px] text-text-muted">200 credits daily · No card needed</div>
        </div>
        <button
          className="px-4 py-2 rounded-lg bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-colors"
          onClick={() => navigate('creator')}
        >
          Start Free
        </button>
      </div>

      <AnimatePresence>
        {authOpen && (
          <AuthPortal
            onClose={() => setAuthOpen(false)}
            onSuccess={() => setAuthOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}

export default function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  )
}
