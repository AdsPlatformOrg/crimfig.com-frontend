'use client';
import { AccountDeletionList } from '../../../components/AccountDeletionList';
import { AuthAdminGuard } from '../../../components/AuthAdminGuard';

export default function AccountDeletionsPage() {
  return <AuthAdminGuard>{staff => staff.roles.some(role => role === 'super_admin' || role === 'support_agent') ? <AccountDeletionList /> : <p role="alert">Platform Support authorization required.</p>}</AuthAdminGuard>;
}
