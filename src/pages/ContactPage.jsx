import { useState } from 'react'
import { motion } from 'framer-motion'
import { useToast } from '../context/ToastContext'

const SUBJECTS = [
  'General inquiry',
  'Technical support',
  'Billing & payments',
  'Partnership inquiry',
  'Press & media',
  'Report abuse',
]

export default function ContactPage({ navigate }) {
  const showToast = useToast()
  const [form, setForm] = useState({ name:'', email:'', subject:'General inquiry', message:'' })
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})

  const validate = () => {
    const e = {}
    if (!form.name.trim())           e.name    = 'Name is required'
    if (!form.email.includes('@'))   e.email   = 'Enter a valid email'
    if (form.message.trim().length < 20) e.message = 'Message must be at least 20 characters'
    return e
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    setLoading(true)
    setTimeout(() => {
      setLoading(false)
      showToast({ type:'success', title:"Message sent!", message:"We'll get back to you within 24 hours." })
      setForm({ name:'', email:'', subject:'General inquiry', message:'' })
    }, 1200)
  }

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-16 max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }}
        transition={{ duration:0.45, ease:[0.16,1,0.3,1] }}
      >
        <div className="flex items-center gap-2 text-[12px] text-text-muted mb-6">
          <button onClick={() => navigate('discovery')} className="hover:text-white transition-colors">Home</button>
          <span>/</span><span>Contact</span>
        </div>
        <h1 className="text-[36px] font-800 text-white tracking-tight mb-3">Get in touch</h1>
        <p className="text-[15px] text-text-muted mb-12">We respond to every message within 24 hours.</p>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8">
          {/* Form */}
          <div className="glass rounded-2xl p-8 border border-white/[0.07]">
            <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="c-name">Full name <span className="text-red-400">*</span></label>
                  <input id="c-name" type="text" autoComplete="name" placeholder="Jane Smith" value={form.name} onChange={set('name')}
                    className={`w-full px-4 py-3 rounded-xl bg-white/[0.05] border text-white text-[14px] placeholder:text-text-faint focus:outline-none transition-colors ${errors.name ? 'border-red-400' : 'border-white/[0.08] focus:border-accent'}`} />
                  {errors.name && <p className="text-[11px] text-red-400 mt-1">{errors.name}</p>}
                </div>
                <div>
                  <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="c-email">Email <span className="text-red-400">*</span></label>
                  <input id="c-email" type="email" autoComplete="email" placeholder="jane@example.com" value={form.email} onChange={set('email')}
                    className={`w-full px-4 py-3 rounded-xl bg-white/[0.05] border text-white text-[14px] placeholder:text-text-faint focus:outline-none transition-colors ${errors.email ? 'border-red-400' : 'border-white/[0.08] focus:border-accent'}`} />
                  {errors.email && <p className="text-[11px] text-red-400 mt-1">{errors.email}</p>}
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="c-subject">Subject</label>
                <select id="c-subject" value={form.subject} onChange={set('subject')}
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.05] border border-white/[0.08] text-white text-[14px] focus:outline-none focus:border-accent transition-colors appearance-none">
                  {SUBJECTS.map(s => <option key={s} value={s} className="bg-[#11131A]">{s}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[12px] text-text-muted mb-1.5" htmlFor="c-msg">Message <span className="text-red-400">*</span></label>
                <textarea id="c-msg" rows={6} placeholder="Tell us how we can help..." value={form.message} onChange={set('message')}
                  className={`w-full px-4 py-3 rounded-xl bg-white/[0.05] border text-white text-[14px] placeholder:text-text-faint focus:outline-none transition-colors resize-none ${errors.message ? 'border-red-400' : 'border-white/[0.08] focus:border-accent'}`} />
                <div className="flex items-center justify-between mt-1">
                  {errors.message ? <p className="text-[11px] text-red-400">{errors.message}</p> : <span />}
                  <span className="text-[11px] text-text-faint">{form.message.length} chars</span>
                </div>
              </div>

              <button type="submit" disabled={loading}
                className="w-full py-3.5 rounded-xl bg-accent text-black text-[14px] font-700 hover:bg-accent-hover active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2">
                {loading && <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/></svg>}
                {loading ? 'Sending…' : 'Send Message →'}
              </button>
            </form>
          </div>

          {/* Info panel */}
          <div className="flex flex-col gap-4">
            {[
              { emoji:'📧', label:'Email', value:'support@novamorph.ai' },
              { emoji:'💬', label:'Live Chat', value:'Available 9am–6pm UTC, Mon–Fri' },
              { emoji:'📞', label:'Enterprise', value:'+1 (888) 668-2674' },
            ].map(i => (
              <div key={i.label} className="glass rounded-2xl p-5 border border-white/[0.07]">
                <div className="text-[22px] mb-2">{i.emoji}</div>
                <div className="text-[13px] font-700 text-white mb-0.5">{i.label}</div>
                <div className="text-[13px] text-text-muted">{i.value}</div>
              </div>
            ))}
            <div className="glass rounded-2xl p-5 border border-white/[0.07]">
              <div className="text-[22px] mb-2">⚡</div>
              <div className="text-[13px] font-700 text-white mb-2">Response time</div>
              <div className="flex flex-col gap-1.5 text-[12px] text-text-muted">
                <div className="flex justify-between"><span>General</span><span className="text-accent">≤ 24h</span></div>
                <div className="flex justify-between"><span>Billing</span><span className="text-accent">≤ 4h</span></div>
                <div className="flex justify-between"><span>Enterprise</span><span className="text-accent">≤ 1h</span></div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
