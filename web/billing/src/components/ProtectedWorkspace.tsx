'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { SessionGate } from './SessionGate';
import { BillingConsole } from './console/BillingConsole';
import { tabForPath } from '../lib/billing-tabs';
export function ProtectedWorkspace({children}: {children: ReactNode}) {
 const path = usePathname();
 return <SessionGate><BillingConsole initialTab={tabForPath(path)} />{children}</SessionGate>;
}
