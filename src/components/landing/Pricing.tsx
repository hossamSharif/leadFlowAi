'use client';

import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

const plans = [
  {
    name: 'Starter',
    price: 'Free',
    period: 'forever',
    features: ['100 leads/month', 'Basic data cleaning', 'Email export', 'Community support'],
    highlighted: false,
  },
  {
    name: 'Growth',
    price: '$49',
    period: '/month',
    features: ['5,000 leads/month', 'AI enrichment', 'WhatsApp + Email send', 'Message templates', 'Priority support'],
    highlighted: true,
  },
  {
    name: 'Agency',
    price: '$149',
    period: '/month',
    features: ['Unlimited leads', 'Multi-account sending', 'API access', 'Custom branding', 'Dedicated manager'],
    highlighted: false,
  },
];

export default function Pricing() {
  return (
    <section className="px-4 py-20">
      <div className="max-w-5xl mx-auto">
        <motion.div
          className="text-center mb-14"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">Simple, transparent pricing</h2>
          <p className="mt-4 text-slate-600 text-lg">Start free. Upgrade when you&apos;re ready.</p>
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-6">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              className={`relative rounded-2xl border p-6 flex flex-col ${
                plan.highlighted
                  ? 'border-blue-600 bg-white shadow-xl shadow-blue-100/50 ring-1 ring-blue-600'
                  : 'border-[#e2edf8] bg-white'
              }`}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-100px' }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
            >
              {/* Coming Soon ribbon */}
              <div className="absolute top-4 right-4">
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${
                  plan.highlighted ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  Coming Soon
                </span>
              </div>

              <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
              <div className="mt-4 mb-6">
                <span className="text-4xl font-extrabold text-slate-900">{plan.price}</span>
                <span className="text-slate-500 ml-1">{plan.period}</span>
              </div>

              <ul className="space-y-3 flex-1">
                {plan.features.map(f => (
                  <li key={f} className="flex items-start gap-2 text-sm text-slate-600">
                    <Check className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>

              <a
                href="#waitlist"
                className={`mt-6 block text-center py-2.5 rounded-lg font-semibold text-sm transition-colors ${
                  plan.highlighted
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Join Waitlist
              </a>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
