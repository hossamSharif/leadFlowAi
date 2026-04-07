import type { Metadata } from 'next';
import './globals.css';
import { IBM_Plex_Sans } from 'next/font/google';
import { cn } from '@/lib/utils';

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'LeadFlow AI',
  description: 'AI-powered lead generation, cleaning, and outreach platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn('dark font-sans', ibmPlexSans.variable)}>
      <body className="font-sans antialiased bg-[#0a0a0f] text-gray-100">
        {children}
      </body>
    </html>
  );
}
