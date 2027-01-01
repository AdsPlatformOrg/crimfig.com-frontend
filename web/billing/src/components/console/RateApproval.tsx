'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { approveRate, type Authenticator, cancelRate, confirmApproval, loadAuthenticator, type RateProposal } from '../../lib/withdrawal-pauses';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { AuthenticatorNote } from './SetRateForm';
import css from './AdminPages.module.css';

const naira = (rate: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(rate);

/** A rate another Platform Admin entered. Nothing uses it until someone else approves it here. */
export function RateApproval({ proposal, onDone }: { proposal: RateProposal; onDone: (done: string) => Promise<void> }) {
  const id = useId(), [open, setOpen] = useState(false), [access, setAccess] = useState<Authenticator | null>(null), [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false), [confirmed, setConfirmed] = useState(false), request = useRef<string | null>(null), flight = useRef(false);
  useEffect(() => { if (open) loadAuthenticator().then(setAccess, () => setError('Your authenticator could not be checked. Close this and try again.')); }, [open]);
  const run = async (work: () => Promise<string>) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null);
    try { await onDone(await work()); } catch (problem) { setError(problem instanceof Error ? problem.message : 'This could not be confirmed. Try again.'); }
    finally { setCode(''); flight.current = false; setBusy(false); }
  };
  const approve = (event: React.FormEvent) => {
    event.preventDefault();
    if (!confirmed && code.length !== 6) return;
    void run(async () => {
      // The same request is sent again after a lost answer. A refused answer ends it.
      const requestId = request.current ??= crypto.randomUUID();
      if (!confirmed) { await confirmApproval(requestId, proposal, code); setConfirmed(true); }
      try {
        const saved = await approveRate(requestId, proposal);
        return `Approved. The new rate is in use. Payments: ${naira(saved.buyRate)}. Withdrawals: ${naira(saved.sellRate)}.`;
      } catch (problem) {
        const status = (problem as { status?: number }).status;
        if (status && status < 500) { setConfirmed(false); request.current = null; }
        throw problem;
      }
    });
  };
  const change = proposal.lastRate === null ? null : (proposal.rate - proposal.lastRate) / proposal.lastRate * 100;
  return <div role="group" aria-label="Rate waiting for approval" className={css.stack}>
    <p className={css.text}><strong>A rate is waiting for approval</strong></p>
    <p className={css.text}>Market rate for $1: <strong>{naira(proposal.rate)}</strong>.{change !== null && <> Last good rate: {naira(proposal.lastRate!)} ({Math.abs(change) < 0.05 ? 'no change' : `${change > 0 ? 'up' : 'down'} ${Math.abs(change).toFixed(1)}%`}).</>}</p>
    <p className={css.text}>Payments: {naira(proposal.buyRate)}. Withdrawals: {naira(proposal.sellRate)}.</p>
    <p className={css.quiet}>Entered by {proposal.own ? 'you' : proposal.enteredBy} <DateTime value={proposal.enteredAt} time />. Ends <DateTime value={proposal.expiresAt} time />.{proposal.officialRate !== null && ` Official rate: ${naira(proposal.officialRate)}.`}</p>
    {proposal.largeChange && <Alert variant="warning"><AlertDescription>This is far from the last rate or the official rate. Check every digit.</AlertDescription></Alert>}
    {!proposal.canApprove && <p className={css.text}>Another Platform Admin must approve it.</p>}
    {error && <Alert variant="destructive" id={`${id}-error`}><AlertDescription>{error}</AlertDescription></Alert>}
    {open ? <form className={`${css.stack} ${css.narrow}`} aria-label="Approve this rate" onSubmit={approve}>
      <AuthenticatorNote access={access} />
      {access?.authenticator === 'ready' && !confirmed && <><label htmlFor={`${id}-code`}>Code from your authenticator app</label>
        <CodeInput id={`${id}-code`} required value={code} disabled={busy} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={setCode} /></>}
      <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={() => { setOpen(false); setError(null); setCode(''); }}>Close</Button>
        <Button type="submit" loading={busy} disabled={busy || access?.authenticator !== 'ready' || (!confirmed && code.length !== 6)}>{confirmed ? 'Try again' : 'Approve and use'}</Button></div>
    </form> : <div className={css.row}>{proposal.canApprove && <Button type="button" disabled={busy} onClick={() => setOpen(true)}>Approve</Button>}
      <Button type="button" variant="outline" loading={busy} disabled={busy} onClick={() => void run(async () => { await cancelRate(proposal.id); return 'The waiting rate was cancelled.'; })}>{proposal.own ? 'Cancel this rate' : 'Refuse'}</Button></div>}
  </div>;
}
