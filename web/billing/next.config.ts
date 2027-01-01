import type { NextConfig } from 'next';
import { referrerPolicyHeaders } from '../../shared/ui/referrer-policy';
import {billingBackends} from './src/lib/backend-origins';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [],
  async redirects() {
    // Old address. It showed the Rewards page.
    return [{ source: '/rewards/leaderboard', destination: '/rewards', permanent: false }];
  },
  headers: referrerPolicyHeaders,
  async rewrites() {
    const {billing:backendUrl,auth:authBackendUrl}=billingBackends(process.env);

    return [
      {
        source: '/api/v1/auth/:path*',
        destination: `${authBackendUrl}/api/v1/auth/:path*`,
      },
      {
        source: '/api/v1/financial-authorizations/:path*',
        destination: `${authBackendUrl}/api/v1/financial-authorizations/:path*`,
      },
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
