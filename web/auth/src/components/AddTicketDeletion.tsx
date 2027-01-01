'use client';

import { useState } from 'react';
import Link from 'next/link';
import { addDeletion, DeletionError } from '../lib/account-deletion';
import { Alert } from './ui/alert';
import { Button } from './ui/button';

/** On a support ticket: turns it into a deletion request, dated from the day the ticket arrived. */
export function AddTicketDeletion({ ticketId, receivedAt }: { ticketId: string; receivedAt: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [added, setAdded] = useState<{ id: string; joined: boolean } | null>(null);
  async function add() {
    if (busy) return;
    setBusy(true); setError('');
    try { setAdded(await addDeletion({ ticketId, source: 'ticket', receivedAt })); }
    catch (problem) { setError(problem instanceof DeletionError ? problem.message : 'The request could not be added. Try again.'); }
    finally { setBusy(false); }
  }
  return <div className="tw:my-4 tw:flex tw:flex-col tw:items-start tw:gap-3">
    {added ? <Alert variant="success"><span className="tw:flex-1">{added.joined ? 'This account already has an open deletion request.' : 'Deletion request added. We emailed the account owner a link to confirm it.'}</span><Button asChild size="sm" variant="outline"><Link href={`/admin/deletions/${added.id}`}>Open</Link></Button></Alert>
      : <Button type="button" variant="outline" size="sm" loading={busy} disabled={busy} onClick={() => void add()}>{busy ? 'Adding…' : 'Add as deletion request'}</Button>}
    {error && <Alert variant="destructive">{error}</Alert>}
  </div>;
}
