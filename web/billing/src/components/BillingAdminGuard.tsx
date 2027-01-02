'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminGate } from '../../../../shared/ui/admin-access';
import { CrimFigLogo } from './CrimFigLogo';
import { Button } from './ui/button';

/** A Billing admin page, or the message that says what is missing. `instead` can replace the refusal, for a page that is partly open to other admins. */
export function BillingAdminGuard({ page, full = false, children, instead }: { page?: string; full?: boolean; children: ReactNode; instead?: (refusal: ReactNode) => ReactNode }) {
  return <AdminGate full={full} page={page} instead={instead} logo={full && <CrimFigLogo variant="brand" app="Billing" href="/" />}
    back={<Button asChild variant="outline"><Link href="/dashboard">Go to Billing</Link></Button>}
    retry={again => <Button type="button" onClick={again}>Try again</Button>}>{children}</AdminGate>;
}
