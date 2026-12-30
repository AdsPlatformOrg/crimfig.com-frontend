'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { decideHeldEarning, heldReason, type HeldEarning, loadHeldEarnings } from '../../lib/held-earnings';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Textarea } from '../ui/textarea';

const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const;
type Action = 'reject' | 'approve' | 'dismiss';
const words: Record<Action, [string, string, string]> = {
  reject: ['Why should this be rejected?', 'Ask to reject', 'Asked. Another approver decides.'],
  approve: ['Reject these earnings? The advertiser gets the money back. This cannot be undone.', 'Reject earnings', 'Rejected. The money went back to the advertiser.'],
  dismiss: ['Why should these earnings be kept?', 'Keep earnings', 'Kept. They are checked again and released when they pass.'],
};

/** Earnings that failed a check after 72 hours. Clean ones are released without anyone acting. */
export function HeldEarnings({ onCount }: { onCount: (count: number) => void }) {
  const [items, setItems] = useState<HeldEarning[] | null>(null), [more, setMore] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<{ item: HeldEarning; action: Action } | null>(null), [reason, setReason] = useState(''), flight = useRef(false), count = useRef(onCount); count.current = onCount;
  const load = useCallback(async () => {
    try { const data = await loadHeldEarnings(); setItems(data.items); setMore(data.more); count.current(data.items.length); }
    catch { setItems(null); setError('Held earnings could not be loaded. You may need the Withdrawal approvals permission.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const start = (item: HeldEarning, action: Action) => { setOpen({ item, action }); setReason(''); setError(null); setDone(null); };
  const send = async (event: React.FormEvent) => {
    event.preventDefault(); if (!open || flight.current) return;
    flight.current = true; setBusy(true); setError(null); const { item, action } = open;
    try {
      const draftId = item.rejection?.draftId;
      await (action === 'reject' ? decideHeldEarning(item, '', { evidenceId: reason.trim() }) : action === 'approve' ? decideHeldEarning(item, '/approve', { draftId }) : decideHeldEarning(item, '/dismiss', { draftId, evidenceId: reason.trim() }));
      setOpen(null); setDone(words[action][2]);
    } catch (e) { setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh to check.'); }
    finally { await load(); flight.current = false; setBusy(false); }
  };
  return <Card style={{ marginBottom: 24 }}><CardHeader><div style={{ ...row, justifyContent: 'space-between' }}><CardTitle>Held earnings</CardTitle>
    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setDone(null); void load(); }}>Refresh</Button></div></CardHeader><CardContent style={stack}>
    <p style={quiet}>Earnings are released by themselves after 72 hours when every check passes. These did not pass. They are checked again every 30 minutes.</p>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
    {!items && !error && <p role="status" style={quiet}>Loading held earnings…</p>}
    {items && !items.length && <p style={{ margin: 0 }}>No earnings need review.</p>}
    {more && <p style={quiet}>Showing the 200 oldest.</p>}
    {items && items.length > 0 && <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{items.map(item => <li key={item.itemId} style={{ ...stack, gap: 8, padding: '16px 0', borderBottom: '1px solid var(--border-subtle)' }}>
      <span style={{ overflowWrap: 'anywhere' }}><strong>{usd(item.earnedUsdCents)}</strong> for {item.promoter}{item.promoter !== item.promoterEmail && `, ${item.promoterEmail}`}</span>
      <p style={{ margin: 0, overflowWrap: 'anywhere' }}>{heldReason(item.reason)}</p>
      <p style={quiet}>Campaign: {item.campaign}. Hold ended <DateTime value={item.holdExpiresAt} time /></p>
      {item.rejection && <p style={{ margin: 0, overflowWrap: 'anywhere' }}>Reason to reject: {item.rejection.reason}</p>}
      {item.yours ? <p style={quiet}>This involves your own account, so someone else decides.</p>
        : item.rejection?.preparedByYou ? <Badge variant="secondary">You asked to reject. Waiting for another approver.</Badge>
        : open?.item.itemId === item.itemId ? <form onSubmit={send} style={{ ...stack, maxWidth: 480 }}>
          {open.action === 'approve' ? <p style={{ margin: 0 }}><strong>{words.approve[0]}</strong></p>
            : <><label htmlFor="held-reason">{words[open.action][0]}</label><Textarea id="held-reason" required minLength={3} maxLength={200} autoFocus value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></>}
          <p style={quiet}>This covers all of this promoter’s held earnings from this campaign budget.</p>
          <div style={row}><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(null)}>Cancel</Button>
            <Button type="submit" variant={open.action === 'dismiss' ? 'default' : 'destructive'} loading={busy} disabled={busy || (open.action !== 'approve' && reason.trim().length < 3)}>{words[open.action][1]}</Button></div>
        </form>
        : <div style={row}>{item.rejection ? <><Button type="button" variant="outline" disabled={busy} onClick={() => start(item, 'dismiss')}>Keep earnings</Button><Button type="button" variant="destructive" disabled={busy} onClick={() => start(item, 'approve')}>Approve rejection</Button></>
          : <Button type="button" variant="outline" disabled={busy} onClick={() => start(item, 'reject')}>Reject</Button>}</div>}
    </li>)}</ul>}
  </CardContent></Card>;
}
