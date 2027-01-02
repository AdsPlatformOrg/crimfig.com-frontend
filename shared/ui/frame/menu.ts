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
  /** Help & Support sits at the bottom of the side menu. */
  low?: boolean;
  /** The heading it sits under. Items with the same one must be next to each other. */
  group?: string;
}

export interface FramePlace {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: FrameItem['icon'];
}

/** Items that share a heading, in menu order. Without headings, one list. */
export function byHeading(items: FrameItem[]) {
  const sections: { group?: string; items: FrameItem[] }[] = [];
  for (const item of items) {
    const last = sections[sections.length - 1];
    if (last && last.group === item.group) last.items.push(item);
    else sections.push({ group: item.group, items: [item] });
  }
  return sections;
}

/** The first four main items go in the phone bar. Pass only items this person may open, so a hidden one is replaced by the next. */
export function splitForPhone(items: FrameItem[]) {
  const bar = items.filter(item => !item.low).slice(0, 4);
  return { bar, more: items.filter(item => !bar.includes(item)) };
}
