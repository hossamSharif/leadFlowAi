'use client';

import { motion } from 'framer-motion';
import WaitlistForm from './WaitlistForm';

export default function WaitlistCTA() {
  return (
    <section id="waitlist" className="px-4 py-20 bg-[#f0f7ff]">
      <motion.div
        className="max-w-lg mx-auto text-center"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-100px' }}
      >
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
          Ready to automate your outreach?
        </h2>
        <p className="text-slate-600 text-lg mb-8">
          Join the waitlist today and get <span className="font-semibold text-blue-600">20% off</span> at launch.
        </p>
        <WaitlistForm variant="full" />
      </motion.div>
    </section>
  );
}
