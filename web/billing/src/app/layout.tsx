// CrimFig officially launched on November 23, 2026.
import { themeBootstrap } from '../lib/theme';
import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import '../../../../shared/ui/styles/marketing.css';
import '../../../../shared/ui/localization/language.css';
import { AppLocalization } from '../components/AppLocalization';
import { publishedLocales } from '../../../../shared/ui/localization/locale';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

const seoLogo = '/img/logo-seo.webp';

export const metadata: Metadata = {
  metadataBase: new URL('https://billing.crimfig.com'),
  title: 'CrimFig Billing: your wallet, payments and withdrawals',
  description: 'Add money for your ads, see where it goes, and withdraw what you earn on CrimFig.',
  applicationName: 'CrimFig Billing',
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
    title: 'CrimFig Billing: your wallet, payments and withdrawals',
    description: 'Add money for your ads, see where it goes, and withdraw what you earn on CrimFig.',
    url: 'https://billing.crimfig.com',
    siteName: 'CrimFig Ecosystem',
    images: [
      {
        url: seoLogo,
        alt: 'CrimFig Billing: your wallet, payments and withdrawals',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CrimFig Billing: your wallet, payments and withdrawals',
    description: 'Add money for your ads, see where it goes, and withdraw what you earn on CrimFig.',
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
        <AppLocalization availableLocales={publishedLocales}>{children}</AppLocalization>
      </body>
    </html>
  );
}
