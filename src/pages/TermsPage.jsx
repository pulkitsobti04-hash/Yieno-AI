import { motion } from 'framer-motion'

const SECTIONS = [
  { title:'1. Acceptance of Terms', body:'By accessing or using NovaMorph, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree to these terms, please do not use our service.' },
  { title:'2. Description of Service', body:'NovaMorph provides an AI-powered video creation platform that allows users to create, edit, and publish video content across multiple social media platforms.' },
  { title:'3. User Accounts', body:'You must create an account to use NovaMorph. You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account.' },
  { title:'4. Acceptable Use', body:'You agree not to use NovaMorph to create content that is illegal, harmful, threatening, abusive, harassing, defamatory, or otherwise objectionable. You may not use our service to generate NSFW, violent, or misleading content.' },
  { title:'5. Intellectual Property', body:'You retain ownership of the content you create using NovaMorph. By using our service, you grant NovaMorph a limited license to process your content for the purpose of providing the service.' },
  { title:'6. Credits and Payments', body:'NovaMorph uses a credit-based system. Free accounts receive 200 credits per day. Paid plans include additional credits as described on the Pricing page. Credits do not roll over and are non-refundable except as required by law.' },
  { title:'7. Third-Party Platforms', body:'NovaMorph integrates with third-party platforms such as Instagram, YouTube, and WhatsApp. Your use of these platforms is governed by their respective terms of service.' },
  { title:'8. Limitation of Liability', body:'NovaMorph is provided "as is" without warranty. To the maximum extent permitted by law, NovaMorph shall not be liable for any indirect, incidental, special, or consequential damages.' },
  { title:'9. Termination', body:'We reserve the right to terminate or suspend your account at any time for violations of these Terms. You may delete your account at any time through the Settings page.' },
  { title:'10. Changes to Terms', body:'We may modify these Terms at any time. We will notify you of material changes via email or in-app notification. Continued use after changes constitutes acceptance.' },
  { title:'11. Governing Law', body:'These Terms are governed by the laws of the State of Delaware, United States, without regard to conflict of law provisions.' },
  { title:'12. Dispute Resolution', body:'Any dispute arising from these Terms will be resolved through binding arbitration in accordance with the American Arbitration Association rules.' },
  { title:'13. Contact', body:'For questions about these Terms, contact us at legal@novamorph.ai.' },
]

export default function TermsPage({ navigate }) {
  return (
    <div className="min-h-screen px-5 md:px-8 lg:px-12 py-16 max-w-3xl mx-auto">
      <motion.div
        initial={{ opacity:0, y:16 }} animate={{ opacity:1, y:0 }}
        transition={{ duration:0.45, ease:[0.16,1,0.3,1] }}
      >
        <div className="flex items-center gap-2 text-[12px] text-text-muted mb-6">
          <button onClick={() => navigate('discovery')} className="hover:text-white transition-colors">Home</button>
          <span>/</span>
          <span>Terms of Service</span>
        </div>
        <h1 className="text-[36px] font-800 text-white tracking-tight mb-2">Terms of Service</h1>
        <p className="text-[13px] text-text-muted mb-12">Last updated: July 4, 2026</p>

        <div className="flex flex-col gap-6">
          {SECTIONS.map((s, i) => (
            <motion.div
              key={s.title}
              className="glass rounded-2xl p-6 border border-white/[0.06]"
              initial={{ opacity:0, y:10 }} whileInView={{ opacity:1, y:0 }} viewport={{ once:true }}
              transition={{ duration:0.32, delay:i*0.03, ease:[0.16,1,0.3,1] }}
            >
              <h2 className="text-[16px] font-700 text-white mb-2.5">{s.title}</h2>
              <p className="text-[14px] text-text-secondary leading-relaxed">{s.body}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
