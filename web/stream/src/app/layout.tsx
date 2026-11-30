import type { Metadata } from 'next';
import './globals.css';

const seoLogo = '/img/logo-seo.webp';

export const metadata: Metadata = {
  metadataBase: new URL('https://stream.crimfig.com'),
  title: 'Crimfig Stream — Live Broadcasting & Media Network',
  description: 'Ultra-low latency live broadcasting, interactive web streams, and creator broadcasts on Crimfig.',
  applicationName: 'Crimfig Stream',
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
    title: 'Crimfig Stream — Live Broadcasting & Media Network',
    description: 'Ultra-low latency live broadcasting, interactive web streams, and creator broadcasts on Crimfig.',
    url: 'https://stream.crimfig.com',
    siteName: 'Crimfig Ecosystem',
    images: [
      {
        url: seoLogo,
        alt: 'Crimfig Stream — Live Broadcasting & Media Network',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Crimfig Stream — Live Broadcasting & Media Network',
    description: 'Ultra-low latency live broadcasting, interactive web streams, and creator broadcasts on Crimfig.',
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
