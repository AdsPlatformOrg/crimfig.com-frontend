'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { CodeInput } from '../../../../shared/ui/code-input/CodeInput';
import { DateTime } from '../../../../shared/ui/datetime/DateTime';
import { blockerText, confirmDeletion, daysLeft, decideDeletion, DeletionError, loadDeletion, openClosedRecord, runDeletionStep, STATE_LABELS, STEP_LABELS, stepStatus, type ClosedRecord, type DeletionDetail } from '../lib/account-deletion';
import { Alert, Badge, Button, Card } from './ui';

const DELETED: [string, string][] = [['profile', 'Name, photo and profile'], ['sessions', 'Signed-in devices'], ['cards', 'Saved cards'], ['unusedBanks', 'Bank accounts never paid to'], ['campaigns', 'Campaign names and details'], ['ads', 'Ads and their files'], ['websites', 'Websites and apps'], ['tickets', 'Support tickets']];
const KEPT: [string, string][] = [['payments', 'Payment records'], ['paidBanks', 'Bank accounts we paid to'], ['billingTickets', 'Billing support tickets'], ['rewards', 'Reward records'], ['lockedRecord', 'Locked record of name, email and country']];
const SOURCES = { profile: 'The account owner, in their profile', ticket: 'A support ticket', email: 'An email to us' }, PROOF = { password: 'Entered their password', email_link: 'Opened the link we emailed' };
const h2 = 'tw:m-0 tw:text-section tw:font-semibold tw:text-ink', body = 'tw:m-0 tw:text-body tw:text-ink-secondary';
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="tw:flex tw:flex-col tw:gap-1 tw:sm:flex-row tw:sm:gap-4"><dt className="tw:text-body tw:text-ink-secondary tw:sm:w-44 tw:sm:shrink-0">{label}</dt><dd className="tw:m-0 tw:min-w-0 tw:break-words tw:text-body tw:text-ink">{children}</dd></div>;
const Counts = ({ title, items, counts }: { title: string; items: [string, string][]; counts: Record<string, number> }) => <Card className="tw:flex tw:flex-col tw:gap-3 tw:p-5"><h2 className={h2}>{title}</h2>
  {items.some(([key]) => counts[key]) ? <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-2 tw:p-0">{items.filter(([key]) => counts[key]).map(([key, label]) => <li key={key} className="tw:flex tw:justify-between tw:gap-3 tw:text-body tw:text-ink"><span>{label}</span><span className="tw:text-ink-secondary">{counts[key]}</span></li>)}</ul> : <p className={body}>Nothing.</p>}</Card>;

/** The name, email and country kept with payment records. Every viewing is saved, so it is never loaded by itself. */
function ClosedRecordCard({ id }: { id: string }) {
  const [reason, setReason] = useState(''), [record, setRecord] = useState<ClosedRecord | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function open() {
    if (busy) return;
    setBusy(true); setError('');
    try { setRecord(await openClosedRecord(id, reason.trim())); setReason(''); } catch (problem) { setError(problem instanceof DeletionError ? problem.message : 'The record could not be opened.'); } finally { setBusy(false); }
  }
  return <Card className="tw:flex tw:flex-col tw:gap-3 tw:p-5"><h2 className={h2}>Locked record</h2>
    {record ? <><dl className="tw:m-0 tw:flex tw:flex-col tw:gap-3"><Row label="Name">{record.name ?? 'Not given'}</Row><Row label="Email">{record.email}</Row><Row label="Country">{record.country ?? 'Not given'}</Row>
      {record.owedUsdCents > 0 && <Row label="Still owed to them">${(record.owedUsdCents / 100).toFixed(2)}</Row>}<Row label="Kept until"><DateTime value={record.keepUntil} /></Row></dl><div><Button type="button" variant="outline" size="sm" onClick={() => setRecord(null)}>Hide</Button></div></>
      : <form className="tw:flex tw:flex-col tw:gap-3" aria-busy={busy} onSubmit={event => { event.preventDefault(); void open(); }}>
        <p id="record-help" className={body}>We keep the name, email and country with the payment records. Your reason and the time are saved each time you open it.</p>
        <label className="tw:flex tw:flex-col tw:gap-2 tw:text-body tw:font-medium tw:text-ink">Why do you need it?<input className="cf-input" required minLength={3} maxLength={500} value={reason} disabled={busy} aria-describedby="record-help" onChange={event => setReason(event.target.value)} /></label>
        {error && <Alert variant="destructive">{error}</Alert>}<div><Button type="submit" variant="outline" loading={busy} disabled={busy || reason.trim().length < 3}>{busy ? 'Opening…' : 'Open the record'}</Button></div></form>}</Card>;
}

export function AccountDeletionCase({ id }: { id: string }) {
  const [row, setRow] = useState<DeletionDetail | null>(null), [failed, setFailed] = useState(''), [refusing, setRefusing] = useState(false), [reason, setReason] = useState(''), [code, setCode] = useState('');
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const alive = useRef(true), flight = useRef(false);
  const load = useCallback(async () => { setFailed(''); try { const next = await loadDeletion(id); if (alive.current) setRow(next); } catch (problem) { if (alive.current) setFailed(problem instanceof DeletionError && problem.status === 404 ? 'This request was not found.' : 'This request could not be loaded.'); } }, [id]);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, [load]);
  async function act(kind: string, work: () => Promise<unknown>, message: string) {
    if (flight.current) return;
    flight.current = true; setBusy(kind); setError(''); setNotice('');
    try { await work(); if (alive.current) { setNotice(message); setRefusing(false); setReason(''); } }
    catch (problem) { if (alive.current) setError(problem instanceof DeletionError ? problem.message : 'The result is not known. Refresh the page.'); }
    finally { flight.current = false; if (alive.current) { setCode(''); setBusy(''); await load(); } }
  }
  const back = <div><Button asChild variant="outline" size="sm"><Link href="/admin/deletions">Back to requests</Link></Button></div>;
  const page = (children: ReactNode) => <main className="tw:mx-auto tw:flex tw:w-full tw:max-w-[960px] tw:flex-col tw:gap-5 tw:px-4 tw:py-6 tw:sm:px-6">{back}{children}</main>;
  if (!row) return page(failed ? <Alert variant="destructive"><span className="tw:flex-1">{failed}</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Try again</Button></Alert> : <p role="status" className={body}>Loading…</p>);
  const reviewing = ['waiting_for_owner', 'to_review', 'approved_once'].includes(row.state), blocked = row.blockers.length > 0, decides = row.admin && !row.ownAccount && reviewing;
  return page(<>
    <header className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3"><div className="tw:min-w-0"><h1 className="tw:m-0 tw:break-words tw:text-title tw:font-semibold tw:text-ink">{row.email ?? 'Closed account'}</h1>
      {!row.finishedAt && <p className={`${body} tw:mt-1`}>{daysLeft(row.dueAt)}, due <DateTime value={row.dueAt} /></p>}</div><Badge>{STATE_LABELS[row.state]}</Badge></header>
    {failed && <Alert variant="warning">This page could not be refreshed. It may be out of date.</Alert>}
    {notice && <Alert variant="success">{notice}</Alert>}
    <Card className="tw:p-5"><dl className="tw:m-0 tw:flex tw:flex-col tw:gap-3">
      {row.name && <Row label="Name">{row.name}</Row>}<Row label="Account ID">{row.userId}</Row><Row label="Account opened"><DateTime value={row.accountCreatedAt} /></Row>
      <Row label="Request came from">{SOURCES[row.source]}</Row><Row label="Received"><DateTime value={row.receivedAt} /></Row>
      <Row label="Owner confirmed">{row.ownership ? <>{PROOF[row.ownership]}, <DateTime value={row.ownerConfirmedAt} /></> : 'Not yet. We emailed a link to the account address.'}</Row>
      {row.firstAdminEmail && <Row label="First approval">{row.firstAdminEmail}, <DateTime value={row.firstDecidedAt} time /></Row>}{row.secondAdminEmail && <Row label="Second approval">{row.secondAdminEmail}, <DateTime value={row.secondDecidedAt} time /></Row>}
      {row.smallBalanceAgreed && <Row label="Small balance">The owner agreed to close the account with less than $5 in the wallet.</Row>}
      {row.reason && <Row label="Reason for refusing">{row.reason}</Row>}{row.finishedAt && <Row label="Finished"><DateTime value={row.finishedAt} time /></Row>}
    </dl></Card>
    {reviewing && (blocked ? <Card className="tw:flex tw:flex-col tw:gap-3 tw:p-5"><h2 className={h2}>Finish these first</h2><ul className="tw:m-0 tw:pl-5 tw:text-body tw:text-ink">{row.blockers.map(blocker => <li key={blocker.code}>{blockerText(blocker)}</li>)}</ul></Card> : <Alert variant="info">Nothing is stopping this request.</Alert>)}
    {row.preview && <div className="tw:grid tw:gap-5 tw:sm:grid-cols-2"><Counts title="Will be deleted" items={DELETED} counts={row.preview.deleted} /><Counts title="Will be kept" items={KEPT} counts={row.preview.kept} /></div>}
    {row.steps.length > 0 && <Card className="tw:flex tw:flex-col tw:gap-3 tw:p-5"><h2 className={h2}>Steps</h2>
      {row.state === 'deleting' && <p className={body}>The account is closed. Most steps run by themselves. Do the ones marked “To do by hand”, then mark them as done. The email address is deleted last.</p>}
      <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-3 tw:p-0">{row.steps.map(step => { const label = STEP_LABELS[step.step] ?? step.step, outside = step.service === 'outside', offered = row.admin && row.state === 'deleting' && step.state === 'waiting' && (outside || step.lastErrorCode);
        return <li key={step.step} className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:text-body tw:text-ink"><span className="tw:min-w-0 tw:flex-1 tw:break-words">{label}<span className="tw:block tw:text-ink-secondary">{stepStatus(step)}</span></span>
          {offered && <Button type="button" variant="outline" size="sm" aria-label={`${outside ? 'Mark as done' : 'Try again'}: ${label}`} loading={busy === step.step} disabled={Boolean(busy)} onClick={() => void act(step.step, () => runDeletionStep(id, step.step), outside ? `Marked as done: ${label}.` : 'It will run again within a minute.')}>{outside ? 'Mark as done' : 'Try again'}</Button>}</li>; })}</ul></Card>}
    {row.admin && row.recordKept && <ClosedRecordCard id={id} />}
    {error && <Alert variant="destructive">{error}</Alert>}
    {reviewing && row.ownAccount && <Alert variant="info">This is your own account, so another admin must decide.</Alert>}
    {decides && <Card className="tw:flex tw:flex-col tw:gap-4 tw:p-5"><h2 className={h2}>Decision</h2>
      {refusing ? <form className="tw:flex tw:flex-col tw:gap-3" aria-busy={Boolean(busy)} onSubmit={event => { event.preventDefault(); void act('refuse', () => decideDeletion(id, 'refuse', reason.trim()), 'Refused. We emailed the reason to the account owner.'); }}>
        <label className="tw:flex tw:flex-col tw:gap-2 tw:text-body tw:font-medium tw:text-ink">Reason<textarea className="cf-input tw:min-h-24" required minLength={3} maxLength={500} value={reason} disabled={Boolean(busy)} aria-describedby="refuse-help" onChange={event => setReason(event.target.value)} /></label>
        <p id="refuse-help" className={body}>The account owner will read this.</p>
        <div className="tw:flex tw:flex-wrap tw:gap-3"><Button type="submit" variant="destructive" loading={busy === 'refuse'} disabled={Boolean(busy) || reason.trim().length < 3}>{busy === 'refuse' ? 'Refusing…' : 'Refuse the request'}</Button><Button type="button" variant="outline" disabled={Boolean(busy)} onClick={() => setRefusing(false)}>Back</Button></div>
      </form> : <>
        {row.state === 'waiting_for_owner' && <p className={body}>You can approve this after the owner confirms it.</p>}
        {row.state === 'approved_once' && (row.youApproved ? <p className={body}>You gave the first approval. A different admin must give the second.</p>
          : !row.deletionOn ? <p className={body}>The first approval is done. Deleting accounts is switched off for now, so the second approval is not available.</p>
          : <form className="tw:flex tw:flex-col tw:gap-3" aria-busy={Boolean(busy)} onSubmit={event => { event.preventDefault(); void act('confirm', () => confirmDeletion(id, code), 'Approved. The account is closed and its data is being deleted.'); }}>
            <label htmlFor="deletion-code" className="tw:text-body tw:font-medium tw:text-ink">Authenticator code</label><CodeInput id="deletion-code" required value={code} onChange={setCode} disabled={Boolean(busy) || blocked} aria-describedby="deletion-code-help" />
            <p id="deletion-code-help" className={body}>This closes the account now and cannot be undone.</p><div><Button type="submit" variant="destructive" loading={busy === 'confirm'} disabled={Boolean(busy) || blocked || code.length !== 6}>{busy === 'confirm' ? 'Deleting…' : 'Delete this account'}</Button></div></form>)}
        <div className="tw:flex tw:flex-wrap tw:gap-3">{row.state === 'to_review' && <Button type="button" loading={busy === 'approve'} disabled={Boolean(busy) || blocked} onClick={() => void act('approve', () => decideDeletion(id, 'approve'), 'Approved. A different admin must give the second approval.')}>{busy === 'approve' ? 'Approving…' : 'Approve'}</Button>}
          <Button type="button" variant="outline" disabled={Boolean(busy)} onClick={() => { setRefusing(true); setNotice(''); setError(''); }}>Refuse</Button></div></>}
    </Card>}
  </>);
}
