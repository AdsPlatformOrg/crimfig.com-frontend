'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bell, Power } from 'lucide-react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { sessionFetch } from '@/lib/session';
import { RewardMoney } from './RewardMoney';
import { ActionError, MoneyActionConfirm, postAction, type MoneyAction } from './MoneyActionConfirm';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '../ui';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import { optionalReason } from '../../../../../shared/ui/reason/optionalReason';

interface SwitchRow {
  key: string;
  enabled: boolean;
  isLockedOff: boolean;
  label: string;
  description: string;
  updatedAt: string;
}

interface Overview {
  actorCapabilities?: {
    canTurnSwitchesOn?: boolean;
  };
  limits?: { perActionCents: number; perDayCents: number; confirmationRequired: boolean };
  switches: SwitchRow[];
  switchAudit: {
    id: string;
    switchKey: string;
    previousEnabled: boolean;
    nextEnabled: boolean;
    reason: string;
    createdAt: string;
  }[];
  transfers: {
    id: string;
    fromReserve: string;
    toReserve: string;
    amountCents: number;
    reason: string;
    createdAt: string;
  }[];
  alerts: {
    id: string;
    category: string;
    severity: string;
    summary: string;
    status: string;
    createdAt: string;
  }[];
}

/** Labels saved before Promoters became Publishers (PLAN-0203). */
const switchLabel = (label: string) => label.replace(/\bPromoter\b/g, 'Publisher');

/** A change that waits for confirmation. */
interface PendingAction {
  at: string;
  url: string;
  body: Record<string, unknown>;
  fallback: string;
  success: string;
  /** Clears the form after success. */
  reset: () => void;
  /** Gives the next try a new request ID. */
  renew: () => void;
}

export function AdminRewardsControlsView() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  /** One result at a time, shown beside the control that caused it. */
  const [notice, setNotice] = useState<{ at: string; variant: 'success' | 'destructive' | 'warning'; title: string } | null>(null);
  const [pending, setPending] = useState<(PendingAction & { action: MoneyAction }) | null>(null);
  const [switchReasons, setSwitchReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sessionFetch('/api/v1/admin/rewards/controls');
      const body = await res.json().catch(() => null);
      if (!res.ok || body?.status !== 'success' || !body?.data) {
        throw new Error(body?.message || `Failed to load controls (${res.status})`);
      }
      setData(body.data);
      setLoadError('');
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Unable to load controls');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refuse = (at: string, title: string) => setNotice({ at, variant: 'destructive', title });

  async function run(change: PendingAction) {
    await postAction(change.url, change.body, change.fallback);
    change.reset();
    change.renew();
    setPending(null);
    setNotice({ at: change.at, variant: 'success', title: change.success });
    await load();
  }

  async function runNow(change: PendingAction) {
    setBusy(true);
    setNotice(null);
    try {
      await run(change);
    } catch (e) {
      const known = e instanceof ActionError && e.status;
      setNotice({ at: change.at, variant: known ? 'destructive' : 'warning', title: e instanceof Error ? e.message : change.fallback });
    } finally {
      setBusy(false);
    }
  }

  function begin(change: PendingAction, action: MoneyAction) {
    // An API without the code check does not list its limits.
    if (!data?.limits?.confirmationRequired) return void runNow(change);
    setNotice(null);
    setPending({ ...change, action });
  }

  function cancel(stale: boolean) {
    if (stale) {
      pending?.renew();
      void load();
    }
    setPending(null);
  }

  function handleToggle(sw: SwitchRow) {
    const at = `switch:${sw.key}`;
    const next = sw.enabled ? 'OFF' : 'ON';
    const reason = optionalReason(switchReasons[sw.key] || `Platform Admin toggled ${sw.key} to ${next}`);
    const requestId = crypto.randomUUID();
    const change: PendingAction = {
      at,
      url: `/api/v1/admin/rewards/controls/switches/${encodeURIComponent(sw.key)}`,
      body: { enabled: !sw.enabled, reason, requestId },
      fallback: 'The change was not confirmed. Refresh to check the switch.',
      success: `${switchLabel(sw.label)} is now ${next}.`,
      reset: () => setSwitchReasons(prev => ({ ...prev, [sw.key]: '' })),
      renew: () => undefined,
    };
    if (sw.enabled) return void runNow(change);
    begin(change, {
      kind: 'switch_on',
      title: `Turn on ${switchLabel(sw.label)}`,
      rows: [['Reason', reason]],
      details: { key: sw.key, reason },
      requestId,
    });
  }

  async function handleAckAlert(id: string) {
    setBusy(true);
    setNotice(null);
    try {
      await postAction(`/api/v1/admin/rewards/controls/alerts/${id}/acknowledge`, {}, 'Unable to acknowledge alert');
      setNotice({ at: 'alerts', variant: 'success', title: 'Notice acknowledged.' });
      await load();
    } catch (e) {
      refuse('alerts', e instanceof Error ? e.message : 'Unable to acknowledge alert');
    } finally {
      setBusy(false);
    }
  }

  const feedback = (at: string) => notice?.at === at && <ActionFeedback variant={notice.variant} title={notice.title} />;
  const confirmation = (at: string) => pending?.at === at && (
    <MoneyActionConfirm key={pending.action.requestId} action={pending.action} run={() => run(pending)} onCancel={cancel} />
  );
  /** The other forms wait while one action is being confirmed. */
  const locked = busy || !!pending;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20, maxWidth: 1100 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', margin: 0 }}>Program switches and reward money</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4, fontSize: '0.875rem' }}>
          Turn reward programs on or off, watch the money behind them, and read safety notices.
        </p>
      </div>

      {loadError && <ActionFeedback variant="destructive" title={loadError} action={<Button variant="outline" disabled={loading} onClick={() => void load()}>{loading ? 'Loading…' : 'Try again'}</Button>} />}
      {loading && !data && <p>Loading program switches…</p>}

      {data && (
        <>
          {/* Program Feature Switches */}
          <Card>
            <CardHeader>
              <CardTitle style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Power size={18} aria-hidden="true" /> Program Feature Switches
              </CardTitle>
              <CardDescription>
                Toggle features ON or OFF immediately with audited history (zero environment variable changes needed). Turning a feature ON needs a code from your authenticator app.
              </CardDescription>
            </CardHeader>
            <CardContent style={{ display: 'grid', gap: 12 }}>
              {data.switches.map(sw => (
                <div
                  key={sw.key}
                  style={{
                    display: 'grid',
                    gap: 8,
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{switchLabel(sw.label)}</div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{sw.description}</div>
                    </div>
                    <Badge variant="outline">
                      {sw.isLockedOff ? 'Locked OFF' : sw.enabled ? 'ON' : 'OFF'}
                    </Badge>
                  </div>
                  {sw.key === 'paid_ads' && !sw.enabled && (
                    <div style={{ fontSize: 13 }}>Turning this on starts charging advertisers for ads straight away.</div>
                  )}
                  {feedback(`switch:${sw.key}`)}
                  {confirmation(`switch:${sw.key}`)}
                  {!sw.isLockedOff && !sw.enabled && data.actorCapabilities?.canTurnSwitchesOn === false && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Only a super admin can turn this on.</div>
                  )}
                  {!sw.isLockedOff && (sw.enabled || data.actorCapabilities?.canTurnSwitchesOn !== false) && pending?.at !== `switch:${sw.key}` && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Input
                        aria-label={`Reason for changing ${switchLabel(sw.label)} (optional)`}
                        placeholder="Reason (optional)"
                        maxLength={500}
                        value={switchReasons[sw.key] || ''}
                        onChange={e => setSwitchReasons(prev => ({ ...prev, [sw.key]: e.target.value }))}
                        style={{ maxWidth: 340 }}
                      />
                      <Button
                        variant={sw.enabled ? 'outline' : 'default'}
                        disabled={locked}
                        onClick={() => void handleToggle(sw)}
                      >
                        {sw.enabled ? 'Turn OFF' : 'Turn ON'}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <RewardMoney transfers={data.transfers} />

          {/* Silent Platform Safety Alerts */}
          <Card>
            <CardHeader>
              <CardTitle style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={18} aria-hidden="true" /> Silent Safety Notices ({data.alerts.filter(a => a.status === 'open').length} open)
              </CardTitle>
              <CardDescription>
                Informational safety notices for 100% bonus-credit campaigns, self-dealing blocks, and post-award eligibility changes (no automatic blocking or clawback).
              </CardDescription>
            </CardHeader>
            <CardContent style={{ display: 'grid', gap: 8 }}>
              {feedback('alerts')}
              {data.alerts.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>No silent safety notices recorded yet.</p>
              ) : (
                data.alerts.map(alert => (
                  <div
                    key={alert.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      padding: 10,
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: 13 }}>
                      <strong>[{alert.category}]</strong> {alert.summary}{' '}
                      <span style={{ color: 'var(--text-secondary)' }}>(<DateTime value={alert.createdAt} time />)</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Badge variant="outline">{alert.status}</Badge>
                      {alert.status === 'open' && (
                        <Button size="sm" variant="outline" disabled={locked} onClick={() => void handleAckAlert(alert.id)}>
                          Acknowledge
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
