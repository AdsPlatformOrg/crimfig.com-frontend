'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { decideHeldEarning, heldReason, type HeldEarning, loadHeldEarnings } from '../../lib/held-earnings';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { optionalReason } from '../../../../../shared/ui/reason/optionalReason';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Textarea } from '../ui/textarea';
import css from './AdminPages.module.css';

const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
type Action = 'reject' | 'approve' | 'dismiss';
const words: Record<Action, [string, string, string]> = {
  reject: ['Why should this be rejected?', 'Ask to reject', 'Asked. Another approver decides.'],
  approve: ['Reject these earnings? The advertiser gets the money back. This cannot be undone.', 'Reject earnings', 'Rejected. The money went back to the advertiser.'],
  dismiss: ['Why should these earnings be kept? (optional)', 'Keep earnings', 'Kept. They are checked again and released when they pass.'],
};

/** Earnings that failed a check after 72 hours. Clean ones are released without anyone acting. */
export function HeldEarnings({ onCount }: { onCount: (count: number) => void }) {
  const [items, setItems] = useState<HeldEarning[] | null>(null), [more, setMore] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<{ item: HeldEarning; action: Action } | null>(null), [reason, setReason] = useState(''), flight = useRef(false), count = useRef(onCount); count.current = onCount;
  const load = useCallback(async () => {
    try { const data = await loadHeldEarnings(); setItems(data.items); setMore(data.more); count.current(data.items.length); }
    catch { setItems(null); setError('Held earnings could not be loaded. You may need Approve withdrawals.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const start = (item: HeldEarning, action: Action) => { setOpen({ item, action }); setReason(''); setError(null); setDone(null); };
  const send = async (event: React.FormEvent) => {
    event.preventDefault(); if (!open || flight.current) return;
    flight.current = true; setBusy(true); setError(null); const { item, action } = open;
    try {
      const draftId = item.rejection?.draftId;
      await (action === 'reject' ? decideHeldEarning(item, '', { evidenceId: reason.trim() }) : action === 'approve' ? decideHeldEarning(item, '/approve', { draftId }) : decideHeldEarning(item, '/dismiss', { draftId, evidenceId: optionalReason(reason) }));
      setOpen(null); setDone(words[action][2]);
    } catch (e) { setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh to check.'); }
    finally { await load(); flight.current = false; setBusy(false); }
  };
  return <Card className={css.section}><CardHeader><div className={`${css.row} ${css.spread}`}><CardTitle>Held earnings</CardTitle>
    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setDone(null); void load(); }}>Refresh</Button></div></CardHeader><CardContent className={css.stack}>
    <p className={css.quiet}>Earnings are released by themselves after 72 hours when every check passes. These did not pass. They are checked again every 30 minutes.</p>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
    {!items && !error && <p role="status" className={css.quiet}>Loading held earnings…</p>}
    {items && !items.length && <p className={css.text}>No earnings need review.</p>}
    {more && <p className={css.quiet}>Showing the 200 oldest.</p>}
    {items && items.length > 0 && <ul className={css.list}>{items.map(item => <li key={item.itemId} className={css.entry}>
      <span className={css.text}><strong>{usd(item.earnedUsdCents)}</strong> for {item.promoter}{item.promoter !== item.promoterEmail && `, ${item.promoterEmail}`}</span>
      <p className={css.text}>{heldReason(item.reason)}</p>
      <p className={css.quiet}>Campaign: {item.campaign}. Hold ended <DateTime value={item.holdExpiresAt} time /></p>
      {item.rejection && <p className={css.text}>Reason to reject: {item.rejection.reason}</p>}
      {item.yours ? <p className={css.quiet}>This involves your own account, so someone else decides.</p>
        : item.rejection?.preparedByYou ? <p className={css.quiet}>You asked to reject. Waiting for another approver.</p>
        : open?.item.itemId === item.itemId ? <form onSubmit={send} className={`${css.stack} ${css.narrow}`}>
          {open.action === 'approve' ? <p className={css.text}><strong>{words.approve[0]}</strong></p>
            : <><label htmlFor="held-reason">{words[open.action][0]}</label><Textarea id="held-reason" required={open.action === 'reject'} minLength={open.action === 'reject' ? 3 : undefined} maxLength={200} autoFocus value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></>}
          <p className={css.quiet}>This covers all of this publisher’s held earnings from this campaign budget.</p>
          <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(null)}>Cancel</Button>
            <Button type="submit" variant={open.action === 'dismiss' ? 'default' : 'destructive'} loading={busy} disabled={busy || (open.action === 'reject' && reason.trim().length < 3)}>{words[open.action][1]}</Button></div>
        </form>
        : <div className={css.row}>{item.rejection ? <><Button type="button" variant="outline" disabled={busy} onClick={() => start(item, 'dismiss')}>Keep earnings</Button><Button type="button" variant="destructive" disabled={busy} onClick={() => start(item, 'approve')}>Approve rejection</Button></>
          : <Button type="button" variant="outline" disabled={busy} onClick={() => start(item, 'reject')}>Reject</Button>}</div>}
    </li>)}</ul>}
  </CardContent></Card>;
}
