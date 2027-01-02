'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AdminFrame } from '../../../../shared/ui/frame/AdminFrame';
import { ecosystemOrigin } from '../../../../shared/ui/origins';
import { consentSession } from '../lib/consent';
import { AuthAdminGuard } from './AuthAdminGuard';
import { AccountFooter, AccountTools } from './AuthConsoleShell';
import { CrimFigLogo } from './CrimFigLogo';
import { SessionGate } from './SessionGate';
import { StaffAccess } from './StaffAccess';

const request = (url: string, init?: RequestInit) => consentSession().request(new URL(url, window.location.origin), init);

/** Every Account admin page, in the shared admin menu. Each page checks its own access. People who are not staff see only the message. */
export function AuthAdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ads = ecosystemOrigin('ads', process.env.NEXT_PUBLIC_ADS_WEB_URL || process.env.NEXT_PUBLIC_ADS_URL);
  const billing = ecosystemOrigin('billing', process.env.NEXT_PUBLIC_BILLING_WEB_URL);
  return <SessionGate><StaffAccess><AuthAdminGuard full>
    <AdminFrame site="account" origins={{ ads, billing, account: '' }} pathname={pathname} request={request} securityPath="/api/v1/auth-web/security-status"
      Link={Link} logo={<CrimFigLogo variant="brand" app="Account" href="/" />} tools={<AccountTools />} footer={<AccountFooter />}>
      {children}
    </AdminFrame>
  </AuthAdminGuard></StaffAccess></SessionGate>;
}
