'use client';
import { AccountDeletionList } from '../../../components/AccountDeletionList';
import { AuthAdminGuard } from '../../../components/AuthAdminGuard';

export default function AccountDeletionsPage() {
  return <AuthAdminGuard page="deletions"><AccountDeletionList /></AuthAdminGuard>;
}
