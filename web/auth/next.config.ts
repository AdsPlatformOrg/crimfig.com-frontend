import { backendOrigin } from '../../shared/ui/backend-origin';
import type { NextConfig } from 'next';
import { referrerPolicyHeaders } from '../../shared/ui/referrer-policy';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [],
  headers: referrerPolicyHeaders,
  async rewrites() {
    // In production, proxy /api requests to the backend Auth API service
    // while keeping the client-facing URL on the clean subdomain (https://auth.crimfig.com/api/...)
    const backendUrl = backendOrigin('auth',process.env);

    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
