'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type CardReturnToReview, decideCardReturn, loadCardReturnsToReview } from '../../lib/card-returns';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ReasonForm } from './ReasonForm';
import css from './AdminPages.module.css';

const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const ngn = (kobo: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100);

/** Unspent money going back to an international card. Approving asks Paystack for the refund. */
export function CardReturnRequests({ onCount }: { onCount: (count: number) => void }) {
  const [items, setItems] = useState<CardReturnToReview[] | null>(null), [open, setOpen] = useState<{ id: string; decision: 'approve' | 'refuse' } | null>(null);
  const [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false), flight = useRef(false), count = useRef(onCount); count.current = onCount;
  const load = useCallback(async () => {
    try { const next = await loadCardReturnsToReview(); setItems(next); count.current(next.filter(item => item.status === 'waiting').length); }
    catch { setItems(null); setError('Card returns could not be loaded. Refresh to try again.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const decide = async (id: string, decision: 'approve' | 'refuse', reason = '') => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null); setDone(null);
    try {
      const { status } = await decideCardReturn(id, decision, reason); setOpen(null);
      if (status === 'failed') setError('Paystack did not accept this return. The money is back in the wallet.');
      else setDone(status === 'refused' ? 'Refused. The money is back in the wallet.' : status === 'completed' ? 'Approved. Paystack sent the money back to the card.' : 'Approved. We are waiting for Paystack to confirm it.');
    } catch (e) { setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh to check.'); }
    finally { await load(); flight.current = false; setBusy(false); }
  };
  return <Card className={css.section}><CardHeader><div className={`${css.row} ${css.spread}`}><CardTitle>Card returns</CardTitle>
    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setDone(null); void load(); }}>Refresh</Button></div></CardHeader><CardContent className={css.stack}>
    <p className={css.quiet}>Unspent money from cards outside Nigeria goes back to the same card, in naira, less the card fee.</p>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
    {!items && !error && <p role="status" className={css.quiet}>Loading card returns…</p>}
    {items && !items.length && <p className={css.text}>No card returns are waiting.</p>}
    {items && items.length > 0 && <ul className={css.list}>{items.map(item => <li key={item.id} className={css.entry}>
      <span className={css.text}><strong>{usd(item.amountUsdCents)}</strong> for {item.ownerEmail}</span>
      <p className={css.text}>{ngn(item.amountNgnKobo)} goes back to the card. Card fee kept: {ngn(item.feeNgnKobo)}</p>
      <p className={css.quiet}>Payment {item.depositReference}. Asked <DateTime value={item.createdAt} time /></p>
      {item.status === 'sending' ? <p className={css.text}>Approved. Waiting for Paystack to confirm it. If this lasts more than a day, check the refund in Paystack.</p>
        : item.own ? <p className={css.quiet}>This is your own request. Another admin must decide.</p>
        : open?.id !== item.id ? <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen({ id: item.id, decision: 'refuse' })}>Refuse</Button>
          <Button type="button" disabled={busy} onClick={() => setOpen({ id: item.id, decision: 'approve' })}>Approve</Button></div>
        : open.decision === 'refuse' ? <ReasonForm question="Why should this be refused?" note="The money goes back to the wallet." action="Refuse return" destructive busy={busy} onCancel={() => setOpen(null)} onSend={reason => void decide(item.id, 'refuse', reason)} />
        : <div role="group" aria-label="Confirm" className={css.stack}><p className={css.text}><strong>Send {ngn(item.amountNgnKobo)} back to the card? This cannot be undone.</strong></p>
          <div className={css.row}><Button type="button" variant="outline" disabled={busy} autoFocus onClick={() => setOpen(null)}>Cancel</Button><Button type="button" loading={busy} disabled={busy} onClick={() => void decide(item.id, 'approve')}>Send to card</Button></div></div>}
    </li>)}</ul>}
  </CardContent></Card>;
}
