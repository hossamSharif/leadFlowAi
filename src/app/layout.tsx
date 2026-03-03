import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Maps Lead Scraper',
  description: 'Extract business leads from Google Maps — free, local, no limits',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
