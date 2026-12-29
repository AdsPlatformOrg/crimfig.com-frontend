'use client';
import { useEffect, useRef, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { adsApi } from '../../lib/ads-api-client';
import { ConsequentialConfirmDialog } from './ConsequentialConfirmDialog';
import { Button, Card, Textarea } from '../ui';

type ApprovedAds = Awaited<ReturnType<ReturnType<typeof adsApi>['approvedAds']>>;
type Wording = { headline: string | null; bodyText: string | null; ctaText: string | null };
const wording = (ad: Wording) => [ad.headline, ad.bodyText, ad.ctaText].filter(Boolean).join(' · ') || 'No wording';

/** Owners can change the wording of an approved ad without a review. Staff check it here and can stop the ad. */
export function StaffApprovedAds({ campaignId }: { campaignId: string }) {
  const [data, setData] = useState<ApprovedAds>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [stopping, setStopping] = useState<ApprovedAds['ads'][number]>();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    setError('');
    adsApi().approvedAds(campaignId).then(value => { if (active) setData(value); },
      failure => { if (active) setError(failure instanceof Error ? failure.message : 'Try again.'); });
    return () => { active = false; };
  }, [campaignId, attempt]);

  async function stop() {
    if (!stopping || !data || !reason || lock.current) return;
    lock.current = true;
    setPending(true);
    setResult(undefined);
    try {
      await adsApi().stopApprovedAd(stopping.id, { requestId: crypto.randomUUID(), expectedRevision: data.contentRevision, reasonCode: reason, internalNote: note.trim() || undefined });
      setResult({ ok: true, text: `${stopping.headline || 'The ad'} was stopped` });
      setAttempt(value => value + 1);
    } catch (failure) {
      setResult({ ok: false, text: failure instanceof Error ? failure.message : 'The ad could not be stopped.' });
    } finally {
      lock.current = false;
      setPending(false);
      setStopping(undefined);
    }
  }

  return <section aria-labelledby="approved-ads" style={{ display: 'grid', gap: 12, marginTop: 32 }}>
    <h2 id="approved-ads" className="cf-section-title">Approved ads</h2>
    <p className="cf-field-hint">Advertisers can change an approved ad’s wording without a review. Stop an ad if its new wording breaks a policy.</p>
    {result && <ActionFeedback variant={result.ok ? 'success' : 'destructive'} title={result.text} />}
    {error && <ActionFeedback variant="destructive" title="Approved ads could not be loaded"
      action={<Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>}>{error}</ActionFeedback>}
    {!data && !error && <p role="status">Loading approved ads…</p>}
    {data && !data.ads.length && <p>This campaign has no approved ads.</p>}
    {data?.ads.map(ad => <Card key={ad.id} style={{ padding: 16, display: 'grid', gap: 8, justifyItems: 'start', overflowWrap: 'anywhere' }}>
      <strong>{wording(ad)}</strong>
      <span className="cf-field-hint">{ad.destinationUrl}</span>
      {ad.status === 'paused' && <span className="cf-field-hint">Paused by the advertiser</span>}
      {ad.lastWordingChange && <span className="cf-field-hint">Wording changed <DateTime value={ad.lastWordingChange.changedAt} time />. Before: {wording(ad.lastWordingChange)}</span>}
      <Button variant="outline" onClick={() => { setReason(''); setNote(''); setResult(undefined); setStopping(ad); }}>Stop ad</Button>
    </Card>)}
    <ConsequentialConfirmDialog open={Boolean(stopping)} onOpenChange={open => { if (!open) setStopping(undefined); }}
      title="Stop this ad?" confirmLabel="Stop ad" confirmVariant="destructive" isPending={pending} confirmDisabled={!reason} onConfirm={stop}
      description={<div style={{ display: 'grid', gap: 12 }}>
        <p style={{ margin: 0 }}>It stops showing now. The advertiser sees the reason and must send a replacement for review.</p>
        <Field label="Reason shown to the advertiser"><Select value={reason} onChange={event => setReason(event.target.value)}>
          <option value="">Choose a reason</option>
          {data?.reasons.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
        </Select></Field>
        <Field label="Note for staff (optional)"><Textarea maxLength={2000} value={note} onChange={event => setNote(event.target.value)} /></Field>
      </div>} />
  </section>;
}
