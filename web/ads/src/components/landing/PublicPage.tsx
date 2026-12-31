import type { ReactNode } from 'react';
import { LandingFooter } from './LandingFooter';
import { LandingNavbar } from './LandingNavbar';

/** The public menu and footer around one page. */
export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="cf-marketing">
      <LandingNavbar />
      {children}
      <LandingFooter />
    </div>
  );
}
