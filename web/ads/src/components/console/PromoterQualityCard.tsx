'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ActionFeedback } from '../ui/action-feedback';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { apiData } from '../../lib/api-data';
import { parseAccountStatus, type AccountStatus } from '../../lib/promoter-quality';

/** Shows whether the account is active. Click checks and scores stay with staff (PLAN-0190). */
export function PromoterQualityCard() {
  const [data, setData] = useState<AccountStatus | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try { setData(parseAccountStatus(await apiData('/api/v1/promoters/quality'))); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Account status is unavailable.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (error) return <ActionFeedback variant="destructive" title="Account status not loaded"
    action={<Button type="button" variant="outline" onClick={() => void load()}>Retry</Button>}>{error}</ActionFeedback>;
  if (!data) return <p role="status">Loading account status…</p>;
  return <Card>
    <CardHeader>
      <CardTitle>{data.isSuspended ? 'Your publisher account is suspended' : 'Your publisher account is active'}</CardTitle>
      <CardDescription>{data.isSuspended ? data.suspensionReason || 'Contact Help & Support for details.' : 'Your websites can show paid ads and earn after we verify and approve them.'}</CardDescription>
    </CardHeader>
    <CardContent className="tw:grid tw:justify-items-start tw:gap-4">
      <p>Never click your own ads, or ask or pay others to click them.</p>
      <Button asChild variant="outline"><Link href="/support?workspace=promoter&topic=account">Contact Help &amp; Support</Link></Button>
    </CardContent>
  </Card>;
}
