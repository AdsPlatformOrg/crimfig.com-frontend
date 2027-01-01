'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminGate, useAdminAccess } from '../../../../shared/ui/admin-access';
import { CrimFigLogo } from './CrimFigLogo';
import { Button } from './ui';

/** The Account admin pages, by their id in the server's list. */
export const AUTH_ADMIN_PAGES = ['admin_support', 'deletions', 'error_monitor', 'email_templates'];

/** An Account admin page, or the message that says what is missing. */
export function AuthAdminGuard({ page, children }: { page: string | string[]; children: ReactNode | ((open: string[]) => ReactNode) }) {
  const { access } = useAdminAccess();
  return <AdminGate full page={page} logo={<CrimFigLogo variant="brand" app="Account" href="/" />}
    back={<Button asChild variant="outline"><Link href="/profile">Go to your account</Link></Button>}
    retry={again => <Button type="button" onClick={again}>Try again</Button>}>{typeof children === 'function' ? children(access.open) : children}</AdminGate>;
}
