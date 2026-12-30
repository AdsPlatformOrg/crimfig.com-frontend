import type { MetadataRoute } from 'next';

/** Search engines may read the live public pages. Staging must never appear in search results. */
export default function robots(): MetadataRoute.Robots {
  if (process.env.RAILWAY_ENVIRONMENT_NAME === 'staging') return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: 'https://ads.crimfig.com/sitemap.xml',
  };
}
