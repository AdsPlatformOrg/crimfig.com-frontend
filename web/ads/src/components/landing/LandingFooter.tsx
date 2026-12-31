'use client';

import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { LegalFooterLinks } from '../../../../../shared/ui/legal/LegalPages';

import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import React from 'react';
import Link from 'next/link';
import { ThemeSwitcher } from '../ThemeSwitcher';
import { Heart } from 'lucide-react';
import { CrimFigLogo } from '../CrimFigLogo';
import { useEntryLinks } from './useEntryLinks';
import { useLanguage } from '../../../../../shared/ui/localization/LocalizationProvider';
import { adsPreviewHref, usePreviewCopy } from './usePreviewCopy';

function FooterList({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="cf-footer-list"><h2>{title}</h2><ul>{children}</ul></div>;
}

export function LandingFooter() {
  const entry = useEntryLinks();
  const copy = usePreviewCopy();
  const { locale } = useLanguage();
  return (
    <footer
      style={{
        backgroundColor: 'var(--bg-page)',
        borderTop: '1px solid var(--border-subtle)',
        padding: '64px 24px 32px',
      }}
    >
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '40px',
            marginBottom: '48px',
          }}
        >
          {/* Brand Col */}
          <div>
            <CrimFigLogo
              variant="brand"
              size={32}
              app="Ads"
              style={{ marginBottom: '14px' }}
            />
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 16px' }}>
              {copy("Advertise on real websites, or earn from yours.")}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <LanguagePicker />
              <ThemeSwitcher showLabel labelPrefix={copy("Theme:")} />
            </div>
          </div>

          <FooterList title={copy('For Advertisers')}>
            <li><a href={entry.advertise}>{copy('Start advertising')}</a></li>
            <li><a href="/dashboard">Advertiser Studio</a></li>
            <li><a href={ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL, process.env.NEXT_PUBLIC_AUTH_WEB_URL)}>{copy('Billing')}</a></li>
          </FooterList>

          <FooterList title={copy('For Publishers')}>
            <li><a href={entry.earn}>{copy('Earn from my website')}</a></li>
            <li><a href="/publisher">Publisher Hub</a></li>
          </FooterList>

          <FooterList title="CrimFig">
            <li><Link href={adsPreviewHref('/about', locale)}>{copy('About CrimFig')}</Link></li>
            <li><Link href={adsPreviewHref('/how-to-use', locale)}>{copy('How to Use')}</Link></li>
            <li><Link href={adsPreviewHref('/faq', locale)}>FAQs</Link></li>
            <li><a href={ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL, process.env.NEXT_PUBLIC_AUTH_WEB_URL)}>{copy('CrimFig Account')}</a></li>
            <li><Link href={adsPreviewHref('/help', locale)}>{copy('Help & Support')}</Link></li>
            <li><a href="mailto:support@crimfig.com">support@crimfig.com</a></li>
          </FooterList>
        </div>

        {/* Bottom Bar */}
        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>© 2026 CRIMFIG. All rights reserved.</span>
            <span>•</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--color-crimson)', fontWeight: 600 }}>
              <Heart style={{ width: 12, height: 12, fill: 'var(--color-crimson)' }} /> {copy("Built on a Foundation of Love")}
            </span>
          </div>

          <LegalFooterLinks />
          {/* A plain link, so the browser reports the change of # and the popup opens. */}
          <a href={adsPreviewHref('/#cookie-settings', locale)} className="cf-cookie-settings-link">{copy('Cookie settings')}</a>

        </div>
      </div>
    </footer>
  );
}
