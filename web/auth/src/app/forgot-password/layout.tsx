import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Reset your password — CRIMFIG' };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
