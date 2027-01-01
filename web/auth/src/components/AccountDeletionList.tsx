'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DateTime } from '../../../../shared/ui/datetime/DateTime';
import { addDeletion, daysLeft, DeletionError, loadDeletions, STATE_LABELS, type DeletionCase } from '../lib/account-deletion';
import { Alert, Badge, Button, Card, Input } from './ui';

const today = () => new Date().toISOString().slice(0, 10);
export function AccountDeletionList() {
  const [group, setGroup] = useState<'open' | 'finished'>('open'), [cases, setCases] = useState<DeletionCase[] | null>(null), [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false), [email, setEmail] = useState(''), [received, setReceived] = useState(today), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const turn = useRef(0);
  const load = useCallback(async (next: 'open' | 'finished') => {
    const mine = ++turn.current; setFailed(false); setCases(null);
    try { const result = await loadDeletions(next); if (mine === turn.current) setCases(result.cases); } catch { if (mine === turn.current) setFailed(true); }
  }, []);
  useEffect(() => { void load(group); const turns = turn; return () => { turns.current++; }; }, [group, load]);
  async function add(event: React.FormEvent) {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      // Today means now. An earlier day counts from its start, so the deadline is never later than it should be.
      const result = await addDeletion({ email: email.trim(), source: 'email', receivedAt: received === today() ? new Date().toISOString() : `${received}T00:00:00.000Z` });
      setNotice(result.joined ? 'This account already has an open request. Its first date was kept.' : 'Request added. We emailed the account owner a link to confirm it.');
      setAdding(false); setEmail(''); setReceived(today()); if (group === 'open') await load('open'); else setGroup('open');
    } catch (problem) { setError(problem instanceof DeletionError ? problem.message : 'The request could not be added. Try again.'); }
    finally { setBusy(false); }
  }
  return <main className="tw:mx-auto tw:flex tw:w-full tw:max-w-[960px] tw:flex-col tw:gap-5 tw:px-4 tw:py-6 tw:sm:px-6">
    <div><Button asChild variant="outline" size="sm"><Link href="/admin">Back to Admin</Link></Button></div>
    <header className="tw:flex tw:flex-wrap tw:items-end tw:justify-between tw:gap-3"><div><h1 className="tw:m-0 tw:text-title tw:font-semibold tw:text-ink">Account deletions</h1>
      <p className="tw:mb-0 tw:mt-1 tw:text-body tw:text-ink-secondary">Each request must be finished within 28 days. Two admins must approve it.</p></div>
      {!adding && <Button type="button" onClick={() => { setAdding(true); setNotice(''); }}>Add a request</Button>}</header>
    {notice && <Alert variant="success">{notice}</Alert>}
    {adding && <Card className="tw:p-5"><form className="tw:flex tw:flex-col tw:gap-4" aria-busy={busy} onSubmit={event => void add(event)}>
      <h2 className="tw:m-0 tw:text-section tw:font-semibold tw:text-ink">Add a request that came by email</h2>
      <div className="tw:grid tw:gap-4 tw:sm:grid-cols-2"><label className="tw:flex tw:flex-col tw:gap-2 tw:text-body tw:font-medium tw:text-ink">Email address of the account<Input type="email" required maxLength={255} autoComplete="off" value={email} disabled={busy} onChange={event => setEmail(event.target.value)} /></label>
        <label className="tw:flex tw:flex-col tw:gap-2 tw:text-body tw:font-medium tw:text-ink">Day it arrived<Input type="date" required max={today()} value={received} disabled={busy} onChange={event => setReceived(event.target.value)} /></label></div>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="tw:flex tw:flex-wrap tw:gap-3"><Button type="submit" loading={busy} disabled={busy}>{busy ? 'Adding…' : 'Add request'}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { setAdding(false); setError(''); }}>Cancel</Button></div>
    </form></Card>}
    <div role="group" aria-label="Show" className="tw:flex tw:gap-2">{(['open', 'finished'] as const).map(value => <Button key={value} type="button" size="sm" variant={group === value ? 'secondary' : 'ghost'} aria-pressed={group === value} onClick={() => setGroup(value)}>{value === 'open' ? 'Open' : 'Finished'}</Button>)}</div>
    {failed ? <Alert variant="destructive"><span className="tw:flex-1">The requests could not be loaded.</span><Button type="button" variant="outline" size="sm" onClick={() => void load(group)}>Try again</Button></Alert>
      : !cases ? <p role="status" className="tw:text-body tw:text-ink-secondary">Loading…</p>
      : !cases.length ? <Card className="tw:p-6 tw:text-body tw:text-ink-secondary">{group === 'open' ? 'No open requests.' : 'No finished requests.'}</Card>
      : <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-3 tw:p-0">{cases.map(row => <li key={row.id}><Card className="tw:flex tw:flex-col tw:gap-3 tw:p-4 tw:sm:flex-row tw:sm:items-center tw:sm:justify-between">
        <div className="tw:min-w-0"><p className="tw:m-0 tw:break-words tw:text-body tw:font-semibold tw:text-ink">{row.email ?? `Account ${row.userId}`}</p>
          <p className="tw:mb-0 tw:mt-1 tw:text-label tw:text-ink-secondary">{row.finishedAt ? <>Finished <DateTime value={row.finishedAt} /></> : <>{daysLeft(row.dueAt)}, due <DateTime value={row.dueAt} /></>}</p></div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3"><Badge variant={row.state === 'approved_once' || row.state === 'to_review' ? 'default' : 'secondary'}>{STATE_LABELS[row.state]}</Badge>
          <Button asChild size="sm" variant="outline"><Link href={`/admin/deletions/${row.id}`} aria-label={`Open the request for ${row.email ?? row.userId}`}>Open</Link></Button></div>
      </Card></li>)}</ul>}
  </main>;
}
