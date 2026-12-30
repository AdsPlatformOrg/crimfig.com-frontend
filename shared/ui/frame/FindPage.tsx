'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import { Modal } from '../modal/Modal';
import { findPages, type FindGroup } from './pages';

const focus = 'tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-solid tw:focus-visible:-outline-offset-2 tw:focus-visible:outline-brand';

/** Opens Find a page with Ctrl K, or Cmd K on a Mac, unless another window is already open. */
export function useFindShortcut(open: () => void) {
  const latest = React.useRef(open);
  React.useEffect(() => { latest.current = open; });
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.defaultPrevented) return;
      event.preventDefault();
      if (!document.querySelector('[aria-modal="true"]')) latest.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

/** Jumps to any page this person may open. The results are ordinary links, so they can also open in a new tab. */
export function FindPage({ open, onOpenChange, groups, placeId, Link }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: FindGroup[];
  placeId: string;
  Link: React.ElementType<React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>;
}) {
  const [query, setQuery] = React.useState('');
  const input = React.useRef<HTMLInputElement>(null);
  const results = React.useRef<HTMLDivElement>(null);
  const id = React.useId();
  React.useEffect(() => { if (open) setQuery(''); }, [open]);

  const found = findPages(groups, query, placeId);
  const count = found.reduce((total, group) => total + group.pages.length, 0);
  const typed = query.trim() !== '';
  const links = () => Array.from(results.current?.querySelectorAll<HTMLAnchorElement>('a[href]') ?? []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && event.target === input.current) {
      event.preventDefault();
      if (typed && !event.nativeEvent.isComposing) links()[0]?.click();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const all = links(), at = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (at < 0 && event.target !== input.current) return;
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? Math.min(at + 1, all.length - 1) : at - 1;
    if (next < 0) input.current?.focus(); else all[next]?.focus();
  };

  return <Modal open={open} onOpenChange={onOpenChange} title="Find a page">
    <div onKeyDown={onKeyDown} className="tw:flex tw:flex-col tw:gap-3">
      <div className="tw:relative">
        <label htmlFor={`${id}-find`} className="tw:sr-only">Page name</label>
        <Search className="tw:pointer-events-none tw:absolute tw:start-3 tw:top-3 tw:size-5 tw:text-ink-secondary" aria-hidden="true" />
        <input ref={input} id={`${id}-find`} type="text" enterKeyHint="go" autoComplete="off" autoCorrect="off" spellCheck={false}
          placeholder="Try reports or withdraw" value={query} onChange={event => setQuery(event.target.value)}
          className={`tw:box-border tw:h-11 tw:w-full tw:rounded-control tw:border tw:border-solid tw:border-line tw:bg-page tw:ps-10 tw:pe-3 tw:font-sans tw:text-reading tw:text-ink ${focus}`} />
      </div>
      <p role="status" className="tw:sr-only">{typed ? `${count} ${count === 1 ? 'page' : 'pages'} found` : ''}</p>
      {/* A fixed height, so the box stays still while the list changes. */}
      <div ref={results} className="tw:flex tw:h-[55dvh] tw:max-h-112 tw:flex-col tw:gap-4 tw:overflow-y-auto tw:overscroll-contain">
        {count === 0 && <p className="tw:m-0 tw:px-3 tw:py-4 tw:text-body tw:text-ink-secondary">No page matches “{query.trim()}”. Try a shorter word. This finds pages only, not campaigns or people.</p>}
        {found.map((group, place) => <section key={group.id} aria-labelledby={`${id}-${group.id}`}>
          <h3 id={`${id}-${group.id}`} className="tw:m-0 tw:mb-1 tw:px-3 tw:text-label tw:font-semibold tw:text-ink-secondary">{group.label}</h3>
          <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:p-0">
            {group.pages.map((page, index) => {
              const first = typed && place === 0 && index === 0;
              return <li key={page.href}>
                <Link href={page.href} onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey) onOpenChange(false); }}
                  className={`tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-control tw:px-3 tw:text-body tw:font-medium tw:no-underline tw:hover:bg-nav-current ${focus} ${first ? 'tw:bg-nav-current tw:text-nav-current-ink' : 'tw:text-ink'}`}>
                  <span className="tw:min-w-0 tw:flex-1">{page.label}</span>
                  {first && <kbd className="tw:hidden tw:font-sans tw:text-caption tw:md:inline">Enter</kbd>}
                </Link>
              </li>;
            })}
          </ul>
        </section>)}
      </div>
    </div>
  </Modal>;
}
