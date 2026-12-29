'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { adsApi } from '../../lib/ads-api-client';
import { ConsequentialConfirmDialog } from './ConsequentialConfirmDialog';
import { Button, Card, Textarea } from '../ui';

type Queue = Awaited<ReturnType<ReturnType<typeof adsApi>['categoryChanges']>>;
type Item = Queue['items'][number];

/** Category requests for campaigns that are already running. Hidden when none are waiting. */
export function StaffCategoryChanges() {
  const [queue, setQueue] = useState<Queue>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [refusing, setRefusing] = useState<Item>();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string }>();
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    setError('');
    adsApi().categoryChanges().then(value => { if (active) setQueue(value); },
      failure => { if (active) setError(failure instanceof Error ? failure.message : 'Try again.'); });
    return () => { active = false; };
  }, [attempt]);

  async function review(item: Item, decision: 'approved' | 'rejected') {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setResult(undefined);
    try {
      const saved = await adsApi().reviewCategoryChange(item.id, { requestId: crypto.randomUUID(), expectedRevision: item.contentRevision,
        stage: item.status === 'pending' ? 'primary' : 'manager', decision,
        ...(decision === 'rejected' ? { reasonCode: reason, advertiserNote: note.trim() || undefined } : {}) });
      setResult({ ok: true, text: saved.status === 'approved' ? `${item.campaignTitle} now uses ${saved.toCategory}`
        : saved.status === 'rejected' ? `${item.campaignTitle} keeps its category` : `Review 1 approved for ${item.campaignTitle}. A manager decides next.` });
    } catch (failure) {
      setResult({ ok: false, text: failure instanceof Error ? failure.message : 'The review could not be confirmed.' });
    } finally {
      lock.current = false;
      setPending(false);
      setRefusing(undefined);
      setAttempt(value => value + 1);
    }
  }

  if (!error && !result && !queue?.items.length) return null;
  return <section aria-labelledby="category-requests" style={{ display: 'grid', gap: 12, marginBottom: 32 }}>
    <h2 id="category-requests" className="cf-section-title">Category requests</h2>
    <p className="cf-field-hint">These campaigns are already running. They keep their current category until both reviews approve the new one.</p>
    {result && <ActionFeedback variant={result.ok ? 'success' : 'destructive'} title={result.text} />}
    {error && <ActionFeedback variant="destructive" title="Category requests could not be loaded"
      action={<Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>}>{error}</ActionFeedback>}
    {queue?.items.map(item => <Card key={item.id} style={{ padding: 16, display: 'grid', gap: 8, justifyItems: 'start', overflowWrap: 'anywhere' }}>
      <Link className="underline" style={{ color: 'inherit' }} href={`/admin/campaigns/readiness/${item.campaignId}`}><strong>{item.campaignTitle}</strong></Link>
      <span>{item.currentCategory || 'No category'} → <strong>{item.toCategory}</strong></span>
      <span className="cf-field-hint">{item.status === 'pending' ? 'Review 1 of 2' : 'Review 2 of 2, by a manager'}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <Button disabled={pending} onClick={() => void review(item, 'approved')}>Approve</Button>
        <Button variant="outline" disabled={pending} onClick={() => { setReason(''); setNote(''); setResult(undefined); setRefusing(item); }}>Reject</Button>
      </div>
    </Card>)}
    <ConsequentialConfirmDialog open={Boolean(refusing)} onOpenChange={open => { if (!open) setRefusing(undefined); }}
      title="Reject this category?" confirmLabel="Reject" confirmVariant="destructive" isPending={pending} confirmDisabled={!reason}
      onConfirm={() => { if (refusing) void review(refusing, 'rejected'); }}
      description={<div style={{ display: 'grid', gap: 12 }}>
        <p style={{ margin: 0 }}>The campaign keeps running with its current category.</p>
        <Field label="Reason shown to the advertiser"><Select value={reason} onChange={event => setReason(event.target.value)}>
          <option value="">Choose a reason</option>
          {queue?.reasons.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
        </Select></Field>
        <Field label="Note to the advertiser (optional)"><Textarea maxLength={2000} value={note} onChange={event => setNote(event.target.value)} /></Field>
      </div>} />
  </section>;
}
