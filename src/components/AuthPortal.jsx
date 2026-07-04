import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../utils/supabase/client'

const TABS = [
  { id:'google', label:'Google' },
  { id:'mobile', label:'Phone'  },
  { id:'email',  label:'Email'  },
]

function OtpInput({ onComplete }) {
  const [digits, setDigits] = useState(['','','','','',''])
  const refs = [useRef(),useRef(),useRef(),useRef(),useRef(),useRef()]

  const handleKey = (i, e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs[i-1].current?.focus()
  }
  const handleChange = (i, val) => {
    const d = val.replace(/\D/,'').slice(-1)
    const next = [...digits]; next[i] = d
    setDigits(next)
    if (d && i < 5) refs[i+1].current?.focus()
    if (next.every(x => x) && next.join('').length === 6) onComplete(next.join(''))
  }
  const handlePaste = (e) => {
    const paste = e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6)
    if (paste.length === 6) {
      setDigits(paste.split(''))
      onComplete(paste)
    }
  }

  return (
    <div className="flex gap-2 justify-center">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={refs[i]}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKey(i, e)}
          onPaste={handlePaste}
          className="w-11 h-12 rounded-xl bg-white/[0.06] border border-white/10 text-center text-[18px] font-700 text-white focus:outline-none focus:border-accent transition-colors caret-accent"
          aria-label={`OTP digit ${i+1}`}
        />
      ))}
    </div>
  )
}

export default function AuthPortal({ onSuccess, onClose }) {
  const { t, lang, setLang, getAllLangs } = useI18n()
  const showToast = useToast()
  const [tab, setTab]           = useState('google')
  const [step, setStep]         = useState(1)
  const [loading, setLoading]   = useState(false)
  const [phone, setPhone]       = useState('')
  const [email, setEmail]       = useState('')
  const [pass,  setPass]        = useState('')
  const [passVis, setPassVis]   = useState(false)
  const [resend, setResend]     = useState(false)
  const timerRef                = useRef(null)

  const reset = () => { setStep(1); setLoading(false); clearTimeout(timerRef.current) }

  const handleGoogle = async () => {
    setLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) {
      showToast({ type:'error', title:'Google sign-in failed', message: error.message })
      setLoading(false)
    }
    // On success the browser redirects — no further action needed
  }

  const handleSendOtp = async () => {
    if (!phone.trim() || phone.trim().length < 7) {
      showToast({ type:'error', title:'Invalid phone', message:'Enter a valid phone number.' })
      return
    }
    setLoading(true)
    const { error } = await supabase.auth.signInWithOtp({ phone: phone.trim() })
    setLoading(false)
    if (error) {
      showToast({ type:'error', title:'Failed to send OTP', message: error.message })
    } else {
      setStep(2); setResend(false)
      timerRef.current = setTimeout(() => setResend(true), 30000)
    }
  }

  const handleOtpComplete = async (code) => {
    setLoading(true)
    const { error } = await supabase.auth.verifyOtp({
      phone: phone.trim(), token: code, type: 'sms',
    })
    setLoading(false)
    if (error) {
      showToast({ type:'error', title:'Invalid code', message: error.message })
    } else {
      showToast({ type:'success', title:'Phone verified!', message:'Welcome to NovaMorph!' })
      onSuccess?.()
    }
  }

  const handleEmailLogin = async () => {
    if (!email.includes('@')) { showToast({ type:'error', title:'Invalid email', message:'Enter a valid email address.' }); return }
    if (pass.length < 6)      { showToast({ type:'error', title:'Password too short', message:'At least 6 characters.' }); return }
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
    if (error?.message?.includes('Invalid login credentials')) {
      // Account may not exist — try sign-up
      const { error: signUpErr } = await supabase.auth.signUp({ email, password: pass })
      setLoading(false)
      if (signUpErr) {
        showToast({ type:'error', title:'Sign in failed', message: signUpErr.message })
      } else {
        showToast({ type:'success', title:'Account created!', message:'Check your email to confirm your account.' })
      }
    } else if (error) {
      setLoading(false)
      showToast({ type:'error', title:'Sign in failed', message: error.message })
    } else {
      setLoading(false)
      showToast({ type:'success', title:'Welcome back!', message:'Logged in to NovaMorph.' })
      onSuccess?.()
    }
  }

  useEffect(() => () => clearTimeout(timerRef.current), [])

  return (
    <motion.div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={e => { if (e.target === e.currentTarget) onClose?.() }}
    >
      {/* Background orbs */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute top-[-15%] left-[-10%] w-[500px] h-[500px] rounded-full bg-accent/8 blur-[120px]" />
        <div className="absolute bottom-[-15%] right-[-10%] w-[400px] h-[400px] rounded-full bg-indigo-500/8 blur-[120px]" />
      </div>

      <motion.div
        className="relative z-10 w-full max-w-[420px]"
        initial={{ opacity:0, y:24, scale:0.97 }}
        animate={{ opacity:1, y:0,  scale:1    }}
        exit={{ opacity:0, y:12, scale:0.97 }}
        transition={{ duration:0.45, ease:[0.16,1,0.3,1] }}
      >
        {/* Card */}
        <div className="relative glass rounded-2xl p-8 border border-white/[0.08]">
          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close"
              className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-full text-text-muted hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          )}
          {/* Logo */}
          <div className="flex items-center justify-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center text-black text-[17px] font-900">N</div>
            <span className="text-[18px] font-800 text-white">NovaMorph</span>
          </div>

          <h2 className="text-[22px] font-800 text-white text-center mb-1">Welcome back</h2>
          <p className="text-[13px] text-text-muted text-center mb-7">Sign in to continue creating</p>

          {/* Tabs */}
          <div className="flex items-center rounded-xl bg-white/[0.04] p-1 mb-7 relative">
            <motion.div
              className="absolute inset-y-1 rounded-lg bg-white/[0.08]"
              layoutId="auth-tab"
              style={{ width:`${100/TABS.length}%`, left:`${(TABS.findIndex(t => t.id === tab)/TABS.length)*100}%` }}
              transition={{ type:'spring', stiffness:380, damping:36 }}
            />
            {TABS.map(t => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); reset() }}
                className={`relative z-10 flex-1 py-1.5 text-[13px] font-600 rounded-lg transition-colors ${tab === t.id ? 'text-white' : 'text-text-muted'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={tab + '-' + step}
              initial={{ opacity:0, y:8 }}
              animate={{ opacity:1, y:0 }}
              exit={{ opacity:0, y:-8 }}
              transition={{ duration:0.2, ease:[0.16,1,0.3,1] }}
            >
              {/* GOOGLE */}
              {tab === 'google' && (
                <button
                  onClick={handleGoogle}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl bg-white text-[#09090B] text-[14px] font-700 hover:bg-gray-100 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {loading ? (
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                  )}
                  {loading ? 'Signing in…' : 'Continue with Google'}
                </button>
              )}

              {/* PHONE */}
              {tab === 'mobile' && step === 1 && (
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="phone-input">Phone number</label>
                    <input
                      id="phone-input"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+1 555 000 0000"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSendOtp()}
                      className="w-full px-4 py-3 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white text-[14px] placeholder:text-text-faint focus:outline-none focus:border-accent transition-colors"
                    />
                  </div>
                  <button
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-accent text-black text-[14px] font-700 hover:bg-accent-hover active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {loading && <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>}
                    {loading ? 'Sending…' : 'Send OTP'}
                  </button>
                </div>
              )}
              {tab === 'mobile' && step === 2 && (
                <div className="flex flex-col gap-5">
                  <p className="text-[13px] text-text-muted text-center">Enter the 6-digit code sent to <strong className="text-white">{phone}</strong></p>
                  <OtpInput onComplete={handleOtpComplete} />
                  {loading && (
                    <div className="flex justify-center">
                      <svg className="animate-spin w-5 h-5 text-accent" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[12px] text-text-muted">
                    <button onClick={reset} className="hover:text-white transition-colors">← Change number</button>
                    {resend
                      ? <button onClick={() => { setResend(false); handleSendOtp() }} className="text-accent hover:underline">Resend code</button>
                      : <span>Resend in 30s</span>
                    }
                  </div>
                </div>
              )}

              {/* EMAIL */}
              {tab === 'email' && (
                <div className="flex flex-col gap-4">
                  <div>
                    <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="email-input">Email</label>
                    <input
                      id="email-input"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white text-[14px] placeholder:text-text-faint focus:outline-none focus:border-accent transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="pass-input">Password</label>
                    <div className="relative">
                      <input
                        id="pass-input"
                        type={passVis ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={pass}
                        onChange={e => setPass(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleEmailLogin()}
                        className="w-full px-4 py-3 pr-12 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white text-[14px] placeholder:text-text-faint focus:outline-none focus:border-accent transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setPassVis(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-white transition-colors"
                        aria-label={passVis ? 'Hide password' : 'Show password'}
                      >
                        {passVis
                          ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                          : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                        }
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={handleEmailLogin}
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-accent text-black text-[14px] font-700 hover:bg-accent-hover active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {loading && <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>}
                    {loading ? 'Signing in…' : 'Sign In'}
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Terms note */}
          <p className="text-[11px] text-text-faint text-center mt-6 leading-relaxed">
            By continuing you agree to our{' '}
            <span className="text-text-muted underline cursor-pointer">Terms</span> and{' '}
            <span className="text-text-muted underline cursor-pointer">Privacy Policy</span>
          </p>
        </div>

        {/* Lang select */}
        <div className="flex justify-center mt-5">
          <select
            value={lang}
            onChange={e => setLang(e.target.value)}
            className="bg-transparent text-[12px] text-text-faint cursor-pointer focus:outline-none appearance-none text-center"
            aria-label="Language"
          >
            {getAllLangs().map(l => <option key={l.code} value={l.code} className="bg-[#11131A]">{l.name}</option>)}
          </select>
        </div>
      </motion.div>
    </motion.div>
  )
}
