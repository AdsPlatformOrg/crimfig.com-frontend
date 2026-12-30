'use client';

import Image from 'next/image';
import { Button } from '../ui/button';

export function LandingHero({ onLaunchConsole }: { onLaunchConsole: () => void }) {
  return (
    <section className="cf-marketing-section">
      <div className="cf-marketing-frame">
        <div className="cf-marketing-copy">
          <h1>CrimFig Billing.</h1>
          <p>Add money for your ads, see where it goes, and withdraw what you earn.</p>
          <div className="cf-marketing-actions">
            <Button size="lg" onClick={onLaunchConsole}>Open Billing</Button>
          </div>
          <p>You see the final amount before you pay. Our team checks every bank withdrawal.</p>
        </div>
        <div className="cf-marketing-visual cf-marketing-visual--compact">
          <Image src="/img/marketing/lagos-aerial.webp" alt="Aerial view of Lagos streets and buildings" fill sizes="(min-width: 56rem) 832px, calc(100vw - 40px)" priority />
        </div>
      </div>
    </section>
  );
}
