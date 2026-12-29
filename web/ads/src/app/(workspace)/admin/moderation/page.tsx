'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SubmissionQueue } from '../../../../components/console/SubmissionQueue';
import { SubmissionReview } from '../../../../components/console/SubmissionReview';
import { StaffCategoryChanges } from '../../../../components/console/StaffCategoryChanges';
import { useSessionSnapshot } from '../../../../components/SessionGate';

const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function Moderation() {
  const params = useSearchParams(), router = useRouter(), { identityVersion } = useSessionSnapshot();
  const submission = params.get('submission') ?? '', item = params.has('itemType'), query = params.toString();
  // Links to a single item were made before the campaign screen existed.
  useEffect(() => { if (item) router.replace(`/admin/moderation/items?${query}`); }, [item, query, router]);
  if (item) return <p role="status">Opening the item…</p>;
  return uuid.test(submission) ? <SubmissionReview key={`${identityVersion}:${submission}`} submissionId={submission} />
    : <><StaffCategoryChanges /><SubmissionQueue key={identityVersion} reviewed={params.get('done')} /></>;
}

export default function AdsAdminModerationPage() {
  return <Suspense fallback={<p role="status">Loading…</p>}><Moderation /></Suspense>;
}
