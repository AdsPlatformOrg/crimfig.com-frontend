'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react';
import { activateDialog } from '../dialog';
import { FindPage, useFindShortcut } from './FindPage';
import type { FindGroup } from './pages';
import { byHeading, splitForPhone, type FrameItem, type FramePlace } from './menu';

type LinkType = React.ElementType<React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>;

export interface AppFrameProps {
  children: React.ReactNode;
  /** The app's own link, normally next/link. */
  Link: LinkType;
  logo: React.ReactNode;
  /** Every place this person may open, the current one included. */
  places: FramePlace[];
  placeId: string;
  /** Only items this person may open, main pages first. */
  items: FrameItem[];
  activeId?: string;
  /** Pages for Find a page. Only pages this person may open. */
  find: FindGroup[];
  /** Main action for the top bar. Hidden on phones, where the page shows it. */
  action?: React.ReactNode;
  /** Language, account menu and similar. */
  tools?: React.ReactNode;
  footer?: React.ReactNode;
  /** For step-by-step forms that have their own buttons at the bottom. */
  hidePhoneBar?: boolean;
}

const STORAGE = 'crimfig:menu-narrow';
const focus = 'tw:outline-none tw:focus-visible:outline-2 tw:focus-visible:outline-solid tw:focus-visible:outline-offset-2 tw:focus-visible:outline-brand';
const button = `tw:cursor-pointer tw:border-0 tw:bg-transparent tw:font-sans tw:text-ink ${focus}`;
const tone = (current: boolean) => current
  ? 'tw:bg-nav-current tw:font-semibold tw:text-nav-current-ink'
  : 'tw:font-medium tw:text-ink-secondary tw:hover:bg-sunken tw:hover:text-ink';

function Badge({ item, className = '' }: { item: FrameItem; className?: string }) {
  if (item.badge === undefined) return null;
  return <span className={`tw:rounded-full tw:bg-brand tw:px-2 tw:text-caption tw:font-semibold tw:text-white ${className}`}>
    <span aria-hidden="true">{item.badge}</span><span className="tw:sr-only">{item.badgeLabel ?? item.badge}</span>
  </span>;
}

function PlaceList({ places, placeId, Link, onChoose }: Pick<AppFrameProps, 'places' | 'placeId' | 'Link'> & { onChoose: () => void }) {
  return <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0">
    {places.map(place => {
      const current = place.id === placeId;
      return <li key={place.id}>
        <Link href={place.href} aria-current={current ? 'true' : undefined} onClick={onChoose}
          className={`tw:flex tw:min-h-14 tw:items-center tw:gap-3 tw:rounded-control tw:px-2 tw:py-2 tw:no-underline ${focus} ${current ? 'tw:bg-nav-current' : 'tw:hover:bg-sunken'}`}>
          <span className="tw:grid tw:size-9 tw:shrink-0 tw:place-items-center tw:rounded-control tw:bg-sunken tw:text-ink"><place.icon className="tw:size-5" aria-hidden="true" /></span>
          <span className="tw:min-w-0 tw:flex-1">
            <span className="tw:block tw:text-body tw:font-semibold tw:text-ink">{place.label}</span>
            <span className="tw:block tw:text-label tw:text-ink-secondary">{place.description}</span>
          </span>
          {current && <Check className="tw:size-5 tw:shrink-0 tw:text-nav-current-ink" aria-hidden="true" />}
        </Link>
      </li>;
    })}
  </ul>;
}

/** True while an on-screen keyboard covers part of the page. */
function useKeyboardOpen() {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const editing = !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
      // Pinch zoom also shrinks the viewport, but it is not a keyboard.
      setOpen(editing && viewport.scale < 1.01 && window.innerHeight - viewport.height > 150);
    };
    viewport.addEventListener('resize', update);
    return () => viewport.removeEventListener('resize', update);
  }, []);
  return open;
}

/** The one menu and page frame for Ads, Billing, Account and Admin (PLAN-0209). It shows what it is given; each app and the server decide access. */
export function AppFrame({ children, Link, logo, places, placeId, items, activeId, find, action, tools, footer, hidePhoneBar = false }: AppFrameProps) {
  const [narrow, setNarrow] = React.useState(false);
  const [switcher, setSwitcher] = React.useState(false);
  const [sheet, setSheet] = React.useState(false);
  const [finding, setFinding] = React.useState(false);
  const [mac, setMac] = React.useState(false);
  const switcherRoot = React.useRef<HTMLDivElement>(null);
  const switcherButton = React.useRef<HTMLButtonElement>(null);
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const sideNav = React.useRef<HTMLElement>(null);
  const keyboard = useKeyboardOpen();
  const id = React.useId();
  const place = places.find(entry => entry.id === placeId);
  const heading = items.find(item => item.id === activeId)?.group;
  const here = `${place?.label ?? 'CRIMFIG'}${heading ? `, ${heading}` : ''}`;
  const showBar = !hidePhoneBar && !keyboard;
  const { bar, more } = splitForPhone(items);
  // Without the bar, its pages are in the sheet, so every page can still be reached.
  const sheetItems = showBar ? more : items;

  React.useEffect(() => {
    try { setNarrow(localStorage.getItem(STORAGE) === '1'); } catch { /* Storage can be blocked. The full menu is shown. */ }
  }, []);
  // A long menu keeps the current page in view. Only the menu moves, never the page.
  React.useEffect(() => {
    const nav = sideNav.current, current = nav?.querySelector('[aria-current="page"]');
    if (!nav || !current) return;
    const box = nav.getBoundingClientRect(), item = current.getBoundingClientRect();
    if (item.bottom > box.bottom) nav.scrollTop += item.bottom - box.bottom;
    else if (item.top < box.top) nav.scrollTop -= box.top - item.top;
  }, [activeId, items.length]);
  React.useEffect(() => { setMac(/Mac|iPhone|iPad/.test(navigator.platform)); }, []);
  useFindShortcut(() => setFinding(true));
  const toggleNarrow = () => {
    setNarrow(!narrow);
    try { localStorage.setItem(STORAGE, narrow ? '0' : '1'); } catch { /* The choice lasts until the page closes. */ }
  };

  React.useEffect(() => {
    if (!switcher) return;
    const outside = (event: PointerEvent) => { if (!switcherRoot.current?.contains(event.target as Node)) setSwitcher(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [switcher]);

  // Also closes when the browser's back button changes the page.
  React.useEffect(() => { setSheet(false); setSwitcher(false); }, [activeId, placeId]);

  React.useEffect(() => {
    if (!sheet || !sheetRef.current) return;
    const release = activateDialog(sheetRef.current, () => setSheet(false));
    const wide = window.matchMedia('(min-width: 768px)');
    const close = () => { if (wide.matches) setSheet(false); };
    wide.addEventListener('change', close);
    return () => { wide.removeEventListener('change', close); release(); };
  }, [sheet]);

  // Tablets always get the narrow menu. Desktops get it only when the person chose it.
  const full = (classes: string) => narrow ? '' : classes;

  const sideItem = (item: FrameItem) => {
    const current = item.id === activeId;
    return <li key={item.id}>
      <Link href={item.href} aria-current={current ? 'page' : undefined}
        className={`tw:relative tw:flex tw:min-h-14 tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-control tw:px-1 tw:py-2 tw:text-center tw:text-caption tw:no-underline ${focus} ${tone(current)} ${full('tw:lg:min-h-11 tw:lg:flex-row tw:lg:justify-start tw:lg:gap-3 tw:lg:px-3 tw:lg:text-start tw:lg:text-body')}`}>
        <item.icon className="tw:size-5 tw:shrink-0" aria-hidden="true" />
        <span className={`tw:max-w-full tw:break-words ${full('tw:lg:hidden')}`}>{item.shortLabel ?? item.label}</span>
        {!narrow && <span className="tw:hidden tw:min-w-0 tw:flex-1 tw:lg:block">{item.label}</span>}
        <Badge item={item} className={`tw:absolute tw:end-1 tw:top-1 ${full('tw:lg:static')}`} />
      </Link>
    </li>;
  };
  const list = 'tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-1 tw:p-0';

  return <div className="tw:flex tw:min-h-dvh tw:bg-page tw:text-ink">
    <a href={`#${id}-main`} className={`tw:sr-only tw:focus:not-sr-only tw:focus:fixed tw:focus:start-4 tw:focus:top-4 tw:focus:z-50 tw:focus:rounded-control tw:focus:bg-elevated tw:focus:px-4 tw:focus:py-3 tw:text-body tw:text-ink ${focus}`}>Skip to content</a>

    <aside className={`tw:sticky tw:top-0 tw:z-30 tw:hidden tw:h-dvh tw:w-26 tw:shrink-0 tw:flex-col tw:border-0 tw:border-e tw:border-solid tw:border-line tw:bg-page tw:p-2 tw:md:flex ${full('tw:lg:w-64 tw:lg:p-3')}`}>
      <div ref={switcherRoot} className="tw:relative tw:z-10 tw:mb-3"
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSwitcher(false); }}
        onKeyDown={event => { if (event.key === 'Escape' && switcher) { event.stopPropagation(); setSwitcher(false); switcherButton.current?.focus(); } }}>
        <button ref={switcherButton} type="button" aria-expanded={switcher} aria-controls={`${id}-places`} aria-label={`Change app. Now in ${here}`}
          onClick={() => setSwitcher(!switcher)}
          className={`tw:flex tw:min-h-14 tw:w-full tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-control tw:p-2 tw:hover:bg-sunken ${button} ${full('tw:lg:flex-row tw:lg:gap-3 tw:lg:border tw:lg:border-solid tw:lg:border-line tw:lg:text-start')}`}>
          {place && <place.icon className="tw:size-5 tw:shrink-0" aria-hidden="true" />}
          {!narrow && <span className="tw:hidden tw:min-w-0 tw:flex-1 tw:text-body tw:font-semibold tw:lg:block">{place?.label}</span>}
          <ChevronsUpDown className="tw:size-4 tw:shrink-0 tw:text-ink-secondary" aria-hidden="true" />
        </button>
        <nav id={`${id}-places`} aria-label="Change app" hidden={!switcher}
          className="tw:absolute tw:start-0 tw:top-full tw:mt-2 tw:w-72 tw:rounded-card tw:border tw:border-solid tw:border-line tw:bg-elevated tw:p-2 tw:shadow-popover tw:[&[hidden]]:hidden">
          <PlaceList places={places} placeId={placeId} Link={Link} onChoose={() => setSwitcher(false)} />
        </nav>
      </div>
      <nav ref={sideNav} aria-label={place?.label ?? 'Main'} className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:justify-between tw:gap-4 tw:overflow-y-auto">
        <div>{byHeading(items.filter(item => !item.low)).map(({ group, items: shown }, index) => <React.Fragment key={group ?? index}>
          {group && <h2 id={`${id}-side-${index}`} className={`tw:m-0 tw:px-1 tw:pt-4 tw:pb-1 tw:text-center tw:text-caption tw:font-semibold tw:text-ink-secondary ${full('tw:lg:px-3 tw:lg:text-start tw:lg:text-label')}`}>{group}</h2>}
          <ul aria-labelledby={group && `${id}-side-${index}`} className={list}>{shown.map(sideItem)}</ul>
        </React.Fragment>)}</div>
        <ul className={list}>{items.filter(item => item.low).map(sideItem)}</ul>
      </nav>
      <button type="button" onClick={toggleNarrow} aria-label={narrow ? 'Show full menu' : 'Make menu narrow'}
        className={`tw:mt-2 tw:hidden tw:min-h-11 tw:items-center tw:gap-3 tw:rounded-control tw:px-3 tw:text-label tw:text-ink-secondary tw:hover:bg-sunken tw:lg:flex ${narrow ? 'tw:justify-center' : ''} ${button}`}>
        {narrow ? <PanelLeftOpen className="tw:size-5 tw:rtl:rotate-180" aria-hidden="true" /> : <><PanelLeftClose className="tw:size-5 tw:rtl:rotate-180" aria-hidden="true" />Make menu narrow</>}
      </button>
    </aside>

    <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col">
      <header className="tw:sticky tw:top-0 tw:z-20 tw:flex tw:h-15 tw:items-center tw:gap-2 tw:border-0 tw:border-b tw:border-solid tw:border-line tw:bg-page tw:px-4 tw:md:h-16 tw:md:gap-3 tw:md:px-6 tw:lg:px-8">
        <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-label={`Change app. Now in ${here}`}
          className={`tw:flex tw:min-h-11 tw:min-w-0 tw:items-center tw:gap-1 tw:rounded-control tw:p-0 tw:text-reading tw:font-semibold tw:md:hidden ${button}`}>
          <span className="tw:truncate">{place?.label}{heading && <span className="tw:font-medium tw:text-ink-secondary"> · {heading}</span>}</span><ChevronsUpDown className="tw:size-4 tw:shrink-0 tw:text-ink-secondary" aria-hidden="true" />
        </button>
        <div className="tw:hidden tw:md:block">{logo}</div>
        <div className="tw:flex-1 tw:lg:hidden" />
        {/* The smallest phones have no room for it here, so it is in the Menu sheet. */}
        <button type="button" onClick={() => setFinding(true)} aria-haspopup="dialog" aria-label="Find a page" aria-keyshortcuts="Control+K Meta+K"
          className={`tw:hidden tw:h-11 tw:w-11 tw:shrink-0 tw:items-center tw:justify-center tw:gap-2 tw:rounded-control tw:p-0 tw:text-body tw:text-ink-secondary tw:hover:bg-sunken tw:min-[360px]:flex tw:lg:ms-4 tw:lg:w-60 tw:lg:justify-start tw:lg:border tw:lg:border-solid tw:lg:border-line tw:lg:px-3 ${button}`}>
          <Search className="tw:size-5 tw:shrink-0" aria-hidden="true" />
          <span className="tw:hidden tw:flex-1 tw:text-start tw:lg:block">Find a page</span>
          <kbd className="tw:hidden tw:font-sans tw:text-caption tw:text-ink-secondary tw:lg:block">{mac ? '⌘ K' : 'Ctrl K'}</kbd>
        </button>
        <div className="tw:hidden tw:flex-1 tw:lg:block" />
        {action && <div className="tw:hidden tw:md:block">{action}</div>}
        {tools && <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-2">{tools}</div>}
      </header>
      <main id={`${id}-main`} tabIndex={-1} className="tw:mx-auto tw:flex tw:w-full tw:max-w-[1200px] tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-6 tw:p-4 tw:outline-none tw:md:p-6 tw:lg:gap-8 tw:lg:p-8">{children}</main>
      {footer && <footer className="tw:border-0 tw:border-t tw:border-solid tw:border-line tw:px-4 tw:py-4 tw:md:px-6 tw:lg:px-8">{footer}</footer>}
      {showBar && <div className="tw:h-[calc(4.5rem+env(safe-area-inset-bottom))] tw:shrink-0 tw:md:hidden" aria-hidden="true" />}
    </div>

    {showBar && <nav aria-label="Main pages" className="tw:fixed tw:inset-x-0 tw:bottom-0 tw:z-30 tw:border-0 tw:border-t tw:border-solid tw:border-line tw:bg-page tw:pb-[env(safe-area-inset-bottom)] tw:md:hidden">
      <ul className="tw:m-0 tw:flex tw:h-18 tw:list-none tw:py-1 tw:px-0">
        {bar.map(item => {
          const current = item.id === activeId;
          return <li key={item.id} className="tw:min-w-12 tw:flex-auto">
            <Link href={item.href} aria-current={current ? 'page' : undefined}
              className={`tw:relative tw:flex tw:h-full tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-control tw:text-center tw:text-caption tw:no-underline ${focus} ${tone(current)}`}>
              <item.icon className="tw:size-5 tw:shrink-0" aria-hidden="true" /><span className="tw:max-w-full tw:truncate">{item.shortLabel ?? item.label}</span>
              <Badge item={item} className="tw:absolute tw:end-1 tw:top-1" />
            </Link>
          </li>;
        })}
        <li className="tw:min-w-12 tw:flex-auto">
          <button type="button" aria-haspopup="dialog" onClick={() => setSheet(true)}
            className={`tw:relative tw:flex tw:h-full tw:w-full tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:rounded-control tw:p-0 tw:text-caption ${button} ${tone(more.some(item => item.id === activeId))}`}>
            <Menu className="tw:size-5" aria-hidden="true" /><span>Menu</span>
            {more.some(item => item.badge !== undefined) && <span className="tw:absolute tw:end-3 tw:top-2 tw:size-2 tw:rounded-full tw:bg-brand"><span className="tw:sr-only">, has something new</span></span>}
          </button>
        </li>
      </ul>
    </nav>}

    {sheet && <div className="tw:fixed tw:inset-0 tw:z-50 tw:flex tw:items-end tw:bg-black/50 tw:md:hidden" onClick={event => { if (event.target === event.currentTarget) setSheet(false); }}>
      <div ref={sheetRef} role="dialog" aria-modal="true" aria-labelledby={`${id}-sheet`} tabIndex={-1}
        className="tw:max-h-[85dvh] tw:w-full tw:overflow-y-auto tw:rounded-t-2xl tw:bg-elevated tw:px-4 tw:pt-3 tw:pb-[calc(1rem+env(safe-area-inset-bottom))] tw:outline-none tw:transition-transform tw:duration-200 tw:starting:translate-y-full tw:motion-reduce:transition-none">
        <div className="tw:flex tw:items-center tw:justify-between">
          <h2 id={`${id}-sheet`} className="tw:m-0 tw:text-section tw:font-semibold">Menu</h2>
          <button type="button" aria-label="Close menu" onClick={() => setSheet(false)} className={`tw:grid tw:size-11 tw:place-items-center tw:rounded-full tw:p-0 tw:hover:bg-sunken ${button}`}><X className="tw:size-5" aria-hidden="true" /></button>
        </div>
        <button type="button" onClick={() => { setSheet(false); setFinding(true); }}
          className={`tw:mt-1 tw:flex tw:min-h-12 tw:w-full tw:items-center tw:gap-3 tw:rounded-control tw:px-3 tw:text-start tw:text-body tw:font-medium tw:hover:bg-sunken tw:min-[360px]:hidden ${button}`}>
          <Search className="tw:size-5 tw:shrink-0" aria-hidden="true" />Find a page
        </button>
        {sheetItems.length > 0 && <nav aria-label={`More in ${place?.label ?? 'this app'}`}>{byHeading(sheetItems).map(({ group, items: shown }, index) => <React.Fragment key={group ?? index}>
          {group && <h3 id={`${id}-more-${index}`} className="tw:m-0 tw:px-3 tw:pt-3 tw:pb-1 tw:text-label tw:font-semibold tw:text-ink-secondary">{group}</h3>}
          <ul aria-labelledby={group && `${id}-more-${index}`} className={`${list} ${group ? '' : 'tw:mt-1'}`}>
          {shown.map(item => { const current = item.id === activeId; return <li key={item.id}>
            <Link href={item.href} aria-current={current ? 'page' : undefined} onClick={() => setSheet(false)}
              className={`tw:flex tw:min-h-12 tw:items-center tw:gap-3 tw:rounded-control tw:px-3 tw:text-body tw:no-underline ${focus} ${tone(current)}`}>
              <item.icon className="tw:size-5 tw:shrink-0" aria-hidden="true" /><span className="tw:flex-1">{item.label}</span><Badge item={item} />
            </Link></li>; })}
          </ul></React.Fragment>)}</nav>}
        <nav aria-labelledby={`${id}-go`} className="tw:mt-3 tw:border-0 tw:border-t tw:border-solid tw:border-line tw:pt-3">
          <h3 id={`${id}-go`} className="tw:m-0 tw:mb-1 tw:px-2 tw:text-label tw:font-semibold tw:text-ink-secondary">Go to</h3>
          <PlaceList places={places} placeId={placeId} Link={Link} onChoose={() => setSheet(false)} />
        </nav>
      </div>
    </div>}
    <FindPage open={finding} onOpenChange={setFinding} groups={find} placeId={placeId} Link={Link} />
  </div>;
}
