'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { PauseCircle, PlayCircle, Wallet } from 'lucide-react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { sessionFetch } from '@/lib/session';
import { ActionError, MoneyActionConfirm, postAction, type MoneyAction } from './MoneyActionConfirm';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Select, Skeleton } from '../ui';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { NO_REASON, optionalReason } from '../../../../../shared/ui/reason/optionalReason';
import styles from './RewardMoney.module.css';

const endpoint = '/api/v1/admin/rewards/money';
type PotKey = 'promotional_ad_reserve' | 'rewards_fund_available' | 'cfig_conversion_reserve' | 'platform_operating_reserve';
type Change =
  | { type: 'add_money'; pot: PotKey; amountCents: number }
  | { type: 'move_money'; from: PotKey; to: PotKey; amountCents: number }
  | { type: 'pot_target'; pot: PotKey; targetCents: number }
  | { type: 'refill_share'; percent: number }
  | { type: 'claim_limits'; dailyCents: number | null; monthlyCents: number | null };
interface ImpactRow { label: string; before: number | null; after: number | null; unit: 'usd' | 'percent' | 'days' }
interface Pot {
  pot: PotKey; name: string; totalCents: number; promisedCents: number; keptForSafetyCents: number; leftCents: number;
  daysLeft: number | null; targetCents: number; fullAtCents: number; refillsPaused: boolean;
}
interface ChangeRequest {
  id: string; change: Change; reason: string; status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'ended'; askedBy: string; askedAt: string; endsAt: string;
  decidedBy: string | null; decidedAt: string | null; decisionReason: string | null; askedImpact: ImpactRow[]; impact: ImpactRow[] | null; numbers: string | null; numbersChanged: boolean;
  problem: string | null; approvedImpact: ImpactRow[] | null; askerHasRewards: boolean | null; own: boolean; canApprove: boolean;
}
interface Money {
  pots: Pot[]; sharePercent: number; allRefillsPaused: boolean; owedCents: number; limits: { dailyCents: number | null; monthlyCents: number | null };
  waiting: { people: number; costCents: number }; compareWithRealMoney: boolean; can: { ask: boolean; approve: boolean; pause: boolean }; changes: ChangeRequest[];
  moves: { id: string; kind: 'refill' | 'take_back' | 'claim_top_up'; from: string | null; to: string | null; amountCents: number; createdAt: string }[];
  pauses: { id: string; pot: string; paused: boolean; reason: string; by: string; createdAt: string }[];
}
export interface OldTransfer { id: string; fromReserve: string; toReserve: string; amountCents: number; reason: string; createdAt: string }

const potNames: Record<string, string> = { promotional_ad_reserve: 'Bonus ads', rewards_fund_available: 'Points', cfig_conversion_reserve: '$cfig', platform_operating_reserve: 'General reserve' };
const statusNames: Record<ChangeRequest['status'], string> = { pending: 'Waiting', approved: 'Approved', rejected: 'Refused', cancelled: 'Taken back', ended: 'Ended' };
const moveNames = { refill: 'Automatic refill', take_back: 'Taken back after a refund', claim_top_up: 'Set aside for a claim' };
const usd = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const limitText = (cents: number | null) => (cents === null ? 'No limit' : usd(cents));
const show = (value: number | null, unit: ImpactRow['unit']) =>
  value === null ? (unit === 'usd' ? 'No limit' : 'Not known') : unit === 'usd' ? usd(value) : unit === 'percent' ? `${value}%` : `${value} ${value === 1 ? 'day' : 'days'}`;

function describe(change: Change) {
  switch (change.type) {
    case 'add_money': return `Add ${usd(change.amountCents)} to ${potNames[change.pot]}`;
    case 'move_money': return `Move ${usd(change.amountCents)} from ${potNames[change.from]} to ${potNames[change.to]}`;
    case 'pot_target': return `Change the ${potNames[change.pot]} target to ${usd(change.targetCents)}`;
    case 'refill_share': return `Use ${change.percent}% of CRIMFIG’s share for refills`;
    case 'claim_limits': {
      const limits = [change.dailyCents !== null && `${usd(change.dailyCents)} a day`, change.monthlyCents !== null && `${usd(change.monthlyCents)} in 30 days`].filter(Boolean);
      return limits.length ? `Limit new claims to ${limits.join(' and ')}` : 'Remove the limits on new claims';
    }
  }
}

/** The value now and after the change, both worked out by the server. */
function Impact({ rows, oldLabel = 'Now', newLabel = 'After' }: { rows: ImpactRow[]; oldLabel?: string; newLabel?: string }) {
  return (
    <table className={styles.impact}>
      <thead><tr><th scope="col">What changes</th><th scope="col">{oldLabel}</th><th scope="col">{newLabel}</th></tr></thead>
      <tbody>
        {rows.map(row => (
          <tr key={row.label} data-changed={row.before !== row.after || undefined}>
            <th scope="row">{row.label}</th><td>{show(row.before, row.unit)}</td><td>{show(row.after, row.unit)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface Pending { at: string; action: MoneyAction; url: string; body: Record<string, unknown>; success: string; impact?: ImpactRow[]; done?: () => void }
type Notice = { at: string; variant: 'success' | 'destructive' | 'warning'; title: string };

/** PLAN-0234. The reward pots. Only Platform Admins ever see this. */
export function RewardMoney({ transfers = [] }: { transfers?: OldTransfer[] }) {
  const [money, setMoney] = useState<Money>(), [loadError, setLoadError] = useState(false), [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<Pending>(), [notice, setNotice] = useState<Notice>(), [busy, setBusy] = useState<string>();
  const [type, setType] = useState<Change['type']>('add_money'), [pot, setPot] = useState<PotKey>('promotional_ad_reserve'), [from, setFrom] = useState<PotKey>('platform_operating_reserve');
  const [amount, setAmount] = useState(''), [second, setSecond] = useState(''), [reason, setReason] = useState('');
  const [refusing, setRefusing] = useState<string>(), [refusal, setRefusal] = useState('');
  /** One request ID for each action, kept until it is done, so trying again never does it twice. */
  const requestIds = useRef<Record<string, string>>({});
  const requestId = (at: string) => (requestIds.current[at] ??= crypto.randomUUID());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sessionFetch(endpoint, { cache: 'no-store' }), body = await res.json();
      if (!res.ok || !Array.isArray(body?.data?.pots)) throw Error();
      setMoney(body.data); setLoadError(false);
    } catch { setLoadError(true); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function run(next: Pending) {
    try { await postAction(next.url, next.body, 'The result was not confirmed. Try again. The same request never counts twice.'); }
    catch (error) {
      if (!(error instanceof ActionError) || error.code !== 'NUMBERS_CHANGED') throw error;
      setPending(undefined); setNotice({ at: next.at, variant: 'warning', title: error.message }); await load(); return;
    }
    delete requestIds.current[next.at];
    next.done?.(); setPending(undefined); setNotice({ at: next.at, variant: 'success', title: next.success }); await load();
  }
  function cancel(stale: boolean) {
    if (stale && pending) { delete requestIds.current[pending.at]; void load(); }
    setPending(undefined);
  }
  const begin = (next: Pending) => { setNotice(undefined); setPending(next); };

  /** Whole cents, or null after saying what to fix. */
  function cents(value: string, { zero = false } = {}) {
    const result = Math.round(Number(value) * 100);
    if (value.trim() && Number.isSafeInteger(result) && (zero ? result >= 0 : result > 0)) return result;
    setNotice({ at: 'ask', variant: 'destructive', title: 'Enter an amount in dollars.' }); return null;
  }
  function readChange(): Change | null {
    if (type === 'refill_share') {
      const percent = Number(amount);
      if (amount.trim() && Number.isInteger(percent) && percent >= 0 && percent <= 100) return { type, percent };
      setNotice({ at: 'ask', variant: 'destructive', title: 'Enter a whole number from 0 to 100.' }); return null;
    }
    if (type === 'claim_limits') {
      const daily = amount.trim() ? cents(amount, { zero: true }) : undefined, monthly = second.trim() ? cents(second, { zero: true }) : undefined;
      return daily === null || monthly === null ? null : { type, dailyCents: daily ?? null, monthlyCents: monthly ?? null };
    }
    const value = cents(amount, { zero: type === 'pot_target' });
    if (value === null) return null;
    if (type === 'pot_target') return { type, pot, targetCents: value };
    if (type === 'add_money') return { type, pot, amountCents: value };
    if (from === pot) { setNotice({ at: 'ask', variant: 'destructive', title: 'Choose two different pots.' }); return null; }
    return { type, from, to: pot, amountCents: value };
  }
  async function preview(event: React.FormEvent) {
    event.preventDefault(); setNotice(undefined);
    const change = readChange(); if (!change) return;
    const words = optionalReason(reason); setBusy('ask');
    try {
      const { impact } = await postAction(`${endpoint}/preview`, { change }, 'The old and new numbers could not be loaded. Try again.');
      const id = requestId('ask');
      begin({ at: 'ask', url: `${endpoint}/changes`, body: { requestId: id, change, reason: words }, impact, success: 'Sent. Another Platform Admin must approve it within 7 days.',
        action: { kind: 'reward_change_ask', title: describe(change), rows: [['Reason', words]], details: { change, reason: words }, requestId: id }, done: () => { setAmount(''); setSecond(''); setReason(''); } });
    } catch (error) { setNotice({ at: 'ask', variant: 'destructive', title: (error as Error).message }); } finally { setBusy(undefined); }
  }
  function approve(request: ChangeRequest) {
    const at = `approve:${request.id}`, id = requestId(at), numbers = request.numbers;
    begin({ at, url: `${endpoint}/changes/${request.id}/approve`, body: { requestId: id, numbers }, success: `Approved: ${describe(request.change)}.`,
      action: { kind: 'reward_change_approve', title: `Approve: ${describe(request.change)}`, rows: [['Asked by', request.askedBy]], details: { changeId: request.id, numbers }, requestId: id } });
  }
  async function close(request: ChangeRequest) {
    const at = `approve:${request.id}`; setNotice(undefined); setBusy(at);
    try {
      await postAction(`${endpoint}/changes/${request.id}/close`, { reason: optionalReason(refusal) }, 'The result was not confirmed. Refresh to check.');
      setRefusing(undefined); setRefusal(''); setNotice({ at, variant: 'success', title: request.own ? 'Taken back.' : 'Refused.' }); await load();
    } catch (error) { setNotice({ at, variant: 'destructive', title: (error as Error).message }); } finally { setBusy(undefined); }
  }
  function pause(key: PotKey | 'all', name: string, paused: boolean) {
    const at = `refills:${key}`, id = requestId(at), details = { pot: key, paused, reason: NO_REASON };
    begin({ at, url: `${endpoint}/refills`, body: { requestId: id, ...details }, success: `${name}: refills are ${paused ? 'paused' : 'on'}.`,
      action: { kind: 'reward_refills', title: `${paused ? 'Pause' : 'Start'} refills: ${name}`, rows: [['What happens', paused ? 'CRIMFIG keeps the money. Rewards keep working with what is in the pot.' : 'New refills start now. Paused time is not made up.']], details, requestId: id } });
  }

  const feedback = (at: string) => notice?.at === at && <ActionFeedback variant={notice.variant} title={notice.title} />;
  const confirmation = (at: string) => pending?.at === at && (
    <MoneyActionConfirm key={pending.action.requestId} action={pending.action} run={() => run(pending)} onCancel={cancel}>{pending.impact && <Impact rows={pending.impact} />}</MoneyActionConfirm>
  );
  const locked = !!pending || !!busy;
  const options = Object.entries(potNames).map(([key, name]) => <option key={key} value={key}>{name}</option>);
  const waiting = money?.changes.filter(change => change.status === 'pending') ?? [], decided = money?.changes.filter(change => change.status !== 'pending') ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className={styles.title}><Wallet size={18} aria-hidden="true" /> Reward money</CardTitle>
        <CardDescription>Only Platform Admins see this. Two of you must agree before money, targets or limits change.</CardDescription>
      </CardHeader>
      <CardContent className={styles.content}>
        {loadError && <ActionFeedback variant="destructive" title="Reward money could not be loaded." action={<Button variant="outline" loading={loading} onClick={() => void load()}>Try again</Button>} />}
        {!money && !loadError && <div role="status" aria-label="Loading reward money" className={styles.pots}>{[1, 2, 3, 4].map(key => <Skeleton key={key} className={styles.loading} />)}</div>}
        {money && (
          <>
            {money.waiting.people > 0 && <ActionFeedback variant="warning" title={`${money.waiting.people} ${money.waiting.people === 1 ? 'person is' : 'people are'} waiting to claim`}>They need {usd(money.waiting.costCents)} in the Bonus ads pot.</ActionFeedback>}
            {money.compareWithRealMoney && <ActionFeedback variant="warning" title="The pots are large now">Check that CRIMFIG’s bank and Paystack balances hold at least this much.</ActionFeedback>}
            {money.owedCents > 0 && <ActionFeedback variant="info" title={`${usd(money.owedCents)} goes back first`}>Some ad spend was refunded, so the next refills pay this back.</ActionFeedback>}

            <ul className={styles.pots} role="list">
              {money.pots.map(item => {
                const at = `refills:${item.pot}`, paused = item.refillsPaused || money.allRefillsPaused;
                return (
                  <li key={item.pot} className={styles.pot}>
                    <div className={styles.row}><h3>{item.name}</h3><Badge variant={paused ? 'outline' : 'success'}>{paused ? 'Refills paused' : 'Refills on'}</Badge></div>
                    <p className={styles.left}><strong>{usd(item.leftCents)}</strong> left to give</p>
                    <progress aria-label={`${item.name}: ${usd(item.totalCents)} of ${usd(item.fullAtCents)}`} value={Math.min(item.totalCents, item.fullAtCents)} max={Math.max(1, item.fullAtCents)} />
                    <dl>
                      <div><dt>Total</dt><dd>{usd(item.totalCents)}</dd></div>
                      <div><dt>Already promised</dt><dd>{usd(item.promisedCents)}</dd></div>
                      {item.pot === 'rewards_fund_available' && <div><dt>Kept for safety</dt><dd>{usd(item.keptForSafetyCents)}</dd></div>}
                      <div><dt>Refills stop at</dt><dd>{usd(item.fullAtCents)}</dd></div>
                      {item.daysLeft !== null && <div data-low={item.daysLeft < 30 || undefined}><dt>Days left</dt><dd>{item.daysLeft}</dd></div>}
                    </dl>
                    {feedback(at)}{confirmation(at)}
                    {money.can.pause && !money.allRefillsPaused && pending?.at !== at && (
                      <Button size="sm" variant="outline" disabled={locked} aria-label={`${item.refillsPaused ? 'Start' : 'Pause'} refills: ${item.name}`} onClick={() => pause(item.pot, item.name, !item.refillsPaused)}>
                        {item.refillsPaused ? <PlayCircle size={14} aria-hidden="true" /> : <PauseCircle size={14} aria-hidden="true" />}{item.refillsPaused ? 'Start refills' : 'Pause refills'}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>

            <section className={styles.section} aria-label="Refills and limits">
              <p>After a publisher is paid, <strong>{money.sharePercent}%</strong> of CRIMFIG’s share refills the pots in this order.</p>
              <p>Limits on new ad credit claims. A day: <strong>{limitText(money.limits.dailyCents)}</strong>. 30 days: <strong>{limitText(money.limits.monthlyCents)}</strong>.</p>
              {feedback('refills:all')}{confirmation('refills:all')}
              {money.can.pause && pending?.at !== 'refills:all' && <div><Button size="sm" variant="outline" disabled={locked} onClick={() => pause('all', 'All pots', !money.allRefillsPaused)}>{money.allRefillsPaused ? 'Start all refills' : 'Pause all refills'}</Button></div>}
            </section>

            {waiting.length > 0 && (
              <section className={styles.section} aria-label="Waiting for approval">
                <h3>Waiting for approval</h3>
                <ul className={styles.requests} role="list">
                  {waiting.map(request => {
                    const at = `approve:${request.id}`;
                    return (
                      <li key={request.id} className={styles.request}>
                        <h4>{describe(request.change)}</h4>
                        <p>{request.own ? 'You' : request.askedBy} asked on <DateTime value={request.askedAt} time />. Ends <DateTime value={request.endsAt} time />. Reason: {request.reason}</p>
                        {request.askerHasRewards && <ActionFeedback variant="info" title={request.own ? 'You have rewards on your own account' : 'This person has rewards on their own account'}>They could gain from a change like this.</ActionFeedback>}
                        {request.problem && <ActionFeedback variant="warning" title="This cannot be approved now">{request.problem}</ActionFeedback>}
                        {request.numbersChanged && <ActionFeedback variant="warning" title="The numbers changed since this was asked">The table shows the newest ones.</ActionFeedback>}
                        <Impact rows={request.impact ?? request.askedImpact} />
                        {feedback(at)}{confirmation(at)}
                        {pending?.at !== at && (request.own || request.canApprove) && (
                          refusing === request.id ? (
                            <div className={styles.fields}>
                              <Field label="Reason (optional)"><Input value={refusal} maxLength={500} onChange={event => setRefusal(event.target.value)} /></Field>
                              <div className={styles.actions}><Button variant="destructive" loading={busy === at} onClick={() => void close(request)}>{request.own ? 'Take back' : 'Refuse'}</Button><Button variant="outline" disabled={locked} onClick={() => setRefusing(undefined)}>Cancel</Button></div>
                            </div>
                          ) : (
                            <div className={styles.actions}>
                              {request.canApprove && request.numbers && <Button disabled={locked} onClick={() => approve(request)}>Approve</Button>}
                              <Button variant="outline" disabled={locked} onClick={() => { setRefusal(''); setRefusing(request.id); }}>{request.own ? 'Take back' : 'Refuse'}</Button>
                            </div>
                          )
                        )}
                        {!request.own && !request.canApprove && <p>A different Platform Admin with Ads Finance or Withdrawal approvals must decide.</p>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            {notice?.at.startsWith('approve:') && !waiting.some(request => notice.at === `approve:${request.id}`) && feedback(notice.at)}

            {money.can.ask && (
              <section className={styles.section} aria-label="Ask for a change">
                <h3>Ask for a change</h3>
                {confirmation('ask')}
                {pending?.at !== 'ask' && (
                  <form onSubmit={preview} className={styles.fields}>
                    <Field label="Change">
                      <Select value={type} onChange={event => { setType(event.target.value as Change['type']); setAmount(''); setSecond(''); setNotice(undefined); }}>
                        <option value="add_money">Add money to a pot</option><option value="move_money">Move money between pots</option><option value="pot_target">Change a pot’s target</option>
                        <option value="refill_share">Change how much refills the pots</option><option value="claim_limits">Limit new ad credit claims</option>
                      </Select>
                    </Field>
                    {type === 'move_money' && <Field label="From"><Select value={from} onChange={event => setFrom(event.target.value as PotKey)}>{options}</Select></Field>}
                    {(type === 'add_money' || type === 'move_money' || type === 'pot_target') && <Field label={type === 'move_money' ? 'To' : 'Pot'}><Select value={pot} onChange={event => setPot(event.target.value as PotKey)}>{options}</Select></Field>}
                    <Field label={type === 'refill_share' ? 'Percent of CRIMFIG’s share' : type === 'claim_limits' ? 'Most a day, in dollars' : type === 'pot_target' ? 'New target, in dollars' : 'Amount, in dollars'}
                      hint={type === 'claim_limits' ? 'Leave empty for no limit.' : type === 'add_money' || type === 'move_money' ? 'Up to $500 at a time and $1,000 in 24 hours.' : undefined}>
                      <Input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} />
                    </Field>
                    {type === 'claim_limits' && <Field label="Most in 30 days, in dollars" hint="Leave empty for no limit."><Input inputMode="decimal" value={second} onChange={event => setSecond(event.target.value)} /></Field>}
                    <Field label="Reason (optional)"><Input maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></Field>
                    <div className={styles.actions}><Button type="submit" loading={busy === 'ask'} disabled={locked}>See old and new numbers</Button></div>
                  </form>
                )}
                {feedback('ask')}
              </section>
            )}

            {(decided.length > 0 || money.moves.length > 0 || money.pauses.length > 0 || transfers.length > 0) && (
              <details className={styles.history}>
                <summary>History</summary>
                <ul role="list">
                  {decided.map(request => (
                    <li key={request.id}>
                      <div className={styles.row}><strong>{describe(request.change)}</strong><Badge variant="outline">{statusNames[request.status]}</Badge></div>
                      <p>Asked by {request.askedBy} on <DateTime value={request.askedAt} time />. Reason: {request.reason}</p>
                      {request.decidedBy && <p>{statusNames[request.status]} by {request.decidedBy}{request.decidedAt && <> on <DateTime value={request.decidedAt} time /></>}.{request.decisionReason && ` Reason: ${request.decisionReason}`}</p>}
                      <Impact rows={request.approvedImpact ?? request.askedImpact} oldLabel="Before" />
                    </li>
                  ))}
                  {money.pauses.map(item => <li key={item.id}><strong>{item.pot}: refills {item.paused ? 'paused' : 'started'}</strong><p>{item.by} on <DateTime value={item.createdAt} time />. Reason: {item.reason}</p></li>)}
                  {money.moves.map(item => <li key={item.id}><strong>{moveNames[item.kind]}: {usd(item.amountCents)}</strong><p>{[item.from && `from ${item.from}`, item.to && `to ${item.to}`].filter(Boolean).join(' ')} on <DateTime value={item.createdAt} time /></p></li>)}
                  {transfers.map(item => <li key={item.id}><strong>{usd(item.amountCents)} to {potNames[item.toReserve] ?? item.toReserve}</strong><p>{potNames[item.fromReserve] ? `From ${potNames[item.fromReserve]}` : 'Money added'} on <DateTime value={item.createdAt} time />. Reason: {item.reason}</p></li>)}
                </ul>
              </details>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
