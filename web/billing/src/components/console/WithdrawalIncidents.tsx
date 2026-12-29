'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type AdminAction, reviewerDevice, signAdminAction } from '../../lib/reviewer-device';
import { type IncidentOverview, loadIncidents, sendIncidentAction, sharedRequest } from '../../lib/withdrawal-incidents';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';

const kinds: Record<string, string> = { unmatched_outflow: 'Money left Paystack without an approved withdrawal', authorization_bypass: 'A withdrawal skipped approval', protection_outage: 'A safety check stopped running' };
const scopes: Record<string, string> = { global: 'All withdrawals', 'environment:test': 'Test withdrawals', 'environment:live': 'Live withdrawals' };
const effects: Record<AdminAction, string> = { freeze: 'Stop all new withdrawals now? Two people are needed to allow them again.', unfreeze: 'Allow withdrawals again? This needs two people within 4 minutes.',
  acknowledge: 'Confirm you have seen this? Withdrawals stay stopped.', resolve: 'Close this incident? This needs two people within 4 minutes. Withdrawals stay stopped until you allow them again.' };

export function WithdrawalIncidents() {
  const [data, setData] = useState<IncidentOverview | null>(null), [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<{ action: AdminAction; resource: string } | null>(null), [notice, setNotice] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const flight = useRef(false), mounted = useRef(false);
  const load = useCallback(async () => { try { const next = await loadIncidents(); if (mounted.current) { setData(next); setFailed(false); } } catch { if (mounted.current) { setData(null); setFailed(true); } } }, []);
  useEffect(() => { mounted.current = true; void load(); return () => { mounted.current = false; }; }, [load]);
  const confirm = async () => {
    if (!choice || !data || flight.current) return;
    flight.current = true; setBusy(true); setError(null); setNotice(null);
    try {
      const device = await reviewerDevice(); if (!device) throw new Error('Set up and register this computer first.');
      const latest = await loadIncidents();
      const state = await sendIncidentAction(await signAdminAction(device, { actorId: latest.actorId, personId: latest.personId, ...choice, requestId: sharedRequest(latest, choice.action, choice.resource) }));
      if (mounted.current) { setChoice(null); setNotice(state === 'applied' ? 'Done.' : 'Your approval is recorded. A second person must approve within 4 minutes.'); }
      await load();
    } catch (e) { if (mounted.current) setError(e instanceof Error ? e.message : 'The action could not be confirmed. Refresh to check.'); }
    finally { flight.current = false; if (mounted.current) setBusy(false); }
  };
  const pick = (action: AdminAction, resource: string, text: string) => <Button type="button" size="sm" variant={action === 'freeze' ? 'destructive' : 'outline'} disabled={busy} onClick={() => { setChoice({ action, resource }); setError(null); setNotice(null); }}>{text}</Button>;
  const row = { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' } as const;

  return <section aria-labelledby="withdrawal-incidents-heading" style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div style={row}><h3 id="withdrawal-incidents-heading" style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Withdrawal safety stops</h3><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void load()}>Refresh</Button></div>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {notice && <Alert variant="success"><AlertDescription>{notice}</AlertDescription></Alert>}
    {failed && <p role="status">Safety status is not available. Nothing is being assumed.</p>}
    {data && <>
      {!data.holds.length && !data.incidents.length && <p style={{ margin: 0 }}>No stops or open incidents.</p>}
      {data.holds.map(hold => <div key={hold.scope} style={row}><span style={{ overflowWrap: 'anywhere' }}>Stopped: {scopes[hold.scope] ?? hold.scope}, since <DateTime value={hold.created_at} time /></span>{pick('unfreeze', hold.scope, 'Allow again')}</div>)}
      {data.incidents.map(incident => <div key={incident.id} style={row}><span>{kinds[incident.kind] ?? incident.kind} — <DateTime value={incident.created_at} time /></span>
        {incident.state === 'open' ? pick('acknowledge', incident.id, 'I have seen this') : pick('resolve', incident.id, 'Close incident')}</div>)}
      {!data.holds.some(hold => hold.scope === 'global') && <div>{pick('freeze', 'global', 'Stop all withdrawals')}</div>}
      {choice && <div role="group" aria-label="Confirm action" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><p style={{ margin: 0 }}><strong>{effects[choice.action]}</strong></p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}><Button type="button" variant="outline" disabled={busy} autoFocus onClick={() => setChoice(null)}>Cancel</Button><Button type="button" variant={choice.action === 'freeze' ? 'destructive' : 'default'} loading={busy} disabled={busy} onClick={() => void confirm()}>Confirm</Button></div></div>}
    </>}
  </section>;
}
