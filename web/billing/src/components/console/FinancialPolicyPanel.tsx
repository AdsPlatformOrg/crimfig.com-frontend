'use client';

import React, { useEffect, useState } from 'react';
import { billingData } from '../../lib/billing-api';
import { Card, CardContent, CardHeader, CardTitle, Button } from '../ui';
import { WithdrawalRequests } from './WithdrawalRequests';
import { WithdrawalIncidents } from './WithdrawalIncidents';

import { PolicyView, financialPolicyFigures as figures, validateFinancialPolicy } from '../../lib/financial-policy';

export function FinancialPolicyPanel() {
  const [policy, setPolicy] = useState<PolicyView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable' | 'hidden'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState('loading'); setPolicy(null);
    void (async () => {
      try {
        const staff = await billingData<{ roles: string[] }>('/api/v1/ecosystem/staff-status');
        if (!active) return;
        if (!staff.roles?.includes('super_admin')) { setState('hidden'); return; }
        const data = await billingData<PolicyView>('/api/v1/admin/security/policy');
        validateFinancialPolicy(data);
        if (active) { setPolicy(data); setState('ready'); }
      } catch { if (active) setState('unavailable'); }
    })();
    return () => { active = false; };
  }, [attempt]);

  if (state === 'hidden') return null;

  return (<>
    {(state === 'ready' || state === 'unavailable') && <WithdrawalRequests />}
    <Card style={{ marginBottom: 24 }}>
      <CardHeader>
        <CardTitle>Withdrawal limits and approvals</CardTitle>
      </CardHeader>
      <CardContent>
        {state === 'loading' && <p role="status">Loading your configured withdrawal policy…</p>}
        {state === 'unavailable' && (
          <div role="alert">
            <p>The policy could not be loaded. No figures are being assumed.</p>
            <Button variant="outline" onClick={() => setAttempt(a => a + 1)}>Try again</Button>
          </div>
        )}
        {state === 'ready' && policy && (
          <>
            <p>{policy.mode === 'open' ? 'Withdrawals are open. An admin approves every one.' : 'Withdrawals are not open.'} These limits are in US dollars.</p>
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 16 }}>
              {figures.map(([key, label]) => (
                <div key={key}>
                  <dt style={{ color: 'var(--text-secondary)' }}>{label}</dt>
                  <dd style={{ margin: '4px 0', fontWeight: 600 }}>
                    {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(policy[key] / 100)}
                  </dd>
                </div>
              ))}
            </dl>
            <p>
              Urgent alerts: {policy.recipients.join(' and ')}. Submission target: {policy.alertSubmissionTargetMs / 1000} seconds. Acknowledgement target: {policy.acknowledgementTargetMs / 60000} minutes.
            </p>
            <p style={{ overflowWrap: 'anywhere' }}>Policy version: {policy.version}</p>
            <Button disabled style={{ opacity: 0.5, cursor: 'not-allowed' }}>Change limits</Button>
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', minHeight: 44 }} aria-label="Why policy changes are unavailable">
                ? Why can’t I change these figures here?
              </summary>
              <p>Limits are reviewed in the versioned configuration file. Changes that loosen protections require independent approval. This page only displays the configuration; it cannot enable payouts.</p>
            </details>

            <WithdrawalIncidents />
          </>
        )}
      </CardContent>
    </Card>
  </>);
}