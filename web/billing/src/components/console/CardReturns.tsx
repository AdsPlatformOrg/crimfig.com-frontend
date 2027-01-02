'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { cancelCardReturn, type CardReturn, type CardReturnQuote, listCardReturns, quoteCardReturn, requestCardReturn } from '../../lib/card-returns';
import type { WithdrawalAvailability } from '../../lib/withdrawal-api';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import Link from 'next/link';
import { Button } from '../ui/button';
import css from './AdminPages.module.css';
import { MoreInfo } from './MoreInfo';

const ngn = (kobo: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100);
const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const states: Record<CardReturn['status'], string> = {
  waiting: 'Waiting for approval', sending: 'On its way to your card', completed: 'Returned to your card', failed: 'Not sent. The money is back in your wallet.', refused: 'Not approved. The money is back in your wallet.', cancelled: 'Cancelled',
};

/** Unspent money from a card outside Nigeria goes back to that card. Shown only to people who have some. */
export function CardReturns({ deposits, onChanged }: { deposits: WithdrawalAvailability['cardDeposits']; onChanged: () => Promise<void> }) {
  const [rows, setRows] = useState<CardReturn[]>([]), [quote, setQuote] = useState<(CardReturnQuote & { requestId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false), flight = useRef(false), mounted = useRef(false);
  const load = useCallback(async () => { try { const next = await listCardReturns(); if (mounted.current) setRows(next); } catch { if (mounted.current) setError('Your card returns could not be loaded. Refresh the page.'); } }, []);
  useEffect(() => { mounted.current = true; void load(); return () => { mounted.current = false; }; }, [load]);
  const run = async (action: () => Promise<void>) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null); setDone(null);
    try { await action(); } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh the page to check.'); }
    finally { flight.current = false; if (mounted.current) setBusy(false); }
  };
  const review = (depositId: string) => run(async () => { const next = await quoteCardReturn(depositId); if (mounted.current) setQuote({ ...next, requestId: window.crypto.randomUUID() }); });
  const confirm = () => run(async () => {
    if (!quote) return;
    // The same request ID is kept after an error, so trying again can never return the money twice.
    await requestCardReturn(quote.requestId, quote);
    if (mounted.current) { setQuote(null); setDone('We received your request. We will email you when the money is sent.'); }
    await Promise.all([load(), onChanged()]);
  });
  const cancel = (item: CardReturn) => run(async () => { await cancelCardReturn(item.id); if (mounted.current) setDone(`Cancelled. ${usd(item.amountUsdCents)} is back in your wallet.`); await Promise.all([load(), onChanged()]); });
  if (!deposits.length && !rows.length && !done) return null;
  return <section aria-labelledby="card-returns" className={css.stack}>
    <h4 id="card-returns" className={css.subheading}>Money from cards outside Nigeria</h4>
    <MoreInfo><p>You can spend this money. What you do not spend can only go back to the card that paid it, in naira, less the card fee. We check every request first. Your bank decides how much this is in your card’s currency.</p></MoreInfo>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
    {deposits.length > 0 && <ul className={css.list}>{deposits.map(item => <li key={item.depositId} className={css.entry}>
      <span className={css.text}><strong>{usd(item.amountUsdCents)}</strong> not spent</span>
      {quote?.depositId === item.depositId ? <div role="group" aria-label="Card return details" className={css.stack}>
        <p className={css.text}><strong>{ngn(quote.returnKobo)}</strong> goes back to your card for {usd(quote.amountUsdCents)} from your wallet. Card fee: {ngn(quote.feeKobo)}</p>
        <div className={css.row}><Button type="button" loading={busy} disabled={busy} onClick={() => void confirm()}>Return to my card</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => { setQuote(null); setError(null); }}>Back</Button></div>
      </div> : item.canReturn ? <div className={css.row}><Button type="button" size="sm" variant="outline" disabled={busy} aria-label={`Return ${usd(item.amountUsdCents)} to card`} onClick={() => void review(item.depositId)}>Return to card</Button></div>
        : <p className={css.quiet}><Link href="/support">Ask us</Link> to return this money.</p>}
    </li>)}</ul>}
    {rows.length > 0 && <ul className={css.list} aria-label="Your card returns">{rows.slice(0, 10).map(item => <li key={item.id} className={css.entry}>
      <span className={css.text}><strong>{usd(item.amountUsdCents)}</strong>, {ngn(item.amountNgnKobo)} to your card</span>
      <p className={css.text}>{states[item.status]}</p><p className={css.quiet}><DateTime value={item.createdAt} time /></p>
      {item.canCancel && <div className={css.row}><Button type="button" size="sm" variant="outline" disabled={busy} aria-label={`Cancel card return of ${usd(item.amountUsdCents)}`} onClick={() => void cancel(item)}>Cancel</Button></div>}
    </li>)}</ul>}
  </section>;
}
