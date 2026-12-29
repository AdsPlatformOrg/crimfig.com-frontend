'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ApiError } from '@crimfig/api-client';
import { RefreshCw } from 'lucide-react';
import { adsApi } from '../../lib/ads-api-client';
import { amount } from '../../lib/admin-format';
import { ActionFeedback } from '../ui/action-feedback';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import styles from './SubmissionReview.module.css';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

type List = Awaited<ReturnType<ReturnType<typeof adsApi>['submissions']>>;
const DONE: Record<string, string> = {
  finished: 'Review saved. Approved ads can now show.',
  waiting_for_second_review: 'First review saved. A different manager must do the second review.',
  rejected: 'Campaign rejected. Its owner can see your reason.',
};
const count = (ads: number) => `${ads} ${ads === 1 ? 'ad' : 'ads'}`;

/** One row for each campaign that is waiting, oldest first. */
export function SubmissionQueue({ reviewed }: { reviewed?: string | null }) {
  const [page, setPage] = useState(1);
  const [list, setList] = useState<List | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true); setError('');
    try {
      const result = await adsApi().submissions(page);
      if (request !== latest.current) return;
      setList(result);
      if (!result.items.length && page > 1) setPage(page - 1);
    } catch (e) {
      if (request === latest.current) setError(e instanceof ApiError && e.status === 403 ? 'Your account cannot review campaigns.' : 'The waiting list could not be loaded.');
    } finally { if (request === latest.current) setLoading(false); }
  }, [page]);
  useEffect(() => { void load(); return () => { latest.current++; }; }, [load]);

  return <section className={`cf-moderation cf-admin-ui ${styles.page}`} aria-label="Campaigns waiting for review">
    <header className="cf-mod-toolbar">
      <div><h1 className="cf-page-title">Campaign review</h1><p className="cf-muted">Campaigns waiting for a decision, oldest first.</p></div>
      <Button type="button" variant="outline" loading={loading} disabled={loading} onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" /> Refresh</Button>
    </header>
    {reviewed && DONE[reviewed] && <ActionFeedback variant="success" title={DONE[reviewed]} />}
    {error && <ActionFeedback variant="destructive" title={error} action={<Button type="button" variant="outline" onClick={() => void load()}>Try again</Button>} />}
    {!list && loading && <p role="status">Loading campaigns…</p>}
    {list && !list.items.length && <p>No campaigns are waiting for review.</p>}
    {list && list.items.length > 0 && <>
      <p className="cf-muted">{list.total} waiting</p>
      <ul className={`cf-mod-list ${styles.list}`} aria-busy={loading}>
        {list.items.map(row => <li className="cf-mod-row" key={row.submissionId}>
          <div style={{ minWidth: 0 }}>
            <strong style={{ overflowWrap: 'anywhere' }}>{row.title}</strong>
            <p className="cf-muted">{row.kind === 'new_ads' ? `${count(row.adCount)} added to a running campaign` : `${count(row.adCount)}, ${amount(row.budgetUsdCents, 'USD')} budget`}</p>
            <p className="cf-muted">{row.submittedAt ? <>Waiting since <DateTime value={row.submittedAt} time /></> : 'Submission time unknown'}</p>
            <Badge variant="outline">{row.stage === 'reviewer' ? 'Needs first review' : 'Needs second review'}</Badge>
          </div>
          <Button asChild variant={row.canReview ? 'default' : 'outline'}>
            <Link href={`/admin/moderation?submission=${row.submissionId}`} aria-label={`${row.canReview ? 'Review' : 'View'} ${row.title}`}>{row.canReview ? 'Review' : 'View'}</Link>
          </Button>
        </li>)}
      </ul>
      {list.total > list.pageSize && <nav className="cf-mod-toolbar" aria-label="Pages">
        <Button type="button" variant="outline" disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>Previous</Button>
        <span>Page {page}</span>
        <Button type="button" variant="outline" disabled={page * list.pageSize >= list.total || loading} onClick={() => setPage(page + 1)}>Next</Button>
      </nav>}
    </>}
    <p><Link href="/admin/moderation/items">Review items one by one</Link></p>
  </section>;
}
