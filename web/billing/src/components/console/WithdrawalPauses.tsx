'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { acceptRate, type DisputeHold, liftHold, loadDisputeHolds, loadRateStatus, pauseReason, type RateStatus } from '../../lib/withdrawal-pauses';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ReasonForm } from './ReasonForm';
import css from './AdminPages.module.css';

const naira = (rate: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(rate);

/** The CrimFig rate, and accounts stopped by a payment dispute. */
export function WithdrawalPauses({ canDecide }: { canDecide: boolean }) {
  const [rate, setRate] = useState<RateStatus | null>(null), [holds, setHolds] = useState<DisputeHold[] | null>(null), [failed, setFailed] = useState<{ rate: boolean; holds: boolean }>({ rate: false, holds: false });
  const [open, setOpen] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false), flight = useRef(false);
  const load = useCallback(async () => {
    const [nextRate, nextHolds] = await Promise.allSettled([loadRateStatus(), loadDisputeHolds()]);
    setRate(nextRate.status === 'fulfilled' ? nextRate.value : null); setHolds(nextHolds.status === 'fulfilled' ? nextHolds.value : null);
    setFailed({ rate: nextRate.status === 'rejected', holds: nextHolds.status === 'rejected' });
  }, []);
  useEffect(() => { void load(); }, [load]);
  const send = async (action: () => Promise<string>) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null); setDone(null);
    try { setDone(await action()); setOpen(null); } catch (e) { setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh to check.'); }
    finally { await load(); flight.current = false; setBusy(false); }
  };
  const start = (id: string) => { setOpen(id); setError(null); setDone(null); }, waiting = rate?.waiting;
  return <Card className={css.section}><CardHeader><div className={`${css.row} ${css.spread}`}><CardTitle>Rate and disputes</CardTitle>
    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setDone(null); void load(); }}>Refresh</Button></div></CardHeader><CardContent className={css.stack}>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}

    <h3 className={css.subheading}>CrimFig rate for $1</h3>
    {failed.rate ? <p className={css.text}>The rate could not be loaded. Refresh to try again.</p> : !rate ? <p role="status" className={css.quiet}>Loading the rate…</p> : <>
      {rate.paused && <Alert variant="warning"><AlertDescription>Withdrawals are paused. {pauseReason(rate.reason)} {rate.buyRate === null ? 'Payments cannot start until there is a rate.' : 'Payments continue at the last good rate.'}</AlertDescription></Alert>}
      <p className={css.text}>Payments: {rate.buyRate === null ? 'none yet' : naira(rate.buyRate)}. Withdrawals: {rate.sellRate === null ? 'paused' : naira(rate.sellRate)}.</p>
      {rate.providerUpdatedAt && <p className={css.quiet}>Newest rate is from <DateTime value={rate.providerUpdatedAt} time /></p>}
      {waiting && <><p className={css.text}>New rate waiting: {naira(waiting.buyRate)} for payments and {naira(waiting.sellRate)} for withdrawals.{waiting.lastBuyRate !== null && ` Before: ${naira(waiting.lastBuyRate)} for payments.`} Official rate: {naira(waiting.officialRate)}.</p>
        {canDecide && (open === waiting.rateId ? <ReasonForm question="Why is this new rate right?" note="It is used at once for payments and withdrawals." action="Accept new rate" busy={busy} onCancel={() => setOpen(null)}
          onSend={reason => void send(async () => { await acceptRate(waiting.rateId, reason); return 'Accepted. Withdrawals can continue.'; })} />
          : <Button type="button" variant="outline" disabled={busy} onClick={() => start(waiting.rateId)}>Accept new rate</Button>)}</>}
    </>}

    <h3 className={css.subheading}>Accounts stopped by a dispute</h3>
    {failed.holds ? <p className={css.text}>Disputes could not be loaded. Refresh to try again.</p> : !holds ? <p role="status" className={css.quiet}>Loading disputes…</p> : !holds.length ? <p className={css.text}>No accounts are stopped.</p>
      : <ul className={css.list}>{holds.map(hold => <li key={hold.id} className={css.entry}>
        <span className={css.text}><strong>{hold.ownerEmail}</strong></span>
        <p className={css.quiet}>Payment {hold.reference}. Dispute {hold.disputeId}: {(hold.resolution ?? hold.disputeStatus).replace(/-/g, ' ')}. Stopped <DateTime value={hold.placedAt} time /></p>
        {hold.own ? <p className={css.quiet}>This is your own account. Another admin must decide.</p> : canDecide && (open === hold.id
          ? <ReasonForm question="Why can this account withdraw again?" action="Allow withdrawals" busy={busy} onCancel={() => setOpen(null)}
            onSend={reason => void send(async () => (await liftHold(hold.id, reason)).stillHeld ? 'Saved. Another dispute still stops this account.' : 'This account can withdraw again.')} />
          : <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={() => start(hold.id)}>Allow withdrawals</Button></div>)}
      </li>)}</ul>}
  </CardContent></Card>;
}
