'use client';

import { Suspense, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthBrandHeader } from '@/components/AuthBrandHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { confirmDeletionLink, DeletionError } from '@/lib/account-deletion';

/** Opened from an email. Nothing changes until the button is pressed, because mail scanners open links too. */
function ConfirmDeletion() {
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'ask' | 'sending' | 'done'>('ask'), [error, setError] = useState(''), [agreed, setAgreed] = useState(false);
  const flight = useRef(false);
  async function confirm() {
    if (!token || flight.current) return;
    flight.current = true; setState('sending'); setError('');
    try { await confirmDeletionLink(token, agreed); setState('done'); }
    catch (problem) { setState('ask'); setError(problem instanceof DeletionError ? problem.message : 'Something went wrong. Try again.'); }
    finally { flight.current = false; }
  }
  return <>
    <AuthBrandHeader title="Delete your account" appearance="light" />
    <div className="auth-verify-actions">
      {state === 'done' ? <Alert variant="success">Thank you. We received your request and will email you about it.</Alert>
        : !token ? <Alert variant="info">This link is not complete. Open it again from the email.</Alert>
        : <>
          <p className="auth-entry-help">Did you ask us to delete your CrimFig account? This deletes your profile, ads, files and sign-in details for good. If not, close this page. Nothing will change.</p>
          <label className="tw:text-body"><input type="checkbox" className="tw:mr-2" checked={agreed} disabled={state === 'sending'} onChange={event => setAgreed(event.target.checked)} />
            <span>If less than $5 is left in my wallet, close my account anyway. (Optional)</span></label>
          {error && <Alert variant="destructive">{error}</Alert>}
          <Button type="button" variant="destructive" loading={state === 'sending'} disabled={state === 'sending'} onClick={() => void confirm()}>{state === 'sending' ? 'Sending…' : 'Yes, delete my account'}</Button>
        </>}
      <Button asChild variant="outline"><Link href="/login">Sign in</Link></Button>
    </div>
  </>;
}
export default function DeleteAccountPage() {
  return <main className="auth-entry auth-verify-email" data-theme="light"><Card className="auth-entry-card"><Suspense fallback={<p role="status" className="auth-entry-help">Loading…</p>}><ConfirmDeletion /></Suspense></Card></main>;
}
