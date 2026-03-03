/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Required: Allow Playwright and better-sqlite3 to run in API routes
    serverComponentsExternalPackages: ['better-sqlite3', 'playwright'],
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

module.exports = nextConfig;
