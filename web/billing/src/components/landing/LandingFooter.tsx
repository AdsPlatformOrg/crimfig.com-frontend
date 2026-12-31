'use client';

import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { LegalFooterLinks } from '../../../../../shared/ui/legal/LegalPages';

import { ecosystemOrigin, helpUrl } from '../../../../../shared/ui/origins';
import React from 'react';
import Link from 'next/link';
import { Button } from '../ui/button';
import { ExternalLink } from 'lucide-react';
import { CrimFigLogo } from '../CrimFigLogo';
import { ThemeSwitcher } from '../ThemeSwitcher';

interface LandingFooterProps {
  onLaunchConsole: () => void;
}

export function LandingFooter({ onLaunchConsole }: LandingFooterProps) {
  return (
    <footer
      style={{
        backgroundColor: 'var(--bg-page)',
        borderTop: '1px solid var(--border-subtle)',
        padding: '64px 24px 32px',
        color: 'var(--text-secondary)',
        fontSize: '13px',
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
          {/* Brand Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <CrimFigLogo
              variant="brand"
              size={38}
              app="Billing"
            />

            <p style={{ margin: 0, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
              Add money for your ads, see where it goes, and withdraw what you earn.
            </p>
          </div>

          {/* Column 1: Financial Platform */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Billing
            </div>
            <Button
              type="button"
              onClick={() => onLaunchConsole()}
              variant="link"
              size="sm"
              style={{ justifyContent: 'flex-start', padding: 0 }}
            >
              Open Billing
            </Button>
          </div>

          {/* Column 2: Ecosystem Apps */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              CrimFig
            </div>
            <a
              href={ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL, process.env.NEXT_PUBLIC_AUTH_WEB_URL)}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--text-secondary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span>CrimFig Ads</span>
              <ExternalLink style={{ width: 12, height: 12 }} />
            </a>
            <a
              href={ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL, process.env.NEXT_PUBLIC_AUTH_WEB_URL)}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--text-secondary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <span>CrimFig Account</span>
              <ExternalLink style={{ width: 12, height: 12 }} />
            </a>
            <Link href="/faq" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
              Billing FAQ
            </Link>
            <a href={helpUrl()} style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
              Help &amp; Support
            </a>
            <a href="mailto:support@crimfig.com" style={{ color: 'var(--color-crimson)', textDecoration: 'none', fontWeight: 600 }}>
              support@crimfig.com
            </a>
          </div>


        </div>

        {/* Bottom bar */}
        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '24px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <div>
            &copy; 2026 CRIMFIG. All rights reserved.
          </div>

          <LegalFooterLinks />

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <LanguagePicker />
            <ThemeSwitcher showLabel labelPrefix="Theme:" />
          </div>
        </div>
      </div>
    </footer>
  );
}
