'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { dollars, errorText, idTypes, partnerLinks, type IdType } from '../../partner-links/partner-links.local';
import styles from '../../partner-links/partner-links.local.module.css';

type IdCheck = 'not_started' | 'waiting' | 'passed' | 'failed';
interface Me { idCheck: IdCheck; reason: string | null }
interface Offer {
  id: string; title: string; page: string; conversion: string; commissionUsdCents: number;
  available: boolean; link: { path: string; openings: number } | null;
}

function IdCheckForm({ reason, onSent }: { reason: string | null; onSent: (me: Me) => void }) {
  const [fullName, setFullName] = useState('');
  const [idType, setIdType] = useState<IdType>('nin');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [promisesLabels, setPromisesLabels] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(''); setChecking(true);
    try {
      onSent(await partnerLinks<Me>('me', 'POST', { fullName, dateOfBirth, country: 'NG', idType, idNumber, promisesLabels }));
    } catch (problem) { setError(errorText(problem)); setChecking(false); }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Become a partner</CardTitle>
        <p className="cf-muted">For people in Nigeria aged 18 or older. You do not need a website.</p>
      </CardHeader>
      <CardContent>
        <form className="cf-section" noValidate onSubmit={submit}>
          {reason && <ActionFeedback variant="destructive" title="We could not confirm your ID">{reason}</ActionFeedback>}
          <div className={styles.fields}>
            <Field label="Full name" required hint="As it is on your ID.">
              <Input autoComplete="off" maxLength={120} value={fullName} onChange={event => setFullName(event.target.value)} />
            </Field>
            <Field label="Date of birth" required>
              <Input type="date" autoComplete="off" value={dateOfBirth} onChange={event => setDateOfBirth(event.target.value)} />
            </Field>
            <Field label="Type of ID" required>
              <Select value={idType} onChange={event => setIdType(event.target.value as IdType)}>
                {Object.entries(idTypes).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </Select>
            </Field>
            <Field label="ID number" required hint="Make one up that starts with TEST-. Never use a real one here.">
              <Input autoComplete="off" maxLength={30} placeholder="TEST-12345" value={idNumber} onChange={event => setIdNumber(event.target.value)} />
            </Field>
          </div>
          <Checkbox checked={promisesLabels} onChange={event => setPromisesLabels(event.target.checked)}
            label="I will mark every post with my link as a paid promotion." />
          <div className={styles.actions}><Button type="submit" loading={checking} disabled={checking}>Send my details</Button></div>
          {error && <ActionFeedback variant="destructive" title={error} />}
        </form>
      </CardContent>
    </Card>
  );
}

function OfferCard({ offer, onSaved }: { offer: Offer; onSaved: (offer: Offer) => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ variant: 'success' | 'destructive'; title: string } | null>(null);
  const address = offer.link ? new URL(offer.link.path, window.location.origin).href : '';
  const message = `Paid promotion: ${offer.title}. I may earn a commission if you use this link. ${address}`;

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
        <p className="cf-muted">The advertiser pays {dollars(offer.commissionUsdCents)} for each confirmed result: {offer.conversion}. Your share of it is not set yet.</p>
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
  const [me, setMe] = useState<Me | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try {
      const current = await partnerLinks<Me>('me');
      if (current.idCheck === 'passed') setOffers(await partnerLinks<Offer[]>('offers'));
      setMe(current);
    } catch (problem) { setError(errorText(problem)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className="cf-page-title">Partner links</h1>
        <p className="cf-muted">Share a link and earn when someone does what the advertiser asks, such as placing an order. Clicks do not earn money.</p>
      </header>
      <ActionFeedback variant="info" title="Test version on this computer">Use made-up details only. No money moves.</ActionFeedback>
      {error ? <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} />
        : !me ? <div role="status" aria-label="Loading"><Skeleton className={styles.loading} /></div>
        : me.idCheck === 'waiting' ? <Card>
          <CardHeader>
            <div className={styles.heading}><CardTitle>We are checking your ID</CardTitle><Badge variant="warning">Waiting</Badge></div>
            <p className="cf-muted">CrimFig staff check your details. You can get links after they pass.</p>
          </CardHeader>
          <CardContent><Button type="button" variant="outline" onClick={() => void load()}>Check again</Button></CardContent>
        </Card>
        : me.idCheck !== 'passed' ? <IdCheckForm reason={me.reason} onSent={setMe} />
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
