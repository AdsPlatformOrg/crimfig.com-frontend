'use client';

import React, { createContext, useContext, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AdminAccessProvider } from '../../../../../shared/ui/admin-access';
import { AdminFrame } from '../../../../../shared/ui/frame/AdminFrame';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';
import type { SecurityWatch } from '../../../../../shared/ui/security-alert';
import { sessionFetch } from '../../lib/session';
import { BillingAdminGuard } from '../BillingAdminGuard';
import { CrimFigLogo } from '../CrimFigLogo';
import { SessionGate } from '../SessionGate';
import { BillingFooter, BillingTools } from './BillingShell';
import { OwnComputerPage } from './OwnComputerPage';
import styles from './BillingAdminShell.module.css';

const Watch = createContext<SecurityWatch | null>(null);
export const useAdminSecurity = () => useContext(Watch)!;

/** Every Billing admin page: the shared admin menu, then the page or what is missing. People who are not staff see only the message. */
export function BillingAdminShell({ children }: { children: ReactNode }) {
  const path = usePathname().replace(/\/+$/, ''), security = path === '/admin/security';
  const auth = ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL);
  const ads = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL, auth);
  return <SessionGate><AdminAccessProvider request={sessionFetch}><BillingAdminGuard full>
    <AdminFrame site="billing" origins={{ ads, billing: '', account: auth }} pathname={path} request={sessionFetch} securityPath="/api/v1/admin/security/status"
      Link={Link} logo={<CrimFigLogo variant="brand" app="Billing" href="/" />} tools={<BillingTools />} footer={<BillingFooter />}>
      {watch => <Watch.Provider value={watch}>
        <BillingAdminGuard key={path} page={security ? 'security' : 'billing_admin'} instead={refusal => security ? <OwnComputerPage denied={refusal} /> : refusal}>
          <div className={styles.page}>{children}</div>
        </BillingAdminGuard>
      </Watch.Provider>}
    </AdminFrame>
  </BillingAdminGuard></AdminAccessProvider></SessionGate>;
}
