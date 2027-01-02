'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { sessionFetch } from '@/lib/session';
import { Button, Field } from '../ui';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { ecosystemOrigin } from '../../../../../shared/ui/origins';

const endpoint = '/api/v1/auth/platform-access/action-confirmations';

export interface MoneyAction {
  kind: 'switch_on' | 'reward_change_ask' | 'reward_change_approve' | 'reward_refills';
  title: string;
  rows: [label: string, value: string][];
  /** Exactly what the server compares with the confirmation. */
  details: Record<string, unknown>;
  requestId: string;
}

export class ActionError extends Error {
  constructor(message: string, readonly code?: string, readonly status?: number) { super(message); }
}

/** Sends a change and throws an ActionError. Without a status the result is unknown. */
export async function postAction(url: string, body: unknown, fallback: string) {
  let res: Response, reply: any;
  try {
    res = await sessionFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    reply = await res.json();
  } catch { throw new ActionError(fallback); }
  if (res.ok && reply?.status === 'success') return reply.data;
  throw new ActionError(typeof reply?.message === 'string' ? reply.message : fallback, reply?.code, res.status);
}

type Access = { authenticator: 'ready' | 'waiting' | 'missing' | 'not_allowed'; readyFrom: string | null };

/** Shows exactly what will happen and asks for one authenticator code. The code is good for this action only. */
export function MoneyActionConfirm({ action, run, onCancel, children }: {
  action: MoneyAction;
  run: () => Promise<void>;
  /** `stale` means this request was already used, so the next try needs a new one. */
  onCancel: (stale: boolean) => void;
  /** Shown under the details, for example the old and new numbers. */
  children?: React.ReactNode;
}) {
  const [access, setAccess] = useState<Access>(), [loadError, setLoadError] = useState(false);
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [confirmed, setConfirmed] = useState(false), [stale, setStale] = useState(false);
  const [problem, setProblem] = useState<{ variant: 'destructive' | 'warning'; title: string }>();
  const problemId = useId(), flight = useRef(false), alive = useRef(true), heading = useRef<HTMLHeadingElement>(null);

  const check = useCallback(async () => {
    setLoadError(false);
    try {
      const res = await sessionFetch(`${endpoint}/status`, { cache: 'no-store' }), body = await res.json();
      if (!res.ok || !body?.data?.authenticator) throw Error();
      if (alive.current) setAccess(body.data);
    } catch { if (alive.current) setLoadError(true); }
  }, []);
  useEffect(() => { alive.current = true; heading.current?.focus(); void check(); return () => { alive.current = false; }; }, [check]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (flight.current || stale || (!confirmed && !/^\d{6}$/.test(code))) return;
    flight.current = true; setBusy(true); setProblem(undefined);
    let alreadyUsed = false;
    try {
      if (!confirmed) {
        try {
          await postAction(endpoint, { requestId: action.requestId, kind: action.kind, details: action.details, code }, 'The code could not be checked. Try again with a new code.');
        } catch (error) {
          // An earlier try may have worked although its answer was lost. Sending the same request again is safe.
          if (!(error instanceof ActionError) || error.status !== 409) throw error;
          alreadyUsed = true;
        }
        if (alive.current) { setConfirmed(true); setCode(''); }
      }
      await run();
    } catch (error) {
      if (!alive.current) return;
      const failure = error instanceof ActionError ? error : new ActionError('The result could not be confirmed.');
      setCode('');
      if (alreadyUsed && failure.status) {
        setStale(true);
        setProblem({ variant: 'warning', title: 'An earlier try already went through. Close this and check the recent changes before you start again.' });
      } else {
        if (failure.code === 'CONFIRMATION_REQUIRED') setConfirmed(false);
        setProblem({ variant: failure.status ? 'destructive' : 'warning', title: failure.message });
      }
    } finally { flight.current = false; if (alive.current) setBusy(false); }
  }

  return (
    <section aria-label={action.title} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16, padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
      <h3 ref={heading} tabIndex={-1} style={{ margin: 0, fontSize: '1rem', outline: 'none' }}>{action.title}</h3>
      <dl style={{ margin: 0, display: 'grid', gap: 8, fontSize: '0.875rem' }}>
        {action.rows.map(([label, value]) => (
          <div key={label} style={{ display: 'flex', flexWrap: 'wrap', columnGap: 12 }}>
            <dt style={{ minWidth: 120, color: 'var(--text-secondary)' }}>{label}</dt>
            <dd style={{ margin: 0, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 600 }}>{value}</dd>
          </div>
        ))}
      </dl>
      {children}
      {!access && !loadError && <p role="status">Checking your authenticator…</p>}
      {loadError && <ActionFeedback variant="destructive" title="Your authenticator could not be checked."
        action={<Button variant="outline" onClick={() => void check()}>Try again</Button>} />}
      {access?.authenticator === 'missing' && <ActionFeedback variant="warning" title="Set up an authenticator app first">
        This action needs a code from an authenticator app. A new app can confirm money actions 48 hours after setup.{' '}
        <a href={`${ecosystemOrigin('auth', process.env.NEXT_PUBLIC_AUTH_WEB_URL)}/security`}>Open security settings</a>
      </ActionFeedback>}
      {access?.authenticator === 'waiting' && <ActionFeedback variant="warning" title="Your authenticator app is still new">
        It can confirm money actions from {access.readyFrom && <DateTime value={access.readyFrom} time />}.
      </ActionFeedback>}
      {access?.authenticator === 'not_allowed' && <ActionFeedback variant="destructive" title="Your account cannot confirm this action">
        Only a Platform Admin with an authenticator app can confirm it.
      </ActionFeedback>}
      {problem && <div id={problemId}><ActionFeedback variant={problem.variant} title={problem.title} /></div>}
      <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
        {access?.authenticator === 'ready' && !confirmed && !stale && (
          <Field label="6-digit code from your authenticator app" hint="Backup codes do not work here.">
            <CodeInput value={code} disabled={busy} aria-invalid={problem ? true : undefined} aria-describedby={problem ? problemId : undefined} onChange={setCode} />
          </Field>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {access?.authenticator === 'ready' && !stale && (
            <Button type="submit" disabled={busy || (!confirmed && code.length !== 6)}>{busy ? 'Working…' : confirmed ? 'Try again' : 'Confirm'}</Button>
          )}
          <Button type="button" variant="outline" disabled={busy} onClick={() => onCancel(stale)}>{stale ? 'Close' : 'Cancel'}</Button>
        </div>
      </form>
    </section>
  );
}
