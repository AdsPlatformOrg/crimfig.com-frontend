'use client';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { SessionGate } from './SessionGate';
import { AuthConsoleShell } from './AuthConsoleShell';
import { StaffAccess } from './StaffAccess';

export function ProtectedWorkspace({ children }: { children: ReactNode }) {
  return <SessionGate><StaffAccess><AuthConsoleShell activePath={usePathname()}>{children}</AuthConsoleShell></StaffAccess></SessionGate>;
}
