'use client';
import type { ReactNode } from 'react';
import { AdminAccessProvider } from '../../../../shared/ui/admin-access';
import { consentSession } from '../lib/consent';

const request = (url: string, init?: RequestInit) => consentSession().request(new URL(url, window.location.origin), init);
/** Asks once which admin pages this person can open. Use inside SessionGate. */
export function StaffAccess({ children }: { children: ReactNode }) { return <AdminAccessProvider request={request}>{children}</AdminAccessProvider>; }
