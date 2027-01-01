'use client';
import { useParams } from 'next/navigation';
import { AccountDeletionCase } from '../../../../components/AccountDeletionCase';
import { AuthAdminGuard } from '../../../../components/AuthAdminGuard';

export default function AccountDeletionPage() {
  const { id } = useParams<{ id: string }>();
  return <AuthAdminGuard>{staff => staff.roles.some(role => role === 'super_admin' || role === 'support_agent') ? <AccountDeletionCase key={id} id={id} /> : <p role="alert">Platform Support authorization required.</p>}</AuthAdminGuard>;
}
