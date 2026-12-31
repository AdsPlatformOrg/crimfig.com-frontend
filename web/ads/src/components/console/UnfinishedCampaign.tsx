'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { unfinishedCampaign } from '../../lib/campaign-draft';
import { dashboardSession } from '../../lib/session';
import { Button } from '../ui/button';

/** Brings someone back to the new campaign they started on this device. */
export function UnfinishedCampaign() {
  const [draft, setDraft] = useState<ReturnType<typeof unfinishedCampaign>>(null);

  useEffect(() => {
    let active = true;
    void dashboardSession().getProfile()
      .then(({ userId }) => { if (active) setDraft(unfinishedCampaign(localStorage, userId)); })
      .catch(() => { /* Without the account or storage there is nothing to offer. */ });
    return () => { active = false; };
  }, []);

  if (!draft) return null;
  return (
    <ActionFeedback
      variant="info"
      title="Continue your campaign"
      action={<Button asChild size="sm"><Link href="/campaigns/new">Continue</Link></Button>}
    >
      {draft.title ? `“${draft.title}”` : 'Your new campaign'} is not finished. It is saved on this device until <DateTime value={draft.keptUntil} />.
    </ActionFeedback>
  );
}
