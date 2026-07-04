import { useState } from 'react'
import { motion } from 'framer-motion'
import { useToast } from '../context/ToastContext'
import { useI18n } from '../context/I18nContext'

function Toggle({ checked, onChange, id }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      id={id}
      onClick={() => onChange(!checked)}
      className={`toggle-track relative inline-flex w-10 h-6 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 ${checked ? 'bg-accent' : 'bg-white/[0.12]'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
    </button>
  )
}

export default function SettingsPage({ navigate }) {
  const showToast = useToast()
  const { lang, setLang, getAllLangs } = useI18n()
  const [name,     setName]     = useState('Anuj Khanna')
  const [email,    setEmail]    = useState('anujkhanna904@gmail.com')
  const [prefs, setPrefs] = useState({
    emailUpdates:   true,
    pushNotif:      true,
    weeklyDigest:   false,
    autoPublish:    true,
    smartCaptions:  true,
    hdExport:       false,
    cursor:         true,
    reducedMotion:  false,
  })
  const [loading, setLoading] = useState(false)

  const toggle = (k) => setPrefs(p => ({ ...p, [k]: !p[k] }))

  const saveProfile = () => {
    setLoading(true)
    setTimeout(() => { setLoading(false); showToast({ type:'success', title:'Profile saved', message:'Your changes have been applied.' }) }, 800)
  }

  const TOGGLE_ROWS = [
    { key:'emailUpdates',  label:'Email notifications',   desc:'Receive updates about your videos and account'  },
    { key:'pushNotif',     label:'Push notifications',    desc:'Browser push alerts for video completion'        },
    { key:'weeklyDigest',  label:'Weekly digest',         desc:'Summary of your content performance every Monday'},
    { key:'autoPublish',   label:'Auto-publish',          desc:'Automatically post videos to connected platforms'},
    { key:'smartCaptions', label:'Smart captions',        desc:'AI-generated captions added by default'          },
    { key:'hdExport',      label:'HD export by default',  desc:'Always export in 1080p+ (uses more credits)'     },
    { key:'cursor',        label:'Custom cursor',         desc:'Show the NovaMorph cursor effects'               },
    { key:'reducedMotion', label:'Reduce motion',         desc:'Minimize animations across the interface'        },
  ]

  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-10 max-w-3xl mx-auto">
      <motion.div
        initial={{ opacity:0, y:14 }} animate={{ opacity:1, y:0 }}
        transition={{ duration:0.45, ease:[0.16,1,0.3,1] }}
        className="flex flex-col gap-6"
      >
        <h1 className="text-[28px] font-800 text-white tracking-tight">Settings</h1>

        {/* Profile */}
        <section className="glass rounded-2xl p-6 border border-white/[0.07]">
          <h2 className="text-[16px] font-700 text-white mb-5">Profile</h2>
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent to-emerald-700 flex items-center justify-center text-black text-[22px] font-800 shrink-0">A</div>
            <div>
              <div className="text-[15px] font-700 text-white">{name}</div>
              <div className="text-[13px] text-text-muted mt-0.5">{email}</div>
              <button className="text-[12px] text-accent mt-1.5 hover:underline">Change photo</button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div>
              <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="s-name">Display name</label>
              <input id="s-name" type="text" value={name} onChange={e => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-white text-[14px] focus:outline-none focus:border-accent transition-colors" />
            </div>
            <div>
              <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="s-email">Email</label>
              <input id="s-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-white text-[14px] focus:outline-none focus:border-accent transition-colors" />
            </div>
          </div>
          <div className="mb-5">
            <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="s-lang">Language</label>
            <select id="s-lang" value={lang} onChange={e => setLang(e.target.value)}
              className="px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-white text-[14px] focus:outline-none focus:border-accent transition-colors appearance-none">
              {getAllLangs().map(l => <option key={l.code} value={l.code} className="bg-[#11131A]">{l.name}</option>)}
            </select>
          </div>
          <button onClick={saveProfile} disabled={loading}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-black text-[13px] font-700 hover:bg-accent-hover transition-all disabled:opacity-60">
            {loading && <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>}
            {loading ? 'Saving…' : 'Save changes'}
          </button>
        </section>

        {/* Preferences */}
        <section className="glass rounded-2xl p-6 border border-white/[0.07]">
          <h2 className="text-[16px] font-700 text-white mb-5">Preferences</h2>
          <div className="flex flex-col divide-y divide-white/[0.05]">
            {TOGGLE_ROWS.map(r => (
              <div key={r.key} className="flex items-center justify-between py-3.5 gap-4">
                <label htmlFor={`toggle-${r.key}`} className="flex-1 cursor-pointer">
                  <div className="text-[14px] font-600 text-white">{r.label}</div>
                  <div className="text-[12px] text-text-muted mt-0.5">{r.desc}</div>
                </label>
                <Toggle id={`toggle-${r.key}`} checked={prefs[r.key]} onChange={() => toggle(r.key)} />
              </div>
            ))}
          </div>
        </section>

        {/* Subscription */}
        <section className="glass rounded-2xl p-6 border border-white/[0.07]">
          <h2 className="text-[16px] font-700 text-white mb-4">Subscription</h2>
          <div className="flex items-center justify-between p-4 rounded-xl bg-accent/10 border border-accent/20 mb-4">
            <div>
              <div className="text-[14px] font-700 text-white">Free Plan</div>
              <div className="text-[12px] text-text-muted mt-0.5">200 credits / day · 1 platform</div>
            </div>
            <button onClick={() => navigate('pricing')} className="px-4 py-2 rounded-lg bg-accent text-black text-[12px] font-700 hover:bg-accent-hover transition-colors">
              Upgrade ⚡
            </button>
          </div>
          <div className="flex items-center gap-2 text-[12px] text-text-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
            145 / 200 credits remaining today
          </div>
        </section>

        {/* Danger zone */}
        <section className="glass rounded-2xl p-6 border border-red-500/20">
          <h2 className="text-[16px] font-700 text-red-400 mb-4">Danger Zone</h2>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div>
                <div className="text-[14px] font-600 text-white">Delete all projects</div>
                <div className="text-[12px] text-text-muted mt-0.5">Permanently remove all your videos and projects</div>
              </div>
              <button
                onClick={() => showToast({ type:'error', title:'Are you sure?', message:'This action is permanent and cannot be undone.' })}
                className="px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-[12px] font-700 hover:bg-red-500/20 transition-colors"
              >Delete all</button>
            </div>
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div>
                <div className="text-[14px] font-600 text-white">Delete account</div>
                <div className="text-[12px] text-text-muted mt-0.5">Permanently delete your account and all associated data</div>
              </div>
              <button
                onClick={() => showToast({ type:'error', title:'Account deletion', message:'Contact support to delete your account.' })}
                className="px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-[12px] font-700 hover:bg-red-500/20 transition-colors"
              >Delete</button>
            </div>
          </div>
        </section>
      </motion.div>
    </div>
  )
}
