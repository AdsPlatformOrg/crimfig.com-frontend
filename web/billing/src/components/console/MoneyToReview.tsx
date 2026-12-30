'use client';

import React, { useCallback, useState } from 'react';
import { Button } from '../ui/button';
import { HeldEarnings } from './HeldEarnings';
import { WithdrawalRequests } from './WithdrawalRequests';

const tabs = [['withdrawals', 'Withdrawals'], ['earnings', 'Held earnings']] as const;
type Tab = typeof tabs[number][0];
/** Both lists stay loaded, so each count is right and a half-typed reason survives switching. */
export function MoneyToReview() {
  const [tab, setTab] = useState<Tab>('withdrawals'), [counts, setCounts] = useState<Partial<Record<Tab, number>>>({});
  const withdrawals = useCallback((n: number) => setCounts(c => ({ ...c, withdrawals: n })), []), earnings = useCallback((n: number) => setCounts(c => ({ ...c, earnings: n })), []);
  const move = (event: React.KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const next = tab === 'withdrawals' ? 'earnings' : 'withdrawals'; event.preventDefault(); setTab(next); document.getElementById(`tab-${next}`)?.focus();
  };
  return <><h1 style={{ margin: '0 0 16px', fontSize: 20, fontWeight: 700 }}>Money to review</h1>
    <div role="tablist" aria-label="Money to review" onKeyDown={move} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>{tabs.map(([id, label]) => <Button key={id} id={`tab-${id}`} role="tab" type="button" aria-selected={tab === id} aria-controls={`panel-${id}`} tabIndex={tab === id ? 0 : -1}
      variant={tab === id ? 'default' : 'outline'} onClick={() => setTab(id)}>{label}{counts[id] !== undefined && ` (${counts[id]})`}</Button>)}</div>
    <div role="tabpanel" id="panel-withdrawals" aria-labelledby="tab-withdrawals" hidden={tab !== 'withdrawals'}><WithdrawalRequests onCount={withdrawals} /></div>
    <div role="tabpanel" id="panel-earnings" aria-labelledby="tab-earnings" hidden={tab !== 'earnings'}><HeldEarnings onCount={earnings} /></div>
  </>;
}
