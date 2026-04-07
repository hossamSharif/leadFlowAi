'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';

const cards = [
  {
    id: 'whatsapp',
    src: '/docs/whatsappoutreach/screen.png',
    alt: 'LeadFlow AI WhatsApp Outreach',
    title: 'LeadFlow AI — WhatsApp Outreach',
    labelIcon: '💬',
    labelTitle: 'WhatsApp Outreach',
    labelSub: 'Bulk send via WhatsApp',
  },
  {
    id: 'scraper',
    src: '/docs/scrappingleads/screen.png',
    alt: 'LeadFlow AI Scraping Dashboard',
    title: 'LeadFlow AI — Lead Scraper',
    labelIcon: '📊',
    labelTitle: 'Lead Scraper',
    labelSub: 'Scrape Google Maps',
  },
  {
    id: 'email',
    src: '/docs/emailoutreach/screen.png',
    alt: 'LeadFlow AI Email Outreach',
    title: 'LeadFlow AI — Email Outreach',
    labelIcon: '📧',
    labelTitle: 'Email Outreach',
    labelSub: 'Cold email campaigns',
  },
];

function BrowserDots() {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
      <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
      <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
    </div>
  );
}

function BrowserFrame({
  src,
  alt,
  title,
  shadow,
}: {
  src: string;
  alt: string;
  title: string;
  shadow: string;
}) {
  return (
    <div
      className={`bg-white rounded-xl border border-[#e2e8f0] ${shadow} overflow-hidden`}
    >
      {/* Top bar */}
      <div className="h-9 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center px-3 gap-3">
        <BrowserDots />
        <span className="text-[11px] text-slate-400 font-medium truncate flex-1 text-center pr-8">
          {title}
        </span>
      </div>
      {/* Screenshot */}
      <div className="relative">
        <Image
          src={src}
          alt={alt}
          width={700}
          height={450}
          className="w-full h-auto block"
          priority={false}
        />
      </div>
    </div>
  );
}

export default function ShowcaseCards() {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const [left, center, right] = [cards[0], cards[1], cards[2]];

  return (
    <section className="relative pt-4 pb-20 overflow-hidden bg-gradient-to-b from-white to-[#f0f7ff]">
      {/* ══════ DESKTOP card stack (md+) ══════ */}
      <motion.div
        className="hidden md:flex relative items-center justify-center mx-auto px-4"
        style={{ height: 680, maxWidth: '80rem' }}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      >
        {/* Left card (WhatsApp) */}
        <motion.div
          className="absolute w-[52%] max-w-[620px] cursor-pointer origin-center"
          style={{ zIndex: hoveredId === left.id ? 40 : 20 }}
          initial={{ opacity: 0, x: -340, rotate: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, x: -240, rotate: -6, scale: 0.95 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
          whileHover={{
            rotate: 0,
            scale: 1,
            x: -180,
            y: 0,
            transition: { duration: 0.3 },
          }}
          onHoverStart={() => setHoveredId(left.id)}
          onHoverEnd={() => setHoveredId(null)}
        >
          <div style={{ transform: 'translateY(20px)' }}>
            <BrowserFrame
              src={left.src}
              alt={left.alt}
              title={left.title}
              shadow="shadow-lg"
            />
          </div>
        </motion.div>

        {/* Center card (Scraping) */}
        <motion.div
          className="absolute w-[52%] max-w-[620px] cursor-pointer"
          style={{ zIndex: hoveredId === center.id ? 40 : 30 }}
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          whileHover={{
            scale: 1.03,
            transition: { duration: 0.3 },
          }}
          onHoverStart={() => setHoveredId(center.id)}
          onHoverEnd={() => setHoveredId(null)}
        >
          <BrowserFrame
            src={center.src}
            alt={center.alt}
            title={center.title}
            shadow="shadow-xl"
          />
        </motion.div>

        {/* Right card (Email) */}
        <motion.div
          className="absolute w-[52%] max-w-[620px] cursor-pointer origin-center"
          style={{ zIndex: hoveredId === right.id ? 40 : 20 }}
          initial={{ opacity: 0, x: 340, rotate: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, x: 240, rotate: 6, scale: 0.95 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.4 }}
          whileHover={{
            rotate: 0,
            scale: 1,
            x: 180,
            y: 0,
            transition: { duration: 0.3 },
          }}
          onHoverStart={() => setHoveredId(right.id)}
          onHoverEnd={() => setHoveredId(null)}
        >
          <div style={{ transform: 'translateY(20px)' }}>
            <BrowserFrame
              src={right.src}
              alt={right.alt}
              title={right.title}
              shadow="shadow-lg"
            />
          </div>
        </motion.div>
      </motion.div>

      {/* ══════ MOBILE vertical stack (<md) ══════ */}
      <div className="md:hidden px-4 space-y-[-30px] max-w-[90vw] mx-auto">
        {[center, left, right].map((card, i) => (
          <motion.div
            key={card.id}
            className="relative"
            style={{ zIndex: 30 - i * 5 }}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: i * 0.15 }}
          >
            <BrowserFrame
              src={card.src}
              alt={card.alt}
              title={card.title}
              shadow={i === 0 ? 'shadow-xl' : 'shadow-lg'}
            />
          </motion.div>
        ))}
      </div>

      {/* Labels under cards */}
      <motion.div
        className="flex flex-wrap justify-center gap-8 sm:gap-12 mt-12 px-4"
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, delay: 0.6 }}
      >
        {cards.map((card, i) => (
          <div key={card.id} className="flex flex-col items-center text-center">
            <span
              className={`${
                i === 1 ? 'text-[15px] font-bold' : 'text-[14px] font-semibold'
              } text-slate-700`}
            >
              {card.labelIcon} {card.labelTitle}
            </span>
            <span className="text-[12px] text-slate-400 mt-0.5">{card.labelSub}</span>
          </div>
        ))}
      </motion.div>
    </section>
  );
}
