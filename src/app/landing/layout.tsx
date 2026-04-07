import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'LeadFlow AI — Automate Your Lead Generation Pipeline',
  description: 'Scrape, clean, craft personalized messages, and send — all on autopilot. Join the waitlist for early access.',
};

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${inter.className} min-h-screen bg-white text-slate-900`}>
      {children}
    </div>
  );
}
