'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AdminAccessProvider } from '../../../../shared/ui/admin-access';
import { sessionFetch } from '../lib/session';
import { SessionGate } from './SessionGate';
import { BillingConsole } from './console/BillingConsole';
import { tabForPath } from '../lib/billing-tabs';
export function ProtectedWorkspace({children}: {children: ReactNode}) {
 const path = usePathname();
 return <SessionGate><AdminAccessProvider request={sessionFetch}><BillingConsole initialTab={tabForPath(path)} />{children}</AdminAccessProvider></SessionGate>;
}
