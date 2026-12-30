import type { ReactNode } from 'react';
import { BillingAdminShell } from '../../components/console/BillingAdminShell';

export default function BillingAdminLayout({ children }: { children: ReactNode }) { return <BillingAdminShell>{children}</BillingAdminShell>; }
