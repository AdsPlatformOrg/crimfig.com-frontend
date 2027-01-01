import type { ReactNode } from 'react';
import { SessionGate } from '../../components/SessionGate';
import { StaffAccess } from '../../components/StaffAccess';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <SessionGate><StaffAccess>{children}</StaffAccess></SessionGate>;
}
