import type { ComponentType } from 'react';

export interface FrameItem {
  id: string;
  label: string;
  /** Used where space is tight: the phone bar and the narrow side menu. */
  shortLabel?: string;
  href: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  badge?: string | number;
  /** Says what the badge counts, for example "3 unread messages". */
  badgeLabel?: string;
  /** Support and Help sit at the bottom of the side menu. */
  low?: boolean;
}

export interface FramePlace {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: FrameItem['icon'];
}

/** The first four main items go in the phone bar. Pass only items this person may open, so a hidden one is replaced by the next. */
export function splitForPhone(items: FrameItem[]) {
  const bar = items.filter(item => !item.low).slice(0, 4);
  return { bar, more: items.filter(item => !bar.includes(item)) };
}
