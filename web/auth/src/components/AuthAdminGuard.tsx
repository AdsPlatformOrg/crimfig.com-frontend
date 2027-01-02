'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AdminGate } from '../../../../shared/ui/admin-access';
import { CrimFigLogo } from './CrimFigLogo';
import { Button } from './ui';

/** An Account admin page, or the message that says what is missing. Without a page, any staff member may pass. */
export function AuthAdminGuard({ page, full = false, children }: { page?: string; full?: boolean; children: ReactNode }) {
  return <AdminGate full={full} page={page} logo={full && <CrimFigLogo variant="brand" app="Account" href="/" />}
    back={<Button asChild variant="outline"><Link href="/profile">Go to your account</Link></Button>}
    retry={again => <Button type="button" onClick={again}>Try again</Button>}>{children}</AdminGate>;
}
