import { motion } from 'framer-motion'

const SECTIONS = [
  { title:'1. Information We Collect', body:'We collect information you provide directly to us, such as when you create an account, use our services, or contact us for support. This includes: name, email address, phone number, payment information, and content you create or upload.' },
  { title:'2. How We Use Your Information', body:'We use the information we collect to provide, maintain, and improve our services; process transactions; send you technical notices and support messages; respond to your comments and questions; and send you marketing communications (with your consent).' },
  { title:'3. Sharing of Information', body:'We do not share your personal information with third parties except as described in this policy. We may share information with vendors and service providers that perform services on our behalf, when required by law, or to protect the rights and safety of NovaMorph and others.' },
  { title:'4. Data Retention', body:'We retain your information for as long as your account is active or as needed to provide you services. You may request deletion of your account and associated data at any time through the Settings page.' },
  { title:'5. Security', body:'We take reasonable measures to help protect information about you from loss, theft, misuse, unauthorized access, disclosure, alteration, and destruction. All data is encrypted in transit and at rest.' },
  { title:'6. Cookies', body:'We use cookies and similar tracking technologies to track activity on our service and hold certain information. You can instruct your browser to refuse all cookies or indicate when a cookie is being sent.' },
  { title:'7. Your Rights', body:'Depending on your location, you may have certain rights regarding your personal information, including the right to access, correct, or delete your data. Contact us at privacy@novamorph.ai to exercise these rights.' },
  { title:'8. Children\'s Privacy', body:'Our service is not directed to children under the age of 13. We do not knowingly collect personally identifiable information from children under 13.' },
  { title:'9. Changes to This Policy', body:'We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last Updated" date at the top.' },
]

export default function PrivacyPage({ navigate }) {
  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-16 max-w-3xl mx-auto">
      <motion.div
        initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }}
        transition={{ duration:0.45, ease:[0.16,1,0.3,1] }}
      >
        <div className="flex items-center gap-2 text-[12px] text-text-muted mb-6">
          <button onClick={() => navigate('discovery')} className="hover:text-white transition-colors">Home</button>
          <span>/</span>
          <span>Privacy Policy</span>
        </div>
        <h1 className="text-[36px] font-800 text-white tracking-tight mb-2">Privacy Policy</h1>
        <p className="text-[13px] text-text-muted mb-12">Last updated: July 4, 2026</p>

        <div className="flex flex-col gap-8">
          {SECTIONS.map((s, i) => (
            <motion.div
              key={s.title}
              className="glass rounded-2xl p-6 border border-white/[0.06]"
              initial={{ opacity:0, y:12 }} whileInView={{ opacity:1, y:0 }} viewport={{ once:true }}
              transition={{ duration:0.35, delay:i*0.04, ease:[0.16,1,0.3,1] }}
            >
              <h2 className="text-[16px] font-700 text-white mb-3">{s.title}</h2>
              <p className="text-[14px] text-text-secondary leading-relaxed">{s.body}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-10 glass rounded-2xl p-6 border border-white/[0.06]">
          <h2 className="text-[16px] font-700 text-white mb-2">Contact Us</h2>
          <p className="text-[14px] text-text-muted">For privacy-related questions, contact us at{' '}
            <span className="text-accent">privacy@novamorph.ai</span>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
