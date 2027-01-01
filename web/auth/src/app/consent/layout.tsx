import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Allow access — CrimFig' };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
