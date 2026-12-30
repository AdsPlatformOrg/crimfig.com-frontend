'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FrameTabs } from '../../../../../shared/ui/frame/FrameTabs';
import type { WorkspaceTab } from '../../lib/workspace-navigation';

/** Links between the pages that share one menu item. */
export function SectionTabs({ label, tabs, activeId }: { label: string; tabs: WorkspaceTab[]; activeId: string }) {
  const search = useSearchParams();
  const active = tabs.find(tab => tab.id === activeId);
  const filters = new URLSearchParams();
  if (active?.keepFilters) {
    for (const key of ['range', 'from', 'to', 'format', 'inventory']) {
      const value = search?.get(key);
      if (value) filters.set(key, value);
    }
  }
  const query = filters.toString();
  return <FrameTabs Link={Link} label={label} activeId={activeId}
    tabs={tabs.map(({ id, label: text, href, keepFilters }) => ({ id, label: text, href: query && keepFilters ? `${href}?${query}` : href }))} />;
}
