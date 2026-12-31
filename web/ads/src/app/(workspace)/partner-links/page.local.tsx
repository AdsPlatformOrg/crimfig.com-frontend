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
import { centsFrom, dollars, errorText, partnerLinks, trackingStates, type Tracking } from './partner-links.local';
import styles from './partner-links.local.module.css';

type Source = 'website' | 'app';
interface Offer {
  creativeId: string; conversion: string; commissionUsdCents: number; dailyLimitUsdCents: number; returnDays: number; sources: Source[];
  active: boolean; available: boolean; hasMoney: boolean; underDailyLimit: boolean; moneyLeftUsdCents: number; hasKey: boolean; websiteTested: boolean; appTested: boolean;
  partners: number; results: number; waitingForMoney: number; stoppedByStaff: boolean; tracking: Tracking;
}
interface Campaign { id: string; title: string; running: boolean; pages: { creativeId: string; url: string }[]; offer: Offer | null }
type Result = { variant: 'success' | 'destructive'; title: string } | null;
interface PartProps { campaign: Campaign; onSaved: (campaign: Campaign) => void }

const amount = (cents?: number) => cents ? (cents / 100).toFixed(2) : '';
const AMOUNT_ERROR = 'Enter an amount from 0.01 to 9999.99.';

const EXAMPLE = `const { createHmac } = require('node:crypto');

// Call this on your server after you confirm the order.
async function sendResult(order) {
  const body = {
    event: 'confirmed',        // or 'cancelled', with a reason
    id: order.number,          // the same number is paid once
    visit: order.cfVisit,      // cf_visit from the page address
    source: 'website',         // or 'app'
    happenedAt: order.paidAt,  // 2026-12-31T10:00:00Z
  };
  const time = String(Math.floor(Date.now() / 1000));
  const text = [time, body.event, body.id, body.visit || '',
    body.source || '', body.happenedAt || '', body.reason || ''].join('\\n');
  const signature = createHmac('sha256', KEY).update(text).digest('hex');
  return fetch(ADDRESS, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CrimFig-Offer': OFFER,
      'X-CrimFig-Time': time,
      'X-CrimFig-Signature': signature,
    },
    body: JSON.stringify(body),
  });
}`;

/** Runs one action at a time and shows its result beside the button. */
function useAction() {
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState<Result>(null);
  async function run(name: string, work: () => Promise<string>) {
    setBusy(name); setResult(null);
    try { const title = await work(); setResult(title ? { variant: 'success', title } : null); }
    catch (error) { setResult({ variant: 'destructive', title: errorText(error) }); } finally { setBusy(''); }
  }
  return { busy, result, run, clear: () => setResult(null) };
}

function Terms({ campaign, onSaved }: PartProps) {
  const { offer, pages } = campaign;
  const [creativeId, setCreativeId] = useState((pages.some(page => page.creativeId === offer?.creativeId) ? offer?.creativeId : pages[0]?.creativeId) ?? '');
  const [conversion, setConversion] = useState(offer?.conversion ?? '');
  const [commission, setCommission] = useState(amount(offer?.commissionUsdCents));
  const [dailyLimit, setDailyLimit] = useState(amount(offer?.dailyLimitUsdCents));
  const [returnDays, setReturnDays] = useState(String(offer?.returnDays ?? 0));
  const [sources, setSources] = useState<Source[]>(offer?.sources ?? ['website']);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { busy, result, run, clear } = useAction();

  function save(event: FormEvent) {
    event.preventDefault();
    const commissionUsdCents = centsFrom(commission), dailyLimitUsdCents = centsFrom(dailyLimit);
    const found = {
      conversion: conversion.trim().length < 3 ? 'Say what you pay for, such as a paid order.' : '',
      commission: commissionUsdCents === null ? AMOUNT_ERROR : '',
      dailyLimit: dailyLimitUsdCents === null ? AMOUNT_ERROR : commissionUsdCents !== null && dailyLimitUsdCents < commissionUsdCents ? 'This must cover at least one commission.' : '',
      returnDays: /^\d{1,3}$/.test(returnDays) && Number(returnDays) <= 180 ? '' : 'Enter 0 to 180 days.',
      sources: sources.length ? '' : 'Choose at least one.',
    };
    setErrors(found); clear();
    if (Object.values(found).some(Boolean)) return;
    void run('save', async () => {
      onSaved(await partnerLinks<Campaign>(`campaigns/${campaign.id}/offer`, 'PUT', { creativeId, conversion, commissionUsdCents, dailyLimitUsdCents, returnDays: Number(returnDays), sources }));
      return 'Terms saved.';
    });
  }
  const choose = (source: Source, checked: boolean) => setSources(current => checked ? [...current, source] : current.filter(item => item !== source));

  return (
    <form className="cf-section" noValidate onSubmit={save}>
      <div className={styles.fields}>
        <Field className={styles.wide} label="Page to open" hint="Only approved pages from this campaign.">
          <Select value={creativeId} onChange={event => setCreativeId(event.target.value)}>
            {pages.map(page => <option key={page.creativeId} value={page.creativeId}>{page.url}</option>)}
          </Select>
        </Field>
        <Field label="Pay for each" required error={errors.conversion} hint="Any result you can confirm.">
          <Input autoComplete="off" maxLength={60} placeholder="Paid order" value={conversion} onChange={event => setConversion(event.target.value)} />
        </Field>
        <Field label="Commission in US dollars" required error={errors.commission} hint="The same for every confirmed result.">
          <Input inputMode="decimal" autoComplete="off" placeholder="5.00" value={commission} onChange={event => setCommission(event.target.value)} />
        </Field>
        <Field label="Daily limit in US dollars" required error={errors.dailyLimit} hint="New visits stop for the day when it is reached.">
          <Input inputMode="decimal" autoComplete="off" placeholder="50.00" value={dailyLimit} onChange={event => setDailyLimit(event.target.value)} />
        </Field>
        <Field label="Days a customer can return it" required error={errors.returnDays} hint="Earnings are held for 30 days, or longer if this is longer.">
          <Input inputMode="numeric" autoComplete="off" value={returnDays} onChange={event => setReturnDays(event.target.value)} />
        </Field>
        <fieldset className={`${styles.choices} ${styles.wide}`}>
          <legend className="cf-field-label">Where results happen</legend>
          <Checkbox label="My website" checked={sources.includes('website')} onChange={event => choose('website', event.target.checked)} />
          <Checkbox label="My mobile app" checked={sources.includes('app')} onChange={event => choose('app', event.target.checked)} />
          {errors.sources && <p className="cf-field-error" role="alert">{errors.sources}</p>}
        </fieldset>
      </div>
      <div className={styles.actions}><Button type="submit" variant={offer ? 'outline' : 'default'} loading={busy === 'save'} disabled={!!busy}>{offer ? 'Save terms' : 'Save and continue'}</Button></div>
      {result && <ActionFeedback variant={result.variant} title={result.title} />}
    </form>
  );
}

function TrackingPart({ campaign, onSaved, reload }: PartProps & { reload: () => Promise<void> }) {
  const offer = campaign.offer!;
  const [connection, setConnection] = useState('');
  const [test, setTest] = useState<{ source: Source; page: string } | null>(null);
  const { busy, result, run } = useAction();
  const state = trackingStates[offer.tracking.status];

  const makeKey = () => run('key', async () => {
    const { offerId, key } = await partnerLinks<{ offerId: string; key: string }>(`campaigns/${campaign.id}/offer/key`, 'POST');
    setConnection(`${offerId}.${key}`); setTest(null);
    onSaved({ ...campaign, offer: { ...offer, hasKey: true, active: false, available: false, websiteTested: false, appTested: false, tracking: { status: 'not_set_up', message: 'A test result has not arrived yet.' } } });
    return '';
  });
  const startTest = (source: Source) => run(source, async () => {
    const { page } = await partnerLinks<{ page: string }>(`campaigns/${campaign.id}/offer/tracking-test`, 'POST', { source });
    setTest({ source, page });
    return '';
  });
  const copy = () => run('copy', async () => {
    try { await navigator.clipboard.writeText(connection); } catch { throw new Error('Could not copy. Select the code and copy it yourself.'); }
    return 'Connection code copied.';
  });

  return (
    <section className={styles.part} aria-label="Tracking">
      <div className={styles.heading}><h3>Tracking</h3><Badge variant={state.badge}>{state.name}</Badge></div>
      {offer.tracking.status === 'problem' || offer.tracking.status === 'check'
        ? <ActionFeedback variant={offer.tracking.status === 'problem' ? 'destructive' : 'warning'} title={offer.tracking.message}>
            {offer.stoppedByStaff ? 'CrimFig stopped this offer. Contact support when it is fixed.' : 'Fix it, then run a test again. Partners can lose pay when results do not arrive.'}
          </ActionFeedback>
        : <p className="cf-muted">{offer.tracking.message}</p>}
      <p className="cf-muted">Your server must tell us about each result. A website or app alone cannot confirm one.</p>
      {connection && <div className={styles.message}>
        <p>Copy this now. It is shown only once. Keep it on your server.</p>
        <p><code>{connection}</code></p>
        <div className={styles.actions}><Button type="button" onClick={() => void copy()}>Copy connection code</Button></div>
      </div>}
      <div className={styles.actions}>
        <Button type="button" variant="outline" loading={busy === 'key'} disabled={!!busy} onClick={() => void makeKey()}>{offer.hasKey ? 'Make a new code' : 'Make connection code'}</Button>
        {offer.hasKey && offer.sources.map(source => <Button key={source} type="button" variant="outline" loading={busy === source} disabled={!!busy || !campaign.running}
          onClick={() => void startTest(source)}>{(source === 'app' ? offer.appTested : offer.websiteTested) ? 'Test again' : 'Test'} {source}</Button>)}
      </div>
      {offer.hasKey && !connection && <p className="cf-muted">A new code stops the old one and the offer until you test again.</p>}
      {test && <div className={styles.message}>
        <p>Open the {test.source === 'app' ? 'link in your app' : 'page'} and complete one {offer.conversion.toLowerCase()} as a test. No money is used.</p>
        <div className={styles.actions}>
          <Button asChild variant="outline"><a href={test.page} target="_blank" rel="noreferrer">Open test page</a></Button>
          <Button type="button" loading={busy === 'check'} disabled={!!busy} onClick={() => void run('check', async () => { await reload(); return ''; })}>Check result</Button>
        </div>
      </div>}
      {result && <ActionFeedback variant={result.variant} title={result.title} />}
      <details>
        <summary>How to send results</summary>
        <div className="cf-section">
          <p className="cf-muted">Save <code>cf_visit</code> from the page address with the order. In an app, read it from the link and send it to your server. The connection code is your offer number, a dot, then your key.</p>
          <pre className={styles.code} tabIndex={0} aria-label="Example server code">{EXAMPLE}</pre>
        </div>
      </details>
    </section>
  );
}

function MoneyPart({ campaign, onSaved }: PartProps) {
  const offer = campaign.offer!;
  const [money, setMoney] = useState('');
  const [error, setError] = useState('');
  const { busy, result, run, clear } = useAction();
  function add(event: FormEvent) {
    event.preventDefault();
    const usdCents = centsFrom(money);
    setError(usdCents === null ? AMOUNT_ERROR : ''); clear();
    if (usdCents === null) return;
    void run('add', async () => { onSaved(await partnerLinks<Campaign>(`campaigns/${campaign.id}/offer/test-money`, 'POST', { usdCents })); setMoney(''); return `${dollars(usdCents)} of test money added.`; });
  }
  return (
    <section className={styles.part} aria-label="Money">
      <div className={styles.heading}><h3>Test money</h3><strong className="cf-numeric">{dollars(offer.moneyLeftUsdCents)} left</strong></div>
      {offer.waitingForMoney > 0 && <ActionFeedback variant="warning" title={offer.waitingForMoney === 1 ? '1 result is waiting for money' : `${offer.waitingForMoney} results are waiting for money`}>Add money so partners get what they earned.</ActionFeedback>}
      <form className="cf-section" noValidate onSubmit={add}>
        <Field label="Amount to add in US dollars" error={error} hint="Pretend money. It cannot be taken out, because results may still arrive.">
          <Input inputMode="decimal" autoComplete="off" placeholder="100.00" value={money} onChange={event => setMoney(event.target.value)} />
        </Field>
        <div className={styles.actions}><Button type="submit" variant="outline" loading={busy === 'add'} disabled={!!busy}>Add test money</Button></div>
        {result && <ActionFeedback variant={result.variant} title={result.title} />}
      </form>
    </section>
  );
}

function CampaignOffer({ campaign, onSaved, reload }: PartProps & { reload: () => Promise<void> }) {
  const { offer, pages } = campaign;
  const { busy, result, run } = useAction();
  const canEdit = campaign.running && pages.length > 0;
  const change = (step: 'start' | 'stop') => run(step, async () => {
    onSaved(await partnerLinks<Campaign>(`campaigns/${campaign.id}/offer/${step}`, 'POST'));
    return step === 'start' ? 'Offer started. Partners can now share it.' : 'Offer stopped. Results from earlier visits still count.';
  });
  const paused = offer?.active && !offer.available
    ? !offer.hasMoney ? 'Paused: add money.' : !offer.underDailyLimit ? 'Paused: today\u2019s limit is reached.' : 'Paused: the campaign or page is not approved and running.' : '';

  return (
    <Card>
      <CardHeader>
        <div className={styles.heading}>
          <CardTitle>{campaign.title}</CardTitle>
          <Badge variant={offer?.available ? 'success' : offer ? 'warning' : 'outline'}>{offer?.available ? 'Offer running' : offer?.active ? 'Offer paused' : offer ? 'Offer not running' : 'No offer'}</Badge>
        </div>
        {offer && <p className="cf-muted cf-numeric">{offer.partners === 1 ? '1 partner' : `${offer.partners} partners`}, {offer.results === 1 ? '1 result' : `${offer.results} results`}</p>}
        {paused && <p>{paused}</p>}
      </CardHeader>
      <CardContent className="cf-section">
        {canEdit ? <Terms campaign={campaign} onSaved={onSaved} /> : <p className="cf-muted">This campaign is not running, or has no approved page. Partner links for it do not open.</p>}
        {offer && <>
          <TrackingPart campaign={campaign} onSaved={onSaved} reload={reload} />
          <MoneyPart campaign={campaign} onSaved={onSaved} />
          <div className={styles.part}>
            {!offer.active && <p className="cf-muted">You can start after tracking works and there is money for at least one commission.</p>}
            <div className={styles.actions}>{offer.active
              ? <Button type="button" variant="outline" loading={busy === 'stop'} disabled={!!busy} onClick={() => void change('stop')}>Stop offer</Button>
              : <Button type="button" loading={busy === 'start'} disabled={!!busy} onClick={() => void change('start')}>Start offer</Button>}</div>
            {result && <ActionFeedback variant={result.variant} title={result.title} />}
          </div>
        </>}
      </CardContent>
    </Card>
  );
}

export default function AdvertiserPartnerLinksPage() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => setCampaigns(await partnerLinks<Campaign[]>('campaigns')), []);
  const load = useCallback(async () => {
    setError('');
    try { await reload(); } catch (problem) { setError(errorText(problem)); }
  }, [reload]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className="cf-page-title">Partner links</h1>
        <p className="cf-muted">Let partners share your page. You choose the result you pay for, such as a paid order or booking. You never pay for clicks.</p>
      </header>
      <ActionFeedback variant="info" title="Test version on this computer">All money here is pretend.</ActionFeedback>
      {error ? <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} />
        : !campaigns ? <div role="status" aria-label="Loading campaigns"><Skeleton className={styles.loading} /></div>
        : campaigns.length === 0 ? <p className="cf-empty-state">You need an approved, running campaign before you can offer commission.</p>
        : campaigns.map(campaign => <CampaignOffer key={campaign.id} campaign={campaign} reload={reload}
            onSaved={saved => setCampaigns(current => current!.map(item => item.id === saved.id ? saved : item))} />)}
    </div>
  );
}
