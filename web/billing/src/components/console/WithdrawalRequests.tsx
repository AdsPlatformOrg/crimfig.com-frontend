'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { cancelComputer, type ComputerOverview, loadComputers, requestComputer } from '../../lib/approval-computers';
import { createReviewerDevice, replaceReviewerDevice, reviewerDevice, type ReviewerDevice } from '../../lib/reviewer-device';
import { type ApprovalComputers, APPROVAL_LIMIT, approveWithdrawals, canSelect, type LeftOut, loadApprovalComputers, loadWaitingWithdrawals, refuseWithdrawal, staffReason, startApproval, type StartedApproval, type WaitingWithdrawal, type WithdrawalQueue } from '../../lib/withdrawal-requests';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { ApprovalComputer } from './ApprovalComputer';
import { ComputerApprovals } from './ComputerApprovals';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Textarea } from '../ui/textarea';

const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const ngn = (kobo: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100);
const total = (items: WaitingWithdrawal[]) => usd(items.reduce((sum, item) => sum + item.amountUsdCents, 0));
const many = (n: number) => `${n} withdrawal${n === 1 ? '' : 's'}`;
const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const;

/** Administrators approve or refuse every withdrawal here. One authenticator code can approve several. */
export function WithdrawalRequests({ onCount }: { onCount?: (count: number) => void } = {}) {
  const [device, setDevice] = useState<ReviewerDevice | null>(null), [queue, setQueue] = useState<WithdrawalQueue | null>(null);
  const [computers, setComputers] = useState<ApprovalComputers | null>(null), [overview, setOverview] = useState<ComputerOverview | null>(null), [checked, setChecked] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]), [started, setStarted] = useState<StartedApproval | null>(null), [code, setCode] = useState('');
  const [refusing, setRefusing] = useState<string | null>(null), [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [skipped, setSkipped] = useState<(LeftOut & { name: string })[]>([]), [busy, setBusy] = useState(false);
  const flight = useRef(false), mounted = useRef(false);
  const count = queue?.total; useEffect(() => { if (count !== undefined) onCount?.(count); }, [count, onCount]);

  const loadOverview = useCallback(async () => { const next = await loadComputers().catch(() => null); if (mounted.current) setOverview(next); }, []);
  const load = useCallback(async () => {
    // The list is closed to someone who cannot approve yet. They still need to see how to set up this computer.
    const [status] = await Promise.all([loadApprovalComputers().catch(() => null), loadOverview()]); if (!mounted.current) return;
    setComputers(status); if (status && !status.canReview) { setQueue(null); setChosen([]); return; }
    const next = await loadWaitingWithdrawals(); if (!mounted.current) return;
    setQueue(next); setChosen(all => all.filter(reference => next.items.some(item => item.reference === reference && canSelect(item))));
  }, [loadOverview]);
  const run = useCallback(async (work: () => Promise<void>) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null);
    try { await work(); } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh the list to check.'); }
    finally { flight.current = false; if (mounted.current) { setBusy(false); setCode(''); } }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void run(async () => {
      // A private window can block saved keys. The list must still load.
      let blocked: unknown;
      try { const found = await reviewerDevice(); if (mounted.current) setDevice(found); } catch (reason) { blocked = reason; }
      if (mounted.current) setChecked(true);
      await load();
      if (blocked) throw blocked;
    });
    return () => { mounted.current = false; };
  }, [load, run]);

  const named = (items: LeftOut[]) => items.map(item => { const shown = queue?.items.find(i => i.reference === item.reference); return { ...item, name: shown ? `${usd(shown.amountUsdCents)} for ${shown.details?.ownerEmail ?? 'this request'}` : item.reference }; });
  const clear = () => { setDone(null); setSkipped([]); setStarted(null); setRefusing(null); setReason(''); };
  const toggle = (reference: string) => { clear(); setError(null); setChosen(all => all.includes(reference) ? all.filter(r => r !== reference) : [...all, reference]); };
  const canApprove = !!device && (!computers || computers.keyIds.includes(device.keyId));
  const picked = queue?.items.filter(item => chosen.includes(item.reference)) ?? [];
  const refresh = () => run(async () => { clear(); await load(); });
  const begin = () => run(async () => {
    clear(); const next = await startApproval(picked); if (!mounted.current) return;
    setSkipped(named(next.leftOut)); if (next.items.length) setStarted(next); else await load();
  });
  const approve = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (!started || !device) return;
      const result = await approveWithdrawals(started, code, device), approved = started.items.filter(item => result.approved.includes(item.reference));
      if (!mounted.current) return;
      const left = named(result.leftOut); clear(); setSkipped(left); setChosen([]);
      setDone(approved.length ? `Approved ${many(approved.length)}, ${total(approved)} in total. ${approved.some(item => item.reviews + 1 < item.reviewersRequired) ? 'Those that need a second admin wait for them.' : 'They will be sent soon.'}` : null);
      await load();
    });
  };
  const refuse = (item: WaitingWithdrawal) => (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => { await refuseWithdrawal(item.reference, reason); if (!mounted.current) return; clear(); setDone(`Refused ${usd(item.amountUsdCents)}. The money is back in the owner’s wallet.`); await load(); });
  };

  const askFor = (make: () => Promise<ReviewerDevice>) => run(async () => {
    setDone(null); if (!overview) return;
    const made = await make(); if (mounted.current) setDevice(made);
    try { await requestComputer(made, overview.actorId); } finally { await loadOverview(); }
  });

  return <><Card style={{ marginBottom: 24 }}>
    <CardHeader><div style={{ ...row, justifyContent: 'space-between' }}><CardTitle>Withdrawal requests{queue ? ` (${queue.total})` : ''}</CardTitle>
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void refresh()}>Refresh</Button></div></CardHeader>
    <CardContent style={stack}>
      {error && <Alert variant="destructive" id="approval-error"><AlertDescription>{error}</AlertDescription></Alert>}
      {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
      {skipped.length > 0 && <Alert variant="warning"><div><strong>Not included:</strong><ul style={{ margin: 0, paddingInlineStart: 20 }}>{skipped.map(item => <li key={item.reference} style={{ overflowWrap: 'anywhere' }}>{item.name}. {staffReason(item.reason)}</li>)}</ul></div></Alert>}
      {checked && (computers || overview || !busy) && <ApprovalComputer device={device} computers={computers} overview={overview} busy={busy}
        onSetUp={() => void askFor(() => createReviewerDevice())} onRequest={() => void askFor(async () => device!)} onReplace={() => void askFor(() => replaceReviewerDevice())}
        onCancel={id => void run(async () => { try { await cancelComputer(id); } finally { await loadOverview(); } })} />}
      {computers && !computers.canReview && <p style={{ margin: 0 }}>Withdrawal requests appear here when your account can approve them.</p>}
      {!queue && !error && computers?.canReview !== false && <p role="status" style={quiet}>Loading requests…</p>}
      {queue && !queue.items.length && <p style={{ margin: 0 }}>No withdrawals are waiting.</p>}
      {queue && queue.total > queue.items.length && <p style={quiet}>Showing the {queue.items.length} oldest of {queue.total}.</p>}

      {queue && queue.items.length > 0 && <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {queue.items.map(item => <li key={item.reference} style={{ ...stack, gap: 8, padding: '16px 0', borderBottom: '1px solid var(--border-subtle)' }}>
          <label style={{ ...row, flexWrap: 'nowrap', minHeight: 44, cursor: canSelect(item) ? 'pointer' : 'default' }}>
            <input type="checkbox" style={{ width: 20, height: 20, flexShrink: 0, accentColor: 'var(--color-crimson)' }} checked={chosen.includes(item.reference)}
              disabled={busy || !canSelect(item) || (!chosen.includes(item.reference) && chosen.length >= APPROVAL_LIMIT)} onChange={() => toggle(item.reference)} />
            <span style={{ overflowWrap: 'anywhere', minWidth: 0 }}><strong>{usd(item.amountUsdCents)}</strong> {item.details ? <>for {item.details.ownerName ? `${item.details.ownerName}, ` : ''}{item.details.ownerEmail}</> : 'request'}</span>
          </label>
          {item.details && <p style={{ margin: 0, overflowWrap: 'anywhere' }}>To {item.details.accountName}, {item.details.bankName}, account ending {item.details.accountEnding}. Bank receives at least {ngn(item.minimumKobo)}.</p>}
          <p style={quiet}>Asked <DateTime value={item.requestedAt} time />{item.details && <>. Available: {usd(item.details.availableUsdCents)}</>}{item.reviewersRequired > 1 && <>. Approvals: {item.reviews} of {item.reviewersRequired}</>}</p>
          <div style={row}>
            <Badge variant={item.environment === 'live' ? 'default' : 'outline'}>{item.environment === 'live' ? 'Real money' : 'Test'}</Badge>
            {item.recentChange && <Badge variant="destructive">Account changed recently. Check first.</Badge>}
            {item.approved ? <Badge variant="secondary">Approved, waiting to be sent</Badge> : item.reviewedByYou && <Badge variant="secondary">You approved this. Waiting for another admin.</Badge>}
          </div>
          {(item.blocked || item.reason) && <p style={{ margin: 0 }}>{staffReason(item.blocked ?? item.reason!)}</p>}
          {item.blocked !== 'own_request' && (refusing === item.reference
            ? <form onSubmit={refuse(item)} style={{ ...stack, maxWidth: 480 }}>
              <label htmlFor="refuse-reason">Why are you refusing {usd(item.amountUsdCents)}?</label>
              <Textarea id="refuse-reason" required minLength={3} maxLength={500} autoFocus value={reason} disabled={busy} aria-describedby="refuse-help" onChange={e => setReason(e.target.value)} />
              <p id="refuse-help" style={quiet}>Only admins see this reason. The money goes back to the owner’s wallet and we email them.</p>
              <div style={row}><Button type="button" variant="outline" disabled={busy} onClick={() => { setRefusing(null); setReason(''); }}>Cancel</Button>
                <Button type="submit" variant="destructive" loading={busy} disabled={busy || reason.trim().length < 3}>Refuse withdrawal</Button></div>
            </form>
            : <div><Button type="button" size="sm" variant="outline" disabled={busy} aria-label={`Refuse ${usd(item.amountUsdCents)} for ${item.details?.ownerEmail ?? 'this request'}`} onClick={() => { clear(); setError(null); setRefusing(item.reference); }}>Refuse</Button></div>)}
        </li>)}
      </ul>}

      {picked.length > 0 && !canApprove && <p style={{ margin: 0 }}>This computer must be registered before you can approve.</p>}
      {canApprove && picked.length > 0 && !started && <div><Button type="button" loading={busy} disabled={busy} onClick={() => void begin()}>Approve {many(picked.length)}, {total(picked)}</Button></div>}
      {started && <form onSubmit={approve} style={{ ...stack, maxWidth: 480 }}>
        <p style={{ margin: 0 }}><strong>You are approving {many(started.items.length)}, {total(started.items)} in total.</strong></p>
        <ul style={{ margin: 0, paddingInlineStart: 20 }}>{started.items.map(item => <li key={item.reference} style={{ overflowWrap: 'anywhere' }}>{usd(item.amountUsdCents)} to {item.details!.accountName}, {item.details!.bankName} {item.details!.accountEnding}</li>)}</ul>
        <label htmlFor="approval-code">Code from your authenticator app</label>
        <CodeInput id="approval-code" required autoFocus value={code} disabled={busy} aria-invalid={error ? true : undefined} aria-describedby={error ? 'approval-help approval-error' : 'approval-help'} onChange={setCode} />
        <p id="approval-help" style={quiet}>One code approves everything listed here. Approved money cannot be called back after it is sent.</p>
        <div style={row}><Button type="button" variant="outline" disabled={busy} onClick={() => { setStarted(null); setError(null); }}>Cancel</Button>
          <Button type="submit" loading={busy} disabled={busy || code.length !== 6}>{busy ? 'Please wait…' : 'Approve'}</Button></div>
      </form>}
    </CardContent>
  </Card>
    {overview && <ComputerApprovals overview={overview} onChanged={loadOverview} />}
  </>;
}
