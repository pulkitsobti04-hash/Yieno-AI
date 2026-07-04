import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useToast } from '../context/ToastContext'

const PLANS = [
  {
    id:'free', name:'Free', monthlyUSD:0, annualUSD:0,
    description:'Perfect for trying NovaMorph',
    badge:null,
    credits:200,
    features:[
      '200 credits per day',
      '1 connected platform',
      '5 AI tools available',
      '720p video export',
      'Community support',
    ],
    unavailable:['Automation workflows','Priority rendering','API access','White-label exports'],
  },
  {
    id:'starter', name:'Starter', monthlyUSD:29, annualUSD:19,
    description:'For growing solo creators',
    badge:null,
    credits:2000,
    features:[
      '2,000 credits per month',
      '3 connected platforms',
      '12 AI tools available',
      '1080p HD video export',
      '2 automation workflows',
      'Email support (48h)',
    ],
    unavailable:['API access','White-label exports'],
  },
  {
    id:'pro', name:'Pro', monthlyUSD:79, annualUSD:59,
    description:'For serious creators & brands',
    badge:'POPULAR',
    credits:10000,
    features:[
      '10,000 credits per month',
      '8 connected platforms',
      'All 18 AI tools',
      '4K video export',
      'Unlimited automations',
      'Priority rendering (2×)',
      'Priority support (8h)',
      'Analytics dashboard',
    ],
    unavailable:['White-label exports'],
  },
  {
    id:'enterprise', name:'Enterprise', monthlyUSD:299, annualUSD:229,
    description:'For agencies & power users',
    badge:'BEST VALUE',
    credits:99999,
    features:[
      'Unlimited credits',
      'All platforms',
      'All AI tools',
      '4K + custom exports',
      'Unlimited automations',
      'Priority rendering (5×)',
      'Dedicated account manager',
      'API access',
      'White-label exports',
      'Custom integrations',
      'SLA guarantee (99.9%)',
    ],
    unavailable:[],
  },
]

const CREDIT_COSTS = [
  { tool:'AI News Studio VFX',       credits:15, category:'VIDEO' },
  { tool:'Talking Head Generator',   credits:5,  category:'VIDEO' },
  { tool:'Motion Control Pro',       credits:15, category:'VIDEO' },
  { tool:'Reels Factory',            credits:10, category:'VIDEO' },
  { tool:'AI Dubbing Studio',        credits:8,  category:'VIDEO' },
  { tool:'Music Video Sync',         credits:15, category:'VIDEO' },
  { tool:'Wedding Video AI',         credits:20, category:'VIDEO' },
  { tool:'Sports Highlights AI',     credits:10, category:'VIDEO' },
  { tool:'Faceless YouTube Builder', credits:25, category:'VIDEO' },
  { tool:'GPT Image 2.0',            credits:1,  category:'IMAGE' },
  { tool:'Character Builder',        credits:2,  category:'IMAGE' },
  { tool:'Brand Kit AI',             credits:5,  category:'IMAGE' },
  { tool:'Voice Clone Studio',       credits:3,  category:'AUDIO' },
  { tool:'Multilingual AI Voice',    credits:2,  category:'AUDIO' },
  { tool:'Reels Autopilot (daily)',  credits:15, category:'AUTO'  },
  { tool:'WhatsApp Video Bot',       credits:10, category:'AUTO'  },
  { tool:'E-Commerce Video',         credits:8,  category:'AUTO'  },
]

const FAQ = [
  { q:'Do unused credits roll over?',          a:'Monthly credits expire at the end of each billing cycle. Daily free credits reset every 24 hours and do not roll over.' },
  { q:'Can I change plans anytime?',           a:'Yes. Upgrade or downgrade at any time. Upgrades take effect immediately; downgrades apply at the next billing cycle.' },
  { q:'What payment methods do you accept?',   a:'We accept all major credit/debit cards (Visa, Mastercard, Amex) and PayPal. Enterprise customers can pay by invoice.' },
  { q:'Is there a free trial for paid plans?', a:'Paid plans do not have a free trial, but our Free plan gives you 200 credits daily to explore the platform before committing.' },
  { q:'What happens if I run out of credits?', a:'You can purchase credit top-ups anytime from the Billing page, or upgrade your plan for a higher monthly allocation.' },
  { q:'Do you offer refunds?',                 a:'We offer a 7-day money-back guarantee on first-time paid subscriptions if you are not satisfied with the service.' },
]

export default function PricingPage({ navigate }) {
  const showToast = useToast()
  const [annual, setAnnual] = useState(false)
  const [openFaq, setOpenFaq] = useState(null)

  const handleSelect = (plan) => {
    if (plan.id === 'free') { navigate('creator'); return }
    if (plan.id === 'enterprise') { navigate('contact'); return }
    showToast({ type:'success', title:`${plan.name} plan selected`, message:'Redirecting to checkout…' })
    setTimeout(() => navigate('billing'), 1500)
  }

  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="text-center mb-12">
        <motion.div
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass border border-white/10 text-[12px] font-500 text-text-secondary mb-5"
          initial={{ opacity:0, y:12 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4, ease:[0.16,1,0.3,1] }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse2" />
          No hidden fees. No credit card for free tier.
        </motion.div>
        <motion.h1
          className="text-[clamp(30px,5vw,56px)] font-900 tracking-tight text-white mb-3"
          initial={{ opacity:0, y:14 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.45, delay:0.07, ease:[0.16,1,0.3,1] }}
        >
          Simple, transparent pricing
        </motion.h1>
        <motion.p
          className="text-[16px] text-text-muted mb-8"
          initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4, delay:0.14, ease:[0.16,1,0.3,1] }}
        >
          Choose the plan that fits your creative journey.
        </motion.p>

        {/* Annual toggle */}
        <motion.div
          className="inline-flex items-center gap-3"
          initial={{ opacity:0, y:10 }} animate={{ opacity:1, y:0 }} transition={{ duration:0.4, delay:0.2, ease:[0.16,1,0.3,1] }}
        >
          <span className={`text-[14px] font-600 ${!annual ? 'text-white' : 'text-text-muted'}`}>Monthly</span>
          <button
            role="switch" aria-checked={annual}
            onClick={() => setAnnual(a => !a)}
            className={`relative inline-flex w-12 h-6 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 ${annual ? 'bg-accent' : 'bg-white/[0.12]'}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${annual ? 'translate-x-6' : 'translate-x-0'}`} />
          </button>
          <span className={`text-[14px] font-600 ${annual ? 'text-white' : 'text-text-muted'}`}>
            Annual <span className="text-accent text-[12px] font-700">Save ~30%</span>
          </span>
        </motion.div>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-20">
        {PLANS.map((plan, i) => {
          const price = annual ? plan.annualUSD : plan.monthlyUSD
          const isPop = plan.badge === 'POPULAR'
          return (
            <motion.div
              key={plan.id}
              className={`relative glass rounded-2xl p-6 border flex flex-col ${isPop ? 'border-accent/40' : 'border-white/[0.07]'}`}
              initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }}
              transition={{ duration:0.4, delay:i*0.07, ease:[0.16,1,0.3,1] }}
              whileHover={{ y:-4 }}
            >
              {plan.badge && (
                <div className={`absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-800 px-3 py-1 rounded-full ${isPop ? 'bg-accent text-black' : 'bg-indigo-500 text-white'}`}>
                  {plan.badge}
                </div>
              )}

              <div className="mb-4">
                <div className="text-[18px] font-800 text-white">{plan.name}</div>
                <div className="text-[12px] text-text-muted mt-0.5">{plan.description}</div>
              </div>

              <div className="mb-5">
                <div className="flex items-end gap-1">
                  <span className="text-[38px] font-900 text-white leading-none">${price}</span>
                  {price > 0 && <span className="text-[13px] text-text-muted mb-1">/mo</span>}
                </div>
                {annual && price > 0 && <div className="text-[11px] text-accent mt-0.5">Billed annually · ${price * 12}/yr</div>}
                {price === 0 && <div className="text-[11px] text-text-muted mt-0.5">Always free</div>}
              </div>

              <button
                onClick={() => handleSelect(plan)}
                className={`w-full py-2.5 rounded-xl text-[13px] font-700 mb-5 transition-all hover:-translate-y-0.5 active:scale-[0.98] ${isPop ? 'bg-accent text-black hover:bg-accent-hover hover:shadow-glow' : 'glass border border-white/10 text-white hover:bg-white/[0.06]'}`}
              >
                {plan.id === 'free' ? 'Get started free' : plan.id === 'enterprise' ? 'Contact sales' : `Choose ${plan.name}`}
              </button>

              <div className="flex flex-col gap-2 flex-1">
                {plan.features.map(f => (
                  <div key={f} className="flex items-start gap-2 text-[12px] text-text-secondary">
                    <span className="text-accent mt-px shrink-0">✓</span>
                    {f}
                  </div>
                ))}
                {plan.unavailable.map(f => (
                  <div key={f} className="flex items-start gap-2 text-[12px] text-text-faint opacity-50 line-through">
                    <span className="mt-px shrink-0">✗</span>
                    {f}
                  </div>
                ))}
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Credit cost table */}
      <section className="mb-20">
        <h2 className="text-[22px] font-800 text-white mb-6 text-center">Credit cost per tool</h2>
        <div className="glass rounded-2xl border border-white/[0.07] overflow-hidden">
          <div className="grid grid-cols-3 px-5 py-3 border-b border-white/[0.06] text-[11px] text-text-faint font-700 uppercase tracking-wider">
            <span>Tool</span><span className="text-center">Category</span><span className="text-right">Credits</span>
          </div>
          {CREDIT_COSTS.map((c, i) => (
            <motion.div
              key={c.tool}
              className={`grid grid-cols-3 px-5 py-3 border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors ${i%2===0?'':'bg-white/[0.01]'}`}
              initial={{ opacity:0, x:-10 }} whileInView={{ opacity:1, x:0 }} viewport={{ once:true }}
              transition={{ duration:0.3, delay:i*0.02 }}
            >
              <span className="text-[13px] text-text-secondary">{c.tool}</span>
              <span className={`text-[11px] font-600 text-center self-center px-2 py-0.5 rounded-full w-fit mx-auto
                ${c.category==='VIDEO'?'bg-indigo-500/10 text-indigo-400':c.category==='IMAGE'?'bg-accent/10 text-accent':c.category==='AUDIO'?'bg-yellow-500/10 text-yellow-400':'bg-red-500/10 text-red-400'}`}>
                {c.category}
              </span>
              <span className="text-[13px] text-white font-700 text-right">{c.credits}</span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-2xl mx-auto mb-16">
        <h2 className="text-[22px] font-800 text-white mb-6 text-center">Frequently asked questions</h2>
        <div className="flex flex-col gap-3">
          {FAQ.map((faq, i) => (
            <motion.div
              key={faq.q}
              className="glass rounded-2xl border border-white/[0.07] overflow-hidden"
              initial={{ opacity:0, y:10 }} whileInView={{ opacity:1, y:0 }} viewport={{ once:true }}
              transition={{ duration:0.32, delay:i*0.05 }}
            >
              <button
                className="w-full flex items-center justify-between px-5 py-4 text-left"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                aria-expanded={openFaq === i}
              >
                <span className="text-[14px] font-600 text-white">{faq.q}</span>
                <motion.span
                  animate={{ rotate: openFaq === i ? 45 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="text-[18px] text-text-muted shrink-0 ml-3"
                >+</motion.span>
              </button>
              <AnimatePresence>
                {openFaq === i && (
                  <motion.div
                    initial={{ height:0, opacity:0 }} animate={{ height:'auto', opacity:1 }} exit={{ height:0, opacity:0 }}
                    transition={{ duration:0.22, ease:[0.16,1,0.3,1] }}
                    className="overflow-hidden"
                  >
                    <p className="px-5 pb-4 text-[13px] text-text-muted leading-relaxed">{faq.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  )
}
