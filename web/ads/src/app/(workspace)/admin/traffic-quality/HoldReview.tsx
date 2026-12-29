'use client';

import { useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { apiData, jsonBody } from '@/lib/api-data';
import { reasonLabels, type Hold } from '@/lib/traffic-quality';
import { DateTime } from '../../../../../../../shared/ui/datetime/DateTime';
import styles from './traffic-quality.module.css';

/** One group of held clicks. Either decision needs a second press, because it moves money or trust. */
export function HoldReview({ hold, onDecided }: { hold: Hold; onDecided: (decision: 'approved' | 'rejected') => void }) {
  const [choice, setChoice] = useState<'approved' | 'rejected' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    if (!choice || busy) return;
    setBusy(true);
    setError('');
    try {
      await apiData(`/api/v1/admin/ads/traffic-quality/quarantine/${hold.id}/resolve`, jsonBody({ decision: choice, note: note.trim() }));
      onDecided(choice);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The decision could not be confirmed.');
      setBusy(false);
    }
  }

  const rejecting = choice === 'rejected';
  return <li className={styles.row}>
    <strong>{hold.domain}</strong>
    <p>{hold.event_count} clicks held · {hold.click_count} clicks from {hold.visitor_count} visitors in the hour checked · <DateTime value={hold.created_at} time /></p>
    <p className={styles.muted}>{reasonLabels(hold).join(' · ')}</p>
    {hold.billed_count > 0 && <p className={styles.muted}>{hold.billed_count} were already charged to the advertiser. They cannot be paid out while held. Rejecting here does not refund them.</p>}
    {!choice && <div className={styles.actions}>
      <Button type="button" variant="outline" onClick={() => setChoice('approved')}>Approve clicks</Button>
      <Button type="button" variant="outline" onClick={() => setChoice('rejected')}>Reject clicks</Button>
    </div>}
    {choice && <>
      <p>{rejecting
        ? 'The clicks will never be paid and the publisher’s trust score will drop. The clicks cannot be approved later.'
        : 'The clicks will be charged to the advertiser and count towards the publisher’s earnings.'}</p>
      <Field label={rejecting ? 'Reason for staff records' : 'Note for staff records (optional)'} hint={rejecting ? 'At least 10 characters. The publisher does not see this.' : 'The publisher does not see this.'}>
        <Textarea value={note} maxLength={1000} onChange={event => setNote(event.target.value)} />
      </Field>
      <div className={styles.actions}>
        <Button type="button" variant="outline" disabled={busy} onClick={() => { setChoice(null); setError(''); }}>Cancel</Button>
        <Button type="button" variant={rejecting ? 'destructive' : 'default'} disabled={busy || (rejecting && note.trim().length < 10)} onClick={() => void confirm()}>
          {busy ? 'Saving…' : rejecting ? 'Reject clicks' : 'Approve clicks'}
        </Button>
      </div>
    </>}
    {error && <ActionFeedback variant="destructive" title="Decision not confirmed">{error} Refresh to see the current state.</ActionFeedback>}
  </li>;
}
