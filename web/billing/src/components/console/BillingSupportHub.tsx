'use client';

import { usePathname } from 'next/navigation';
import { SupportCenter } from '../../../../../shared/ui/support/SupportCenter';
import { sessionFetch } from '../../lib/session';

export function BillingSupportHub() {
  return <SupportCenter request={sessionFetch} path={usePathname()} app="billing" defaultCategory="billing" />;
}
