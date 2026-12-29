'use client';
import { useId, useRef, useState } from 'react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { ActionFeedback } from '../ui/action-feedback';
import { sessionFetch } from '@/lib/session';
import { ReasonFields, emptyReason, reasonText } from './ReasonFields';
import { activationBlockers, canShowSponsorAds, slotStatus, type SlotSubject, type WebsiteSubject } from '@/lib/slot-status';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import styles from './AdminSlotPage.module.css';

const SLOT_REASONS = [
  'The owner asked for this',
  'Checking a problem with the slot',
  'The slot breaks our ad policies',
  'The slot has invalid or suspicious traffic',
] as const;

const SPONSOR_REASONS = [
  'A sponsor ad breaks our ad policies',
  'A sponsor ad is misleading',
  'The owner asked for this',
] as const;

type Target = 'active' | 'testing' | 'paused' | 'suspended';
const stops: { target: Exclude<Target, 'active'>; label: string; effect: string; done: string }[] = [
  { target: 'testing', label: 'Move to testing', effect: 'Only house ads show until the slot is turned on again.', done: 'The slot is in testing.' },
  { target: 'paused', label: 'Pause', effect: 'No ads show. The owner can turn the slot on again.', done: 'The slot is paused.' },
  { target: 'suspended', label: 'Suspend', effect: 'No ads show. Only staff can turn the slot on again.', done: 'The slot is suspended.' },
];

type Feedback = { variant: 'success' | 'warning' | 'destructive'; title: string; detail?: string };

/** Sends one staff change at a time and keeps its result on the page. */
function useStaffAction(onUpdated?: () => void) {
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState<Feedback>();
  const lock = useRef(false);
  async function run(name: string, path: string, body: Record<string, unknown> | undefined, result: (data: any) => Feedback) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(name);
    setFeedback(undefined);
    try {
      const response = await sessionFetch(path, {
        method: 'POST', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.message || `The change was not saved (HTTP ${response.status}).`);
      if (!json?.data) throw new Error('The server did not confirm this. Refresh the page before you try again.');
      setFeedback(result(json.data));
      onUpdated?.();
      return true;
    } catch (error) {
      setFeedback({ variant: 'destructive', title: error instanceof Error ? error.message : 'This could not be confirmed. Refresh the page before you try again.' });
      return false;
    } finally {
      lock.current = false;
      setBusy('');
    }
  }
  return { busy, feedback, run };
}

function Result({ feedback }: { feedback?: Feedback }) {
  return feedback ? <ActionFeedback variant={feedback.variant} title={feedback.title}>{feedback.detail}</ActionFeedback> : null;
}

/** Whether the slot can show ads: check its code, turn it on, or stop it. */
export function SlotLifecycleManagement({ slot, website, onUpdated }: {
  slot: SlotSubject; website?: WebsiteSubject; onUpdated?: () => void;
}) {
  const id = useId();
  const { busy, feedback, run } = useStaffAction(onUpdated);
  const [stop, setStop] = useState<typeof stops[number] | null>(null);
  const [reason, setReason] = useState(emptyReason);
  const active = slot.lifecycleStatus === 'active';
  const blockers = active ? [] : activationBlockers(slot, website);
  const text = reasonText(reason);
  const base = `/api/v1/admin/ads/slots/${slot.id}`;

  const checkCode = () => run('check', `${base}/check-installation`, undefined, data => data.isInstalled
    ? { variant: 'success', title: 'The ad code is working.', detail: 'We found ad views on the website in the last 24 hours.' }
    : { variant: 'warning', title: data.serveCount > 0 ? 'The website asked for an ad, but no ad view was recorded.' : 'No ad views in the last 24 hours.',
      detail: 'Nothing was changed. Open the page that has the code, then check again.' });
  async function change(target: Target, done: string, note?: string) {
    if (await run(target, `${base}/lifecycle`, { targetLifecycle: target, ...(note ? { reason: note } : {}) }, () => ({ variant: 'success', title: done }))) {
      setStop(null);
      setReason(emptyReason);
    }
  }

  return <section className={`cf-surface ${styles.card}`} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`} className="cf-section-title">Slot status</h2>
    <dl className={styles.facts}>
      <div><dt>Ads</dt><dd><Badge variant={active && !slot.retiredAt ? 'success' : 'secondary'}>{slotStatus(slot)}</Badge></dd></div>
      <div><dt>Ad code</dt><dd>
        <Badge variant={slot.installationStatus === 'verified' ? 'success' : 'secondary'}>{slot.installationStatus === 'verified' ? 'Found on website' : 'Not found yet'}</Badge>
        {slot.installationCheckedAt && <span className="cf-muted"> Checked <DateTime value={slot.installationCheckedAt} time /></span>}
      </dd></div>
    </dl>
    {slot.retiredAt ? <p className="cf-muted">The owner stopped this slot permanently. It cannot be turned on again.</p> : <>
      <div className={styles.actions}>
        {!active && <Button type="button" disabled={!!busy || blockers.length > 0} aria-describedby={blockers.length ? `${id}-blocked` : undefined}
          onClick={() => void change('active', 'The slot is on.')}>{busy === 'active' ? 'Turning on…' : 'Activate slot'}</Button>}
        {stops.filter(item => item.target !== slot.lifecycleStatus).map(item => <Button key={item.target} type="button" variant="outline" disabled={!!busy}
          aria-expanded={stop === item} onClick={() => { setStop(item); setReason(emptyReason); }}>{item.label}</Button>)}
      </div>
      {blockers.length > 0 && <div id={`${id}-blocked`} className={styles.note}>
        <p>You can activate this slot after this is fixed:</p>
        <ul>{blockers.map(item => <li key={item}>{item}</li>)}</ul>
      </div>}
      {stop && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (text) void change(stop.target, stop.done, text); }}>
        <p><strong>{stop.label}.</strong> {stop.effect}</p>
        <ReasonFields options={SLOT_REASONS} value={reason} onChange={setReason} />
        <div className={styles.actions}>
          <Button type="submit" variant="destructive" disabled={!!busy || !text}>{busy === stop.target ? 'Saving…' : `Confirm: ${stop.label.toLowerCase()}`}</Button>
          <Button type="button" variant="outline" disabled={!!busy} onClick={() => setStop(null)}>Cancel</Button>
        </div>
      </form>}
      <div className={styles.check}>
        <p className="cf-muted">Checking the code looks for ad views in the last 24 hours. If there are some, a slot that is waiting or in testing turns on when its website is approved. If there are none, nothing changes.</p>
        <Button type="button" variant="outline" disabled={!!busy} onClick={() => void checkCode()}>{busy === 'check' ? 'Checking…' : 'Check ad code'}</Button>
      </div>
    </>}
    <Result feedback={feedback} />
  </section>;
}

/** Staff can block the owner's own sponsor ads. Website approval allows them by default. */
export function SlotSponsorReview({ slot, onUpdated }: { slot: SlotSubject; onUpdated?: () => void }) {
  const id = useId();
  const { busy, feedback, run } = useStaffAction(onUpdated);
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState(emptyReason);
  if (!canShowSponsorAds(slot.slotType) || slot.retiredAt) return null;
  const blocked = slot.manualReviewStatus === 'rejected';
  const text = reasonText(reason);
  const sponsorOnly = slot.slotType === 'direct';

  async function decide(decision: 'approved' | 'rejected', note?: string) {
    const saved = await run(decision, `/api/v1/admin/ads/slots/${slot.id}/direct-review`, { decision, ...(note ? { reason: note } : {}) }, () => decision === 'rejected'
      ? { variant: 'success', title: 'Sponsor ads are blocked.', detail: 'The owner can see your reason.' }
      : { variant: 'success', title: 'Sponsor ads are allowed.', detail: sponsorOnly && slot.lifecycleStatus !== 'active' ? 'Activate the slot to show them.' : undefined });
    if (saved) { setBlocking(false); setReason(emptyReason); }
  }

  return <section className={`cf-surface ${styles.card}`} aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`} className="cf-section-title">Sponsor ads</h2>
    <p className="cf-muted">{blocked
      ? <>Blocked{slot.reviewReason ? `. Reason: ${slot.reviewReason}` : '.'}</>
      : 'Allowed. The owner can show ads from their own sponsors in this slot.'}</p>
    <div className={styles.actions}>
      {blocked
        ? <Button type="button" variant="outline" disabled={!!busy} onClick={() => void decide('approved')}>{busy ? 'Saving…' : 'Allow sponsor ads'}</Button>
        : <Button type="button" variant="outline" disabled={!!busy} aria-expanded={blocking} onClick={() => setBlocking(true)}>Block sponsor ads</Button>}
    </div>
    {blocking && !blocked && <form className={styles.form} onSubmit={event => { event.preventDefault(); if (text) void decide('rejected', text); }}>
      <p>{sponsorOnly ? 'Sponsor ads stop, and the slot moves to testing if it is on.' : 'Sponsor ads stop. Network ads keep showing.'} The owner sees your reason.</p>
      <ReasonFields options={SPONSOR_REASONS} value={reason} onChange={setReason} />
      <div className={styles.actions}>
        <Button type="submit" variant="destructive" disabled={!!busy || !text}>{busy ? 'Saving…' : 'Confirm: block sponsor ads'}</Button>
        <Button type="button" variant="outline" disabled={!!busy} onClick={() => setBlocking(false)}>Cancel</Button>
      </div>
    </form>}
    <Result feedback={feedback} />
  </section>;
}
