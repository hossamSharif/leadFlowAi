'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { MapPin, Sparkles, Mail } from 'lucide-react';

/* ─── step data ─── */
const steps = [
  {
    icon: MapPin,
    label: 'Scrape Leads',
    sub: 'Google Maps',
    bg: '#dbeafe',
    color: '#2563eb',
  },
  {
    icon: Sparkles,
    label: 'AI Crafts Messages',
    sub: 'Personalized',
    bg: '#ede9fe',
    color: '#7c3aed',
  },
] as const;

type BranchItem =
  | { type: 'icon'; icon: typeof Mail; label: string; sub: string; bg: string; color: string }
  | { type: 'image'; src: string; label: string; sub: string; bg: string };

const branches: BranchItem[] = [
  {
    type: 'image',
    src: '/whatsapp-logo.jfif',
    label: 'WhatsApp',
    sub: 'Bulk Send',
    bg: '#d1fae5',
  },
  {
    type: 'icon',
    icon: Mail,
    label: 'Email',
    sub: 'Cold Outreach',
    bg: '#dbeafe',
    color: '#2563eb',
  },
];

/* ─── single step node ─── */
function StepNode({
  icon: Icon,
  label,
  sub,
  bg,
  color,
  delay,
}: (typeof steps)[number] & { delay: number }) {
  return (
    <motion.div
      className="flex flex-col items-center gap-2 relative z-10"
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.45, delay, ease: 'easeOut' }}
    >
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
        style={{ backgroundColor: bg }}
      >
        <Icon size={22} style={{ color }} strokeWidth={2.2} />
      </div>
      <span className="text-[15px] font-semibold text-slate-800 leading-tight whitespace-nowrap">
        {label}
      </span>
      <span className="text-xs text-slate-400 -mt-1">{sub}</span>
    </motion.div>
  );
}

/* ─── glowing dot that travels along a line ─── */
function GlowDot({
  startDelay,
  duration,
  direction,
}: {
  startDelay: number;
  duration: number;
  direction: 'horizontal' | 'vertical';
}) {
  const isH = direction === 'horizontal';
  return (
    <motion.div
      className="absolute rounded-full z-20"
      style={{
        width: 8,
        height: 8,
        background: '#2563eb',
        boxShadow:
          '0 0 12px 4px rgba(37,99,235,0.5), 0 0 24px 8px rgba(37,99,235,0.2)',
        ...(isH
          ? { top: '50%', transform: 'translateY(-50%)' }
          : { left: '50%', transform: 'translateX(-50%)' }),
      }}
      initial={isH ? { left: '0%', opacity: 0 } : { top: '0%', opacity: 0 }}
      animate={
        isH
          ? { left: ['0%', '0%', '100%', '100%'], opacity: [0, 1, 1, 0] }
          : { top: ['0%', '0%', '100%', '100%'], opacity: [0, 1, 1, 0] }
      }
      transition={{
        duration,
        delay: startDelay,
        repeat: Infinity,
        repeatDelay: 0.5,
        ease: 'easeInOut',
        times: [0, 0.1, 0.9, 1],
      }}
    />
  );
}

/* ─── straight connecting line with glow ─── */
function StraightLine({
  glowDelay,
  drawDelay,
  direction,
}: {
  glowDelay: number;
  drawDelay: number;
  direction: 'horizontal' | 'vertical';
}) {
  const isH = direction === 'horizontal';
  return (
    <motion.div
      className="relative"
      style={isH ? { height: 2, flex: '1 1 0' } : { width: 2, flex: '1 1 0' }}
      initial={isH ? { scaleX: 0 } : { scaleY: 0 }}
      animate={isH ? { scaleX: 1 } : { scaleY: 1 }}
      transition={{ duration: 0.5, delay: drawDelay, ease: 'easeOut' }}
    >
      <div
        className="absolute inset-0 rounded-full"
        style={{ backgroundColor: '#e2e8f0' }}
      />
      <GlowDot startDelay={glowDelay} duration={2.5} direction={direction} />
    </motion.div>
  );
}

/* ─── SVG fork with two curved branches + animated glow dots ─── */
function ForkSVG({ drawDelay, glowDelay }: { drawDelay: number; glowDelay: number }) {
  const [showGlows, setShowGlows] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowGlows(true), glowDelay * 1000);
    return () => clearTimeout(t);
  }, [glowDelay]);

  // viewBox for the fork: starts at left-center, curves up-right and down-right
  const pathTop = 'M 0,50 C 50,50 50,12 140,12';
  const pathBot = 'M 0,50 C 50,50 50,88 140,88';

  return (
    <div className="relative" style={{ width: 100, height: 100 }}>
      <svg
        viewBox="0 0 140 100"
        className="absolute inset-0 w-full h-full"
        fill="none"
        overflow="visible"
      >
        {/* Base lines */}
        <motion.path
          d={pathTop}
          stroke="#e2e8f0"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay: drawDelay, ease: 'easeOut' }}
        />
        <motion.path
          d={pathBot}
          stroke="#e2e8f0"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay: drawDelay + 0.1, ease: 'easeOut' }}
        />

        {/* Glow dots traveling along paths */}
        {showGlows && (
          <>
            <GlowCircleSVG path={pathTop} duration={1.8} repeatDelay={0.5} delay={0} />
            <GlowCircleSVG path={pathBot} duration={1.8} repeatDelay={0.5} delay={0.5} />
          </>
        )}
      </svg>
    </div>
  );
}

/* ─── SVG circle that moves along a path using <animateMotion> ─── */
function GlowCircleSVG({
  path,
  duration,
  repeatDelay,
  delay,
}: {
  path: string;
  duration: number;
  repeatDelay: number;
  delay: number;
}) {
  return (
    <circle r="4" fill="#2563eb" filter="url(#glow)">
      <animateMotion
        dur={`${duration}s`}
        repeatCount="indefinite"
        begin={`${delay}s`}
        path={path}
        keyTimes="0;0.1;0.9;1"
        keySplines="0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1"
        calcMode="spline"
      />
      <animate
        attributeName="opacity"
        values="0;1;1;0"
        keyTimes="0;0.1;0.9;1"
        dur={`${duration}s`}
        repeatCount="indefinite"
        begin={`${delay}s`}
      />
    </circle>
  );
}

/* ─── mobile vertical fork ─── */
function ForkVerticalSVG({ drawDelay, glowDelay }: { drawDelay: number; glowDelay: number }) {
  const [showGlows, setShowGlows] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShowGlows(true), glowDelay * 1000);
    return () => clearTimeout(t);
  }, [glowDelay]);

  const pathLeft = 'M 50,0 C 50,40 15,40 15,80';
  const pathRight = 'M 50,0 C 50,40 85,40 85,80';

  return (
    <div className="relative mx-auto" style={{ width: 100, height: 80 }}>
      <svg
        viewBox="0 0 100 80"
        className="absolute inset-0 w-full h-full"
        fill="none"
        overflow="visible"
      >
        <motion.path
          d={pathLeft}
          stroke="#e2e8f0"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay: drawDelay, ease: 'easeOut' }}
        />
        <motion.path
          d={pathRight}
          stroke="#e2e8f0"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, delay: drawDelay + 0.1, ease: 'easeOut' }}
        />
        {showGlows && (
          <>
            <GlowCircleSVG path={pathLeft} duration={1.8} repeatDelay={0.5} delay={0} />
            <GlowCircleSVG path={pathRight} duration={1.8} repeatDelay={0.5} delay={0.5} />
          </>
        )}
      </svg>
    </div>
  );
}

/* ─── main component ─── */
export default function PipelineFlow() {
  return (
    <div className="mt-10 mb-10">
      {/* SVG filter for glow effect — shared by both layouts */}
      <svg width="0" height="0" className="absolute">
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      </svg>

      {/* ══════ DESKTOP (md+) ══════ */}
      <div className="hidden md:flex items-center justify-center max-w-[900px] mx-auto gap-0">
        {/* Step 1 */}
        <StepNode {...steps[0]} delay={0} />

        {/* Line 1 → */}
        <div className="flex-1 min-w-[60px] max-w-[140px] mx-3 self-center" style={{ marginTop: -28 }}>
          <StraightLine glowDelay={1.5} drawDelay={0.3} direction="horizontal" />
        </div>

        {/* Step 2 */}
        <StepNode {...steps[1]} delay={0.6} />

        {/* Fork → WhatsApp + Email */}
        <div className="mx-1 self-center" style={{ marginTop: -28 }}>
          <ForkSVG drawDelay={0.9} glowDelay={2.0} />
        </div>

        {/* Branch endpoints stacked */}
        <div className="flex flex-col gap-4">
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 1.1 }}
          >
            <StepNodeSmall {...branches[0]} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 1.2 }}
          >
            <StepNodeSmall {...branches[1]} />
          </motion.div>
        </div>
      </div>

      {/* ══════ MOBILE (<md) ══════ */}
      <div className="flex md:hidden flex-col items-center max-w-[300px] mx-auto gap-0">
        {/* Step 1 */}
        <StepNode {...steps[0]} delay={0} />

        {/* Vertical line 1 */}
        <div className="h-12 w-[2px] relative my-1">
          <StraightLine glowDelay={1.5} drawDelay={0.3} direction="vertical" />
        </div>

        {/* Step 2 */}
        <StepNode {...steps[1]} delay={0.6} />

        {/* Vertical fork */}
        <ForkVerticalSVG drawDelay={0.9} glowDelay={2.0} />

        {/* Branch endpoints side by side */}
        <div className="flex gap-8 mt-1">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 1.1 }}
          >
            <StepNodeSmall {...branches[0]} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 1.2 }}
          >
            <StepNodeSmall {...branches[1]} />
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/* ─── smaller step node for branch endpoints ─── */
function StepNodeSmall(props: BranchItem) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 overflow-hidden"
        style={{ backgroundColor: props.bg }}
      >
        {props.type === 'image' ? (
          <Image
            src={props.src}
            alt={props.label}
            width={40}
            height={40}
            className="w-full h-full object-cover"
          />
        ) : (
          <props.icon size={18} style={{ color: props.color }} strokeWidth={2.2} />
        )}
      </div>
      <div className="flex flex-col">
        <span className="text-[14px] font-semibold text-slate-800 leading-tight whitespace-nowrap">
          {props.label}
        </span>
        <span className="text-[11px] text-slate-400">{props.sub}</span>
      </div>
    </div>
  );
}
