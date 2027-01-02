'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAdminAccess } from '../../../../../shared/ui/admin-access';
import { adminHome } from '../../../../../shared/ui/frame/admin-menu';
import { AuthAdminGuard } from '../../components/AuthAdminGuard';

/** An old address. It opens the first Account admin page this person may open, because the menu now lists them all. */
export default function AuthAdminPage() {
  const router = useRouter();
  const { access: { open } } = useAdminAccess();
  const first = adminHome('account', { account: '' }, open);
  useEffect(() => { if (first) router.replace(first); }, [router, first]);
  return first ? <p role="status" className="tw:m-0 tw:text-body tw:text-ink-secondary">Opening…</p> : <AuthAdminGuard page="deletions">{null}</AuthAdminGuard>;
}
