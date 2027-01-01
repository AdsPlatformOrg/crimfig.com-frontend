'use client';

import React, { useCallback, useState } from 'react';
import { missingAccess, useAdminAccess } from '../../../../../shared/ui/admin-access';
import { Button } from '../ui/button';
import { CardReturnRequests } from './CardReturnRequests';
import { HeldEarnings } from './HeldEarnings';
import { WithdrawalRequests } from './WithdrawalRequests';
import css from './AdminPages.module.css';

const tabs = [['withdrawals', 'Withdrawals'], ['earnings', 'Held earnings'], ['cards', 'Card returns']] as const;
type Tab = typeof tabs[number][0];
/** Every list stays loaded, so each count is right and a half-typed reason survives switching. */
export function MoneyToReview() {
  const { state, access } = useAdminAccess();
  const [tab, setTab] = useState<Tab>('withdrawals'), [counts, setCounts] = useState<Partial<Record<Tab, number>>>({});
  const withdrawals = useCallback((n: number) => setCounts(c => ({ ...c, withdrawals: n })), []), earnings = useCallback((n: number) => setCounts(c => ({ ...c, earnings: n })), []), cards = useCallback((n: number) => setCounts(c => ({ ...c, cards: n })), []);
  const move = (event: React.KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const ids = tabs.map(([id]) => id), next = ids[(ids.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]; event.preventDefault(); setTab(next); document.getElementById(`tab-${next}`)?.focus();
  };
  return <><h1 className={css.heading}>Money to review</h1>
    {state === 'ready' && !access.open.includes('approve_withdrawals') && <p className={css.text}>{missingAccess(access, 'approve_withdrawals')}</p>}
    <div role="tablist" aria-label="Money to review" onKeyDown={move} className={`${css.row} ${css.section}`}>{tabs.map(([id, label]) => <Button key={id} id={`tab-${id}`} role="tab" type="button" aria-selected={tab === id} aria-controls={`panel-${id}`} tabIndex={tab === id ? 0 : -1}
      variant={tab === id ? 'default' : 'outline'} onClick={() => setTab(id)}>{label}{counts[id] !== undefined && ` (${counts[id]})`}</Button>)}</div>
    <div role="tabpanel" id="panel-withdrawals" aria-labelledby="tab-withdrawals" hidden={tab !== 'withdrawals'}><WithdrawalRequests onCount={withdrawals} /></div>
    <div role="tabpanel" id="panel-earnings" aria-labelledby="tab-earnings" hidden={tab !== 'earnings'}><HeldEarnings onCount={earnings} /></div>
    <div role="tabpanel" id="panel-cards" aria-labelledby="tab-cards" hidden={tab !== 'cards'}><CardReturnRequests onCount={cards} /></div>
  </>;
}
