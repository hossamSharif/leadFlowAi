'use client';

import { motion } from 'framer-motion';
import { MapPin, Sparkles, MessageCircle, Shield, BarChart3, Filter } from 'lucide-react';

const features = [
  {
    icon: MapPin,
    title: 'Scrape Leads from Google Maps',
    desc: 'Extract thousands of businesses — names, phones, emails, ratings — from any location or niche in minutes.',
    accent: 'from-blue-500 to-cyan-400',
    bg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    icon: Sparkles,
    title: 'AI-Personalized Messages',
    desc: 'Every lead gets a unique message crafted by AI — based on their business, niche, and profile. No templates.',
    accent: 'from-violet-500 to-purple-400',
    bg: 'bg-violet-50',
    iconColor: 'text-violet-600',
  },
  {
    icon: MessageCircle,
    title: 'Send via Your WhatsApp & Email',
    desc: 'Connect your personal WhatsApp or email and send directly. Bulk or one-by-one, your account stays in control.',
    accent: 'from-emerald-500 to-green-400',
    bg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
  {
    icon: Shield,
    title: 'Anti-Ban Protection',
    desc: 'Smart throttling, random delays, and rotation keep your accounts safe from bans.',
    accent: 'from-amber-500 to-orange-400',
    bg: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    icon: BarChart3,
    title: 'Campaign Analytics',
    desc: 'Track open rates, replies, and conversions in real time.',
    accent: 'from-rose-500 to-pink-400',
    bg: 'bg-rose-50',
    iconColor: 'text-rose-600',
  },
  {
    icon: Filter,
    title: 'Smart Data Cleaning',
    desc: 'AI-powered validation removes duplicates, fixes formatting, and enriches your lead data.',
    accent: 'from-sky-500 to-blue-400',
    bg: 'bg-sky-50',
    iconColor: 'text-sky-600',
  },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' as const } },
};

export default function FeaturesGrid() {
  return (
    <section className="px-4 py-20">
      <div className="max-w-5xl mx-auto">
        <motion.div
          className="text-center mb-14"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">Everything you need to close more deals</h2>
          <p className="mt-4 text-slate-600 text-lg">Built for agencies, freelancers, and sales teams.</p>
        </motion.div>

        <motion.div
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5"
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-100px' }}
        >
          {features.map(f => (
            <motion.div
              key={f.title}
              variants={item}
              className="group relative p-6 rounded-2xl border border-slate-200/80 bg-white hover:border-transparent hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300"
            >
              <div className={`absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r ${f.accent} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
              <div className={`w-11 h-11 rounded-xl ${f.bg} ${f.iconColor} flex items-center justify-center mb-4`}>
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 mb-1.5">{f.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
