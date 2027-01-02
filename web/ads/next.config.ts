import { backendOrigin } from '../../shared/ui/backend-origin';
import { billingBackends } from '../billing/src/lib/backend-origins';
import type { NextConfig } from 'next';
import { referrerPolicyHeaders } from '../../shared/ui/referrer-policy';
import { localPageExtensions } from './local-only';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  pageExtensions: localPageExtensions(),
  transpilePackages: ['@crimfig/api-client'],
  // Emails, bookmarks and installed WordPress plugins still open the old Promoter addresses (PLAN-0203).
  async redirects() {
    return [
      { source: '/promoter/:path*', destination: '/publisher/:path*', permanent: false },
      // The old Docs page is part of How to Use (PLAN-0210). The rest are old short addresses.
      { source: '/docs', destination: '/how-to-use', permanent: false },
      { source: '/faq', destination: '/help', permanent: false },
      { source: '/websites', destination: '/publisher/websites', permanent: false },
      // Account status is a Publisher Hub page. Advertiser Studio had a second copy.
      { source: '/quality', destination: '/publisher/quality', permanent: false },
      // Old share link page, removed in PLAN-0217.
      { source: '/individuals', destination: '/publisher', permanent: false },
      { source: '/publisher/individuals', destination: '/publisher', permanent: false },
      { source: '/mobile_apps', destination: '/publisher/mobile-apps', permanent: false },
      { source: '/adstation', destination: '/publisher/adstation', permanent: false },
    ];
  },
  headers: referrerPolicyHeaders,
  async rewrites() {
    const backendUrl = backendOrigin('ads',process.env);
    const authUrl = backendOrigin('auth',process.env);
    const legacyInventoryRoutes = process.env.ADS_LEGACY_INVENTORY_ROUTES === 'true' ? [
      ['/api/v1/publisher/:path*', '/api/v1/adstation/:path*'],
      ['/api/v1/admin/ads/websites/:path*', '/api/v1/adstation/admin/websites/:path*'],
      ['/api/v1/admin/ads/auction-decisions/:path*', '/api/v1/adstation/admin/auction-decisions/:path*'],
      ['/api/v1/admin/ads/slots/:id/check-installation', '/api/v1/adstation/admin/slots/:id/check-installation'],
      ['/api/v1/admin/ads/slots/:id/lifecycle', '/api/v1/adstation/admin/slots/:id/lifecycle'],
    ].map(([source, path]) => ({ source, destination: `${backendUrl}${path}` })) : [];

    const billingUrl = billingBackends({ ...process.env, AUTH_API_BACKEND_URL: authUrl }, true).billing;
    return [
      ...(billingUrl ? [{
        source: '/api/v1/ads/billing/recent-transactions',
        destination: billingUrl + '/api/v1/transactions?limit=5',
      }, {
        source: '/api/v1/ads/billing/rewards/me',
        destination: billingUrl + '/api/v1/rewards/me',
      }, {
        source: '/api/v1/ads/billing/security-status',
        destination: billingUrl + '/api/v1/admin/security/status',
      }] : []),
      {
        source: '/api/v1/auth/:path*',
        destination: `${authUrl}/api/v1/auth/:path*`,
      },
      ...legacyInventoryRoutes,
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
