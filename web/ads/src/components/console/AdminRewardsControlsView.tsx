'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, Bell, Power, ShieldCheck } from 'lucide-react';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { sessionFetch } from '@/lib/session';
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
    canManualSeedCommitment: boolean;
    canTransferReserves?: boolean;
    canRecordOperatingProceeds?: boolean;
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
  reserves: {
    promotionalAdReserve: {
      totalAllocatedCents: number;
      issuedBonusCreditsCents: number;
      consumedBonusCreditsCents: number;
      remainingPromoBudgetCents: number;
      reservedLiabilityCents: number;
      paidPromoterEarningsCents: number;
      transferableCents: number;
    } | null;
    rewardsFund: {
      cashBalanceUsdCents: number;
      availableUsdCents: number;
      allocatedUsdCents: number;
      fundedPendingUsdCents: number;
      spentUsdCents: number;
      reserveFloorUsdCents: number;
      transferableCents: number;
    } | null;
    platformOperatingReserve: {
      availableCents: number;
      transferableCents: number;
    } | null;
    cfigConversionReserve: {
      availableCents: number;
      reservedCents: number;
      spentCents: number;
      transferableCents: number;
    } | null;
  };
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

const usd = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format((cents || 0) / 100);

const RESERVE_OPTIONS = [
  { value: 'rewards_fund_available', label: 'Rewards Fund (Redeemable Points)' },
  { value: 'cfig_conversion_reserve', label: '$cfig Conversion & Backing Pool' },
  { value: 'promotional_ad_reserve', label: 'Promotional Ad Reserve' },
  { value: 'platform_operating_reserve', label: 'Platform Operating Reserve' },
] as const;

const reserveLabel = (key: string) =>
  key === 'owner_seed_commitment'
    ? 'Owner Seed Commitment (Manual)'
    : RESERVE_OPTIONS.find(o => o.value === key)?.label ?? key;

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

  const [fromReserve, setFromReserve] = useState<string>('platform_operating_reserve');
  const [toReserve, setToReserve] = useState<string>('promotional_ad_reserve');
  const [transferAmountUsd, setTransferAmountUsd] = useState<string>('');
  const [transferReason, setTransferReason] = useState<string>('');
  const pendingTransferId = useRef<string | null>(null);

  const [seedPool, setSeedPool] = useState<string>('rewards_fund_available');
  const [seedAmountUsd, setSeedAmountUsd] = useState<string>('200.00');
  const [seedRef, setSeedRef] = useState<string>('');
  const [seedReason, setSeedReason] = useState<string>('');
  const pendingSeedId = useRef<string | null>(null);

  const [proceedsAmountUsd, setProceedsAmountUsd] = useState<string>('');
  const [proceedsSourceRef, setProceedsSourceRef] = useState<string>('');
  const [proceedsReason, setProceedsReason] = useState<string>('');
  const pendingProceedsId = useRef<string | null>(null);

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

  /** Whole cents, or null after telling the administrator what to fix. */
  function readAmount(at: string, value: string, limited = true): number | null {
    const amountCents = Math.round(Number(value) * 100);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      refuse(at, 'Enter a positive USD amount.');
      return null;
    }
    if (limited && data?.limits && amountCents > data.limits.perActionCents) {
      refuse(at, `One entry can be at most ${usd(data.limits.perActionCents)}.`);
      return null;
    }
    return amountCents;
  }

  function handleToggle(sw: SwitchRow) {
    const at = `switch:${sw.key}`;
    const next = sw.enabled ? 'OFF' : 'ON';
    const reason = (switchReasons[sw.key] || '').trim() || `Platform Admin toggled ${sw.key} to ${next}`;
    if (reason.length < 3) return refuse(at, 'Enter a reason of at least 3 characters.');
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

  function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    const at = 'transfer';
    const amountCents = readAmount(at, transferAmountUsd);
    if (amountCents === null) return;
    if (fromReserve === toReserve) return refuse(at, 'Source and destination reserves must be different.');
    const reason = transferReason.trim();
    if (reason.length < 3) return refuse(at, 'Provide a transfer reason (minimum 3 characters).');
    const requestId = pendingTransferId.current ?? (pendingTransferId.current = crypto.randomUUID());
    const details = { fromReserve, toReserve, amountCents, reason };
    begin(
      {
        at,
        url: '/api/v1/admin/rewards/controls/reserves/transfer',
        body: { ...details, requestId },
        fallback: 'The transfer was not confirmed. Try again. The same transfer never moves money twice.',
        success: `Transferred ${usd(amountCents)} from ${reserveLabel(fromReserve)} to ${reserveLabel(toReserve)}.`,
        reset: () => { setTransferAmountUsd(''); setTransferReason(''); },
        renew: () => { pendingTransferId.current = null; },
      },
      {
        kind: 'reserve_transfer',
        title: 'Confirm transfer',
        rows: [['Amount', usd(amountCents)], ['From', reserveLabel(fromReserve)], ['To', reserveLabel(toReserve)], ['Reason', reason]],
        details,
        requestId,
      },
    );
  }

  function handleManualCommitment(e: React.FormEvent) {
    e.preventDefault();
    const at = 'seed';
    const amountCents = readAmount(at, seedAmountUsd);
    if (amountCents === null) return;
    const commitmentRef = seedRef.trim(), reason = seedReason.trim();
    if (commitmentRef.length < 3 || reason.length < 3) return refuse(at, 'Commitment reference and reason require at least 3 characters.');
    const requestId = pendingSeedId.current ?? (pendingSeedId.current = crypto.randomUUID());
    const details = { targetPool: seedPool, amountCents, commitmentRef, reason };
    begin(
      {
        at,
        url: '/api/v1/admin/rewards/controls/reserves/manual-commitment',
        body: { ...details, requestId },
        fallback: 'The seed entry was not confirmed. Try again. The same entry is never recorded twice.',
        success: `Recorded ${usd(amountCents)} Owner Seed Commitment into ${reserveLabel(seedPool)}.`,
        reset: () => { setSeedRef(''); setSeedReason(''); },
        renew: () => { pendingSeedId.current = null; },
      },
      {
        kind: 'seed_commitment',
        title: 'Confirm seed entry',
        rows: [['Amount', usd(amountCents)], ['To', reserveLabel(seedPool)], ['Reference', commitmentRef], ['Reason', reason]],
        details,
        requestId,
      },
    );
  }

  function handleOperatingProceeds(e: React.FormEvent) {
    e.preventDefault();
    const at = 'proceeds';
    const amountCents = readAmount(at, proceedsAmountUsd, false);
    if (amountCents === null) return;
    const sourceRef = proceedsSourceRef.trim(), reason = proceedsReason.trim();
    if (sourceRef.length < 3 || reason.length < 3) return refuse(at, 'Source reference and reason require at least 3 characters.');
    const requestId = pendingProceedsId.current ?? (pendingProceedsId.current = crypto.randomUUID());
    const details = { amountCents, sourceRef, reason };
    begin(
      {
        at,
        url: '/api/v1/admin/rewards/controls/reserves/operating-proceeds',
        body: { ...details, requestId },
        fallback: 'The proceeds entry was not confirmed. Try again. The same entry is never recorded twice.',
        success: `Recorded ${usd(amountCents)} into Platform Operating Reserve.`,
        reset: () => { setProceedsAmountUsd(''); setProceedsSourceRef(''); setProceedsReason(''); },
        renew: () => { pendingProceedsId.current = null; },
      },
      {
        kind: 'operating_proceeds',
        title: 'Confirm platform proceeds',
        rows: [['Amount', usd(amountCents)], ['Settlement batch', sourceRef], ['Reason', reason]],
        details,
        requestId,
      },
    );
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
  const limitText = data?.limits && `Up to ${usd(data.limits.perActionCents)} per entry and ${usd(data.limits.perDayCents)} in 24 hours, for all transfers and seed entries together.`;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20, maxWidth: 1100 }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', margin: 0 }}>Program Switches &amp; Reserves</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 4, fontSize: '0.875rem' }}>
          Manage rewards program switches, inspect Promotional Ad Reserve alongside other CrimFig reserves, move funds cleanly across reserves, and review silent safety notices.
        </p>
      </div>

      {loadError && <ActionFeedback variant="destructive" title={loadError} action={<Button variant="outline" disabled={loading} onClick={() => void load()}>{loading ? 'Loading…' : 'Try again'}</Button>} />}
      {loading && !data && <p>Loading program switches &amp; reserves…</p>}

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
                        aria-label={`Reason for changing ${switchLabel(sw.label)}`}
                        placeholder="Optional audit note (min 3 chars)"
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

          {/* Reserves Snapshot & Inter-Reserve Transfers */}
          <Card>
            <CardHeader>
              <CardTitle style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} aria-hidden="true" /> Reserves Overview
              </CardTitle>
              <CardDescription>
                View Promotional Ad Reserve, Rewards Fund cash backing, and Platform Operating Reserve balances side-by-side.
              </CardDescription>
            </CardHeader>
            <CardContent style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
                <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>Rewards Fund (Redeemable Points)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 6 }}>
                    {usd(data.reserves.rewardsFund?.cashBalanceUsdCents ?? 0)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    Unallocated Available: {usd(data.reserves.rewardsFund?.availableUsdCents ?? 0)}<br />
                    Safety Floor Locked: {usd(data.reserves.rewardsFund?.reserveFloorUsdCents ?? 10000)}<br />
                    Usable Above Floor: {usd(data.reserves.rewardsFund?.transferableCents ?? 0)}<br />
                    Backing Allocated Points: {usd(data.reserves.rewardsFund?.allocatedUsdCents ?? 0)}<br />
                    Pending 72h Hold: {usd(data.reserves.rewardsFund?.fundedPendingUsdCents ?? 0)}
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>$cfig Conversion &amp; Backing Pool</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 6 }}>
                    {usd(data.reserves.cfigConversionReserve?.availableCents ?? 0)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    Available USD Backing: {usd(data.reserves.cfigConversionReserve?.availableCents ?? 0)}<br />
                    Reserved for Cohorts: {usd(data.reserves.cfigConversionReserve?.reservedCents ?? 0)}<br />
                    Settled Conversions: {usd(data.reserves.cfigConversionReserve?.spentCents ?? 0)}
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>Promotional Ad Reserve</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 6 }}>
                    {usd(data.reserves.promotionalAdReserve?.remainingPromoBudgetCents ?? 0)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    Transferable (after pending liability): {usd(data.reserves.promotionalAdReserve?.transferableCents ?? 0)}<br />
                    72h Pending Publisher Liability: {usd(data.reserves.promotionalAdReserve?.reservedLiabilityCents ?? 0)}<br />
                    Paid to Publishers: {usd(data.reserves.promotionalAdReserve?.paidPromoterEarningsCents ?? 0)}<br />
                    Claimed Bonus Credits: {usd(data.reserves.promotionalAdReserve?.issuedBonusCreditsCents ?? 0)}
                  </div>
                </div>

                <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>Platform Operating Reserve</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 6 }}>
                    {usd(data.reserves.platformOperatingReserve?.availableCents ?? 0)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    Central reserve available to allocate into Promotional Ad Reserve, Rewards Fund, or $cfig Pool.
                  </div>
                </div>
              </div>

              {data.actorCapabilities?.canManualSeedCommitment !== false ? (
                <>
                {confirmation('seed')}
                <form onSubmit={handleManualCommitment} style={{ display: pending?.at === 'seed' ? 'none' : 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>Manual Pool Commitment (Super Admin Owner Seed — No Paystack Checkout)</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Records an explicit owner seed commitment into the selected pool. Rewards Fund enforces a $100.00 safety floor (commit e.g. $200.00 to leave $100.00 usable above floor); $20.00 fits the remaining pools cleanly.
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select
                      aria-label="Target seed pool"
                      value={seedPool}
                      onChange={e => {
                        const val = e.target.value;
                        setSeedPool(val);
                        setSeedAmountUsd(val === 'rewards_fund_available' ? '200.00' : '20.00');
                      }}
                      style={{ minHeight: 40, maxWidth: '100%', padding: '0 10px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}
                    >
                      {RESERVE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      aria-label="Seed commitment amount USD"
                      placeholder="Amount USD"
                      value={seedAmountUsd}
                      onChange={e => setSeedAmountUsd(e.target.value)}
                      style={{ maxWidth: 130 }}
                    />
                    <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => setSeedAmountUsd('20.00')}>
                      $20
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={locked} onClick={() => setSeedAmountUsd('200.00')}>
                      $200
                    </Button>
                    <Input
                      aria-label="Commitment reference"
                      placeholder="Commitment ref (e.g. founder-seed-2026-11)"
                      value={seedRef}
                      onChange={e => setSeedRef(e.target.value)}
                      style={{ maxWidth: 230 }}
                    />
                    <Input
                      aria-label="Commitment reason"
                      placeholder="Reason (e.g. Initial pool bootstrap)"
                      value={seedReason}
                      onChange={e => setSeedReason(e.target.value)}
                      style={{ maxWidth: 240 }}
                    />
                    <Button type="submit" disabled={locked}>Commit Seed Funds</Button>
                  </div>
                  {limitText && <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>{limitText}</p>}
                  {feedback('seed')}
                </form>
                </>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                  Manual owner seed commitments require a single <code>super_admin</code> role.
                </div>
              )}

              {data.actorCapabilities?.canTransferReserves !== false && data.actorCapabilities?.canManualSeedCommitment !== false ? (
                <>
                {confirmation('transfer')}
                <form onSubmit={handleTransfer} style={{ display: pending?.at === 'transfer' ? 'none' : 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ArrowRightLeft size={16} aria-hidden="true" /> Move Funds Between Reserves (Super Admin)
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <select aria-label="From reserve" value={fromReserve} onChange={e => setFromReserve(e.target.value)} style={{ minHeight: 40, maxWidth: '100%', padding: '0 10px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                      {RESERVE_OPTIONS.map(o => <option key={o.value} value={o.value}>From: {o.label}</option>)}
                    </select>
                    <select aria-label="To reserve" value={toReserve} onChange={e => setToReserve(e.target.value)} style={{ minHeight: 40, maxWidth: '100%', padding: '0 10px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                      {RESERVE_OPTIONS.map(o => <option key={o.value} value={o.value}>To: {o.label}</option>)}
                    </select>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      aria-label="Transfer amount USD"
                      placeholder="Amount USD"
                      value={transferAmountUsd}
                      onChange={e => setTransferAmountUsd(e.target.value)}
                      style={{ maxWidth: 140 }}
                    />
                    <Input
                      aria-label="Transfer reason"
                      placeholder="Transfer reason (e.g. Fund promo reserve)"
                      value={transferReason}
                      onChange={e => setTransferReason(e.target.value)}
                      style={{ maxWidth: 320 }}
                    />
                    <Button type="submit" disabled={locked}>Transfer</Button>
                  </div>
                  {limitText && <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>{limitText}</p>}
                  {feedback('transfer')}
                </form>
                </>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                  Inter-pool reserve transfers require a single <code>super_admin</code> role.
                </div>
              )}

              {data.actorCapabilities?.canRecordOperatingProceeds !== false && data.actorCapabilities?.canManualSeedCommitment !== false ? (
                <>
                {confirmation('proceeds')}
                <form onSubmit={handleOperatingProceeds} style={{ display: pending?.at === 'proceeds' ? 'none' : 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 10, padding: 14, borderRadius: 10, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontWeight: 600 }}>Record Verified Platform Proceeds to Operating Reserve (Super Admin)</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Requires a completed settlement batch UUID or batch number with unallocated retained platform revenue.
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      aria-label="Proceeds amount USD"
                      placeholder="Amount USD"
                      value={proceedsAmountUsd}
                      onChange={e => setProceedsAmountUsd(e.target.value)}
                      style={{ maxWidth: 140 }}
                    />
                    <Input
                      aria-label="Completed settlement batch"
                      placeholder="Completed batch ID or batch number"
                      value={proceedsSourceRef}
                      onChange={e => setProceedsSourceRef(e.target.value)}
                      style={{ maxWidth: 260 }}
                    />
                    <Input
                      aria-label="Proceeds reason"
                      placeholder="Reason"
                      value={proceedsReason}
                      onChange={e => setProceedsReason(e.target.value)}
                      style={{ maxWidth: 260 }}
                    />
                    <Button type="submit" variant="outline" disabled={locked}>Record Proceeds</Button>
                  </div>
                  {feedback('proceeds')}
                </form>
                </>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: 12, borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
                  Recording realized platform proceeds requires a single <code>super_admin</code> role.
                </div>
              )}

              {data.transfers.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>Recent Reserve Transfers</h3>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
                    {data.transfers.slice(0, 10).map(t => (
                      <li key={t.id} style={{ fontSize: 13, padding: '8px 10px', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                        <strong>{usd(t.amountCents)}</strong> · {reserveLabel(t.fromReserve)} → {reserveLabel(t.toReserve)} · {t.reason} (<DateTime value={t.createdAt} time />)
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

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
