import { motion } from 'framer-motion'

export default function StubPage({ title, desc, notFound, navigate }) {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-5 text-center">
      <motion.div
        initial={{ opacity:0, y:20 }} animate={{ opacity:1, y:0 }}
        transition={{ duration:0.45, ease:[0.16,1,0.3,1] }}
        className="max-w-[480px]"
      >
        <div className="text-[64px] mb-6">{notFound ? '🔍' : '🚀'}</div>
        <h1 className="text-[32px] font-800 text-white tracking-tight mb-3">{title}</h1>
        <p className="text-[15px] text-text-muted leading-relaxed mb-8">{desc}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => navigate('discovery')}
            className="px-6 py-3 rounded-xl bg-accent text-black text-[14px] font-700 hover:bg-accent-hover transition-all hover:-translate-y-0.5"
          >
            ← Back to Home
          </button>
          {!notFound && (
            <button
              onClick={() => navigate('creator')}
              className="px-6 py-3 rounded-xl glass border border-white/10 text-[14px] font-600 text-white hover:bg-white/[0.06] transition-all"
            >
              Try Creator Canvas
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
