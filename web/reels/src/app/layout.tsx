import type { Metadata } from 'next';
import './globals.css';

const seoLogo = '/img/logo-seo.webp';

export const metadata: Metadata = {
  metadataBase: new URL('https://reels.crimfig.com'),
  title: 'Crimfig Reels — Short-form Video & Creator Platform',
  description: 'Next-generation short-form video streaming, reels discovery and creator monetization on Crimfig.',
  applicationName: 'Crimfig Reels',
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
    title: 'Crimfig Reels — Short-form Video & Creator Platform',
    description: 'Next-generation short-form video streaming, reels discovery and creator monetization on Crimfig.',
    url: 'https://reels.crimfig.com',
    siteName: 'Crimfig Ecosystem',
    images: [
      {
        url: seoLogo,
        alt: 'Crimfig Reels — Short-form Video & Creator Platform',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Crimfig Reels — Short-form Video & Creator Platform',
    description: 'Next-generation short-form video streaming, reels discovery and creator monetization on Crimfig.',
    site: '@Crimfig',
    creator: '@Crimfig',
    images: [seoLogo],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <main>{children}</main>
      </body>
    </html>
  );
}
