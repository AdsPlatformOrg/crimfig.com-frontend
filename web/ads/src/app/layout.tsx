// CrimFig officially launched on November 23, 2026.
import { themeBootstrap } from '../lib/theme';
import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import '../../../../shared/ui/styles/marketing.css';
import '../../../../shared/ui/localization/language.css';
import { AppLocalization } from '../components/AppLocalization';
import type { Locale } from '../../../../shared/ui/localization/locale';

const publicAdsPreviewLocales: readonly Locale[] = ['en', 'fr', 'es'];

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

const seoLogo = '/img/logo-seo.webp';
const siteTitle = 'CrimFig Ads: advertise on real websites, or earn from yours';
const siteDescription = 'Run ads on approved websites from $5, or earn from your own website when visitors view and click ads.';
const shareImage = { url: '/img/marketing/share-card.jpg', width: 1200, height: 630, alt: 'CrimFig Ads: advertise on real websites, or earn from yours' };

export const metadata: Metadata = {
  metadataBase: new URL('https://ads.crimfig.com'),
  title: siteTitle,
  description: siteDescription,
  applicationName: 'CrimFig Ads',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: seoLogo, type: 'image/webp' },
    ],
    shortcut: '/img/logo-icon.png',
    apple: [
      { url: '/img/logo-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  // No title here, so each page shares its own.
  openGraph: {
    siteName: 'CrimFig',
    images: [shareImage],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@CrimFig',
    creator: '@CrimFig',
    images: [shareImage],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${poppins.className} ${poppins.variable}`} data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body>
        <AppLocalization availableLocales={publicAdsPreviewLocales}>{children}</AppLocalization>
      </body>
    </html>
  );
}
