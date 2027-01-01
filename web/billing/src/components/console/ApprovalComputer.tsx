'use client';

import React, { useState } from 'react';
import { type ComputerOverview, KEY_ENDING, type OwnComputer } from '../../lib/approval-computers';
import type { ReviewerDevice } from '../../lib/reviewer-device';
import type { ApprovalComputers } from '../../lib/withdrawal-requests';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import css from './AdminPages.module.css';

const badges: Record<OwnComputer['state'], string> = { waiting: 'Waiting for approval', approved: 'Approved', registered: 'Registered', refused: 'Not approved', cancelled: 'Request cancelled', expired: 'Request expired', failed: 'Not registered', removing: 'Being removed', removed: 'Removed' };
const ended: Partial<Record<OwnComputer['state'], string>> = { refused: 'Another admin did not approve this computer, or the key ID was wrong five times.', cancelled: 'You cancelled the request for this computer.',
  expired: 'Nobody decided within 3 days.', failed: 'The request was approved, but the computer could not be registered. Check that both of you still have admin access.' };
const later = (at: string | null | undefined) => !!at && Date.parse(at) > Date.now();

/** Shows an admin what is left before they can approve from this computer. The gateway makes the real check on every approval. */
export function ApprovalComputer({ device, computers, overview, busy, onSetUp, onRequest, onReplace, onCancel, onRemove }: {
  device: ReviewerDevice | null;
  /** null while the gateway's answer is not known. */
  computers: ApprovalComputers | null;
  /** null while requests could not be read. */
  overview: ComputerOverview | null;
  busy: boolean;
  onSetUp: () => void; onRequest: () => void; onReplace: () => void; onCancel: (id: string) => void; onRemove: (id: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  const own = device ? overview?.own.find(item => item.keyId === device.keyId) ?? null : null;
  const listed = !!device && !!computers?.keyIds.includes(device.keyId), removing = own?.state === 'removing' || own?.state === 'removed';
  const waiting = device ? computers?.waiting.find(item => item.keyId === device.keyId)?.usableFrom : null;
  const registered = (listed || !!waiting || own?.state === 'registered') && !removing, usableFrom = waiting ?? own?.usableFrom ?? null;
  const ready = listed && !!computers?.canReview && !removing, status = ready ? 'Ready to approve' : !device ? 'Not set up' : registered ? 'Registered' : own ? badges[own.state] : overview ? 'Not registered yet' : 'Status not available';
  const canAsk = !!overview && overview.canRequest && overview.registrationRunning, access = overview?.withdrawalAccess;
  // Both waits have to end. No date is shown while something else is still missing.
  const from = access?.readyFrom && usableFrom ? Date.parse(access.readyFrom) > Date.parse(usableFrom) ? access.readyFrom : usableFrom : access?.readyFrom ?? null;
  // Admins who confirm computers remove their own in the list below.
  const removable = registered && own?.state === 'registered' && !overview?.registered.some(item => item.id === own.id);
  return <div className={css.loose}>
    <div className={css.row}><Badge variant={ready ? 'secondary' : 'outline'}>{status}</Badge></div>
    {!overview && !registered && <p className={css.text}>We could not check this computer. Refresh to try again.</p>}
    {overview && !registered && !overview.canRequest && <p className={css.text}>To use this computer, you need Platform Admin access for Withdrawal approvals.</p>}
    {!registered && !removing && overview?.canRequest && access && !access.given && <p className={css.text}>You can register this computer now. To approve withdrawals you also need Withdrawal approvals access.</p>}
    {overview?.canRequest && !registered && !overview.registrationRunning && <Alert variant="warning"><AlertDescription>Computers cannot be registered right now. Nothing will be sent. Try again later.</AlertDescription></Alert>}
    {overview?.canRequest && !registered && !removing && own?.state !== 'approved' && overview.otherApprovers === 0 && <Alert variant="warning"><AlertDescription>Nobody can approve your computer yet. A second Platform Admin needs Billing access and an authenticator app that was set up at least 48 hours ago.</AlertDescription></Alert>}
    {overview?.canRequest && !device && <>
      <p className={css.text}>Withdrawals can be approved only from a registered computer. You do this once.</p>
      <ol className={css.numbered}><li>Set up this computer. This asks the other admins to approve it.</li>
        <li>Tell one of them the last {KEY_ENDING} characters of your key ID, by call or in a chat you trust.</li>
        <li>After they approve, wait 48 hours before you use it.</li></ol>
      <p className={css.quiet}>Use your own computer and your normal browser, not a private window. Clearing this site’s data removes the key.</p>
      <div><Button type="button" loading={busy} disabled={busy || !canAsk} onClick={onSetUp}>Set up this computer</Button></div>
    </>}
    {device && !registered && own?.state === 'waiting' && <>
      <p className={css.text}>We asked the other admins. Tell one of them these characters, by call or in a chat you trust.</p>
      <div><p className={css.quiet}>Last {KEY_ENDING} characters of your key ID</p><code className={css.key}>{device.keyId.slice(-KEY_ENDING)}</code></div>
      <p className={css.quiet}>The request ends <DateTime value={own.expiresAt} time />.</p>
      <div><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onCancel(own.id)}>Cancel request</Button></div>
    </>}
    {!registered && own?.state === 'approved' && <p className={css.text}>Another admin approved this computer. We are registering it now, which usually takes under a minute. Refresh to check.</p>}
    {device && overview?.canRequest && !registered && (!own || ended[own.state]) && <>
      <p className={css.text}>{own ? ended[own.state] : 'This computer has a key, but nobody has been asked to approve it.'}</p>
      <div><Button type="button" loading={busy} disabled={busy || !canAsk} onClick={onRequest}>{own ? 'Ask again' : 'Ask for approval'}</Button></div>
    </>}
    {own?.state === 'removing' && <p className={css.text}>This computer is being removed. It can no longer be used after that.</p>}
    {own?.state === 'removed' && <>
      <p className={css.text}>This computer was removed and its key cannot be used again.</p>
      {overview?.canRequest && <div><Button type="button" loading={busy} disabled={busy || !canAsk} onClick={onReplace}>Set up a new key</Button></div>}
    </>}
    {registered && !ready && (access && !access.given
      ? <p className={css.text}>This computer is registered. To approve withdrawals you also need Withdrawal approvals access. You can approve 48 hours after you get it{later(usableFrom) && <>, and not before <DateTime value={usableFrom} time /></>}.</p>
      : later(from) ? <p className={css.text}>This computer is registered. You can approve withdrawals from <DateTime value={from} time />.</p>
        : <>{later(usableFrom) && <p className={css.text}>This computer is registered. You can use it from <DateTime value={usableFrom} time />.</p>}
          {computers && !computers.canReview && <><p className={css.text}>Your account cannot approve yet. Check that:</p>
            <ul className={css.bullets}><li>you got Withdrawal approvals access at least 48 hours ago</li><li>your authenticator app was set up at least 48 hours ago</li>
              <li>your password and account did not change in the last 48 hours</li><li>your first computer was approved at least 48 hours ago</li></ul></>}
          {!computers && !later(usableFrom) && <p className={css.text}>This computer is registered.</p>}</>)}
    {!registered && access?.given && later(access.readyFrom) && <p className={css.quiet}>Your account can approve withdrawals from <DateTime value={access.readyFrom} time />, if this computer is ready by then.</p>}
    {removable && (asking
      ? <><p className={css.text}>Its key cannot be used again. To use this computer later, you have to ask again and wait 48 hours.</p>
        <div className={css.row}><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setAsking(false)}>Keep it</Button>
          <Button type="button" size="sm" variant="destructive" loading={busy} disabled={busy} onClick={() => { setAsking(false); onRemove(own!.id); }}>Remove it</Button></div></>
      : <div><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setAsking(true)}>Remove this computer</Button></div>)}
  </div>;
}
