'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { cancelUndispatchedWithdrawal, confirmFinancialCode, type EmailedCode, emailWithdrawalCode, listWithdrawals, payoutRates, prepareWithdrawalAuthorization, quoteWithdrawal, recoverWithdrawal, requestWithdrawal,
  type WithdrawalAvailability, withdrawalAvailability, type WithdrawalQuote, withdrawalRequest, type WithdrawalRow, type WithdrawalStatus } from '../../lib/withdrawal-api';
import { Alert, AlertDescription } from '../ui/alert';
import Link from 'next/link';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import css from './AdminPages.module.css';
import { CardReturns } from './CardReturns';
import { MoreInfo } from './MoreInfo';
import { CodeInput } from '../../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

interface Bank { id: string; bankName: string; accountNumber: string; accountName: string }
const ngn = (kobo: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100);
const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const, money = { margin: 0, textAlign: 'right', overflowWrap: 'anywhere' } as const;
const reasons: Record<NonNullable<WithdrawalAvailability['reason']>, string> = {
  not_open: 'Withdrawals are not open yet.', temporarily_unavailable: 'Withdrawals are not available right now. Try again later.', account_not_active: 'Your account cannot withdraw right now.',
  email_not_verified: 'Verify your email address before you withdraw.', bank_account_needed: 'Add a bank account in the Bank Accounts tab first.', waiting_period: 'You recently added a bank account or changed your sign-in details.',
  below_minimum: 'You do not have enough money available to withdraw yet.', contact_support: 'Your account cannot withdraw right now.',
};
const statusText = (item: { status: string; confirmAgain?: boolean; refused?: boolean }) => item.confirmAgain ? 'The CRIMFIG rate changed. Confirm the new amount.'
  : item.refused ? 'Not approved. The money is back in your wallet.' : ({ pending: 'Waiting for approval', processing: 'On its way to your bank', completed: 'Paid', cancelled: 'Cancelled',
    failed: 'Not paid. The money is back in your wallet.', reversed: 'Returned by your bank. The money is back in your wallet.' } as Record<string, string>)[item.status] ?? 'Being checked';

export function WithdrawalForm({ banks, availableUsd, onRefresh }: { banks: Bank[]; availableUsd: number | null; onRefresh: () => Promise<void> }) {
  const [amount, setAmount] = useState(''), [bankId, setBankId] = useState('');
  const [access, setAccess] = useState<WithdrawalAvailability | null>(null), [rows, setRows] = useState<WithdrawalRow[] | null>(null);
  const [quote, setQuote] = useState<WithdrawalQuote | null>(null), [emailed, setEmailed] = useState<EmailedCode | null>(null), [code, setCode] = useState('');
  // Set only while a request may exist without a confirmed answer.
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null), [result, setResult] = useState<WithdrawalStatus | null>(null);
  const [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null), [busy, setBusy] = useState(false), [now, setNow] = useState(() => Date.now());
  const flight = useRef(false), mounted = useRef(false);

  const load = useCallback(async () => {
    const [nextAccess, nextRows] = await Promise.allSettled([withdrawalAvailability(), listWithdrawals()]);
    if (!mounted.current) return;
    setAccess(nextAccess.status === 'fulfilled' ? nextAccess.value : { available: false, reason: 'temporarily_unavailable', availableUsdCents: null, readyAt: null, minimumUsdCents: 500, maximumUsdCents: 0, waiting: [], cardDeposits: [] });
    if (nextRows.status === 'fulfilled') setRows(nextRows.value); else setError('Your withdrawals could not be loaded. Refresh the page.');
  }, []);
  useEffect(() => {
    mounted.current = true;
    try { setUnconfirmed(withdrawalRequest(window.location.search)); } catch (e) { setError((e as Error).message); }
    void load();
    return () => { mounted.current = false; };
  }, [load]);
  useEffect(() => { if (!bankId && banks.length) setBankId(banks[0].id); }, [banks, bankId]);
  useEffect(() => { if (!emailed) return; setNow(Date.now()); const clock = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(clock); }, [emailed]);

  const run = async (action: () => Promise<void>) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(null); setDone(null);
    try { await action(); } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'This could not be confirmed. Refresh the page to check.'); }
    finally { flight.current = false; if (mounted.current) setBusy(false); }
  };
  const address = (requestId: string | null) => {
    const url = new URL(window.location.href);
    if (requestId) { url.searchParams.set('withdrawal_request', requestId); url.searchParams.set('view', 'console'); } else url.searchParams.delete('withdrawal_request');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };
  const restart = () => { setQuote(null); setEmailed(null); setCode(''); };
  const review = async (value: string, bank: string) => {
    const cents = Math.round(Number(value) * 100);
    if (!/^\d+(\.\d{1,2})?$/.test(value) || cents < 500) throw new Error('Enter an amount of at least $5, with at most two decimal places.');
    if (!bank) throw new Error('Choose a bank account.');
    const next = await quoteWithdrawal({ requestId: window.crypto.randomUUID(), bankAccountId: bank, amountUsd: cents / 100 });
    if (mounted.current) { setEmailed(null); setCode(''); setQuote(next); }
  };
  const start = (event: React.FormEvent) => { event.preventDefault(); void run(() => review(amount, bankId)); };
  const sendCode = () => run(async () => {
    if (!quote) return;
    if (Date.parse(quote.expiresAt) <= Date.now()) { restart(); throw new Error('This took too long. Check the new amount and try again.'); }
    if (!emailed) await prepareWithdrawalAuthorization(quote);
    const next = await emailWithdrawalCode(quote.reference);
    if (mounted.current) { setEmailed(next); setCode(''); }
  });
  const confirm = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (!quote || !emailed) return;
      const proof = await confirmFinancialCode(emailed.challengeId, code, 'owner_authorization').catch(problem => { if (mounted.current) setCode(''); throw problem; });
      // Saved in the address before money is set aside, so a lost answer can be checked after a refresh.
      address(quote.requestId);
      try { await requestWithdrawal(quote, proof); } catch (problem) { if (mounted.current) { restart(); setUnconfirmed(quote.requestId); } throw problem; }
      address(null);
      if (mounted.current) { setDone(`We received your request for ${usd(quote.amountUsdCents)}. We check every withdrawal and will email you when it is sent.`); restart(); setAmount(''); }
      await Promise.all([load(), onRefresh()]);
    });
  };
  const check = () => run(async () => {
    if (!unconfirmed) return;
    try { const next = await recoverWithdrawal(unconfirmed); if (mounted.current) setResult(next); }
    catch (problem) { if ((problem as { status?: number }).status === 404 && mounted.current) { address(null); setUnconfirmed(null); } throw problem; }
    await Promise.all([load(), onRefresh()]);
  });
  const cancel = (item: WithdrawalRow) => run(async () => {
    await cancelUndispatchedWithdrawal(item.reference);
    if (mounted.current) setDone(`Cancelled. ${usd(item.amountUsdCents)} is back in your wallet.`);
    await Promise.all([load(), onRefresh()]);
  });
  const again = (item: WithdrawalRow) => run(async () => {
    await cancelUndispatchedWithdrawal(item.reference); await Promise.all([load(), onRefresh()]);
    const value = (item.amountUsdCents / 100).toFixed(2), bank = item.bankAccount?.id ?? '';
    if (mounted.current) { setAmount(value); setBankId(bank); }
    await review(value, bank);
  });
  const wait = emailed ? Math.max(0, Math.ceil((emailed.resendAt - now) / 1000)) : 0, open = access?.available === true;
  const minimum = usd(access?.minimumUsdCents ?? 500), bank = banks.find(b => b.id === quote?.bankAccountId);

  return <div style={{ ...stack, gap: 16 }}>
    {error && <Alert variant="destructive" id="withdrawal-error"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}

    {unconfirmed ? <div style={stack}>
      <Alert variant="info"><AlertDescription>{result ? statusText(result) : 'We need to check your last request. Checking never sends money or makes a new request.'}</AlertDescription></Alert>
      {result?.refund && <p style={{ margin: 0 }}>Returned to your wallet: <strong>{usd(result.refund.refundUsdCents)}</strong>. Bank charges that could not be returned: {usd(result.refund.retainedUsdCents)} ({ngn(result.refund.retainedKobo)}).</p>}
      <Button type="button" loading={busy} disabled={busy} onClick={() => void check()}>{busy ? 'Checking…' : result ? 'Check again' : 'Check my request'}</Button>
      {result && <Button type="button" variant="outline" disabled={busy} onClick={() => { address(null); setUnconfirmed(null); setResult(null); setError(null); }}>Back to withdrawals</Button>}
    </div> : quote && emailed ? <form onSubmit={confirm} style={stack}>
      <p style={{ margin: 0, overflowWrap: 'anywhere' }}>We sent a code to <strong>{emailed.sentTo}</strong>. Enter it to withdraw {usd(quote.amountUsdCents)}.</p>
      <label htmlFor="withdrawal-code">Code from your email</label>
      <CodeInput id="withdrawal-code" required autoFocus value={code} disabled={busy} aria-invalid={error ? true : undefined} aria-describedby={error ? 'withdrawal-code-help withdrawal-error' : 'withdrawal-code-help'} onChange={setCode} />
      <p id="withdrawal-code-help" style={quiet}>The code works for 10 minutes and only for this withdrawal. Never share it.</p>
      <Button type="submit" loading={busy} disabled={busy || code.length !== 6}>{busy ? 'Please wait…' : 'Confirm withdrawal'}</Button>
      <div style={row}><Button type="button" variant="outline" disabled={busy || wait > 0} onClick={() => void sendCode()}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => { restart(); setError(null); }}>Cancel</Button></div>
    </form> : quote ? <div style={stack}>
      <Card role="region" aria-label="Withdrawal details" variant="outline" style={{ padding: 16 }}>
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) fit-content(55%)', gap: 8 }}>
          <dt>From your wallet</dt><dd style={money}>{usd(quote.amountUsdCents)}</dd>
          {payoutRates(quote).map((part, _, all) => <React.Fragment key={part.rate}><dt>{all.length === 1 ? 'CRIMFIG rate for $1' : `${usd(part.amountUsdCents)} at ${part.rate < quote.rate ? 'the rate when you added it' : 'today’s rate'}`}</dt><dd style={money}>{ngn(Math.round(part.rate * 100))}</dd></React.Fragment>)}
          <dt>Fees</dt><dd style={money}>{ngn(quote.totalFeeKobo)}</dd>
          <dt><strong>You receive about</strong></dt><dd style={money}><strong>{ngn(quote.netKobo)}</strong></dd>
          {bank && <><dt>Bank account</dt><dd style={money}>{bank.bankName} {bank.accountNumber}</dd></>}
        </dl>
      </Card>
      <MoreInfo>
        {payoutRates(quote).some(part => part.rate < quote.rate) && <p>Earnings are paid at today’s rate. Money you added and did not spend is paid at the rate you added it at, when that is lower than today’s rate of {ngn(Math.round(quote.rate * 100))}.</p>}
        <p>We use the CRIMFIG rate on the day we send it. If you would get over 2% less than this, we ask you first.</p>
        <p>If your bank returns the money, we take off any bank charges we cannot get back.</p>
      </MoreInfo>
      <Button type="button" loading={busy} disabled={busy} onClick={() => void sendCode()}>{busy ? 'Please wait…' : 'Email me a code'}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => { restart(); setError(null); }}>Change details</Button>
    </div> : <form onSubmit={start} noValidate style={stack}>
      {!access ? <p role="status" style={quiet}>Loading…</p> : <>
        {access.reason && <Alert variant="info"><AlertDescription>{reasons[access.reason]}{access.reason === 'waiting_period' && access.readyAt && <> You can withdraw from <DateTime value={access.readyAt} time />.</>}{access.reason === 'below_minimum' && ` The minimum is ${minimum}.`}{(access.reason === 'account_not_active' || access.reason === 'contact_support') && <> <Link href="/support">Ask us for help</Link>.</>}</AlertDescription></Alert>}
        {access.availableUsdCents !== null && <p style={{ margin: 0 }}>You can withdraw: <strong>{usd(access.availableUsdCents)}</strong></p>}
        {access.availableUsdCents !== null && availableUsd !== null && Math.round(availableUsd * 100) > access.availableUsdCents && <MoreInfo><p>Your wallet has {usd(Math.round(availableUsd * 100))}. Only released earnings and money you added more than 7 days ago can be withdrawn.</p></MoreInfo>}
        {access.waiting.length > 0 && <ul aria-label="Money you can withdraw later" className={css.list}>{access.waiting.map((item, i) => <li key={`${item.readyAt}${i}`} className={css.quiet}>{usd(item.amountUsdCents)} can be withdrawn from <DateTime value={item.readyAt} time /></li>)}</ul>}
      </>}
      <label htmlFor="billing-withdraw-amount">Amount in US dollars</label>
      <Input id="billing-withdraw-amount" inputMode="decimal" autoComplete="off" required value={amount} disabled={busy || !open} aria-describedby="billing-withdraw-help" onChange={e => setAmount(e.target.value.trim())} />
      <p id="billing-withdraw-help" style={quiet}>{open ? `From ${minimum} to ${usd(Math.min(access!.maximumUsdCents, access!.availableUsdCents!))}.` : `The minimum is ${minimum}.`}</p>
      <label htmlFor="billing-withdraw-bank">Bank account</label>
      <select id="billing-withdraw-bank" className="cf-input" value={bankId} disabled={busy || !open} aria-describedby="billing-withdraw-bank-help" onChange={e => setBankId(e.target.value)}>
        <option value="">Choose a bank account</option>
        {banks.map(item => <option key={item.id} value={item.id}>{item.bankName} — {item.accountNumber} ({item.accountName})</option>)}
      </select>
      <p id="billing-withdraw-bank-help" style={quiet}>You can use a new bank account after 24 hours.</p>
      <Button type="submit" loading={busy} disabled={busy || !open || !amount || !bankId}>{busy ? 'Please wait…' : 'Continue'}</Button>
    </form>}

    {!quote && !unconfirmed && access && <CardReturns deposits={access.cardDeposits} onChanged={async () => { await Promise.all([load(), onRefresh()]); }} />}

    {!quote && rows && rows.length > 0 && <section aria-labelledby="your-withdrawals" style={stack}>
      <h4 id="your-withdrawals" style={{ margin: 0, fontSize: 16 }}>Your withdrawals</h4>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{rows.slice(0, 10).map(item => <li key={item.reference} style={{ ...stack, gap: 6, padding: '12px 0', borderTop: '1px solid var(--border-subtle)' }}>
        <p style={{ margin: 0, overflowWrap: 'anywhere' }}><strong>{usd(item.amountUsdCents)}</strong>{item.bankAccount && ` to ${item.bankAccount.bankName} ${item.bankAccount.accountNumber.slice(-4)}`}, {item.amountIsEstimate ? 'about ' : ''}{ngn(item.amountNgnKobo)}</p>
        <p style={{ margin: 0 }}>{statusText(item)}</p><p style={quiet}><DateTime value={item.createdAt} time /></p>
        {item.canCancel && <div style={row}>{item.confirmAgain && <Button type="button" size="sm" disabled={busy || !item.bankAccount} onClick={() => void again(item)}>See the new amount</Button>}
          <Button type="button" size="sm" variant="outline" disabled={busy} aria-label={`Cancel withdrawal of ${usd(item.amountUsdCents)}`} onClick={() => void cancel(item)}>Cancel request</Button></div>}
      </li>)}</ul>
      <p className="tw:m-0 tw:text-sm">Problem with a withdrawal? <Link href="/support">Ask us for help</Link></p>
    </section>}
  </div>;
}
