import type { MetadataRoute } from 'next';

const PAGES = ['/', '/about', '/how-to-use', '/faq', '/help', '/terms', '/privacy', '/cookies', '/ad-policy', '/refund-policy', '/data-deletion'];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: `https://ads.crimfig.com${path}` }));
}
