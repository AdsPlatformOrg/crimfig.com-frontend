'use client';

import React from 'react';
import Link from 'next/link';
import { CircleHelp, KeyRound, LayoutGrid, Smartphone, UserRound } from 'lucide-react';
import { AccountMenu } from '../../../../shared/ui/account-menu';
import { AppFrame } from '../../../../shared/ui/frame/AppFrame';
import { FrameTabs } from '../../../../shared/ui/frame/FrameTabs';
import { useAdminAccess } from '../../../../shared/ui/admin-access';
import { adminHome } from '../../../../shared/ui/frame/admin-menu';
import { customerPages, staffPages } from '../../../../shared/ui/frame/pages';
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
}

const SECURITY_TABS = [
  { id: 'security', label: 'Password and 2FA', href: '/security' },
  { id: 'dashboard', label: 'Overview', href: '/dashboard' },
];

/** The account menu, for the account pages and the admin pages. */
export function AccountTools() {
  return <>
    {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
    <AccountMenu session={consentSession()} links={[{ label: 'Profile & Avatar', href: '/profile' }, { label: 'Account Security', href: '/security' }, { label: 'Switch Account', href: '/login' }]} />
  </>;
}
export function AccountFooter() {
  return <div className="tw:mx-auto tw:flex tw:max-w-[1200px] tw:flex-wrap tw:items-center tw:justify-between tw:gap-4 tw:text-caption tw:text-ink-secondary">
    <span><strong className="tw:font-semibold tw:text-ink">CRIMFIG Account</strong> © {new Date().getFullYear()} CRIMFIG Ecosystem</span>
    <ThemeSwitcher showLabel labelPrefix="Theme:" />
  </div>;
}

/** Account's menu, in the shared frame. */
export function AuthConsoleShell({ children, activePath = '/dashboard' }: AuthConsoleShellProps) {
  const ads = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL || process.env.NEXT_PUBLIC_ADS_URL);
  const billing = ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL);
  // Only decides what shows. The admin pages and their routes check access themselves.
  const { access: { open } } = useAdminAccess();
  const admin = staffPages({ ads, billing, account: '' }, open);
  const items: FrameItem[] = [
    { id: 'profile', label: 'Profile', href: '/profile', icon: UserRound },
    { id: 'security', label: 'Security', href: '/security', icon: KeyRound },
    { id: 'sessions', label: 'Devices', href: '/sessions', icon: Smartphone },
    { id: 'apps', label: 'Connected apps', shortLabel: 'Apps', href: '/apps', icon: LayoutGrid },
    { id: 'support', label: 'Help & Support', shortLabel: 'Help', href: '/support', icon: CircleHelp, low: true },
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
        ...(admin[0] ? [{ ...PLACES.admin, href: adminHome('account', { ads, billing, account: '' }, open)! }] : []),
      ]}
      placeId="account"
      items={items}
      activeId={inSecurity ? 'security' : page}
      find={[
        ...customerPages({ ads, billing, account: '' }),
        ...admin,
      ]}
      tools={<AccountTools />}
      footer={<AccountFooter />}
    >
      {inSecurity && <FrameTabs Link={Link} label="Security" tabs={SECURITY_TABS} activeId={page} />}
      {/* The pages centre themselves, so they need a full-width block around them. */}
      <div className="tw:w-full tw:min-w-0">{children}</div>
    </AppFrame>
  );
}
