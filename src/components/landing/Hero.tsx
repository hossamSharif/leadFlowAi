'use client';

import { motion } from 'framer-motion';
import WaitlistForm from './WaitlistForm';
import PipelineFlow from './PipelineFlow';

export default function Hero() {
  return (
    <section className="relative overflow-hidden px-4 pt-20 pb-10">
      {/* Dot grid background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-[-20px]"
          style={{
            backgroundImage: 'radial-gradient(circle at center, #94a3b8 1.8px, transparent 1.8px)',
            backgroundSize: '20px 20px',
            maskImage: 'radial-gradient(ellipse 70% 65% at 50% 42%, rgba(0,0,0,0.7) 0%, transparent 65%)',
            WebkitMaskImage: 'radial-gradient(ellipse 70% 65% at 50% 42%, rgba(0,0,0,0.7) 0%, transparent 65%)',
          }}
        />
      </div>

      {/* Decorative gradient blobs */}
      <div className="absolute top-[-120px] left-[-80px] w-[400px] h-[400px] bg-blue-200/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-[60px] right-[-100px] w-[350px] h-[350px] bg-indigo-200/30 rounded-full blur-3xl pointer-events-none" />

      {/* Soft radial glow behind pipeline */}
      <div className="absolute top-[40%] left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-blue-100/30 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-3xl mx-auto text-center relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <span className="inline-block px-4 py-1.5 rounded-full bg-blue-100 text-blue-600 text-sm font-medium mb-6">
            🚀 Early Access — Limited Spots
          </span>
        </motion.div>

        <motion.h1
          className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          Scraping Leads · AI Clean · AI Research ·
          <br className="hidden sm:block" />
          <span className="sm:hidden"> </span>
          AI Personalize · Send{' '}
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            (Email + WhatsApp)
          </span>
          <br className="hidden sm:block" />
          <span className="sm:hidden"> </span>
          in One Tool.
        </motion.h1>

        <motion.p
          className="mt-4 text-lg sm:text-xl text-slate-500 font-medium"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          AI writes a unique message for every lead. Send from your own WhatsApp & email.
        </motion.p>

        <PipelineFlow />

        <motion.div
          className="mt-8 max-w-md mx-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <WaitlistForm variant="compact" />
        </motion.div>

        <motion.div
          className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-400"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <span className="flex items-center gap-1.5">
            <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
            No credit card required
          </span>
          <span className="flex items-center gap-1.5">
            <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
            Free forever tier
          </span>
          <span className="flex items-center gap-1.5">
            <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
            Early-bird 20% discount
          </span>
        </motion.div>
      </div>
    </section>
  );
}
