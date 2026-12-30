'use client';

import { LandingNavbar } from './LandingNavbar';
import { LandingHero } from './LandingHero';
import { LandingFooter } from './LandingFooter';

export function LandingPage({ onLaunchConsole }: { onLaunchConsole: () => void }) {
  return (
    <div className="cf-marketing">
      <LandingNavbar onLaunchConsole={onLaunchConsole} />
      <main>
        <LandingHero onLaunchConsole={onLaunchConsole} />
      </main>
      <LandingFooter onLaunchConsole={onLaunchConsole} />
    </div>
  );
}
