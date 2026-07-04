import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useI18n } from '../context/I18nContext'
import { useAuth } from '../context/AuthContext'

const CREDITS_TOTAL = 200
const creditsUsed   = 55

const NAV = [
  { key:'nav.discover',   view:'discovery'  },
  { key:'nav.creator',    view:'creator'    },
  { key:'nav.projects',   view:'projects'   },
  { key:'nav.automation', view:'automation' },
  { key:'nav.pricing',    view:'pricing'    },
]

export default function Navbar({ currentView, navigate, onLoginClick }) {
  const { t, lang, setLang, getAllLangs } = useI18n()
  const { session, user } = useAuth()
  const initial = user?.email?.[0]?.toUpperCase() || 'A'
  const [scrolled,     setScrolled]     = useState(false)
  const [menuOpen,     setMenuOpen]     = useState(false)
  const [searchFocus,  setSearchFocus]  = useState(false)
  const upgradeRef   = useRef(null)
  const searchRef    = useRef(null)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40)
      if (window.scrollY > 60) setMenuOpen(false)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const handler = (e) => {
      if (!e.target.closest('#nm-mobile-drawer') && !e.target.closest('#nm-hamburger')) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('click', handler, true)
    return () => document.removeEventListener('click', handler, true)
  }, [menuOpen])

  // Magnetic upgrade button
  useEffect(() => {
    const btn = upgradeRef.current
    if (!btn || 'ontouchstart' in window) return
    const onMove = (e) => {
      const r  = btn.getBoundingClientRect()
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.3
      const dy = (e.clientY - (r.top  + r.height / 2)) * 0.3
      btn.style.transform  = `translate(${dx}px,${dy}px) scale(1.04)`
      btn.style.transition = 'transform 0.07s linear'
    }
    const onLeave = () => {
      btn.style.transform  = ''
      btn.style.transition = 'transform 0.4s cubic-bezier(0.16,1,0.3,1)'
    }
    btn.addEventListener('mousemove', onMove)
    btn.addEventListener('mouseleave', onLeave)
    return () => { btn.removeEventListener('mousemove', onMove); btn.removeEventListener('mouseleave', onLeave) }
  }, [])

  const remaining = CREDITS_TOTAL - creditsUsed
  const pct = Math.round((remaining / CREDITS_TOTAL) * 100)

  return (
    <>
      <motion.nav
        className={`fixed top-0 left-0 right-0 z-[100] flex items-center gap-3 px-5 h-[var(--navbar-h)] transition-all duration-300
          ${scrolled
            ? 'bg-[rgba(8,9,12,0.92)] backdrop-blur-xl border-b border-white/[0.06]'
            : 'bg-transparent border-b border-transparent'
          }`}
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0,   opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Logo */}
        <button
          className="flex items-center gap-2 shrink-0 hover:opacity-90 transition-opacity"
          onClick={() => navigate('discovery')}
          aria-label="NovaMorph home"
        >
          <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center text-black text-[14px] font-900 leading-none">N</div>
          <span className="text-[15px] font-700 text-white hidden sm:block">NovaMorph</span>
          <span className="text-[9px] font-700 text-accent bg-accent/10 px-1.5 py-0.5 rounded-full hidden sm:block tracking-wider">BETA</span>
        </button>

        {/* Desktop nav links */}
        <div className="hidden lg:flex items-center gap-0.5 shrink-0">
          {NAV.map(n => (
            <button
              key={n.key}
              onClick={() => navigate(n.view)}
              className={`px-3 py-1.5 rounded-lg text-[13px] font-500 transition-all duration-150
                ${currentView === n.view
                  ? 'text-accent bg-accent/10'
                  : 'text-text-muted hover:text-white hover:bg-white/[0.04]'}`}
            >
              {t(n.key)}
            </button>
          ))}
        </div>

        {/* Center search bar */}
        <div
          className={`hidden md:flex flex-1 items-center glass rounded-full px-3.5 py-1.5 gap-2 border transition-all duration-200 mx-2
            ${searchFocus ? 'border-accent/40 bg-white/[0.06]' : 'border-white/[0.07] bg-transparent'}`}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-text-muted shrink-0">
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            placeholder="Search creations, styles, models…"
            className="flex-1 bg-transparent text-[13px] text-white placeholder:text-text-muted focus:outline-none min-w-0"
            onFocus={() => setSearchFocus(true)}
            onBlur={() => setSearchFocus(false)}
          />
          <kbd className="hidden xl:block text-[10px] text-text-muted bg-white/[0.05] px-1.5 py-0.5 rounded border border-white/[0.08] shrink-0">⌘K</kbd>
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2 shrink-0 ml-auto md:ml-0">
          {/* Lang select */}
          <div className="hidden xl:flex items-center gap-1 text-text-muted">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
            <select
              value={lang}
              onChange={e => setLang(e.target.value)}
              className="bg-transparent text-[11px] text-text-muted cursor-pointer focus:outline-none appearance-none"
              aria-label="Select language"
            >
              {getAllLangs().map(l => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
            </select>
          </div>

          {/* Credits pill */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.07] text-[11px] font-500 text-text-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2 shrink-0" />
            <span className="hidden md:inline">{remaining} / {CREDITS_TOTAL} {t('creator.cost.unit')}</span>
            <span className="md:hidden">{remaining}cr</span>
          </div>

          {/* Upgrade button */}
          <button
            ref={upgradeRef}
            onClick={() => navigate('pricing')}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-black text-[12px] font-700 hover:bg-accent-hover transition-colors"
          >
            ⚡ {t('nav.upgrade')}
          </button>

          {/* Avatar / Log in */}
          {session ? (
            <button
              onClick={() => navigate('settings')}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-accent to-emerald-700 flex items-center justify-center text-black text-[13px] font-800 shrink-0"
              aria-label="Account settings"
            >
              {initial}
            </button>
          ) : (
            <button
              onClick={onLoginClick}
              className="px-3 py-1.5 rounded-lg border border-white/[0.1] text-[12px] font-700 text-white hover:bg-white/[0.06] transition-colors shrink-0"
            >
              Log in
            </button>
          )}

          {/* Hamburger */}
          <button
            id="nm-hamburger"
            onClick={() => setMenuOpen(o => !o)}
            className="flex lg:hidden flex-col gap-[5px] p-2 -mr-1"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            <motion.span animate={menuOpen ? { rotate: 45, y: 8 } : { rotate: 0, y: 0 }} className="block w-5 h-[1.5px] bg-white origin-center transition-all" />
            <motion.span animate={{ opacity: menuOpen ? 0 : 1 }} className="block w-5 h-[1.5px] bg-white" />
            <motion.span animate={menuOpen ? { rotate: -45, y: -8 } : { rotate: 0, y: 0 }} className="block w-5 h-[1.5px] bg-white origin-center transition-all" />
          </button>
        </div>
      </motion.nav>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="nm-mobile-drawer"
            className="fixed top-[var(--navbar-h)] left-0 right-0 z-[99] bg-[#11131A]/95 backdrop-blur-xl border-b border-white/[0.07] lg:hidden"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Mobile search */}
            <div className="px-4 pt-4 pb-2">
              <div className="flex items-center glass rounded-full px-3.5 py-2 gap-2 border border-white/[0.07]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-text-muted shrink-0">
                  <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
                </svg>
                <input
                  type="text"
                  placeholder="Search…"
                  className="flex-1 bg-transparent text-[13px] text-white placeholder:text-text-muted focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col p-4 gap-1">
              {NAV.map(n => (
                <button
                  key={n.key}
                  onClick={() => { navigate(n.view); setMenuOpen(false) }}
                  className={`text-left px-4 py-3 rounded-xl text-[14px] font-500 transition-all
                    ${currentView === n.view ? 'text-accent bg-accent/10' : 'text-text-secondary hover:bg-white/[0.04]'}`}
                >
                  {t(n.key)}
                </button>
              ))}
            </div>
            <div className="px-4 pb-5 pt-2 border-t border-white/[0.06]">
              {session ? (
                <>
                  <div className="h-1.5 rounded-full bg-white/10 mb-1.5 overflow-hidden">
                    <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[11px] text-text-muted">{remaining} / {CREDITS_TOTAL} Free Credits</span>
                  <button
                    onClick={() => { navigate('pricing'); setMenuOpen(false) }}
                    className="mt-3 w-full py-2.5 rounded-xl bg-accent text-black text-[13px] font-700"
                  >
                    ⚡ Upgrade Plan
                  </button>
                </>
              ) : (
                <button
                  onClick={() => { onLoginClick?.(); setMenuOpen(false) }}
                  className="w-full py-2.5 rounded-xl bg-accent text-black text-[13px] font-700"
                >
                  Log in
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
