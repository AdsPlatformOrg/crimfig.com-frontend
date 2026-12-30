'use client';

import { useCallback, useEffect, useState } from 'react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { apiData, arrayData } from '@/lib/api-data';
import { reasonLabels, type Hold, type Report } from '@/lib/traffic-quality';
import { DateTime } from '../../../../../../../shared/ui/datetime/DateTime';
import { AccountAuditPanel } from './AccountAuditPanel';
import { HoldReview } from './HoldReview';
import styles from './traffic-quality.module.css';

export default function AdminTrafficQualityPage() {
  const [holds, setHolds] = useState<Hold[] | null>(null);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [waiting, recent] = await Promise.all([
        apiData('/api/v1/admin/ads/traffic-quality/holds', { cache: 'no-store' }),
        apiData('/api/v1/admin/ads/traffic-quality/publishers', { cache: 'no-store' }),
      ]);
      setHolds(arrayData<Hold>(waiting));
      setReports(arrayData<Report>(recent));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Traffic checks could not be loaded.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function refresh() {
    setDone('');
    await load();
  }

  return <div className={styles.root}>
    <header className={styles.heading}>
      <div>
        <h1 className="cf-page-title">Traffic Quality</h1>
        <p className={styles.muted}>Suspicious clicks are held before anyone is paid. Publishers are not told.</p>
      </div>
      <Button type="button" variant="outline" onClick={() => void refresh()} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</Button>
    </header>

    {error && <ActionFeedback variant="destructive" title="Traffic checks not loaded">{error}</ActionFeedback>}
    {done && <ActionFeedback variant="success" title={done}>Billing picks this up within about 5 minutes.</ActionFeedback>}

    <Card className={styles.panel}>
      <h2 className="cf-section-title">Clicks waiting for review</h2>
      {!holds ? <p role="status">{loading ? 'Loading…' : 'Unavailable.'}</p>
        : holds.length === 0 ? <p>Nothing is waiting.</p>
        : <ul className={styles.panel} style={{ padding: 0, listStyle: 'none' }}>{holds.map(hold => <HoldReview key={hold.id} hold={hold} onDecided={decision => {
          setHolds(current => (current ?? []).filter(item => item.id !== hold.id));
          setDone(`${hold.event_count} clicks on ${hold.domain} ${decision}`);
        }} />)}</ul>}
    </Card>

    <AccountAuditPanel />

    <Card className={styles.panel}>
      <h2 className="cf-section-title">Recent checks</h2>
      {!reports ? <p role="status">{loading ? 'Loading…' : 'Unavailable.'}</p>
        : reports.length === 0 ? <p>No websites have been checked yet.</p>
        : reports.map(report => <div className={styles.row} key={report.id}>
          <div className={styles.actions}>
            <span>{report.visitor_count} visitors · {report.click_count} clicks · <DateTime value={report.created_at} time /></span>
            <Badge variant={report.would_quarantine_if_enforced ? 'warning' : 'secondary'}>{report.would_quarantine_if_enforced ? 'Suspicious' : 'Normal'}</Badge>
          </div>
          <p className={styles.muted}>Website {report.website_id}{reasonLabels(report).length > 0 && ` · ${reasonLabels(report).join(' · ')}`}</p>
        </div>)}
    </Card>
  </div>;
}
