'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { SessionNotice, SessionNoticePage } from './session-notice';

/** The server's answer: the admin pages this person can open in Ads, Billing and Account. Each page's own routes still check. */
export interface AdminAccess {
  staff: boolean;
  open: string[];
  /** What each other page needs, for example "Platform Admin or Ads Finance". */
  needs: Record<string, string>;
  /** People who can give it. Empty when none has a name. */
  givers: string[];
}
export interface AdminAccessState { state: 'loading' | 'ready' | 'failed'; access: AdminAccess; refresh: () => void }
type Request = (url: string, init?: RequestInit) => Promise<Response>;

const NOTHING: AdminAccess = { staff: false, open: [], needs: {}, givers: [] };
const Access = createContext<AdminAccessState>({ state: 'loading', access: NOTHING, refresh: () => {} });
/** Outside the provider, and until the server answers, nothing is open. */
export const useAdminAccess = () => useContext(Access);

const texts = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

/** Asks the server once for the menu, the pages and Find a page. Asks again when the window gets focus. */
export function AdminAccessProvider({ request, children }: { request: Request; children: ReactNode }) {
  const [value, setValue] = useState<Omit<AdminAccessState, 'refresh'>>({ state: 'loading', access: NOTHING });
  const ask = useRef(request); ask.current = request;
  const running = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    running.current?.abort();
    const current = running.current = new AbortController();
    try {
      const response = await ask.current('/api/v1/auth/platform-access/me', { cache: 'no-store', signal: current.signal });
      const data = response.ok ? (await response.json())?.data : null;
      if (current.signal.aborted) return;
      if (typeof data?.staff !== 'boolean' || !texts(data.open) || !texts(data.givers) || !data.needs || typeof data.needs !== 'object') throw new Error('unknown');
      setValue({ state: 'ready', access: data });
    } catch {
      // A failed second check keeps the last answer, so a short connection problem never closes an open page.
      if (!current.signal.aborted) setValue(old => old.state === 'ready' ? old : { state: 'failed', access: NOTHING });
    }
  }, []);
  const refresh = useCallback(() => { void load(); }, [load]);
  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => { running.current?.abort(); window.removeEventListener('focus', refresh); };
  }, [refresh]);
  return <Access.Provider value={{ ...value, refresh }}>{children}</Access.Provider>;
}

/** "You need Approve withdrawals. Ada or Ben can give it to you." */
export function missingAccess({ needs, givers }: AdminAccess, page: string): string {
  const who = givers.length > 1 ? `${givers.slice(0, -1).join(', ')} or ${givers[givers.length - 1]}` : givers[0] ?? 'An admin with Manage admin access';
  return `You need ${needs[page] ?? 'more access'}. ${who} can give it to you.`;
}

/** Shows an admin page, or the one shared message that says what is missing and who can give it. */
export function AdminGate({ page, full = false, logo, back, retry, instead = refusal => refusal, children }: {
  /** The page's id in the server's list. With several, one is enough. Without one, any staff member may pass. */
  page?: string | string[];
  /** Centres the message when there is no menu around it. */
  full?: boolean;
  logo?: ReactNode;
  /** The button on a refused page. */
  back: ReactNode;
  /** The button when the check failed. */
  retry: (again: () => void) => ReactNode;
  /** Can replace the refusal, for a page that is partly open to other admins. */
  instead?: (refusal: ReactNode) => ReactNode;
  children: ReactNode;
}) {
  const { state, access, refresh } = useAdminAccess();
  const show = (content: ReactNode) => full ? <SessionNoticePage>{content}</SessionNoticePage> : content;
  if (state === 'loading') return show(<p role="status" className="tw:m-0 tw:p-6 tw:text-center tw:text-body tw:text-ink-secondary">Checking your access…</p>);
  if (state === 'failed') return show(<SessionNotice logo={logo} title="We could not check your access" text="Check your connection and try again." action={retry(refresh)} />);
  const pages = page === undefined ? [] : Array.isArray(page) ? page : [page];
  if (access.staff && (!pages.length || pages.some(id => access.open.includes(id)))) return <>{children}</>;
  return <>{instead(show(access.staff
    ? <SessionNotice logo={logo} title="You cannot open this page" text={missingAccess(access, pages[0] ?? '')} action={back} />
    : <SessionNotice logo={logo} title="Staff only" text="This page is for CrimFig staff." action={back} />))}</>;
}
