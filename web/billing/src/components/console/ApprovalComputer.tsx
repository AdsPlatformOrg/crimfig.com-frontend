'use client';

import React from 'react';
import { type ComputerOverview, KEY_ENDING, type OwnComputer } from '../../lib/approval-computers';
import type { ReviewerDevice } from '../../lib/reviewer-device';
import type { ApprovalComputers } from '../../lib/withdrawal-requests';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const, plain = { margin: 0 } as const;
const steps = { margin: 0, paddingInlineStart: 20, display: 'grid', gap: 8 } as const;

function KeyEnding({ device }: { device: ReviewerDevice }) {
  return <div style={{ display: 'grid', gap: 2 }}><span style={quiet}>Last {KEY_ENDING} characters of your key ID</span>
    <code style={{ fontSize: 20, letterSpacing: 2, color: 'var(--text-primary)', userSelect: 'all' }}>{device.keyId.slice(-KEY_ENDING)}</code></div>;
}
const badges: Record<OwnComputer['state'], string> = { waiting: 'Waiting for approval', approved: 'Approved', registered: 'Registered', refused: 'Not approved', cancelled: 'Request cancelled', expired: 'Request expired', failed: 'Not registered', removing: 'Being removed', removed: 'Removed' };
const ended: Partial<Record<OwnComputer['state'], string>> = { refused: 'Another admin did not approve this computer, or the key ID was wrong five times.', cancelled: 'You cancelled the request for this computer.',
  expired: 'Nobody decided within 3 days.', failed: 'The request was approved, but the computer could not be registered. Check that both of you still have admin access.' };

/** Shows an admin what is left before they can approve from this computer. The gateway makes the real check on every approval. */
export function ApprovalComputer({ device, computers, overview, busy, onSetUp, onRequest, onReplace, onCancel }: {
  device: ReviewerDevice | null;
  /** null while the gateway's answer is not known. */
  computers: ApprovalComputers | null;
  /** null while requests could not be read. */
  overview: ComputerOverview | null;
  busy: boolean;
  onSetUp: () => void; onRequest: () => void; onReplace: () => void; onCancel: (id: string) => void;
}) {
  const own = device ? overview?.own.find(item => item.keyId === device.keyId) ?? null : null;
  const usable = !!device && !!computers?.keyIds.includes(device.keyId), wait = (device && computers?.waiting.find(item => item.keyId === device.keyId)?.usableFrom) ?? (own?.state === 'registered' && !usable ? own.usableFrom : null);
  const removing = own?.state === 'removing' || own?.state === 'removed';
  if (usable && computers?.canReview && !removing) return <div style={{ ...row, minHeight: 44 }}><strong>This computer</strong> <Badge variant="secondary">Ready to approve</Badge></div>;

  const registered = (usable || !!wait) && !removing, status = !device ? 'Not set up' : registered ? 'Registered' : own ? badges[own.state] : overview ? 'Not registered yet' : 'Status not available';
  const canAsk = !!overview && overview.canRequest && overview.registrationRunning;
  return <section aria-labelledby="approval-computer" style={{ ...stack, paddingBottom: 16, borderBottom: '1px solid var(--border-subtle)' }}>
    <div style={row}><h3 id="approval-computer" style={{ margin: 0, fontSize: 16 }}>This computer</h3><Badge variant="outline">{status}</Badge></div>
    {!overview && !registered && <p style={plain}>We could not check this computer. Refresh to try again.</p>}
    {overview && !registered && !overview.canRequest && <p style={plain}>To use this computer, you need Platform Admin access for Independent financial review.</p>}
    {overview?.canRequest && !registered && !overview.registrationRunning && <Alert variant="warning"><AlertDescription>Computers cannot be registered right now. Nothing will be sent. Try again later.</AlertDescription></Alert>}
    {overview?.canRequest && !registered && !removing && own?.state !== 'approved' && overview.otherApprovers === 0 && <Alert variant="warning"><AlertDescription>Nobody can approve your computer yet. A second Platform Admin needs Billing access and an authenticator app that was set up at least 48 hours ago.</AlertDescription></Alert>}
    {overview?.canRequest && !device && <>
      <p style={plain}>You can approve withdrawals only from a computer registered to you. You do this once.</p>
      <ol style={steps}><li>Set up this computer. This asks the other admins to approve it.</li>
        <li>Tell one of them the last {KEY_ENDING} characters of your key ID, by call or in a chat you trust.</li>
        <li>After they approve, wait 48 hours. Then you can approve withdrawals here.</li></ol>
      <p style={quiet}>Use your own computer and your normal browser, not a private window. Clearing this site’s data removes the key.</p>
      <div><Button type="button" loading={busy} disabled={busy || !canAsk} onClick={onSetUp}>Set up this computer</Button></div>
    </>}
    {device && !registered && own?.state === 'waiting' && <>
      <p style={plain}>We asked the other admins. Tell one of them these characters, by call or in a chat you trust.</p>
      <KeyEnding device={device} />
      <p style={quiet}>The request ends <DateTime value={own.expiresAt} time />.</p>
      <div><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onCancel(own.id)}>Cancel request</Button></div>
    </>}
    {!registered && own?.state === 'approved' && <p style={plain}>Another admin approved this computer. We are registering it now, which usually takes under a minute. Refresh to check.</p>}
    {device && overview?.canRequest && !registered && (!own || ended[own.state]) && <>
      <p style={plain}>{own ? ended[own.state] : 'This computer has a key, but nobody has been asked to approve it.'}</p>
      <div><Button type="button" loading={busy} disabled={busy || !canAsk} onClick={onRequest}>{own ? 'Ask again' : 'Ask for approval'}</Button></div>
    </>}
    {own?.state === 'removing' && <p style={plain}>This computer is being removed. It can no longer be used after that.</p>}
    {own?.state === 'removed' && <>
      <p style={plain}>This computer was removed and its key cannot be used again.</p>
      {overview?.canRequest && <div><Button type="button" loading={busy} disabled={busy || !canAsk} onClick={onReplace}>Set up a new key</Button></div>}
    </>}
    {registered && wait && <p style={plain}>This computer is registered. You can use it from <DateTime value={wait} time />.</p>}
    {registered && computers && !computers.canReview && <>
      <p style={plain}>Your account cannot approve yet. Check that:</p>
      <ul style={steps}><li>your authenticator app was set up at least 48 hours ago</li><li>your password and account did not change in the last 48 hours</li><li>your first computer was approved at least 48 hours ago</li>
        <li>you have Platform Admin access for Independent financial review</li></ul>
    </>}
  </section>;
}
