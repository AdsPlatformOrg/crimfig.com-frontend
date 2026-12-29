'use client';
import { useEffect, useRef, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { adsApi } from '../../lib/ads-api-client';
import { CATEGORIES } from '../../lib/campaign-categories';
import type { CampaignDetails } from '../../lib/campaign-editor';
import { Button, Card } from '../ui';

type Change = Awaited<ReturnType<ReturnType<typeof adsApi>['categoryChange']>>['change'];

/** The category of a live campaign is reviewed on its own. Everything keeps running with the current one until then. */
export function CampaignCategoryChange({ campaign }: { campaign: CampaignDetails }) {
  const [change, setChange] = useState<Change>();
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const currentName = campaign.category || 'no category';

  useEffect(() => {
    let active = true;
    setError('');
    adsApi().categoryChange(campaign.id).then(value => { if (active) setChange(value.change); },
      failure => { if (active) setError(failure instanceof Error ? failure.message : 'Try again.'); });
    return () => { active = false; };
  }, [campaign.id, attempt]);

  async function send(action: 'request' | 'withdraw') {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    const control = { requestId: crypto.randomUUID(), expectedRevision: campaign.contentRevision ?? 1 };
    try {
      const saved = action === 'request' ? await adsApi().requestCategoryChange(campaign.id, { ...control, category })
        : await adsApi().withdrawCategoryChange(campaign.id, control);
      setChange(saved.change);
      setCategory('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'This could not be confirmed. Reload the page.');
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  const waiting = change && change.status !== 'rejected';
  return <Card style={{ padding: 16, display: 'grid', gap: 12 }}>
    {error && <ActionFeedback variant="destructive" title={change === undefined ? 'Category requests could not be loaded' : 'Category not changed'}
      action={change === undefined ? <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button> : undefined}>{error}</ActionFeedback>}
    {waiting && <ActionFeedback variant="info" title={`New category in review: ${change.toCategory}`}
      action={<Button variant="outline" disabled={pending} onClick={() => void send('withdraw')}>Withdraw</Button>}>
      Your ads keep running with {currentName} until it is approved.</ActionFeedback>}
    {change?.status === 'rejected' && <ActionFeedback variant="warning" title={`${change.toCategory} was not approved`}
      action={<Button variant="outline" disabled={pending} onClick={() => void send('withdraw')}>Dismiss</Button>}>
      {[change.reason, change.advertiserNote].filter(Boolean).join('. ')} Your ads keep running with {currentName}.</ActionFeedback>}
    {change !== undefined && !waiting && <details>
      <summary>Change category</summary>
      <form style={{ display: 'grid', gap: 12, paddingBlock: 12, justifyItems: 'start' }} onSubmit={event => { event.preventDefault(); void send('request'); }}>
        <Field label="New category" hint="Reviewed first. Your ads keep running with the current category until it is approved.">
          <Select required value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">Choose a category</option>
            {CATEGORIES.filter(name => name !== campaign.category).map(name => <option key={name} value={name}>{name}</option>)}
          </Select>
        </Field>
        <Button type="submit" loading={pending} disabled={!category}>Send for review</Button>
      </form>
    </details>}
    {change === undefined && !error && <p role="status" style={{ margin: 0 }}>Loading category…</p>}
  </Card>;
}
