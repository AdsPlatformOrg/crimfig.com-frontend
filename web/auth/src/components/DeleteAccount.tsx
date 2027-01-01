'use client';

import { useEffect, useRef, useState } from 'react';
import { DateTime } from '../../../../shared/ui/datetime/DateTime';
import { askForDeletion, blockerText, cancelDeletion, DeletionError, loadMyDeletion, type Blocker, type OwnerRequest } from '../lib/account-deletion';
import { PasswordField } from './PasswordField';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Card } from './ui/card';

const text = 'tw:m-0 tw:text-body tw:text-ink-secondary';
/** The bottom of the profile: ask for the account to be deleted, see the request, or cancel it. */
export function DeleteAccount() {
  const [state, setState] = useState<{ request: OwnerRequest | null; blockers: Blocker[] } | null>(null);
  const [failed, setFailed] = useState(false), [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState('');
  const [password, setPassword] = useState(''), [visible, setVisible] = useState(false), [agreed, setAgreed] = useState(false);
  const flight = useRef(false), alive = useRef(true);
  const load = async () => { setFailed(false); try { const next = await loadMyDeletion(); if (alive.current) setState(next); } catch { if (alive.current) setFailed(true); } };
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, []);
  const run = async (work: () => Promise<unknown>, message: string) => {
    if (flight.current) return;
    flight.current = true; setBusy(true); setError(''); setDone('');
    try { await work(); if (!alive.current) return; setPassword(''); setVisible(false); setAsking(false); setDone(message); await load(); }
    catch (problem) { if (alive.current) { setPassword(''); setError(problem instanceof DeletionError ? problem.code === 'PASSWORD_REJECTED' ? 'That password is not right. Try again.' : problem.message : 'Something went wrong. Try again.'); } }
    finally { flight.current = false; if (alive.current) setBusy(false); }
  };
  const request = state?.request ?? null, open = request !== null && ['waiting_for_owner', 'to_review', 'approved_once', 'deleting'].includes(request.state);
  const small = state?.blockers.find(blocker => blocker.code === 'small_balance'), others = state?.blockers.filter(blocker => blocker.code !== 'small_balance') ?? [];
  const form = (label: string) => <form className="tw:flex tw:max-w-[480px] tw:flex-col tw:gap-4" aria-busy={busy} onSubmit={event => { event.preventDefault(); void run(() => askForDeletion(password, agreed), open ? 'Saved.' : 'We received your request. We also sent you an email.'); }}>
    {small && <label className="tw:flex tw:min-h-11 tw:items-start tw:gap-3 tw:text-body tw:text-ink"><input type="checkbox" className="tw:mt-1" checked={agreed} disabled={busy} onChange={event => setAgreed(event.target.checked)} />
      <span>I agree to close my account with ${((small.amountUsdCents ?? 0) / 100).toFixed(2)} still in my wallet. It is too little to withdraw.</span></label>}
    <div className="tw:flex tw:flex-col tw:gap-2"><label htmlFor="delete-account-password" className="tw:text-body tw:font-medium tw:text-ink">Your password</label>
      <PasswordField id="delete-account-password" autoComplete="current-password" required maxLength={128} visible={visible} onToggle={() => setVisible(value => !value)} value={password} disabled={busy} onChange={event => setPassword(event.target.value)} /></div>
    <div className="tw:flex tw:flex-wrap tw:gap-3"><Button type="submit" variant="destructive" loading={busy} disabled={busy || !password || Boolean(small && open && !agreed)}>{busy ? 'Sending…' : label}</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => { setAsking(false); setPassword(''); setError(''); }}>Keep my account</Button></div>
  </form>;

  return <Card id="delete-account" className="tw:flex tw:flex-col tw:gap-4 tw:p-6">
    <div><h2 className="tw:m-0 tw:text-section tw:font-semibold tw:text-ink">Delete my account</h2>
      {!open && <p className={`${text} tw:mt-1`}>This deletes your profile, ads, files and sign-in details for good. We keep payment records for as long as the law requires.</p>}</div>
    {done && <Alert variant="success">{done}</Alert>}
    {error && <Alert variant="destructive">{error}</Alert>}
    {failed ? <Alert variant="destructive"><span className="tw:flex-1">We could not load this section.</span><Button type="button" variant="outline" size="sm" onClick={() => void load()}>Try again</Button></Alert>
      : !state ? <p role="status" className={text}>Loading…</p>
      : <>
        {open && request && <p className={text}>{request.state === 'deleting' ? 'Your account is being deleted.' : request.state === 'waiting_for_owner' ? 'We received a request to delete this account. Enter your password to confirm that it came from you.'
          : <>We received your request on <DateTime value={request.receivedAt} />. We will finish it by <DateTime value={request.dueAt} />.</>}</p>}
        {!open && request?.state === 'refused' && <Alert variant="warning">Your last request was not approved. Reason: {request.reason}</Alert>}
        {(open || asking) && others.length > 0 && <div><p className="tw:m-0 tw:text-body tw:font-medium tw:text-ink">Before we can delete your account:</p>
          <ul className="tw:mb-0 tw:mt-2 tw:pl-5 tw:text-body tw:text-ink-secondary">{others.map(blocker => <li key={blocker.code}>{blockerText(blocker)}</li>)}</ul></div>}
        {asking ? form(open ? 'Confirm' : 'Ask to delete my account')
          : !open ? <div><Button type="button" variant="outline" onClick={() => { setAsking(true); setDone(''); setAgreed(false); }}>Delete my account</Button></div>
          : request?.state !== 'deleting' && <div className="tw:flex tw:flex-wrap tw:gap-3">{(small || request?.state === 'waiting_for_owner') && <Button type="button" onClick={() => { setAsking(true); setDone(''); setAgreed(false); }}>{request?.state === 'waiting_for_owner' ? 'Confirm the request' : 'Close with a small balance'}</Button>}
            <Button type="button" variant="outline" loading={busy} disabled={busy} onClick={() => void run(cancelDeletion, 'Your request was cancelled. Your account stays open.')}>{busy ? 'Cancelling…' : 'Cancel the request'}</Button></div>}
      </>}
  </Card>;
}
