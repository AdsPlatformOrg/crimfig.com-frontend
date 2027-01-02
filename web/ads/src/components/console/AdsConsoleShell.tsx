'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Plus } from 'lucide-react';
import { AccountMenu } from '../../../../../shared/ui/account-menu';
import { ConfirmEmailNotice } from '../../../../../shared/ui/confirm-email/ConfirmEmailNotice';
import { AppFrame } from '../../../../../shared/ui/frame/AppFrame';
import { adminHome } from '../../../../../shared/ui/frame/admin-menu';
import type { FramePlace } from '../../../../../shared/ui/frame/menu';
import { useAdminAccess } from '../../../../../shared/ui/admin-access';
import { customerPages, staffPages } from '../../../../../shared/ui/frame/pages';
import { PLACES } from '../../../../../shared/ui/frame/places';
import { useAdminMenu } from '../../../../../shared/ui/frame/use-admin-menu';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { publishedLocales } from '../../../../../shared/ui/localization/locale';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { SecurityAlertBar } from '../../../../../shared/ui/security-alert';
import { signOutWarning, tidyCampaignDrafts } from '../../lib/campaign-draft';
import { dashboardSession, sessionFetch } from '../../lib/session';
import { placeOf, rememberPlace } from '../../lib/start-place';
import { workspaceNavigation, type WorkspaceRole } from '../../lib/workspace-navigation';
import { CrimFigLogo } from '../CrimFigLogo';
import { ThemeSwitcher } from '../ThemeSwitcher';
import { Button } from '../ui';
import { SectionTabs } from './SectionTabs';

export interface AdsConsoleShellProps {
  children: React.ReactNode;
  role: WorkspaceRole;
  /** The current page or tab. Empty when the page is not in a menu. */
  activeNavId: string;
  pendingSession?: boolean;
}

const HOME: Record<WorkspaceRole, string> = { advertiser: '/dashboard', promoter: '/publisher', admin: '/admin/overview' };
const lastPageKey = (role: WorkspaceRole) => `crimfig:last-page:${role}`;
// These have their own buttons at the bottom of the screen.
const STEP_FORM = /^\/campaigns\/(new|[^/]+\/edit)$|\/(adverts|slots)\/new$|\/adstation\/setup$/;

/** Ads' menu: Advertiser Studio, Publisher Hub and Admin, in the shared frame. */
export function AdsConsoleShell({ children, role, activeNavId, pendingSession = false }: AdsConsoleShellProps) {
  const pathname = usePathname();
  const { access: { open } } = useAdminAccess();
  const [lastPages, setLastPages] = useState<Partial<Record<WorkspaceRole, string>>>({});
  const origins = {
    auth: ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL),
    billing: ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL),
  };

  useEffect(() => {
    if (pendingSession) return;
    void dashboardSession().getProfile()
      .then(({ userId }) => tidyCampaignDrafts(localStorage, userId))
      .catch(() => { /* Drafts stay until we know whose they are. */ });
  }, [pendingSession]);

  const admin = useAdminMenu({
    origins: { ads: '', billing: origins.billing, account: origins.auth }, open, request: sessionFetch,
    securityPath: '/api/v1/ads/billing/security-status', enabled: role === 'admin' && !pendingSession,
  });
  const items = role === 'admin' ? admin.items : workspaceNavigation(role, open, origins);

  // The switcher goes back to the menu page last open in each place, in this browser tab only.
  useEffect(() => {
    if (pendingSession) return;
    try {
      if (activeNavId) sessionStorage.setItem(lastPageKey(role), activeNavId);
      setLastPages(Object.fromEntries((Object.keys(HOME) as WorkspaceRole[])
        .map(place => [place, sessionStorage.getItem(lastPageKey(place)) ?? undefined])));
    } catch { /* Storage can be blocked. The switcher opens each home page. */ }
  }, [pendingSession, role, activeNavId]);
  // A later sign-in opens this place again.
  const openPlace = placeOf(pathname);
  useEffect(() => {
    if (openPlace && !pendingSession) void rememberPlace(openPlace);
  }, [pendingSession, openPlace]);
  const here = { ads: '', billing: origins.billing, account: origins.auth };
  const adminPages = staffPages(here, open);
  const placeHref = (place: WorkspaceRole) => {
    if (place === role) return HOME[place];
    const pages = workspaceNavigation(place, open, origins).flatMap((item): { id: string; href: string }[] => item.tabs ?? [item]);
    return pages.find(page => page.id === lastPages[place])?.href ?? (place === 'admin' ? adminHome('ads', here, open) : undefined) ?? HOME[place];
  };

  const places: FramePlace[] = [
    { ...PLACES.advertiser, href: placeHref('advertiser') },
    { ...PLACES.promoter, href: placeHref('promoter') },
    { ...PLACES.billing, href: `${origins.billing}/dashboard` },
    { ...PLACES.account, href: `${origins.auth}/profile` },
    ...(adminPages.length || role === 'admin' ? [{ ...PLACES.admin, href: placeHref('admin') }] : []),
  ];

  const find = [...customerPages(here), ...adminPages];

  const section = items.find(item => item.id === activeNavId || item.tabs?.some(tab => tab.id === activeNavId));
  const action = role === 'advertiser' && !['/campaigns', '/campaigns/new', '/start'].includes(pathname)
    ? <Button asChild size="sm"><Link href="/campaigns/new"><Plus size={16} aria-hidden="true" />New Campaign</Link></Button>
    : role === 'promoter'
      ? <Button asChild variant="secondary" size="sm"><Link href="/publisher/websites?action=new"><Plus size={16} aria-hidden="true" />Add website</Link></Button>
      : undefined;

  return (<>
    <SecurityAlertBar watch={admin.security} href={`${origins.billing}/admin/security`} />
    <AppFrame
      Link={Link}
      logo={<CrimFigLogo variant="brand" app="Ads" href="/" />}
      places={places}
      placeId={role}
      items={items}
      activeId={section?.id}
      find={find}
      action={action}
      hidePhoneBar={STEP_FORM.test(pathname)}
      tools={<>
        {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
        {pendingSession
          ? <span className="tw:size-11 tw:rounded-full tw:bg-sunken" aria-hidden="true" />
          : <AccountMenu session={dashboardSession()} signOutWarning={signOutWarning} links={[{ label: 'Profile & Avatar', href: `${origins.auth}/profile` }, { label: 'Ads Settings', href: `/settings?workspace=${role}` }, { label: 'Account Security', href: `${origins.auth}/security` }]} />}
      </>}
      footer={<div className="tw:mx-auto tw:flex tw:max-w-[1200px] tw:flex-wrap tw:items-center tw:justify-between tw:gap-4 tw:text-caption tw:text-ink-secondary">
        <span><strong className="tw:font-semibold tw:text-ink">CRIMFIG Ads</strong> © {new Date().getFullYear()} CRIMFIG Ecosystem</span>
        <ThemeSwitcher showLabel labelPrefix="Theme:" />
      </div>}
    >
      {!pendingSession && <ConfirmEmailNotice session={dashboardSession()} />}
      {section?.tabs && section.tabs.length > 1 && <SectionTabs label={section.label} tabs={section.tabs} activeId={activeNavId} />}
      {children}
    </AppFrame>
  </>);
}
