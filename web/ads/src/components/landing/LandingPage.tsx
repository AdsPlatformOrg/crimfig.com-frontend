'use client';

import { MarketingReveal } from './MarketingReveal';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '../ui/button';
import { LandingNavbar } from './LandingNavbar';
import { LandingFooter } from './LandingFooter';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { adsPreviewHref, usePreviewCopy } from './usePreviewCopy';
import { useEntryLinks } from './useEntryLinks';
import type previewMessages from './landing-preview-messages.json';

const campaignMetrics = [
  ['Campaign spend', '$840.00'],
  ['Sample viewable impressions', '2,520,000'],
  ['Sample clicks', '12,600'],
] as const;
const promoterMetrics = [
  ['Sample earnings', '$284.50'],
  ['Impressions', '64,200'],
  ['Clicks', '1,926'],
] as const;

function DashboardPreview({ title, metrics, trend }: {
  title: string;
  metrics: ReadonlyArray<readonly [keyof typeof previewMessages, string]>;
  trend: string;
}) {
  const copy = usePreviewCopy();
  return (
    <figure className="cf-ads-dashboard">
      <figcaption>
        <strong>{title}</strong>
        <span>{copy('Illustrative data')}</span>
      </figcaption>
      <dl>
        {metrics.map(([label, value]) => (
          <div key={label}><dt>{copy(label)}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40H600 M0 80H600 M0 120H600 M0 159H600" stroke="var(--border-subtle)" fill="none" />
        <path d={trend} stroke="var(--color-crimson)" strokeWidth="3" vectorEffect="non-scaling-stroke" fill="none" />
      </svg>
      <div className="cf-ads-dashboard-dates"><span>{copy('Day 1')}</span><span>{copy('Day 7')}</span></div>
    </figure>
  );
}

export function LandingPage() {
  const copy = usePreviewCopy();
  const entry = useEntryLinks();
  const { locale } = useLanguage();
  return (
    <div className="cf-marketing cf-ads-landing">
      <LandingNavbar />
      <MarketingReveal>
        <section className="cf-ads-hero">
          <div className="cf-ads-hero-copy">
            <h1>{copy('Advertise on real websites, or earn from yours.')}</h1>
            <p>{copy('CrimFig puts your ads on approved websites, and pays website owners for valid views and clicks.')}</p>
            <div className="cf-marketing-actions">
              <Button asChild size="lg"><a href={entry.advertise}>{copy('Advertise')}</a></Button>
              <Button asChild size="lg" variant="outline"><a href={entry.earn}>{copy('Earn from my website')}</a></Button>
            </div>
          </div>
          <div className="cf-ads-hero-photo">
            <Image src="/img/marketing/creator-hero.webp" alt={copy('Smiling creator filming with a phone and ring light')} fill sizes="100vw" priority />
          </div>
        </section>

        <section id="what-we-do" className="cf-marketing-section cf-marketing-section--surface">
          <div className="cf-marketing-frame" data-ads-reveal>
            <div className="cf-marketing-copy">
              <h2>{copy('See what your budget does.')}</h2>
              <p>{copy('Start from $5. Follow the views, the clicks and every dollar spent.')}</p>
              <div className="cf-marketing-actions">
                <Button asChild><a href={entry.advertise}>{copy('Start advertising')}</a></Button>
              </div>
            </div>
            <DashboardPreview title={copy('Campaign performance')} metrics={campaignMetrics} trend="M0 132 L100 104 L200 115 L300 72 L400 82 L500 48 L600 24" />
          </div>
        </section>

        <section id="partners" className="cf-marketing-section">
          <div className="cf-marketing-frame" data-ads-reveal>
            <div className="cf-marketing-copy">
              <h2>{copy('Earn from your website.')}</h2>
              <p>{copy('Add your website, get it approved, then place the ad code. You earn from valid views and clicks.')}</p>
              <div className="cf-marketing-actions">
                <Button asChild variant="outline"><a href={entry.earn}>{copy('Earn from my website')}</a></Button>
              </div>
            </div>
            <DashboardPreview title={copy('Publisher performance')} metrics={promoterMetrics} trend="M0 142 L100 124 L200 92 L300 101 L400 63 L500 71 L600 35" />
          </div>
        </section>

        <section id="learn" className="cf-marketing-section cf-marketing-section--surface cf-ads-learn">
          <div className="cf-marketing-frame" data-ads-reveal>
            <div className="cf-marketing-copy">
              <h2>{copy('New to CrimFig?')}</h2>
              <p>{copy('See every step, with pictures.')}</p>
              <div className="cf-marketing-actions">
                <Button asChild variant="outline"><Link href={adsPreviewHref('/how-to-use', locale)}>{copy('How to Use')}</Link></Button>
              </div>
            </div>
            <div className="cf-marketing-visual">
              <Image src="/img/marketing/learn-ads.webp" alt={copy('Young man smiling while working on a laptop')} fill sizes="100vw" />
            </div>
          </div>
        </section>
      </MarketingReveal>
      <LandingFooter />
    </div>
  );
}
