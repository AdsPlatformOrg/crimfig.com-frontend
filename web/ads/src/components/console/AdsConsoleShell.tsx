'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Plus } from 'lucide-react';
import { AccountMenu } from '../../../../../shared/ui/account-menu';
import { ConfirmEmailNotice } from '../../../../../shared/ui/confirm-email/ConfirmEmailNotice';
import { AppFrame } from '../../../../../shared/ui/frame/AppFrame';
import type { FramePlace } from '../../../../../shared/ui/frame/menu';
import { customerPages } from '../../../../../shared/ui/frame/pages';
import { PLACES } from '../../../../../shared/ui/frame/places';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { publishedLocales } from '../../../../../shared/ui/localization/locale';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { securityBadge, SecurityAlertBar, useSecurityWatch } from '../../../../../shared/ui/security-alert';
import { apiData } from '../../lib/api-data';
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
  const [staffRoles, setStaffRoles] = useState<string[]>([]);
  const [isStaffUser, setIsStaffUser] = useState<boolean>(false);
  const [supportUnread, setSupportUnread] = useState(0);
  const [lastPages, setLastPages] = useState<Partial<Record<WorkspaceRole, string>>>({});
  const origins = {
    auth: ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL),
    billing: ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL),
  };

  useEffect(() => {
    if (pendingSession) return;
    let active = true;
    async function checkStaff() {
      try {
        const res = await apiData<{ isStaff: boolean; roles: string[] }>('/api/v1/ecosystem/staff-status').catch(() => null);
        if (active && res) {
          setIsStaffUser(Boolean(res.isStaff));
          setStaffRoles(Array.isArray(res.roles) ? res.roles : []);
        }
      } catch {
        // Safe default: non-staff
      }
    }
    void checkStaff();
    return () => {
      active = false;
    };
  }, [pendingSession]);

  useEffect(() => {
    if (pendingSession) return;
    void dashboardSession().getProfile()
      .then(({ userId }) => tidyCampaignDrafts(localStorage, userId))
      .catch(() => { /* Drafts stay until we know whose they are. */ });
  }, [pendingSession]);

  const security = useSecurityWatch(sessionFetch, '/api/v1/ads/billing/security-status', role === 'admin' && !pendingSession && staffRoles.includes('super_admin'));
  // The link needs Billing access. Someone without it sees neither the link nor the bar.
  const items = workspaceNavigation(role, staffRoles, origins).filter(item => item.id !== 'security' || security.state !== 'none');
  const canReadSupport = role === 'admin' && !pendingSession && items.some(item => item.id === 'admin_support');
  useEffect(() => {
    if (!canReadSupport) return;
    let request: AbortController | undefined;
    const refresh = () => {
      request?.abort();
      const current = new AbortController();
      request = current;
      void sessionFetch('/api/v1/auth/support/admin/unread', {
        cache: 'no-store', signal: current.signal,
      }).then(async response => {
        if (!response.ok) return;
        const { data } = await response.json();
        const count = data?.count;
        if (!current.signal.aborted && Number.isSafeInteger(count) && count >= 0) setSupportUnread(count);
      }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    window.addEventListener('crimfig:support-read', refresh);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('crimfig:support-read', refresh);
    };
  }, [canReadSupport]);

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
  const placeHref = (place: WorkspaceRole) => {
    if (place === role) return HOME[place];
    const pages = workspaceNavigation(place, staffRoles, origins).flatMap((item): { id: string; href: string }[] => item.tabs ?? [item]);
    return pages.find(page => page.id === lastPages[place])?.href ?? HOME[place];
  };

  const places: FramePlace[] = [
    { ...PLACES.advertiser, href: placeHref('advertiser') },
    { ...PLACES.promoter, href: placeHref('promoter') },
    { ...PLACES.billing, href: `${origins.billing}/dashboard` },
    { ...PLACES.account, href: `${origins.auth}/profile` },
    ...(isStaffUser || role === 'admin' ? [{ ...PLACES.admin, href: placeHref('admin') }] : []),
  ];

  const adminPages = workspaceNavigation('admin', staffRoles, origins).flatMap(item => item.tabs
    ? item.tabs.map(tab => ({ label: tab.label, href: tab.href, words: item.label }))
    : [{ label: item.label, href: item.href }]);
  const find = [
    ...customerPages({ ads: '', billing: origins.billing, account: origins.auth }),
    ...(isStaffUser && adminPages.length ? [{ id: 'admin', label: PLACES.admin.label, pages: adminPages }] : []),
  ];

  const section = items.find(item => item.id === activeNavId || item.tabs?.some(tab => tab.id === activeNavId));
  const menu = items.map(item => item.id === 'admin_support' && supportUnread > 0 ? {
    ...item,
    badge: supportUnread > 99 ? '99+' : supportUnread,
    badgeLabel: `${supportUnread} unread ${supportUnread === 1 ? 'message' : 'messages'}`,
  } : item.id === 'security' ? { ...item, ...securityBadge(security.newCount) } : item);

  const action = role === 'advertiser' && !['/campaigns', '/campaigns/new', '/start'].includes(pathname)
    ? <Button asChild size="sm"><Link href="/campaigns/new"><Plus size={16} aria-hidden="true" />New Campaign</Link></Button>
    : role === 'promoter'
      ? <Button asChild variant="secondary" size="sm"><Link href="/publisher/websites?action=new"><Plus size={16} aria-hidden="true" />Add Property</Link></Button>
      : undefined;

  return (<>
    <SecurityAlertBar watch={security} href={`${origins.billing}/admin/security`} />
    <AppFrame
      Link={Link}
      logo={<CrimFigLogo variant="brand" app="Ads" href="/" />}
      places={places}
      placeId={role}
      items={menu}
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
        <span><strong className="tw:font-semibold tw:text-ink">CrimFig Ads</strong> © {new Date().getFullYear()} CrimFig Ecosystem</span>
        <ThemeSwitcher showLabel labelPrefix="Theme:" />
      </div>}
    >
      {!pendingSession && <ConfirmEmailNotice session={dashboardSession()} />}
      {section?.tabs && section.tabs.length > 1 && <SectionTabs label={section.label} tabs={section.tabs} activeId={activeNavId} />}
      {children}
    </AppFrame>
  </>);
}
