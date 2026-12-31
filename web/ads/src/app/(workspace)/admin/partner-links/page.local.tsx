'use client';

import { useCallback, useEffect, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { errorText, idTypes, partnerLinks, type IdType } from '../../partner-links/partner-links.local';
import styles from '../../partner-links/partner-links.local.module.css';

interface Waiting { submissionId: string; email: string; submittedAt: string }
interface Details { fullName: string; dateOfBirth: string; idType: IdType; idNumber: string; usedByAnotherAccount: boolean }

function IdCheck({ person, onDecided }: { person: Waiting; onDecided: (message: string) => void }) {
  const [details, setDetails] = useState<Details | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [busy, setBusy] = useState<'open' | 'pass' | 'refuse' | null>(null);
  const [error, setError] = useState('');

  async function open() {
    setError(''); setBusy('open');
    try { setDetails(await partnerLinks<Details>(`id-checks/${person.submissionId}/details`, 'POST')); }
    catch (problem) { setError(errorText(problem)); } finally { setBusy(null); }
  }
  async function decide(passed: boolean) {
    const problem = !passed && reason.trim().length < 5 ? 'Tell the person what to correct.' : '';
    setReasonError(problem); setError('');
    if (problem) return;
    setBusy(passed ? 'pass' : 'refuse');
    try {
      await partnerLinks(`id-checks/${person.submissionId}/decision`, 'POST', passed ? { passed } : { passed, reason });
      onDecided(`${person.email}: ${passed ? 'ID passed.' : 'ID refused. They can send new details.'}`);
    } catch (failure) { setError(errorText(failure)); setBusy(null); }
  }

  return (
    <Card>
      <CardHeader>
        <div className={styles.heading}><CardTitle className={styles.address}>{person.email}</CardTitle><Badge variant="warning">Waiting</Badge></div>
        <p className="cf-muted">Sent {new Date(person.submittedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
      </CardHeader>
      <CardContent className="cf-section">
        {!details ? <div className={styles.actions}><Button type="button" variant="outline" loading={busy === 'open'} disabled={!!busy} onClick={() => void open()}>Show details</Button></div> : <>
          <dl className={styles.details}>
            <div><dt>Full name</dt><dd>{details.fullName}</dd></div>
            <div><dt>Date of birth</dt><dd>{new Date(`${details.dateOfBirth}T00:00:00Z`).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })}</dd></div>
            <div><dt>{idTypes[details.idType]} number</dt><dd>{details.idNumber}</dd></div>
          </dl>
          {details.usedByAnotherAccount && <ActionFeedback variant="warning" title="Another account used this ID">Only one account can pass with it.</ActionFeedback>}
          <Field label="Reason, if you refuse" hint="The person sees this." error={reasonError}>
            <Input autoComplete="off" maxLength={300} value={reason} onChange={event => setReason(event.target.value)} />
          </Field>
          <div className={styles.actions}>
            <Button type="button" loading={busy === 'pass'} disabled={!!busy} onClick={() => void decide(true)}>Pass ID</Button>
            <Button type="button" variant="outline" loading={busy === 'refuse'} disabled={!!busy} onClick={() => void decide(false)}>Refuse ID</Button>
          </div>
        </>}
        {error && <ActionFeedback variant="destructive" title={error} />}
      </CardContent>
    </Card>
  );
}

export default function AdminPartnerPage() {
  const [people, setPeople] = useState<Waiting[] | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setPeople(await partnerLinks<Waiting[]>('id-checks')); } catch (problem) { setError(errorText(problem)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className="cf-page-title">Partner ID checks</h1>
        <p className="cf-muted">Check each person before they can get partner links. Every look at someone&apos;s details is recorded.</p>
      </header>
      {done && <ActionFeedback variant="success" title={done} />}
      {error ? <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} />
        : !people ? <div role="status" aria-label="Loading"><Skeleton className={styles.loading} /></div>
        : people.length === 0 ? <p className="cf-empty-state">Nobody is waiting for an ID check.</p>
        : people.map(person => <IdCheck key={person.submissionId} person={person}
            onDecided={message => { setDone(message); setPeople(current => current!.filter(item => item.submissionId !== person.submissionId)); }} />)}
    </div>
  );
}
