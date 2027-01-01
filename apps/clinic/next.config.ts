import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  // Trace from the monorepo root so the standalone build includes the workspace packages.
  outputFileTracingRoot: path.join(__dirname, '../..'),
  poweredByHeader: false,
  // The same on every response. The Content-Security-Policy carries a nonce per request, so it is set in proxy.ts.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
  transpilePackages: ['@smb/i18n'],
};

export default config;
