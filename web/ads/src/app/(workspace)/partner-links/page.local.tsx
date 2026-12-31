'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { centsFrom, errorText, partnerLinks } from './partner-links.local';
import styles from './partner-links.local.module.css';

interface Offer { creativeId: string; conversion: string; commissionUsdCents: number; active: boolean; partners: number }
interface Campaign { id: string; title: string; running: boolean; pages: { creativeId: string; url: string }[]; offer: Offer | null }

function CampaignOffer({ campaign, onSaved }: { campaign: Campaign; onSaved: (campaign: Campaign) => void }) {
  const { offer, pages } = campaign;
  const pageStillApproved = pages.some(page => page.creativeId === offer?.creativeId);
  const [creativeId, setCreativeId] = useState((pageStillApproved ? offer?.creativeId : pages[0]?.creativeId) ?? '');
  const [conversion, setConversion] = useState(offer?.conversion ?? '');
  const [conversionError, setConversionError] = useState('');
  const [commission, setCommission] = useState(offer ? (offer.commissionUsdCents / 100).toFixed(2) : '');
  const [commissionError, setCommissionError] = useState('');
  const [saving, setSaving] = useState<'save' | 'stop' | null>(null);
  const [result, setResult] = useState<{ variant: 'success' | 'destructive'; title: string } | null>(null);
  const live = !!offer?.active && campaign.running && pageStillApproved;

  async function save(active: boolean) {
    const cents = centsFrom(commission);
    if (active) {
      const problem = conversion.trim().length < 3 ? 'Say what you pay for, such as a paid order.' : '';
      setConversionError(problem);
      setCommissionError(cents === null ? 'Enter an amount from 0.01 to 9999.99.' : '');
      if (problem || cents === null) { setResult(null); return; }
    }
    setResult(null); setSaving(active ? 'save' : 'stop');
    try {
      const body = active ? { creativeId, conversion, commissionUsdCents: cents, active }
        : { creativeId: offer!.creativeId, conversion: offer!.conversion, commissionUsdCents: offer!.commissionUsdCents, active };
      onSaved(await partnerLinks<Campaign>(`campaigns/${campaign.id}/offer`, 'PUT', body));
      setResult({ variant: 'success', title: !active ? 'Offer stopped. Partner links for it no longer open.' : live ? 'Changes saved.' : 'Offer started. Partners can now share it.' });
    } catch (error) {
      setResult({ variant: 'destructive', title: errorText(error) });
    } finally { setSaving(null); }
  }

  return (
    <Card>
      <CardHeader>
        <div className={styles.heading}>
          <CardTitle>{campaign.title}</CardTitle>
          <Badge variant={live ? 'success' : offer ? 'warning' : 'outline'}>{live ? 'Offer running' : offer ? 'Offer stopped' : 'No offer'}</Badge>
        </div>
        {offer && <p className="cf-muted">{offer.partners === 1 ? '1 partner has a link' : `${offer.partners} partners have a link`}</p>}
      </CardHeader>
      <CardContent>
        <form className="cf-section" noValidate onSubmit={(event: FormEvent) => { event.preventDefault(); void save(true); }}>
          {campaign.running && pages.length > 0 ? (
            <div className={styles.fields}>
              <Field className={styles.wide} label="Page to open" hint="Only approved pages from this campaign.">
                <Select value={creativeId} onChange={event => setCreativeId(event.target.value)}>
                  {pages.map(page => <option key={page.creativeId} value={page.creativeId}>{page.url}</option>)}
                </Select>
              </Field>
              <Field label="Pay for each" required error={conversionError} hint="Any result you can confirm, on your website or app.">
                <Input autoComplete="off" maxLength={60} placeholder="Paid order" value={conversion} onChange={event => setConversion(event.target.value)} />
              </Field>
              <Field label="Commission in US dollars" required error={commissionError} hint="The same amount for every confirmed result.">
                <Input inputMode="decimal" autoComplete="off" placeholder="5.00" value={commission} onChange={event => setCommission(event.target.value)} />
              </Field>
            </div>
          ) : <p className="cf-muted">This campaign is not running, or has no approved page. Partner links for it do not open.</p>}
          <div className={styles.actions}>
            {campaign.running && pages.length > 0 &&
              <Button type="submit" loading={saving === 'save'} disabled={!!saving}>{live ? 'Save changes' : 'Start offer'}</Button>}
            {offer?.active && <Button type="button" variant="outline" loading={saving === 'stop'} disabled={!!saving} onClick={() => void save(false)}>Stop offer</Button>}
          </div>
          {result && <ActionFeedback variant={result.variant} title={result.title} />}
        </form>
      </CardContent>
    </Card>
  );
}

export default function AdvertiserPartnerLinksPage() {
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setCampaigns(await partnerLinks<Campaign[]>('campaigns')); } catch (problem) { setError(errorText(problem)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 className="cf-page-title">Partner links</h1>
        <p className="cf-muted">Let partners share your page. You choose the result you pay for, such as a paid order or booking. You never pay for clicks.</p>
      </header>
      <ActionFeedback variant="info" title="Test version on this computer">Results are not tracked yet and no money moves.</ActionFeedback>
      {error ? <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} />
        : !campaigns ? <div role="status" aria-label="Loading campaigns"><Skeleton className={styles.loading} /></div>
        : campaigns.length === 0 ? <p className="cf-empty-state">You need an approved, running campaign before you can offer commission.</p>
        : campaigns.map(campaign => <CampaignOffer key={campaign.id} campaign={campaign}
            onSaved={saved => setCampaigns(current => current!.map(item => item.id === saved.id ? saved : item))} />)}
    </div>
  );
}
