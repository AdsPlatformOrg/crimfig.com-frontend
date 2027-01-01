"use client";
import { usePathname } from 'next/navigation';
import { SupportCenter } from '../../../../../shared/ui/support/SupportCenter';
import { sessionFetch } from '../../lib/session';

export function HelpSupportHub({ admin = false }: { admin?: boolean }) {
  return <SupportCenter request={sessionFetch} path={usePathname()} admin={admin} />;
}
