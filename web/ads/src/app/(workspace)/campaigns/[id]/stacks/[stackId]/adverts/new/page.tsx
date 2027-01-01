'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AdSizePolicy, type AdSizeMode } from '@/components/console/AdSizePolicy';
import { ImagePreparation } from '@/components/console/ImagePreparation';
import { TextAdFields } from '@/components/console/TextAdFields';
import { Button, Input } from '@/components/ui';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Field } from '@/components/ui/field';
import { adsApi } from '@/lib/ads-api-client';
import { REVIEW_TIME, type CampaignDetails } from '@/lib/campaign-editor';
import { textAdProblem, type TextAdRules } from '@/lib/text-ads';
import { campaignsReturnHref, withCampaignReturnTo } from '@/lib/campaign-navigation';

export default function NewAdvertPage() {
  const { id, stackId } = useParams<{ id: string; stackId: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const back = withCampaignReturnTo('/campaigns/' + encodeURIComponent(id) + '/stacks/' + encodeURIComponent(stackId), campaignsReturnHref(search.get('returnTo')));
  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [error, setError] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [textRules, setTextRules] = useState<TextAdRules | null>(null);
  const [adType, setAdType] = useState<'image' | 'text'>('image');
  const [words, setWords] = useState({ headline: '', bodyText: '', ctaText: '' });
  const [policy, setPolicy] = useState<AdSizeMode>('dynamic');
  const [presets, setPresets] = useState<string[]>([]);
  const [asset, setAsset] = useState<{ assetId: string; cdnUrl: string; adFormat: 'card' | 'banner'; width: number; height: number; bytes: number }>();
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const attempt = useRef<{ body: string; id: string } | null>(null);

  useEffect(() => {
    let active = true;
    setCampaign(null);
    setError('');
    adsApi().details(id).then(value => {
      if (active) setCampaign(value);
    }).catch(() => { if (active) setError('Could not load the campaign.'); });
    // Without an answer, text ads stay closed and image ads still work.
    adsApi().capabilities().then(value => { if (active) setTextRules(value.textAds ?? null); }).catch(() => {});
    return () => { active = false; };
  }, [id, stackId]);

  const stack = campaign?.adStacks.find(item => item.id === stackId);
  const ready = Boolean(stack && campaign?.id === id && campaign.moderationStatus === 'approved' && ['active', 'paused'].includes(campaign.status));

  const textAd = textRules && adType === 'text' ? { ...words, destinationUrl } : null;
  const incomplete = textAd ? !words.headline.trim() || !destinationUrl.trim() : uploading || !asset || (policy !== 'dynamic' && presets.length === 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!campaign || !ready || incomplete || busy.current) return;
    const problem = textAd && textRules ? textAdProblem(textAd, textRules) : null;
    if (problem) { setError(problem); return; }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const url = new URL(destinationUrl.trim());
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Enter a valid website destination.');
      const body = {
        expectedRevision: campaign.contentRevision ?? 1, expectedUpdatedAt: campaign.updatedAt,
        adStackId: stackId, destinationUrl: url.href,
        ...(textAd && textRules
          ? { adType: 'text' as const, adFormat: 'card' as const, sizePolicy: 'dynamic' as const, headline: words.headline, bodyText: words.bodyText, ctaText: words.ctaText || textRules.buttons[0] }
          : { adType: 'image' as const, adFormat: asset!.adFormat, sizePolicy: policy as Exclude<AdSizeMode, 'legacy'>, allowedPresetIds: presets, mediaAssetId: asset!.assetId }),
      };
      const signature = JSON.stringify(body);
      if (attempt.current?.body !== signature) attempt.current = { body: signature, id: crypto.randomUUID() };
      const result = await adsApi().liveCreativeAddition(id, { ...body, requestId: attempt.current.id });
      if (!result.id) throw new Error('Advert submission could not be confirmed.');
      router.replace(back);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Advert submission could not be confirmed.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return <section className="cf-section" style={{ maxWidth: 900, marginInline: 'auto' }}>
    <Link href={back} style={{ color: 'inherit' }}>Back to ad group</Link>
    <h1 className="cf-page-title">Add an Advert</h1>
    {!campaign && !error && <p role="status">Loading campaign…</p>}
    {campaign && !ready && <p role="status">This ad group is unavailable for new adverts.</p>}
    {ready && <form onSubmit={submit} className="cf-section cf-surface" style={{ padding: 16 }}>
      <fieldset className="cf-section" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="cf-field-label">Advert type</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button type="button" variant={textAd ? 'outline' : 'default'} aria-pressed={!textAd} disabled={saving} onClick={() => setAdType('image')}>{textRules ? 'Image ad' : 'Image Ads — Available'}</Button>
          {textRules ? <Button type="button" variant={textAd ? 'default' : 'outline'} aria-pressed={!!textAd} disabled={saving || uploading} onClick={() => setAdType('text')}>Text ad</Button>
            : <Button type="button" variant="outline" disabled aria-disabled="true">Text Ads — Coming Soon</Button>}
          <Button type="button" variant="outline" disabled aria-disabled="true">Video Ads — Coming Soon</Button>
        </div>
      </fieldset>
      <fieldset disabled={saving} className="cf-section" style={{ border: 0, padding: 0, margin: 0 }}>
        {textAd && textRules ? <TextAdFields value={textAd} rules={textRules} onChange={({ destinationUrl: link, ...change }) => {
          if (link !== undefined) setDestinationUrl(link);
          setWords(current => ({ ...current, ...change }));
        }} /> : <>
        <ImagePreparation approvedSizesOnly currentUrl={asset?.cdnUrl} currentSpecs={asset}
          onBusyChange={setUploading} onUploaded={setAsset} />
        <AdSizePolicy value={policy} selected={presets} image={asset} onChange={(mode, ids) => { setPolicy(mode); setPresets(ids); }} />
        <Field label="Destination URL">
          <Input type="url" value={destinationUrl} onChange={event => setDestinationUrl(event.target.value)} required />
        </Field>
        </>}
        <p className="cf-muted">We review new adverts before they can show. {REVIEW_TIME}</p>
        <Button type="submit" loading={saving} disabled={saving || incomplete} style={{ alignSelf: 'flex-start' }}>
          {saving ? 'Submitting…' : 'Submit new Advert for review'}
        </Button>
      </fieldset>
    </form>}
    {error && <ActionFeedback variant="destructive" title={error} />}
  </section>;
}
