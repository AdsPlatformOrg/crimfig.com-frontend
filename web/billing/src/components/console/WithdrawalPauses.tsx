'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { acceptRate, checkRate, type DisputeHold, liftHold, loadDisputeHolds, loadRateStatus, rateReason, type RateStatus } from '../../lib/withdrawal-pauses';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { ReasonForm } from './ReasonForm';
import { RateApproval } from './RateApproval';
import { SetRateForm } from './SetRateForm';
import css from './AdminPages.module.css';

const naira = (rate: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(rate);
const change = (before: number, after: number) => `${after >= before ? 'up' : 'down'} ${(Math.abs(after - before) / before * 100).toFixed(1)}%`;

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
  const send = async (action: () => Promise<string>, keepOpen = false) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null); setDone(null);
    try { setDone(await action()); if (!keepOpen) setOpen(null); } catch (e) { setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh to check.'); }
    finally { await load(); flight.current = false; setBusy(false); }
  };
  const checkNow = () => send(async () => {
    const { before, status } = await checkRate(); setRate(status);
    if (status.waiting) { setOpen(status.waiting.rateId); return 'Checked. The new rate needs your confirmation.'; }
    if (status.problem || status.buyRate === null || status.sellRate === null) return 'Checked. The new rate was not used.';
    return before ? `Checked. Payments: ${naira(before.buyRate)} to ${naira(status.buyRate)}. Withdrawals: ${naira(before.sellRate)} to ${naira(status.sellRate)}.` : 'Checked. The new rate is in use.';
  }, true);
  const start = (id: string) => { setOpen(id); setError(null); setDone(null); }, waiting = rate?.waiting;
  return <Card className={css.section}><CardHeader><div className={`${css.row} ${css.spread}`}><CardTitle>Rate and disputes</CardTitle>
    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setError(null); setDone(null); void load(); }}>Refresh</Button></div></CardHeader><CardContent className={css.stack}>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}

    <h3 id="rate" className={`${css.subheading} ${css.anchor}`}>CRIMFIG rate for $1</h3>
    {failed.rate ? <p className={css.text}>The rate could not be loaded. Refresh to try again.</p> : !rate ? <p role="status" className={css.quiet}>Loading the rate…</p> : <>
      {rate.buyRate === null ? <Alert variant="destructive"><AlertDescription>New payments and withdrawals are paused. {rateReason(rate.last ? 'last_rate_too_old' : 'no_rate')} They start again when a good rate arrives{rate.proposal ? ' or when the waiting rate is approved' : rate.canSet ? ' or when two Platform Admins set one' : ''}.</AlertDescription></Alert>
        : rate.problem && !waiting && <Alert variant="warning"><AlertDescription>{rateReason(rate.problem)} Payments and withdrawals continue at the last good rate until it is 5 days old.</AlertDescription></Alert>}
      <p className={css.text}>Payments: {rate.buyRate === null ? 'paused' : naira(rate.buyRate)}. Withdrawals: {rate.sellRate === null ? 'paused' : naira(rate.sellRate)}.</p>
      {rate.providerUpdatedAt && <p className={css.quiet}>{rate.last?.manual ? `Entered by ${rate.last.enteredBy ?? 'an administrator'}, approved by ${rate.last.approvedBy ?? 'an administrator'} ` : 'Last good rate from '}<DateTime value={rate.providerUpdatedAt} time />{rate.lastCheckedAt && <>. Last checked <DateTime value={rate.lastCheckedAt} time /></>}</p>}
      {waiting && <div role="group" aria-label="New rate" className={css.stack}>
        <p className={css.text}>The new rate changed by more than 5%.</p>
        <p className={css.text}>Payments: {waiting.lastBuyRate === null ? naira(waiting.buyRate) : <>{naira(waiting.lastBuyRate)} to <strong>{naira(waiting.buyRate)}</strong> ({change(waiting.lastBuyRate, waiting.buyRate)})</>}</p>
        <p className={css.text}>Withdrawals: {waiting.lastSellRate === null ? naira(waiting.sellRate) : <>{naira(waiting.lastSellRate)} to <strong>{naira(waiting.sellRate)}</strong> ({change(waiting.lastSellRate, waiting.sellRate)})</>}</p>
        {canDecide && (open === waiting.rateId ? <><p className={css.text}><strong>Use this new rate now?</strong></p><div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(null)}>Cancel</Button>
          <Button type="button" loading={busy} disabled={busy} onClick={() => void send(async () => { await acceptRate(waiting.rateId); return 'The new rate is in use.'; })}>Confirm</Button></div></>
          : <div className={css.row}><Button type="button" disabled={busy} onClick={() => start(waiting.rateId)}>Use new rate</Button></div>)}
      </div>}
      {rate.proposal && <RateApproval key={rate.proposal.id} proposal={rate.proposal} onDone={async text => { setError(null); setDone(text); await load(); }} />}
      {open === 'set-rate' && rate.canSet ? <SetRateForm last={rate.last ?? null} official={rate.officialRate ?? null} onCancel={() => setOpen(null)} onSet={async text => { setError(null); setDone(text); setOpen(null); await load(); }} />
        : (!waiting || open !== waiting.rateId) && (canDecide || rate.canSet) && <div className={css.row}>{canDecide && <Button type="button" variant="outline" loading={busy} disabled={busy} onClick={() => void checkNow()}>Check rate now</Button>}
          {rate.canSet && <Button type="button" variant="outline" disabled={busy} onClick={() => start('set-rate')}>Enter rate by hand</Button>}</div>}
    </>}

    <h3 className={css.subheading}>Accounts stopped by a dispute</h3>
    {failed.holds ? <p className={css.text}>Disputes could not be loaded. Refresh to try again.</p> : !holds ? <p role="status" className={css.quiet}>Loading disputes…</p> : !holds.length ? <p className={css.text}>No accounts are stopped.</p>
      : <ul className={css.list}>{holds.map(hold => <li key={hold.id} className={css.entry}>
        <span className={css.text}><strong>{hold.ownerEmail}</strong></span>
        <p className={css.quiet}>Payment {hold.reference}. Dispute {hold.disputeId}: {(hold.resolution ?? hold.disputeStatus).replace(/-/g, ' ')}. Stopped <DateTime value={hold.placedAt} time /></p>
        {hold.own ? <p className={css.quiet}>This is your own account. Another admin must decide.</p> : canDecide && (open === hold.id
          ? <ReasonForm question="Why can this account withdraw again?" action="Allow withdrawals" optional busy={busy} onCancel={() => setOpen(null)}
            onSend={reason => void send(async () => (await liftHold(hold.id, reason)).stillHeld ? 'Saved. Another dispute still stops this account.' : 'This account can withdraw again.')} />
          : <div className={css.row}><Button type="button" variant="outline" disabled={busy} onClick={() => start(hold.id)}>Allow withdrawals</Button></div>)}
      </li>)}</ul>}
  </CardContent></Card>;
}
