'use client';

import React from 'react';
import Link from 'next/link';
import { CircleHelp, Headphones, KeyRound, LayoutGrid, Smartphone, UserRound, Users } from 'lucide-react';
import { AccountMenu } from '../../../../shared/ui/account-menu';
import { AppFrame } from '../../../../shared/ui/frame/AppFrame';
import { FrameTabs } from '../../../../shared/ui/frame/FrameTabs';
import { customerPages } from '../../../../shared/ui/frame/pages';
import { PLACES } from '../../../../shared/ui/frame/places';
import type { FrameItem } from '../../../../shared/ui/frame/menu';
import { LanguagePicker } from '../../../../shared/ui/localization/LanguagePicker';
import { publishedLocales } from '../../../../shared/ui/localization/locale';
import { ecosystemOrigin } from '../../../../shared/ui/origins';
import { consentSession } from '../lib/consent';
import { CrimFigLogo } from './CrimFigLogo';
import { ThemeSwitcher } from './ThemeSwitcher';

interface AuthConsoleShellProps {
  children: React.ReactNode;
  activePath?: string;
  /** Only decides whether the Admin link shows. The admin pages check access themselves. */
  isStaff?: boolean;
}

const SECURITY_TABS = [
  { id: 'security', label: 'Password and 2FA', href: '/security' },
  { id: 'dashboard', label: 'Overview', href: '/dashboard' },
];

/** Account's menu, in the shared frame. */
export function AuthConsoleShell({ children, activePath = '/dashboard', isStaff = false }: AuthConsoleShellProps) {
  const ads = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL || process.env.NEXT_PUBLIC_ADS_URL);
  const billing = ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL);
  const items: FrameItem[] = [
    { id: 'profile', label: 'Profile', href: '/profile', icon: UserRound },
    { id: 'security', label: 'Security', href: '/security', icon: KeyRound },
    { id: 'sessions', label: 'Devices', href: '/sessions', icon: Smartphone },
    { id: 'apps', label: 'Connected apps', shortLabel: 'Apps', href: '/apps', icon: LayoutGrid },
    { id: 'org', label: 'Team', href: '/org', icon: Users },
    { id: 'support', label: 'Support', href: '/support', icon: Headphones, low: true },
    { id: 'faq', label: 'Help', href: `${ads}/faq`, icon: CircleHelp, low: true },
  ];
  const page = activePath.split('/')[1] || 'dashboard';
  const inSecurity = SECURITY_TABS.some(tab => tab.id === page);

  return (
    <AppFrame
      Link={Link}
      logo={<CrimFigLogo variant="brand" app="Account" href="/" />}
      places={[
        { ...PLACES.advertiser, href: `${ads}/dashboard` },
        { ...PLACES.promoter, href: `${ads}/publisher` },
        { ...PLACES.billing, href: `${billing}/dashboard` },
        { ...PLACES.account, href: '/profile' },
        ...(isStaff ? [{ ...PLACES.admin, href: '/admin' }] : []),
      ]}
      placeId="account"
      items={items}
      activeId={inSecurity ? 'security' : page}
      find={[
        ...customerPages({ ads, billing, account: '' }),
        ...(isStaff ? [{ id: 'admin', label: PLACES.admin.label, pages: [{ label: 'Admin home', href: '/admin', words: 'staff' }] }] : []),
      ]}
      tools={<>
        {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
        <AccountMenu session={consentSession()} links={[{ label: 'Profile & Avatar', href: '/profile' }, { label: 'Account Security', href: '/security' }, { label: 'Switch Account', href: '/login' }]} />
      </>}
      footer={<div className="tw:mx-auto tw:flex tw:max-w-[1200px] tw:flex-wrap tw:items-center tw:justify-between tw:gap-4 tw:text-caption tw:text-ink-secondary">
        <span><strong className="tw:font-semibold tw:text-ink">CrimFig Account</strong> © {new Date().getFullYear()} CrimFig Ecosystem</span>
        <ThemeSwitcher showLabel labelPrefix="Theme:" />
      </div>}
    >
      {inSecurity && <FrameTabs Link={Link} label="Security" tabs={SECURITY_TABS} activeId={page} />}
      {/* The pages centre themselves, so they need a full-width block around them. */}
      <div className="tw:w-full tw:min-w-0">{children}</div>
    </AppFrame>
  );
}
