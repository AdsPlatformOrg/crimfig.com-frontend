'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { conversionNames, dollars, errorText, partnerLinks, type ConversionType } from '../../partner-links/partner-links.local';
import styles from '../../partner-links/partner-links.local.module.css';

type IdCheck = 'not_started' | 'passed' | 'failed';
interface Offer {
  id: string; title: string; page: string; conversionType: ConversionType; commissionUsdCents: number;
  available: boolean; link: { path: string; openings: number } | null;
}

function IdCheckForm({ failed, onChecked }: { failed: boolean; onChecked: (result: IdCheck) => void }) {
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [testId, setTestId] = useState('');
  const [promisesLabels, setPromisesLabels] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(failed ? 'The ID check did not pass. You can try again.' : '');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(''); setChecking(true);
    try {
      const { idCheck } = await partnerLinks<{ idCheck: IdCheck }>('me', 'POST', { dateOfBirth, country: 'NG', testId: testId.trim(), promisesLabels });
      if (idCheck === 'failed') setError('The ID check did not pass. You can try again.');
      else onChecked(idCheck);
    } catch (problem) { setError(errorText(problem)); } finally { setChecking(false); }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Become a partner</CardTitle>
        <p className="cf-muted">For people in Nigeria aged 18 or older. You do not need a website.</p>
      </CardHeader>
      <CardContent>
        <form className="cf-section" noValidate onSubmit={submit}>
          <div className={styles.fields}>
            <Field label="Date of birth" required hint="Used for the age check only. It is not saved.">
              <Input type="date" autoComplete="off" value={dateOfBirth} onChange={event => setDateOfBirth(event.target.value)} />
            </Field>
            <Field label="Test ID" required hint="Type TEST-PASS or TEST-FAIL. Never type a real ID number here.">
              <Input autoComplete="off" value={testId} onChange={event => setTestId(event.target.value)} />
            </Field>
          </div>
          <Checkbox checked={promisesLabels} onChange={event => setPromisesLabels(event.target.checked)}
            label="I will mark every post with my link as a paid promotion." />
          <div className={styles.actions}><Button type="submit" loading={checking} disabled={checking}>Check my ID</Button></div>
          {error && <ActionFeedback variant="destructive" title={error} />}
        </form>
      </CardContent>
    </Card>
  );
}

function OfferCard({ offer, onSaved }: { offer: Offer; onSaved: (offer: Offer) => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ variant: 'success' | 'destructive'; title: string } | null>(null);
  const action = offer.conversionType === 'sale' ? 'buy' : 'sign up';
  const address = offer.link ? new URL(offer.link.path, window.location.origin).href : '';
  const message = `Paid promotion: ${offer.title}. I may earn a commission if you ${action} through this link. ${address}`;

  async function getLink() {
    setBusy(true); setResult(null);
    try { onSaved(await partnerLinks<Offer>(`offers/${offer.id}/link`, 'POST')); }
    catch (error) { setResult({ variant: 'destructive', title: errorText(error) }); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(message); setResult({ variant: 'success', title: 'Message copied.' }); }
    catch { setResult({ variant: 'destructive', title: 'Could not copy. Select the message and copy it yourself.' }); }
  }

  return (
    <Card>
      <CardHeader>
        <div className={styles.heading}>
          <CardTitle>{offer.title}</CardTitle>
          {!offer.available && <Badge variant="warning">Stopped</Badge>}
        </div>
        <p className="cf-muted">The advertiser pays {dollars(offer.commissionUsdCents)} for each confirmed {conversionNames[offer.conversionType]}. Your share of it is not set yet.</p>
      </CardHeader>
      <CardContent className="cf-section">
        <p className={`cf-muted ${styles.address}`}>Opens {offer.page}</p>
        {!offer.available ? <p className="cf-muted">This offer has stopped, so your link does not open.</p>
          : offer.link ? <>
            <div className={styles.message}>
              <p>{message}</p>
              <div className={styles.actions}>
                <Button type="button" onClick={() => void copy()}>Copy message</Button>
                <Button asChild variant="outline"><a href={address} target="_blank" rel="noreferrer">Open link</a></Button>
              </div>
            </div>
            <p className="cf-muted cf-numeric">Opened {offer.link.openings === 1 ? '1 time' : `${offer.link.openings} times`}. Openings do not earn money.</p>
          </> : <div className={styles.actions}><Button type="button" loading={busy} disabled={busy} onClick={() => void getLink()}>Get my link</Button></div>}
        {result && <ActionFeedback variant={result.variant} title={result.title} />}
      </CardContent>
    </Card>
  );
}

export default function PartnerPage() {
  const [idCheck, setIdCheck] = useState<IdCheck | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try {
      const me = await partnerLinks<{ idCheck: IdCheck }>('me');
      if (me.idCheck === 'passed') setOffers(await partnerLinks<Offer[]>('offers'));
      setIdCheck(me.idCheck);
    } catch (problem) { setError(errorText(problem)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className="cf-page-title">Partner links</h1>
        <p className="cf-muted">Share a link and earn when someone buys or signs up. Clicks do not earn money.</p>
      </header>
      <ActionFeedback variant="info" title="Test version on this computer">The ID check is pretend, and no money moves.</ActionFeedback>
      {error ? <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} />
        : !idCheck ? <div role="status" aria-label="Loading"><Skeleton className={styles.loading} /></div>
        : idCheck !== 'passed' ? <IdCheckForm failed={idCheck === 'failed'} onChecked={() => { setIdCheck(null); void load(); }} />
        : <>
          <div className={styles.heading}>
            <h2 className="cf-section-title">Offers</h2>
            <Badge variant="success">ID check passed</Badge>
          </div>
          {!offers?.length ? <p className="cf-empty-state">No offers yet. New ones appear here when advertisers start them.</p>
            : offers.map(offer => <OfferCard key={offer.id} offer={offer}
                onSaved={saved => setOffers(current => current!.map(item => item.id === saved.id ? saved : item))} />)}
        </>}
    </div>
  );
}
