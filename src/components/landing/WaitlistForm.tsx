'use client';

import { useState, useCallback } from 'react';
import { collection, addDoc, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type Status = 'idle' | 'submitting' | 'success' | 'duplicate' | 'error';

const welcomeEmailHtml = (name: string) => `
<div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2edf8;">
  <div style="background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); padding: 40px 32px; text-align: center;">
    <h1 style="color: #ffffff; font-size: 28px; margin: 0;">Welcome to LeadFlow AI!</h1>
  </div>
  <div style="padding: 32px;">
    <p style="font-size: 16px; color: #334155; line-height: 1.6;">Hi ${name || 'there'},</p>
    <p style="font-size: 16px; color: #334155; line-height: 1.6;">You're on the list! We're thrilled to have you as an early supporter of LeadFlow AI.</p>
    <div style="background: #f0f7ff; border-radius: 8px; padding: 20px; margin: 24px 0; text-align: center;">
      <p style="font-size: 14px; color: #64748b; margin: 0 0 8px;">Your early-bird coupon code:</p>
      <p style="font-size: 28px; font-weight: 700; color: #1e40af; margin: 0; letter-spacing: 2px;">EARLY20</p>
      <p style="font-size: 13px; color: #64748b; margin: 8px 0 0;">20% off any plan at launch</p>
    </div>
    <p style="font-size: 16px; color: #334155; line-height: 1.6;">We'll notify you as soon as we're ready. In the meantime, stay tuned for updates!</p>
    <p style="font-size: 16px; color: #334155; line-height: 1.6;">— The LeadFlow AI Team</p>
  </div>
</div>
`;

interface Props {
  variant: 'compact' | 'full';
}

export default function WaitlistForm({ variant }: Props) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [showConfetti, setShowConfetti] = useState(false);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

    setStatus('submitting');
    try {
      const q = query(collection(db, 'waitlist'), where('email', '==', email.toLowerCase().trim()));
      const snap = await getDocs(q);

      if (!snap.empty) {
        setStatus('duplicate');
        return;
      }

      await addDoc(collection(db, 'waitlist'), {
        email: email.toLowerCase().trim(),
        name: name.trim(),
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'mail'), {
        to: [email.toLowerCase().trim()],
        message: {
          subject: 'Welcome to LeadFlow AI — Your Early Access Coupon Inside!',
          html: welcomeEmailHtml(name.trim()),
        },
      });

      setStatus('success');
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
    } catch {
      setStatus('error');
    }
  }, [email, name]);

  const isCompact = variant === 'compact';

  if (status === 'success') {
    return (
      <div className="relative">
        {showConfetti && <ConfettiParticles />}
        <div className={`rounded-xl border border-emerald-200 bg-emerald-50 ${isCompact ? 'p-4' : 'p-6'} text-center`}>
          <div className="text-2xl mb-2">🎉</div>
          <p className="font-semibold text-emerald-700">You&apos;re on the list!</p>
          <p className="text-sm text-emerald-600 mt-1">Check your inbox for your <span className="font-mono font-bold">EARLY20</span> coupon code.</p>
        </div>
      </div>
    );
  }

  if (status === 'duplicate') {
    return (
      <div className={`rounded-xl border border-blue-200 bg-blue-50 ${isCompact ? 'p-4' : 'p-6'} text-center`}>
        <p className="font-semibold text-blue-700">Already on the list! 🙌</p>
        <p className="text-sm text-blue-600 mt-1">We&apos;ll notify you as soon as we launch.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={isCompact ? 'flex flex-col sm:flex-row gap-2' : 'space-y-3'}>
      {!isCompact && (
        <input
          type="text"
          placeholder="Your name"
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      )}
      <input
        type="email"
        required
        placeholder="you@company.com"
        value={email}
        onChange={e => setEmail(e.target.value)}
        className={`${isCompact ? 'flex-1' : 'w-full'} px-4 py-3 rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
      />
      <button
        type="submit"
        disabled={status === 'submitting'}
        className={`px-6 py-3 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${isCompact ? 'whitespace-nowrap' : 'w-full'}`}
      >
        {status === 'submitting' ? 'Joining...' : 'Join Waitlist'}
      </button>
      {status === 'error' && (
        <p className="text-sm text-red-500">Something went wrong. Please try again.</p>
      )}
    </form>
  );
}

function ConfettiParticles() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {Array.from({ length: 20 }).map((_, i) => (
        <span
          key={i}
          className="confetti-particle"
          style={{
            left: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 0.5}s`,
            backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][i % 5],
          }}
        />
      ))}
      <style jsx>{`
        .confetti-particle {
          position: absolute;
          top: -8px;
          width: 8px;
          height: 8px;
          border-radius: 2px;
          animation: confetti-fall 2s ease-out forwards;
        }
        @keyframes confetti-fall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(200px) rotate(720deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
