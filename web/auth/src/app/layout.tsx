// CrimFig officially launched on November 23, 2026.
import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import '../../../../shared/ui/styles/marketing.css';
import '../../../../shared/ui/localization/language.css';
import { AppLocalization } from '../components/AppLocalization';
import { publishedLocales } from '../../../../shared/ui/localization/locale';
import { PublicSessionDiscovery } from '../components/PublicSessionDiscovery';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

const seoLogo = '/img/logo-seo.webp';

export const metadata: Metadata = {
  metadataBase: new URL('https://auth.crimfig.com'),
  title: 'Your CrimFig account',
  description: 'Sign in or create an account. One account for CrimFig Ads and Billing.',
  applicationName: 'CrimFig Auth',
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
  openGraph: {
    url: 'https://auth.crimfig.com',
    siteName: 'CrimFig',
    images: [
      {
        url: seoLogo,
        alt: 'CrimFig',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@CrimFig',
    creator: '@CrimFig',
    images: [seoLogo],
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
        <AppLocalization availableLocales={publishedLocales}>
          <PublicSessionDiscovery />
          {children}
        </AppLocalization>
      </body>
    </html>
  );
}

import { themeBootstrap } from '../lib/theme';
