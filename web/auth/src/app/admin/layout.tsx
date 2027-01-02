import type { ReactNode } from 'react';
import { AuthAdminShell } from '../../components/AuthAdminShell';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AuthAdminShell>{children}</AuthAdminShell>;
}
