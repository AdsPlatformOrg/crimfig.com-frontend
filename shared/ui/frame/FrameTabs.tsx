'use client';

import * as React from 'react';

export interface FrameTab {
  id: string;
  label: string;
  href: string;
}

/** Links between the pages that share one menu item. */
export function FrameTabs({ Link, label, tabs, activeId }: {
  /** The app's own link, normally next/link. */
  Link: React.ElementType<React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>;
  label: string;
  tabs: FrameTab[];
  activeId: string;
}) {
  return <nav aria-label={`${label} pages`}>
    <ul className="tw:m-0 tw:flex tw:list-none tw:flex-wrap tw:gap-1 tw:border-0 tw:border-b tw:border-solid tw:border-line tw:p-0">
      {tabs.map(tab => {
        const current = tab.id === activeId;
        return <li key={tab.id}>
          <Link href={tab.href} aria-current={current ? 'page' : undefined}
            className={`tw:-mb-px tw:flex tw:min-h-11 tw:items-center tw:border-0 tw:border-b-2 tw:border-solid tw:px-2 tw:text-label tw:no-underline tw:md:px-3 tw:md:text-body tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-solid tw:focus-visible:-outline-offset-2 tw:focus-visible:outline-brand ${current ? 'tw:border-brand tw:font-semibold tw:text-ink' : 'tw:border-transparent tw:font-medium tw:text-ink-secondary tw:hover:text-ink'}`}>
            {tab.label}
          </Link>
        </li>;
      })}
    </ul>
  </nav>;
}
