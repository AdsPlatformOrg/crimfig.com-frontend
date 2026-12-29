'use client';

import { useEffect, useState } from 'react';
import { sessionFetch } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

export type PaidAdsStatusData = { ready: boolean; reasons: { code: string; message: string }[]; checkedAt: string };

function valid(data: any): data is PaidAdsStatusData {
  return typeof data?.ready === 'boolean' && typeof data.checkedAt === 'string' && Array.isArray(data.reasons)
    && data.reasons.every((reason: any) => typeof reason?.code === 'string' && typeof reason.message === 'string')
    && data.ready === (data.reasons.length === 0);
}

/** The answer itself: Yes, or No with each reason in plain words. */
export function PaidAdsAnswer({ status }: { status: PaidAdsStatusData }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div><Badge variant={status.ready ? 'success' : 'destructive'}>{status.ready ? 'Yes' : 'No'}</Badge></div>
      {status.ready
        ? <p style={{ margin: 0 }}>The switch is on, and Ads and Billing are both ready.</p>
        : <ul style={{ margin: 0, paddingLeft: 20 }}>{status.reasons.map(reason => <li key={reason.code}>{reason.message}</li>)}</ul>}
      <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>Checked <DateTime value={status.checkedAt} time /></p>
    </div>
  );
}

export function PaidAdsStatus() {
  const [status, setStatus] = useState<PaidAdsStatusData>();
  const [state, setState] = useState<'loading' | 'idle' | 'failed'>('loading');
  useEffect(() => {
    if (state !== 'loading') return;
    let active = true;
    void sessionFetch('/api/v1/admin/ads/paid-ads-status').then(async response => {
      const data = response.ok ? (await response.json()).data : null;
      if (!valid(data)) throw Error('Unavailable');
      if (active) { setStatus(data); setState('idle'); }
    }).catch(() => {
      // An old answer must not stand in for a check that failed.
      if (active) { setStatus(undefined); setState('failed'); }
    });
    return () => { active = false; };
  }, [state]);
  return (
    <Card role="region" aria-labelledby="paid-ads-status-title" aria-busy={state === 'loading'} style={{ display: 'grid', gap: 12, padding: 20, marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 id="paid-ads-status-title" className="cf-section-title" style={{ margin: 0 }}>Can paid ads run?</h2>
        <Button type="button" variant="outline" size="sm" disabled={state === 'loading'} onClick={() => setState('loading')}>
          {state === 'loading' ? 'Checking…' : 'Check again'}
        </Button>
      </div>
      <div aria-live="polite">
        {status ? <PaidAdsAnswer status={status} />
          : state === 'failed' ? <p role="alert" style={{ margin: 0 }}>The status could not be checked. Try again.</p>
          : <p style={{ margin: 0 }}>Checking Ads and Billing…</p>}
      </div>
    </Card>
  );
}
