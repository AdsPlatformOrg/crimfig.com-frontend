'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { SessionSnapshot } from '@crimfig/session';
import { consentSession as sessionClient } from '../lib/consent';
import { safeExplicitLoginReturnUrl } from '../lib/login-return';
import { returnAddress } from '../../../../shared/ui/origins';
/** Only a page sign-in may return to is passed on, so a one-time link never leaves its token in this address. */
function loginUrl() {
  const url = new URL('/login', window.location.origin);
  const back = safeExplicitLoginReturnUrl(returnAddress(window.location.href));
  if (back) url.searchParams.set('return_to', back);
  return url.href;
}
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

export function SessionGate({ children }: { children: ReactNode }) {
  const { status, signOut, renewal, identityVersion } = useSessionSnapshot();
  const hasAuthenticated = useRef(false);
  const retainedContent = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  if (status === 'authenticated' && !signOut) hasAuthenticated.current = true;
  if (status === 'anonymous' || signOut) hasAuthenticated.current = false;
  const retry = useCallback(() => { void sessionClient().bootstrap().catch(() => {}); }, []);
  useEffect(() => { if (sessionClient().getSnapshot().status === 'idle') retry(); }, [retry]);
  const authorized = status === 'authenticated' && !signOut;
  const connectionLost = status === 'temporary-error' && !signOut;
  const retainDraft = hasAuthenticated.current && !signOut && status !== 'anonymous';
  useEffect(() => {
    if (signOut === 'complete' || signOut === 'remote') {
      window.location.replace(new URL('/login', window.location.origin).href);
      return;
    }
    if (status === 'anonymous' && !signOut) {
      // The sign-in page never sends people on by itself, so this cannot loop.
      window.location.replace(loginUrl());
    }
  }, [status, signOut]);
  useEffect(() => {
    if (!retainDraft) lastFocused.current = null;
    if (authorized && lastFocused.current?.isConnected && retainedContent.current?.contains(lastFocused.current)) {
      lastFocused.current.focus({ preventScroll: true });
    }
  }, [authorized, retainDraft, identityVersion]);
  return <>
    {/* Never unmount a live form during renewal. Locked content is hidden and unfocusable. */}
    {(authorized || retainDraft) && <div key={identityVersion ?? 0} ref={retainedContent} hidden={!authorized} onFocusCapture={(event) => { lastFocused.current = event.target as HTMLElement; }}>{children}</div>}
    {authorized && renewal === 'connection-error' && <div role="status" style={{ position: 'fixed', bottom: 16, left: 16, right: 16, zIndex: 60, padding: 12, border: '1px solid var(--border-subtle)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>
      Connection interrupted. Your current session is still valid. <Button type="button" variant="outline" onClick={retry}>Retry connection</Button>
    </div>}
    {!authorized && !connectionLost && signOut !== 'failed' && <WorkspaceSkeleton />}
    {connectionLost && <SessionNoticePage>
      <SessionNotice
        logo={<CrimFigLogo variant="brand" />}
        title="We could not connect"
        text={`Check your connection and try again.${retainDraft ? ' Anything you typed is still here.' : ''}`}
        action={<Button type="button" onClick={retry}>Try again</Button>}
      />
    </SessionNoticePage>}
    {signOut === 'failed' && <SessionNoticePage>
      <SessionNotice
        logo={<CrimFigLogo variant="brand" />}
        title="We could not confirm you signed out"
        text="You are signed out on this page, but your account may still be open on this device. Sign in again, then sign out."
        action={<Button asChild><a href="/login">Go to sign in</a></Button>}
      />
    </SessionNoticePage>}
  </>;
}
