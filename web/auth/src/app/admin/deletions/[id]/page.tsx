'use client';
import { useParams } from 'next/navigation';
import { AccountDeletionCase } from '../../../../components/AccountDeletionCase';
import { AuthAdminGuard } from '../../../../components/AuthAdminGuard';

export default function AccountDeletionPage() {
  const { id } = useParams<{ id: string }>();
  return <AuthAdminGuard page="deletions"><AccountDeletionCase key={id} id={id} /></AuthAdminGuard>;
}
