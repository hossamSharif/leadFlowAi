'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Search, Sparkles, MessageSquare, Send } from 'lucide-react';

const steps = [
  {
    icon: Search,
    title: 'Scrape',
    desc: 'Extract business leads from Google Maps with one search query.',
    color: 'bg-blue-100 text-blue-600',
    preview: 'scrape',
  },
  {
    icon: Sparkles,
    title: 'Clean & Enrich',
    desc: 'AI validates emails, formats phone numbers, and fills in missing data.',
    color: 'bg-purple-100 text-purple-600',
    preview: 'clean',
  },
  {
    icon: MessageSquare,
    title: 'Craft Messages',
    desc: 'Generate personalized outreach using business context.',
    color: 'bg-amber-100 text-amber-600',
    preview: 'craft',
  },
  {
    icon: Send,
    title: 'Send',
    desc: 'Deliver via WhatsApp or email with smart scheduling.',
    color: 'bg-emerald-100 text-emerald-600',
    preview: 'send',
  },
];

function ScrapePreview() {
  const rows = [
    { name: 'Blue Bottle Coffee', phone: '+1 510-555-0142', rating: '4.8' },
    { name: 'Sightglass Coffee', phone: '+1 415-555-0198', rating: '4.7' },
    { name: 'Ritual Coffee Roasters', phone: '+1 415-555-0163', rating: '4.6' },
  ];
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden text-xs">
      <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-emerald-400" />
        <span className="text-slate-500 font-medium">3 leads found</span>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((r, i) => (
          <motion.div
            key={r.name}
            className="px-3 py-2 flex justify-between items-center"
            initial={{ opacity: 0, x: -10 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.15 }}
            viewport={{ once: true }}
          >
            <span className="font-medium text-slate-700">{r.name}</span>
            <span className="text-slate-400">{r.rating} ★</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function CleanPreview() {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden text-xs">
      <div className="px-3 py-2 space-y-2">
        {[
          { label: 'Email', before: 'info@bluebottle', after: 'info@bluebottlecoffee.com', status: 'fixed' },
          { label: 'Phone', before: '5105550142', after: '+1 (510) 555-0142', status: 'formatted' },
          { label: 'Website', before: '—', after: 'bluebottlecoffee.com', status: 'enriched' },
        ].map((item, i) => (
          <motion.div
            key={item.label}
            className="flex items-center gap-2"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ delay: 0.3 + i * 0.2 }}
            viewport={{ once: true }}
          >
            <span className="w-12 text-slate-400">{item.label}</span>
            <span className="text-slate-300 line-through">{item.before}</span>
            <span className="text-slate-300">→</span>
            <span className="text-emerald-600 font-medium">{item.after}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function CraftPreview() {
  const fullText = "Hi Sarah, I noticed Blue Bottle Coffee has a 4.8\u2605 rating \u2014 your customers clearly love what you do! I'd love to help you reach even more...";
  const [text, setText] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-100px' });

  useEffect(() => {
    if (!inView) return;
    let i = 0;
    const timer = setInterval(() => {
      i++;
      setText(fullText.slice(0, i));
      if (i >= fullText.length) clearInterval(timer);
    }, 25);
    return () => clearInterval(timer);
  }, [inView]);

  return (
    <div ref={ref} className="bg-white rounded-lg border border-slate-200 overflow-hidden text-xs">
      <div className="px-3 py-2">
        <p className="text-slate-700 leading-relaxed min-h-[3.5rem]">
          {text}<span className="animate-pulse text-blue-500">|</span>
        </p>
      </div>
    </div>
  );
}

function SendPreview() {
  const statuses = ['Queued', 'Sending...', 'Delivered ✓', 'Opened 👀'];
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-100px' });

  useEffect(() => {
    if (!inView) return;
    const timer = setInterval(() => {
      setIdx(prev => (prev < statuses.length - 1 ? prev + 1 : prev));
    }, 800);
    return () => clearInterval(timer);
  }, [inView]);

  const colors = ['bg-slate-100 text-slate-500', 'bg-amber-100 text-amber-600', 'bg-emerald-100 text-emerald-600', 'bg-blue-100 text-blue-600'];

  return (
    <div ref={ref} className="bg-white rounded-lg border border-slate-200 overflow-hidden text-xs">
      <div className="px-3 py-2 space-y-1.5">
        {['Blue Bottle Coffee', 'Sightglass Coffee', 'Ritual Coffee'].map((name, i) => (
          <div key={name} className="flex justify-between items-center">
            <span className="text-slate-700">{name}</span>
            <motion.span
              key={`${i}-${Math.min(idx, statuses.length - 1)}`}
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${colors[Math.min(idx > i ? idx - i : 0, statuses.length - 1)]}`}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              {statuses[Math.min(idx > i ? idx - i : 0, statuses.length - 1)]}
            </motion.span>
          </div>
        ))}
      </div>
    </div>
  );
}

const previews: Record<string, React.FC> = { scrape: ScrapePreview, clean: CleanPreview, craft: CraftPreview, send: SendPreview };

export default function FeaturePipeline() {
  return (
    <section className="px-4 py-20 bg-[#f8fbff]">
      <div className="max-w-4xl mx-auto">
        <motion.div
          className="text-center mb-16"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
            Your entire lead pipeline,{' '}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">automated</span>
          </h2>
          <p className="mt-4 text-slate-600 text-lg">From search to send in four simple steps.</p>
        </motion.div>

        <div className="relative">
          {/* Connecting SVG line */}
          <motion.svg
            className="absolute left-[27px] sm:left-[31px] top-0 h-full w-2 hidden sm:block"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ duration: 1.5, ease: 'easeInOut' }}
          >
            <motion.line
              x1="4" y1="0" x2="4" y2="100%"
              stroke="#cbd5e1"
              strokeWidth="2"
              strokeDasharray="4 4"
              initial={{ pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.5, ease: 'easeInOut' }}
            />
          </motion.svg>

          <div className="space-y-10">
            {steps.map((step, i) => {
              const Preview = previews[step.preview];
              return (
                <motion.div
                  key={step.title}
                  className="relative flex flex-col sm:flex-row gap-5 items-start"
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-100px' }}
                  transition={{ delay: i * 0.15, duration: 0.5 }}
                >
                  {/* Step number circle */}
                  <div className={`relative z-10 flex-shrink-0 w-14 h-14 rounded-xl ${step.color} flex items-center justify-center`}>
                    <step.icon className="w-6 h-6" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step {i + 1}</span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-1">{step.title}</h3>
                    <p className="text-slate-600 mb-3">{step.desc}</p>
                    <Preview />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
