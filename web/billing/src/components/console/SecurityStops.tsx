'use client';

import React, { useRef, useState } from 'react';
import { causeText, sendSecurityAction, type SecurityStatus, type SharedRequest, type ActionResult } from '../../lib/admin-security';
import { type AdminAction, reviewerDevice, signAdminAction } from '../../lib/reviewer-device';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

const stack = { display: 'flex', flexDirection: 'column', gap: 12 } as const, row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' } as const;
const quiet = { margin: 0, fontSize: 13, color: 'var(--text-secondary)' } as const;
const scopes: Record<string, string> = { global: 'All withdrawals are stopped', 'environment:test': 'Test withdrawals are stopped', 'environment:live': 'Withdrawals are stopped' };
type Choice = { action: AdminAction; resource: string; question: string; requestId?: string };
const results: Record<ActionResult, [string, boolean]> = {
  applied: ['Done.', true], recorded: ['Your approval is recorded. Another approver has 30 minutes to approve. We alerted them.', true],
  cause_still_open: ['The cause is still there, so withdrawals stay stopped. Try again when it ends.', false],
  already_requested: ['Someone else already asked. Approve their request below.', false], changed: ['Something changed since the first approval. Check the details, then ask again.', false],
};

export function SecurityStops({ status, onChanged }: { status: SecurityStatus; onChanged: () => Promise<void> }) {
  const [choice, setChoice] = useState<Choice | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [done, setDone] = useState<string | null>(null);
  const flight = useRef(false), { you } = status;
  const pick = (next: Choice) => { setChoice(next); setError(null); setDone(null); };
  const confirm = async () => {
    if (!choice || flight.current) return;
    flight.current = true; setBusy(true); setError(null);
    try {
      const device = await reviewerDevice();
      if (!device || !you.personId || !you.keyIds.includes(device.keyId)) throw new Error('Use your registered approval computer for this.');
      const [text, good] = results[await sendSecurityAction(await signAdminAction(device, { actorId: you.actorId, personId: you.personId, action: choice.action, resource: choice.resource, requestId: choice.requestId }))];
      setChoice(null); if (good) setDone(text); else setError(text);
      await onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : 'The action could not be confirmed. Refresh to check.'); }
    finally { flight.current = false; setBusy(false); }
  };
  const button = (label: string, next: Choice, variant: 'default' | 'outline' | 'destructive' = 'outline') => you.canReview && choice?.resource !== next.resource && <Button type="button" variant={variant} disabled={busy} onClick={() => pick(next)}>{label}</Button>;
  const asking = (resource: string) => choice?.resource === resource && <div role="group" aria-label="Confirm" style={stack}><p style={{ margin: 0 }}><strong>{choice.question}</strong></p>
    <div style={row}><Button type="button" variant="outline" disabled={busy} autoFocus onClick={() => setChoice(null)}>Cancel</Button>
      <Button type="button" variant={choice.action === 'freeze' ? 'destructive' : 'default'} loading={busy} disabled={busy} onClick={() => void confirm()}>Confirm</Button></div></div>;
  /** Joining the first person's request counts as the second approval. */
  const shared = (request: SharedRequest | null, wanted: string, ask: string, next: Omit<Choice, 'requestId'>) => {
    if (!request) return button(ask, next);
    const mine = request.people.some(p => p.you);
    return <><p style={{ margin: 0 }}>{mine ? 'You' : request.people[0].name} asked {wanted}. 1 of 2 approvals. Ends <DateTime value={request.expiresAt} time />.</p>
      {mine ? <p style={quiet}>Waiting for another approver.</p> : button('Approve', { ...next, requestId: request.requestId }, 'default')}</>;
  };
  const seen = (id: string | null, by: { you: boolean; name: string } | null) => by ? <p style={quiet}>Seen by {by.you ? 'you' : by.name}</p> : id && button('I have seen this', { action: 'acknowledge', resource: id, question: 'Confirm you have seen this? Withdrawals stay stopped.' });
  const calm = !status.stops.length && !status.problems.length && !status.unconfirmedPayouts && !status.lowBalanceSince;

  return <Card style={{ marginBottom: 24 }}><CardHeader><CardTitle>Withdrawal safety</CardTitle></CardHeader><CardContent style={stack}>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {done && <Alert variant="success"><AlertDescription>{done}</AlertDescription></Alert>}
    {calm && <p style={{ margin: 0 }}>Nothing is stopped and no problem is open.{status.checks && !status.checks.ready ? ' Some checks are not ready, so approved withdrawals wait.' : ''}</p>}
    {status.stops.map(stop => <div key={stop.scope} style={stack}>
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{scopes[stop.scope] ?? 'Some withdrawals are stopped'}</h3>
      <p style={{ margin: 0 }}>{stop.cause === 'admin' && stop.stoppedBy ? `${stop.stoppedBy.you ? 'You' : stop.stoppedBy.name} stopped them.` : causeText(stop.cause)} Since <DateTime value={stop.since} time />.</p>
      {stop.cause === 'protection_outage' && <p style={{ margin: 0 }}>{stop.causeOpen ? 'The checks are still not running.' : 'The checks are running again. This stop ends by itself after 5 healthy minutes.'}</p>}
      {stop.causeOpen ? <p style={quiet}>Withdrawals cannot be allowed again until the checks run.</p>
        : shared(stop.lift, 'to allow withdrawals again', 'Ask to allow withdrawals again', { action: 'unfreeze', resource: stop.scope, question: 'Allow withdrawals again? This needs two people and closes the problem behind this stop.' })}
      {stop.incidentId && seen(stop.incidentId, stop.seenBy)}
      {asking(stop.scope)}{stop.incidentId && asking(stop.incidentId)}
    </div>)}
    {status.problems.map(problem => <div key={problem.id} style={stack}>
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{causeText(problem.kind)}</h3><p style={quiet}>Since <DateTime value={problem.since} time /></p>
      {seen(problem.id, problem.seenBy)}
      {problem.seenBy && shared(problem.close, 'to close this', 'Ask to close this', { action: 'resolve', resource: problem.id, question: 'Close this problem? This needs two people.' })}{asking(problem.id)}
    </div>)}
    {status.unconfirmedPayouts > 0 && <p style={{ margin: 0 }}><strong>{status.unconfirmedPayouts === 1 ? 'One withdrawal result is' : `${status.unconfirmedPayouts} withdrawal results are`} not confirmed.</strong> The money stays locked and nothing is sent again. Check the transfer in Paystack.</p>}
    {status.lowBalanceSince && <p style={{ margin: 0 }}><strong>The Paystack balance is too low.</strong> An approved withdrawal is waiting. Add money to Paystack and it is sent by itself while its approval is valid.</p>}
    {!you.canReview && <p style={quiet}>You can see this, but only an approver on a registered computer can act. Your missing steps are under Setup.</p>}
    {you.canReview && !status.stops.some(s => s.scope === 'global') && <div>{button('Stop all withdrawals', { action: 'freeze', resource: 'global', question: 'Stop all new withdrawals now? Two people are needed to allow them again.' }, 'destructive')}{asking('global')}</div>}
  </CardContent></Card>;
}
