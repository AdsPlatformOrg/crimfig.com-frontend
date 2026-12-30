'use client';

import { useEffect, useRef, useState } from 'react';
import { sessionFetch } from '../../../lib/session';
import { dealFinishedLabel } from '../../../lib/sponsor-ads';
import { ActionFeedback } from '../../ui/action-feedback';
import { Button } from '../../ui/button';
import { ConsequentialConfirmDialog } from '../ConsequentialConfirmDialog';

export interface AdStationSlot {
  id: string; websiteId: string; name: string; slotType: string; updatedAt: string;
}
interface Decision { enabled: boolean; sharedAds: string[] }

async function read(path: string, init?: RequestInit) {
  const response = await sessionFetch(path, init);
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof json?.message === 'string' ? json.message : 'The change could not be confirmed. Reload before trying again.');
  return json?.data;
}

/** Turns the owner's sponsor ads on or off for a Network slot. The website code stays the same. */
export function AdStationSlotSwitch({ slot, disabled, onSaved }: {
  slot: AdStationSlot; disabled?: boolean; onSaved: (enabled: boolean) => void;
}) {
  const enabled = slot.slotType === 'hybrid';
  const [decision, setDecision] = useState<Decision>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const alive = useRef(true);
  const attempt = useRef<{ key: string; requestId: string }>(undefined);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  if (slot.slotType !== 'network' && slot.slotType !== 'hybrid') return null;

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (reason) {
      if (alive.current) {
        setDecision(undefined);
        setError(reason instanceof Error ? reason.message : 'The change could not be confirmed. Reload before trying again.');
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  function choose() {
    void run(async () => {
      if (enabled) { setDecision({ enabled: false, sharedAds: [] }); return; }
      const deals = await read('/api/v1/adstation/websites/' + slot.websiteId + '/direct-campaigns', { cache: 'no-store' });
      if (!Array.isArray(deals)) throw new Error('Your sponsor ads could not be checked. Try again.');
      if (alive.current) setDecision({
        enabled: true,
        sharedAds: deals.filter(deal => deal.status === 'active' && !deal.slotId && !dealFinishedLabel(deal)).map(deal => String(deal.campaignTitle)),
      });
    });
  }

  function save() {
    if (!decision) return;
    const next = decision.enabled;
    const key = [slot.id, slot.updatedAt, next].join(':');
    if (attempt.current?.key !== key) attempt.current = { key, requestId: crypto.randomUUID() };
    const requestId = attempt.current.requestId;
    void run(async () => {
      const saved = await read('/api/v1/publisher/slots/' + slot.id + '/managed', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adstationEnabled: next, requestId, expectedUpdatedAt: slot.updatedAt }),
      });
      if (saved?.slotType !== (next ? 'hybrid' : 'network')) throw new Error('The change could not be confirmed. Reload before trying again.');
      if (!alive.current) return;
      setDecision(undefined);
      onSaved(next);
    });
  }

  return <div>
    <Button ref={trigger} type="button" variant={enabled ? 'outline' : 'default'} loading={busy} disabled={disabled || busy}
      aria-label={(enabled ? 'Turn off AdStation for ' : 'Turn on AdStation for ') + slot.name} onClick={choose} style={{ minHeight: '44px' }}>
      {busy && !decision ? 'Checking…' : enabled ? 'Turn off AdStation' : 'Turn on AdStation'}
    </Button>
    {error && <ActionFeedback variant="destructive" title={error} />}
    {decision && <ConsequentialConfirmDialog open
      onOpenChange={open => { if (!open) { setDecision(undefined); setTimeout(() => trigger.current?.focus(), 0); } }}
      title={decision.enabled ? 'Turn on AdStation' : 'Turn off AdStation'}
      description={decision.enabled
        ? <><strong>{slot.name}</strong> will show your sponsor ads and CrimFig Network ads. The code on your website stays the same.</>
        : <><strong>{slot.name}</strong> will show only CrimFig Network ads. The code on your website stays the same.</>}
      consequenceSummary={decision.sharedAds.length > 0
        ? <>These sponsor ads run in all AdStation slots, so they can also show here: {decision.sharedAds.join(', ')}.</> : undefined}
      confirmLabel={decision.enabled ? 'Turn on' : 'Turn off'} isPending={busy} onConfirm={save} />}
  </div>;
}
