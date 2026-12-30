import { workspaceNavigation } from '../../lib/workspace-navigation';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BriefcaseBusiness, Megaphone, Menu, Plus, Shield } from 'lucide-react';
import { ThemeSwitcher } from '../ThemeSwitcher';
import { AccountMenu } from '../../../../../shared/ui/account-menu';
import { ConfirmEmailNotice } from '../../../../../shared/ui/confirm-email/ConfirmEmailNotice';
import { LanguagePicker } from '../../../../../shared/ui/localization/LanguagePicker';
import { publishedLocales } from '../../../../../shared/ui/localization/locale';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import { CrimFigLogo } from '../CrimFigLogo';
import { DashboardSidebar, type NavGroup } from '../DashboardSidebar';
import { apiData } from '../../lib/api-data';
import { securityBadge, SecurityAlertBar, useSecurityWatch } from '../../../../../shared/ui/security-alert';
import { dashboardSession, sessionFetch } from '../../lib/session';
import { Button } from '../ui';
import { Dialog, DialogOverlay, DialogPanel, DialogPortal, DialogTitle, DialogTrigger } from '../ui/dialog';
import sidebar from '../DashboardSidebar.module.css';

export interface AdsConsoleShellProps {
  children: React.ReactNode;
  role: 'advertiser' | 'promoter' | 'admin';
  activeNavId: string;
  pendingSession?: boolean;
}

export function AdsConsoleShell({ children, role, activeNavId, pendingSession = false }: AdsConsoleShellProps) {
  const pathname = usePathname();
  useEffect(() => { setIsMobileNavOpen(false); }, [pathname]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [staffRoles, setStaffRoles] = useState<string[]>([]);
  const [isStaffUser, setIsStaffUser] = useState<boolean>(false);
  const [supportUnread, setSupportUnread] = useState(0);
  const authBase = ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 960px)');
    const closeOnDesktop = () => {
      if (!viewport.matches) setIsMobileNavOpen(false);
    };
    if (typeof viewport.addEventListener === 'function') {
      viewport.addEventListener('change', closeOnDesktop);
      return () => viewport.removeEventListener('change', closeOnDesktop);
    }
    viewport.addListener(closeOnDesktop);
    return () => viewport.removeListener(closeOnDesktop);
  }, []);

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

  const billingBase = ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL);
  const security = useSecurityWatch(sessionFetch, '/api/v1/ads/billing/security-status', role === 'admin' && !pendingSession && staffRoles.includes('super_admin'));
  // The link needs Billing access. Someone without it sees neither the link nor the bar.
  const groups = workspaceNavigation(role, staffRoles, billingBase).map(group => ({
    ...group, items: group.items.filter(item => item.id !== 'security' || security.state !== 'none')
      .map(item => item.id === 'security' ? { ...item, ...securityBadge(security.newCount) } : item),
  }));
  const canReadSupport = role === 'admin' && !pendingSession &&
    groups.some(group => group.items.some(item => item.id === 'admin_support'));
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

  const currentNavGroups = canReadSupport && supportUnread > 0
    ? groups.map(group => ({
      ...group, items: group.items.map(item => item.id === 'admin_support' ? {
        ...item,
        badge: supportUnread > 99 ? '99+' : supportUnread,
        badgeLabel: `${supportUnread} unread ${supportUnread === 1 ? 'message' : 'messages'}`,
      } : item),
    }))
    : groups;

  const workspaces: NavGroup = {
    title: 'Switch workspace',
    items: [
      { id: 'workspace-advertiser', label: 'Advertiser Studio', href: '/dashboard', icon: Megaphone, active: role === 'advertiser' },
      { id: 'workspace-promoter', label: 'Publisher Hub', href: '/publisher', icon: BriefcaseBusiness, active: role === 'promoter' },
      ...((isStaffUser || role === 'admin') ? [
        { id: 'workspace-admin', label: 'Admin Console', href: '/admin/overview', icon: Shield, active: role === 'admin' },
      ] : []),
    ],
  };

  return (
    <Dialog open={isMobileNavOpen} onOpenChange={setIsMobileNavOpen}>
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-page)' }}>
        <SecurityAlertBar watch={security} href={`${billingBase}/admin/security`} />
        <header style={{ borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-page)', position: 'sticky', top: 0, zIndex: 40 }}>
          <div className="cf-console-row cf-ads-console-row">
            <div className="cf-console-brand">
              <DialogTrigger asChild>
                <Button type="button" variant="outline" size="icon" className="cf-console-mobile-menu" aria-label="Open navigation menu">
                  <Menu size={16} aria-hidden="true" />
                </Button>
              </DialogTrigger>
              <CrimFigLogo variant="brand" app="Ads" href="/" />
            </div>
            <nav className="cf-workspace-nav" aria-label="Ads workspaces">
              {workspaces.items.map(workspace => (
                <Link key={workspace.id} href={workspace.href!} aria-current={workspace.active ? 'page' : undefined}>
                  {workspace.label}
                </Link>
              ))}
            </nav>
            <div className="cf-console-actions">
              {role === 'advertiser' && !['/campaigns', '/campaigns/new'].includes(pathname) && <Button asChild size="sm" className="cf-console-context-action"><Link href="/campaigns/new"><Plus size={16} aria-hidden="true" />New Campaign</Link></Button>}
              {role === 'promoter' && <Button asChild variant="secondary" size="sm" className="cf-console-context-action"><Link href="/publisher/websites?action=new"><Plus size={16} aria-hidden="true" />Add Property</Link></Button>}
              {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
              {!pendingSession && <AccountMenu session={dashboardSession()} links={[{ label: 'Profile & Avatar', href: `${authBase}/profile` }, { label: 'Ads Settings', href: `/settings?workspace=${role}` }, { label: 'Account Security', href: `${authBase}/security` }]} />}
            </div>
          </div>
        </header>

        {/* Main Workspace Layout with DashboardSidebar Standard */}
        <div style={{ display: 'flex', flex: 1, minHeight: 'calc(100vh - 71px)', position: 'relative' }}>
          <div className={sidebar.desktop}>
            <DashboardSidebar
              groups={currentNavGroups}
              activeId={activeNavId}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={() => setIsSidebarCollapsed((previous) => !previous)}
            />
          </div>
          <DialogPortal>
            <DialogOverlay className={sidebar.overlay} />
            <DialogPanel className={sidebar.drawer} aria-describedby={undefined}>
              <DialogTitle className={sidebar.srOnly}>Ads navigation</DialogTitle>
              <DashboardSidebar
                groups={[workspaces, ...currentNavGroups]}
                activeId={activeNavId}
                onNavigate={() => setIsMobileNavOpen(false)}
                mobile
              />
            </DialogPanel>
          </DialogPortal>

          {/* Page Content Slot */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <main
              style={{
                maxWidth: '1200px',
                margin: '0 auto',
                padding: '32px 24px',
                flex: 1,
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: '32px',
                minWidth: 0,
              }}
            >
              {!pendingSession && <ConfirmEmailNotice session={dashboardSession()} />}
              {children}
            </main>

            {/* Console Workspace Footer */}
            <footer
              style={{
                borderTop: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
                padding: '18px 24px',
                marginTop: 'auto',
              }}
            >
              <div
                style={{
                  maxWidth: '1200px',
                  margin: '0 auto',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '16px',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>CrimFig Ads</span>
                  <span>•</span>
                  <span>© {new Date().getFullYear()} CrimFig Ecosystem</span>
                </div>

                <ThemeSwitcher showLabel labelPrefix="Theme:" />
              </div>
            </footer>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
