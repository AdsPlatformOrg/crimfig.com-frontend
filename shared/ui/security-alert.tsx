'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import styles from './security-alert.module.css';

const REFRESH_MS = 60_000;
export interface SecurityWatch {
  /** `none` is someone without access, who sees nothing. `unknown` is never shown as "all clear". */
  state: 'loading' | 'none' | 'unknown' | 'ready';
  headline: string | null; newCount: number; refresh: () => void;
}
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** The two most serious open problems. The Security page lists them all. */
export function securityHeadline(data: any): string | null {
  const lift = [...data.stops.map((s: any) => s.lift), ...data.problems.map((p: any) => p.close)].find((l: any) => l && !l.people.some((p: any) => p.you));
  const said = [
    data.stops.length > 0 && 'Withdrawals are stopped.',
    lift && `${lift.people[0]?.name ?? 'An administrator'} asked ${data.stops.some((s: any) => s.lift === lift) ? 'to allow them again' : 'to close a problem'}.`,
    !data.stops.length && data.problems.length > 0 && 'A security problem is open.',
    data.unconfirmedPayouts > 0 && 'A withdrawal result is not confirmed.',
    data.lowBalanceSince && 'The Paystack balance is too low to send a withdrawal.',
  ].filter(Boolean);
  return said.length ? said.slice(0, 2).join(' ') : null;
}
/** Checks every minute while the page is open, and again when the window gets focus or something changed. */
export function useSecurityWatch(fetcher: Fetcher, path: string, enabled: boolean): SecurityWatch {
  const [value, setValue] = useState<Omit<SecurityWatch, 'refresh'>>({ state: 'loading', headline: null, newCount: 0 });
  const ask = useRef(fetcher); ask.current = fetcher;
  const refresh = useCallback(() => { window.dispatchEvent(new window.Event('crimfig:security-changed')); }, []);
  useEffect(() => {
    if (!enabled) { setValue({ state: 'none', headline: null, newCount: 0 }); return; }
    let request: AbortController | undefined;
    const load = async () => {
      request?.abort(); const current = request = new AbortController();
      try {
        const response = await ask.current(path, { cache: 'no-store', signal: current.signal });
        const body = response.ok ? await response.json() : null; if (current.signal.aborted) return;
        if (response.status === 401 || response.status === 403) { setValue({ state: 'none', headline: null, newCount: 0 }); return; }
        const data = body?.data;
        if (data?.available !== true || !Array.isArray(data.stops) || !Array.isArray(data.problems) || !Number.isSafeInteger(data.newCount)) throw new Error('unknown');
        setValue({ state: 'ready', headline: securityHeadline(data), newCount: data.newCount });
      } catch { if (!current.signal.aborted) setValue(old => ({ ...old, state: 'unknown', headline: null })); }
    };
    const again = () => { void load(); };
    again();
    const timer = window.setInterval(again, REFRESH_MS);
    window.addEventListener('focus', again); window.addEventListener('crimfig:security-changed', again);
    return () => { request?.abort(); window.clearInterval(timer); window.removeEventListener('focus', again); window.removeEventListener('crimfig:security-changed', again); };
  }, [enabled, path]);
  // The count stays visible from another browser tab.
  useEffect(() => {
    const clean = (title: string) => title.replace(/^\(\d+\+?\) /, ''), count = value.newCount > 99 ? '99+' : String(value.newCount);
    const apply = () => { const next = `${value.newCount ? `(${count}) ` : ''}${clean(document.title)}`; if (document.title !== next) document.title = next; };
    apply();
    const observer = new window.MutationObserver(apply); observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); document.title = clean(document.title); };
  }, [value.newCount]);
  return { ...value, refresh };
}
/** Stays until the problem ends. It cannot be dismissed. */
export function SecurityAlertBar({ watch, href, here = false }: { watch: SecurityWatch; href: string; here?: boolean }) {
  if (watch.state === 'unknown') return <div role="status" className={`${styles.bar} ${styles.unknown}`}>
    <p className={styles.text}>Security status could not be loaded. Withdrawals may be stopped.</p>
    <button type="button" className={styles.link} onClick={watch.refresh}>Try again</button>
  </div>;
  if (watch.state !== 'ready' || !watch.headline) return null;
  return <div role="alert" className={styles.bar}><p className={styles.text}>{watch.headline}</p>{!here && <a className={styles.link} href={href}>Open Security</a>}</div>;
}
/** The count beside "Security" in a menu. */
export const securityBadge = (count: number) => count > 0 ? { badge: count > 99 ? '99+' : count, badgeLabel: `${count} new ${count === 1 ? 'notification' : 'notifications'}` } : {};
