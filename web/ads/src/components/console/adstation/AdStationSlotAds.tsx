'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { sessionFetch } from '../../../lib/session';
import { dealSlotIds, sponsorAdState, type SponsorAd } from '../../../lib/sponsor-ads';
import { Button } from '../../ui/button';
import styles from './AdStationWorkspace.module.css';

interface Props {
  websiteId: string;
  slot: {
    id: string; allowedPresetIds: string | null; width?: number | null; height?: number | null;
    adstationReadiness?: { networkMode?: string; displayStatus?: string };
  };
}

/** The sponsor ads assigned to one slot, including those that run in every AdStation slot. */
export function AdStationSlotAds({ websiteId, slot }: Props) {
  const [ads, setAds] = useState<SponsorAd[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setAds(undefined);
    setFailed(false);
    void sessionFetch('/api/v1/adstation/websites/' + websiteId + '/direct-campaigns', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const body = await response.json();
        if (!response.ok || !Array.isArray(body.data)) throw new Error('Sponsor ads unavailable');
        if (!controller.signal.aborted) setAds(body.data);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [websiteId, attempt]);

  const here = ads?.filter(ad => ad.status !== 'archived' && (dealSlotIds(ad)?.includes(slot.id) ?? true))
    .map(ad => ({ ad, state: sponsorAdState(ad, slot) }));
  const ready = here?.filter(item => item.state.ready).length ?? 0;
  const status = slot.adstationReadiness?.displayStatus;
  return <div>
    <h3>Sponsor ads in this slot</h3>
    {failed ? <div role="alert"><p>Sponsor ads could not be loaded.</p><Button type="button" variant="outline" onClick={() => setAttempt(value => value + 1)}>Try again</Button></div>
      : !here ? <p role="status">Loading sponsor ads…</p>
      : !here.length ? <p>No sponsor ads yet.</p>
      : <>
        {status && status !== 'Live' ? <p>Sponsor ads cannot show until this slot is live.</p>
          : slot.adstationReadiness?.networkMode === 'full' ? <p>This slot is set to show only Network ads, so sponsor ads are not showing.</p>
          : ready > 1 && <p>Active sponsor ads take turns. Ads behind schedule go first.</p>}
        <ul className={styles.slotChoices}>{here.map(({ ad, state }) => <li key={ad.id}>
          <div><strong>{ad.campaignTitle}</strong><p>{ad.clientName} · {state.label}{!ad.slotId && ' · In all AdStation slots'}</p></div>
          <Link href={'/publisher/adstation?websiteId=' + encodeURIComponent(websiteId) + '&dealId=' + encodeURIComponent(ad.id)} aria-label={'Edit ' + ad.campaignTitle}>Edit</Link>
        </li>)}</ul>
      </>}
  </div>;
}
