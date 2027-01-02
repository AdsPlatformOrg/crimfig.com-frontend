import { backendOrigin } from '../../shared/ui/backend-origin';
import { billingBackends } from '../billing/src/lib/backend-origins';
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
    const billingUrl = billingBackends({ ...process.env, AUTH_API_BACKEND_URL: backendUrl }, true).billing;

    return [
      // The security alert and its count in the admin menu. Billing checks access.
      ...(billingUrl ? [{
        source: '/api/v1/auth-web/security-status',
        destination: billingUrl + '/api/v1/admin/security/status',
      }] : []),
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
