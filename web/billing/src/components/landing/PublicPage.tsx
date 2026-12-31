'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { LandingFooter } from './LandingFooter';
import { LandingNavbar } from './LandingNavbar';

/** The public menu and footer around one page. */
export function PublicPage({ children }: { children: ReactNode }) {
  const router = useRouter();
  const openBilling = () => router.push('/dashboard');
  return (
    <div className="cf-marketing">
      <LandingNavbar onLaunchConsole={openBilling} />
      {children}
      <LandingFooter onLaunchConsole={openBilling} />
    </div>
  );
}
