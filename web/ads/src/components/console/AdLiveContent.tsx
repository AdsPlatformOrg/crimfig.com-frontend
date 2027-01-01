'use client';
import { useRef, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Field } from '@/components/ui/field';
import { adsApi } from '../../lib/ads-api-client';
import { creativeToReplace, type CampaignDetails } from '../../lib/campaign-editor';
import { findSaveConflict, saveConflictText, type LiveField } from '../../lib/live-save';
import { AdSizePolicy, type AdSizeMode } from './AdSizePolicy';
import { Button, Input, Textarea } from '../ui';

function presets(value?: string | null): string[] {
  try { const ids = JSON.parse(value ?? '[]'); return Array.isArray(ids) ? ids : []; } catch { return []; }
}

/** Wording and sizes of an approved image or video ad. A text ad is all wording, so it goes through a reviewed replacement. Only what changed is sent, and it goes live without a review. */
export function AdLiveContent({ campaign, ad, open, onSaving, onSaved }: {
  campaign: CampaignDetails;
  ad: CampaignDetails['creatives'][number];
  open?: boolean;
  onSaving: () => void;
  onSaved: () => void;
}) {
  const [base, setBase] = useState(campaign);
  const [headline, setHeadline] = useState(ad.headline ?? '');
  const [bodyText, setBodyText] = useState(ad.bodyText ?? '');
  const [ctaText, setCtaText] = useState(ad.ctaText ?? '');
  const [policy, setPolicy] = useState<AdSizeMode>(ad.sizePolicy ?? 'legacy');
  const [sizes, setSizes] = useState(presets(ad.allowedPresetIds));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ title: string; text: string; conflict?: boolean }>();
  const lock = useRef(false);
  const sizesChanged = policy !== (ad.sizePolicy ?? 'legacy') || [...sizes].sort().join() !== presets(ad.allowedPresetIds).sort().join();
  const changes = {
    ...(headline.trim() !== (ad.headline ?? '') ? { headline } : {}),
    ...(bodyText.trim() !== (ad.bodyText ?? '') ? { bodyText } : {}),
    ...(ctaText.trim() !== (ad.ctaText ?? '') ? { ctaText } : {}),
    ...(sizesChanged ? { sizePolicy: policy, allowedPresetIds: sizes } : {}),
  };
  const current = (latest: CampaignDetails) => latest.creatives.find(item => item.id === ad.id);
  const fields: LiveField[] = [
    ['Headline', latest => current(latest)?.headline], ['Body text', latest => current(latest)?.bodyText],
    ['Button text', latest => current(latest)?.ctaText], ['Ad sizes', latest => [current(latest)?.sizePolicy, current(latest)?.allowedPresetIds]],
  ];

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(undefined);
    onSaving();
    try {
      await adsApi().liveCreativeContent(campaign.id, ad.id, {
        requestId: crypto.randomUUID(), expectedRevision: base.contentRevision ?? 1, expectedUpdatedAt: base.updatedAt, ...changes,
      });
      onSaved();
    } catch (failure) {
      const conflict = await findSaveConflict(failure, base, fields);
      if (conflict) setBase(conflict.latest);
      setError(conflict ? { title: 'Not saved yet', text: saveConflictText(conflict.changed), conflict: true }
        : { title: 'Changes could not be saved', text: failure instanceof Error ? failure.message : 'Try again.' });
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return <details id="wording" open={open} style={{ scrollMarginTop: 96 }}>
    <summary style={{ minHeight: 44, cursor: 'pointer' }}>Edit wording and sizes</summary>
    <form onSubmit={save} style={{ display: 'grid', gap: 12, paddingBlock: 12 }}>
      <p className="cf-field-hint">These changes go live when saved. Your ad keeps running. To change the image or link, use Replace creative.</p>
      <Field label="Headline"><Input maxLength={100} value={headline} onChange={event => setHeadline(event.target.value)} /></Field>
      <Field label="Body text"><Textarea maxLength={2000} value={bodyText} onChange={event => setBodyText(event.target.value)} /></Field>
      <Field label="Button text"><Input maxLength={50} value={ctaText} onChange={event => setCtaText(event.target.value)} /></Field>
      {ad.adType === 'image' && <AdSizePolicy value={policy} selected={sizes} image={creativeToReplace(campaign, ad)?.imageSpecs}
        onChange={(mode, ids) => { setPolicy(mode); setSizes(ids); }} />}
      {error && <ActionFeedback variant={error.conflict ? 'warning' : 'destructive'} title={error.title}>{error.text}</ActionFeedback>}
      <Button type="submit" loading={pending} disabled={pending || !Object.keys(changes).length} style={{ justifySelf: 'start' }}>{pending ? 'Saving…' : 'Save and go live'}</Button>
    </form>
  </details>;
}
