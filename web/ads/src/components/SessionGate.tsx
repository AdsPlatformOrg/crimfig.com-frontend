'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { SessionSnapshot } from '@crimfig/session';
import { dashboardSession as sessionClient, loginUrl } from '../lib/session';
import { Button } from './ui/button';
import { CrimFigLogo } from './CrimFigLogo';
import { SessionNotice, SessionNoticePage } from '../../../../shared/ui/session-notice';

const initialSnapshot: SessionSnapshot = Object.freeze({ status: 'idle', expiresAt: null, signOut: null });
const getServerSnapshot = () => initialSnapshot;
const getSnapshot = () => typeof window === 'undefined' ? initialSnapshot : sessionClient().getSnapshot();
const subscribe = (listener: () => void) => sessionClient().subscribe(listener);

export function useSessionSnapshot() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
export function useSessionStatus() { return useSessionSnapshot().status; }
export function SignOutButton() {
  return <Button type="button" variant="outline" size="sm" onClick={() => { void sessionClient().logout().catch(() => {}); }}>Sign out</Button>;
}

function WorkspaceSkeleton() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setSlow(true), 200); return () => window.clearTimeout(id); }, []);
  return <div aria-busy="true" aria-label="Loading workspace" style={{ minHeight: '100dvh', background: 'var(--bg-page)', color: 'var(--text-secondary)' }}>
    <div aria-hidden="true" style={{ height: 72, borderBottom: '1px solid var(--border-subtle)', padding: '20px 24px' }}>
      <div style={{ height: 28, width: 144, maxWidth: '60%', borderRadius: 6, background: 'var(--bg-surface)' }} />
    </div>
    <div aria-hidden="true" style={{ maxWidth: 1000, margin: '32px auto', padding: 24, display: 'grid', gap: 20 }}>
      {[60, 100, 100].map((width, index) => <div key={index} style={{ height: index ? 112 : 28, width: `${width}%`, borderRadius: 10, background: 'var(--bg-surface)' }} />)}
    </div>
    <p role="status" style={{ textAlign: 'center', minHeight: 24 }}>{slow ? 'Loading workspace…' : ''}</p>
  </div>;
}

export function SessionGate({ children, loadingShell, recoveryShell }: {
  children: ReactNode;
  loadingShell?: ReactNode;
  /** Gets the card without a logo, for inside the menu, and with one, for a page of its own. */
  recoveryShell?: (content: ReactNode, plain: ReactNode) => ReactNode;
}) {
  const { status, signOut, renewal, identityVersion } = useSessionSnapshot();
  const [automaticRetryUsed, setAutomaticRetryUsed] = useState(false);
  const hasAuthenticated = useRef(false);
  const retainedContent = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  if (status === 'authenticated' && !signOut) hasAuthenticated.current = true;
  if (status === 'anonymous' || signOut) hasAuthenticated.current = false;
  const retry = useCallback(() => { void sessionClient().bootstrap().catch(() => {}); }, []);
  useEffect(() => { if (sessionClient().getSnapshot().status === 'idle') retry(); }, [retry]);
  const connectionError = status === 'temporary-error' || renewal === 'connection-error';
  useEffect(() => {
    if (signOut || status === 'anonymous' || (status === 'authenticated' && !renewal)) {
      setAutomaticRetryUsed(false);
    } else if (connectionError && !automaticRetryUsed) {
      const timer = window.setTimeout(() => {
        setAutomaticRetryUsed(true);
        retry();
      }, 1000);
      return () => window.clearTimeout(timer);
    }
  }, [automaticRetryUsed, connectionError, renewal, retry, signOut, status]);
  useEffect(() => {
    if (signOut === 'complete' || signOut === 'remote') {
      const target = new URL(loginUrl());
      target.search = '';
      window.location.replace(target.href);
      return;
    }
    if (status === 'anonymous' && !signOut) {
      window.location.replace(loginUrl());
    }
  }, [status, signOut]);
  const authorized = status === 'authenticated' && !signOut;
  const showRecovery = status === 'temporary-error' && automaticRetryUsed;
  const retainDraft = hasAuthenticated.current && !signOut && status !== 'anonymous';
  useEffect(() => {
    if (!retainDraft) lastFocused.current = null;
    if (authorized && lastFocused.current?.isConnected && retainedContent.current?.contains(lastFocused.current)) {
      lastFocused.current.focus({ preventScroll: true });
    }
  }, [authorized, retainDraft, identityVersion]);
  const recovery = (logo?: ReactNode) => (
    <SessionNotice
      logo={logo}
      title="We could not connect"
      text="Check your connection and try again."
      action={<Button type="button" onClick={retry}>Try again</Button>}
    />
  );
  const recoveryWithLogo = recovery(<CrimFigLogo variant="brand" />);
  return <>
    {/* Never unmount a live form during renewal. Locked content is hidden and unfocusable. */}
    {(authorized || retainDraft) && <div key={identityVersion ?? 0} ref={retainedContent} hidden={!authorized} onFocusCapture={(event) => { lastFocused.current = event.target as HTMLElement; }}>{children}</div>}
    {!authorized && !showRecovery && (!signOut || signOut !== 'failed') && (loadingShell ?? <WorkspaceSkeleton />)}
    {showRecovery && !signOut && (recoveryShell
      ? recoveryShell(recovery(), recoveryWithLogo)
      : <SessionNoticePage>{recoveryWithLogo}</SessionNoticePage>)}
    {signOut === 'failed' && <SessionNoticePage>
      <SessionNotice
        logo={<CrimFigLogo variant="brand" />}
        title="We could not confirm you signed out"
        text="You are signed out on this page, but your account may still be open on this device. Sign in again, then sign out."
        action={<Button asChild><a href={(() => { const target = new URL(loginUrl()); target.search = ''; return target.href; })()}>Go to sign in</a></Button>}
      />
    </SessionNoticePage>}
  </>;
}
