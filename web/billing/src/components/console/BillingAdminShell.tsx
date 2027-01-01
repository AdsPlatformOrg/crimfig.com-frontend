'use client';

import React, { createContext, useContext, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AdminAccessProvider, useAdminAccess } from '../../../../../shared/ui/admin-access';
import { securityBadge, SecurityAlertBar, type SecurityWatch, useSecurityWatch } from '../../../../../shared/ui/security-alert';
import { sessionFetch } from '../../lib/session';
import { BillingAdminGuard } from '../BillingAdminGuard';
import { SessionGate } from '../SessionGate';
import { Button } from '../ui/button';
import { OwnComputerPage } from './OwnComputerPage';
import styles from './BillingAdminShell.module.css';

/** The last value is the page's id in the server's list. */
const pages = [['/admin', 'Overview', 'billing_admin'], ['/admin/review', 'Money to review', 'billing_admin'], ['/admin/security', 'Security', 'security']] as const;
const Watch = createContext<SecurityWatch | null>(null);
export const useAdminSecurity = () => useContext(Watch)!;

function Shell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/+$/, ''), watch = useSecurityWatch(sessionFetch, '/api/v1/admin/security/status', true), { badge, badgeLabel } = securityBadge(watch.newCount);
  const { access: { open } } = useAdminAccess();
  return <Watch.Provider value={watch}>
    <SecurityAlertBar watch={watch} href="/admin/security" here={path === '/admin/security'} />
    <header className={styles.head}><div className={styles.top}><p className={styles.title}>Billing administration</p>
      <Button asChild variant="outline" size="sm"><Link href="/dashboard"><ArrowLeft size={16} aria-hidden="true" />Exit admin</Link></Button></div>
      <nav className={styles.nav} aria-label="Billing administration">{pages.filter(([, , id]) => open.includes(id)).map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} aria-label={href.endsWith('security') && badgeLabel ? `${label}, ${badgeLabel}` : undefined}>
        {label}{href.endsWith('security') && badge !== undefined && <span className={styles.count} aria-hidden="true">{badge}</span>}</Link>)}</nav></header>
    <main className={styles.page}>{children}</main>
  </Watch.Provider>;
}
/** Every Billing admin page: access checks, the red alert bar and the menu. */
export function BillingAdminShell({ children }: { children: ReactNode }) {
  const security = usePathname().replace(/\/+$/, '') === '/admin/security';
  return <SessionGate><AdminAccessProvider request={sessionFetch}>
    <BillingAdminGuard page={security ? 'security' : 'billing_admin'} instead={refusal => security ? <OwnComputerPage denied={refusal} /> : refusal}><Shell>{children}</Shell></BillingAdminGuard>
  </AdminAccessProvider></SessionGate>;
}
