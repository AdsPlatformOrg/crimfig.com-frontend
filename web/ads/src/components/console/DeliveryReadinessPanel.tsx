'use client';
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, ChevronDown, CircleAlert, Clock, RefreshCw, Shield } from 'lucide-react';
import { Button, Card, Input } from '../ui';
import styles from './DeliveryReadinessPanel.module.css';
import { sessionFetch } from '../../lib/session';
import { adsApi } from '../../lib/ads-api-client';
import { isPassingReadinessStatus } from '../../lib/delivery-readiness-view';
import { advertiserReadiness } from '../../lib/advertiser-readiness';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

type Gate = {
  gateCode: string;
  status: string;
  explanation: string;
  owner: string;
  source: string;
  action?: string;
  observedAt: string | null;
};
export type Readiness = { version: number; evaluatedAt: string; gates: Gate[] };
const statuses: Record<string, string> = {
  eligible: 'Pass', blocked: 'Blocked', pending: 'Pending', action_required: 'Action required',
  unknown: 'Unknown', unavailable: 'Unavailable', stale: 'Stale', observed: 'Observed',
};

const advertiserStatuses: Record<string, string> = { ...statuses, action_required: 'To do', blocked: 'Not ready' };

type ResendState = 'idle' | 'sending' | 'sent' | 'failed';

/** Sends the signed-in advertiser's own verification email without leaving the page. */
function VerifyEmailAction({ onReload }: { onReload?: () => void }) {
  const [state, setState] = useState<ResendState>('idle');
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  async function send() {
    if (lock.current) return;
    lock.current = true;
    setState('sending');
    try {
      const response = await sessionFetch('/api/v1/auth/resend-verification', { method: 'POST' });
      if (response.ok) { setState('sent'); return; }
      setMessage(response.status === 429 ? 'Too many requests. Wait a few minutes before trying again.'
        : response.status === 401 ? 'Your session expired. Sign in again, then retry.'
        : 'The email could not be confirmed as sent. Check your inbox before trying again.');
      setState('failed');
    } catch {
      setMessage('The email could not be confirmed as sent. Check your inbox before trying again.');
      setState('failed');
    } finally { lock.current = false; }
  }
  return <>
    <Button variant="outline" disabled={state === 'sending'} onClick={() => void send()}>
      {state === 'sending' ? 'Sending email…' : 'Send verification email'}
    </Button>
    {state === 'failed' && <p role="alert">{message}</p>}
    <Dialog.Root open={state === 'sent'} onOpenChange={open => { if (!open) setState('idle'); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="cf-report-overlay" />
        <Dialog.Content className="cf-report-dialog">
          <Dialog.Title>Verification email sent</Dialog.Title>
          <Dialog.Description>
            Check your email inbox (and spam folder) and open the verification link. Then come back here and check again.
          </Dialog.Description>
          <div className="cf-mod-toolbar">
            <Button variant="outline" onClick={() => setState('idle')}>Got it</Button>
            {onReload && <Button onClick={() => { setState('idle'); onReload(); }}>Check again</Button>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}

function ReadinessCheck({ gate, canAct, onReload }: {
  gate: Gate;
  canAct: boolean;
  onReload?: () => void;
}) {
  const name = gate.gateCode.toLowerCase().replaceAll('_', ' ');
  const advertiserLabels: Record<string, string> = {
    ADVERTISER_ACCOUNT: 'Active advertiser account',
    ADVERTISER_EMAIL: 'Verified email address',
    CAMPAIGN_APPROVAL: 'Campaign approval',
    CAMPAIGN_ACTIVE: 'Campaign turned on',
    CAMPAIGN_WINDOW: 'Campaign schedule',
    CAMPAIGN_ESCROW: 'Campaign funding',
  };
  const label = canAct ? advertiserLabels[gate.gateCode] ?? 'Campaign check' : name.charAt(0).toUpperCase() + name.slice(1);
  const passed = gate.status === 'eligible';

  return (
    <li className={styles.check} data-passed={passed}>
      <div className={styles.checkHeading}>
        {passed && <Check size={14} className={styles.checkMark} role="img" aria-label="Passed" />}
        <strong>{label}</strong>
        {!passed && <span>{(canAct ? advertiserStatuses : statuses)[gate.status] ?? 'Unknown'}</span>}
      </div>
      <p>{gate.explanation}</p>
      {!canAct && <p className={styles.metadata}>
        {gate.owner} · {gate.source}
        {gate.observedAt && <> · Observed <DateTime value={gate.observedAt} time /></>}
      </p>}
      {gate.action === 'verify_email' && canAct && <VerifyEmailAction onReload={onReload} />}
      {gate.action === 'review_website' && <a href="#website-suitability-review">Open suitability review</a>}
    </li>
  );
}

export function DeliveryReadinessPanel({ report, error, refreshing = false, onReload, canAct = true }: {
  report?: Readiness;
  error?: string;
  refreshing?: boolean;
  onReload?: () => void;
  canAct?: boolean;
}) {
  const { gates, waiting } = canAct
    ? advertiserReadiness(report?.gates.filter(gate => gate.owner === 'Advertiser' || gate.owner === 'Moderation') ?? [])
    : { gates: report?.gates ?? [], waiting: false };
  const passing = gates.filter(gate => isPassingReadinessStatus(gate.status));
  const attention = gates.filter(gate => !isPassingReadinessStatus(gate.status));
  const loading = !report && !error;
  const tone = error || attention.length ? 'attention' : waiting ? 'neutral' : passing.length ? 'passing' : 'neutral';
  const StatusIcon = tone === 'passing' ? Check : tone === 'attention' ? CircleAlert : waiting ? Clock : Shield;
  const outcome = attention.length
    ? `${attention.length} ${attention.length === 1 ? 'check needs' : 'checks need'} attention`
    : waiting ? 'Nothing for you to do while we review your campaign.'
    : passing.length
      ? `${passing.length} ${passing.length === 1 ? 'check' : 'checks'} passed`
      : 'No readiness checks are available in this view.';

  return (
    <section className={styles.panel} data-tone={tone} aria-label="Paid delivery readiness">
      <div className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.statusIcon}><StatusIcon size={20} aria-hidden="true" /></span>
          <div>
            <h2 className="cf-section-title">{canAct ? 'Checks before your campaign can run' : 'Paid delivery readiness'}</h2>
            <p role={error ? 'alert' : 'status'}>{error ?? (loading ? canAct ? 'Checking your campaign…' : 'Checking delivery readiness…' : outcome)}</p>
          </div>
        </div>
        {(report || onReload) && <div className={styles.controls}>
          {report && <span className={styles.metadata}>Checked <DateTime value={report.evaluatedAt} time /></span>}
          {onReload && <Button type="button" variant="outline" size="sm" disabled={loading || refreshing}
            onClick={onReload}>
            <RefreshCw size={15} aria-hidden="true" />
            {loading || refreshing ? 'Refreshing…' : canAct ? 'Check again' : 'Refresh readiness'}
          </Button>}
        </div>}
      </div>
      {attention.length > 0 && <ul className={styles.checks} aria-label="Checks needing attention">
        {attention.map(gate => <ReadinessCheck key={gate.gateCode} gate={gate} canAct={canAct} onReload={onReload} />)}
      </ul>}
      {passing.length > 0 && <details className={styles.passing}>
        <summary>View passing checks ({passing.length}) <ChevronDown size={16} aria-hidden="true" /></summary>
        <ul className={styles.checks}>
          {passing.map(gate => <ReadinessCheck key={gate.gateCode} gate={gate} canAct={canAct} onReload={onReload} />)}
        </ul>
      </details>}
    </section>
  );
}
export function CampaignReadiness({ campaignId, staff = false }: { campaignId: string; staff?: boolean }) {
  const endpoint = '/api/v1/campaigns/' + (staff ? 'admin/' : '') + encodeURIComponent(campaignId) + '/delivery-readiness';
  const [snapshot, setSnapshot] = useState<{ endpoint: string; report?: Readiness; error?: string }>();
  const [refresh, setRefresh] = useState(0);
  const [pendingEndpoint, setPendingEndpoint] = useState<string>();
  useEffect(() => {
    let active = true;
    setPendingEndpoint(endpoint);
    void Promise.resolve().then(() => adsApi().deliveryReadiness(campaignId, staff)).then(result => {
      if (result?.version !== 1 || !Array.isArray(result.gates)) throw Error('Readiness response is unavailable.');
      if (active) setSnapshot({ endpoint, report: result });
    }).catch(() => {
      if (active) setSnapshot(previous => ({
        endpoint,
        report: previous?.endpoint === endpoint ? previous.report : undefined,
        error: previous?.endpoint === endpoint && previous.report
          ? 'Readiness refresh failed. The last checked results are shown. Try again.'
          : 'Readiness is unavailable. Try refreshing the checks.',
      }));
    }).finally(() => { if (active) setPendingEndpoint(undefined); });
    return () => { active = false; };
  }, [endpoint, campaignId, staff, refresh]);
  const current = snapshot?.endpoint === endpoint ? snapshot : undefined;
  return <DeliveryReadinessPanel
    report={current?.report}
    error={current?.error}
    refreshing={pendingEndpoint === endpoint}
    canAct={!staff}
    onReload={() => setRefresh(value => value + 1)}
  />;
}

export function StaffCampaignLookup() {
  const [input, setInput] = useState('');
  const [selected, setSelected] = useState('');
  const valid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(input.trim());
  return <section className="cf-section" aria-label="Staff campaign lookup">
    <form className="cf-section" onSubmit={event => {
      event.preventDefault();
      if (valid) setSelected(input.trim());
    }}>
      <label htmlFor="readiness-campaign-id">Campaign ID</label>
      <Input id="readiness-campaign-id" value={input} maxLength={36} onChange={event => setInput(event.target.value)} />
      <Button type="submit" variant="outline" disabled={!valid}>Inspect campaign readiness</Button>
    </form>
    {selected && <CampaignReadiness key={selected} campaignId={selected} staff />}
  </section>;
}

type AuctionRecord = {
  requestId: string;
  createdAt: string;
  inventoryClass: string;
  candidateCount: number;
  excludedCandidates?: { reasonCode?: string }[];
};

export function SlotAuctionEvidence({ slotTagId }: { slotTagId: string }) {
  const [snapshot, setSnapshot] = useState<AuctionRecord[]>();
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [errorDetail, setErrorDetail] = useState<string>();

  useEffect(() => {
    if (state !== 'loading') return;
    let active = true;
    setErrorDetail(undefined);
    void sessionFetch('/api/v1/admin/ads/auction-decisions?limit=10&slotTagId=' + encodeURIComponent(slotTagId))
      .then(async response => {
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.message || `HTTP ${response.status}`);
        }
        const data = (await response.json()).data;
        if (!Array.isArray(data)) throw new Error('Invalid response structure');
        if (active) { setSnapshot(data.slice(0, 10)); setState('idle'); }
      }).catch((err) => {
        if (active) {
          setErrorDetail(err instanceof Error ? err.message : 'Unknown error');
          setState('failed');
        }
      });
    return () => { active = false; };
  }, [state, slotTagId]);
  const paid = snapshot?.filter(row => row.inventoryClass === 'paid').length ?? 0;
  const noFill = snapshot?.filter(row => row.inventoryClass === 'no_fill').length ?? 0;
  return <section className="cf-section cf-surface tw:p-[1rem]" aria-label="Slot auction evidence">
    <h2 className="cf-section-title">Recent slot decisions</h2>
    <p className="cf-muted">Sample of up to 10 latest recorded decisions for this slot. Use a request ID to investigate with Ads Operations.</p>
    <Button variant="outline" className="tw:self-start" disabled={state === 'loading'} onClick={() => { setSnapshot(undefined); setState('loading'); }}>
      {state === 'loading' ? 'Loading decisions…' : 'Load latest decisions'}
    </Button>
    {state === 'failed' && <p role="alert" className="tw:text-sm tw:text-red-600 tw:mt-2">Auction evidence is unavailable ({errorDetail}). Try loading it again.</p>}
    {snapshot?.length === 0 && <p className="tw:text-sm tw:text-[var(--text-muted)] tw:mt-2">No decision records found in this sample.</p>}
    {!!snapshot?.length && <>
      <p className="tw:mt-2 tw:text-sm tw:font-medium">{snapshot.length} decisions sampled · {paid} paid · {noFill} no fill</p>
      <ul className="tw:space-y-2 tw:mt-2">
        {snapshot.map(row => {
          const exclusions = Array.isArray(row.excludedCandidates) ? row.excludedCandidates : [];
          const primaryReason = exclusions[0]?.reasonCode || (row.inventoryClass === 'house' ? 'HOUSE_FALLBACK' : 'NONE');
          const stage = (exclusions[0] as any)?.stage || (row.candidateCount === 0 ? 'pre_auction' : 'auction');
          const isHouse = row.inventoryClass === 'house';
          const isPaid = row.inventoryClass === 'paid';

          return (
            <li key={row.requestId} className="tw:p-[0.75rem] tw:border tw:border-[var(--border-subtle)] tw:rounded-lg tw:text-xs tw:bg-[var(--bg-elevated)]">
              <div className="tw:flex tw:items-center tw:justify-between tw:flex-wrap tw:gap-2">
                <div className="tw:flex tw:items-center tw:gap-2">
                  <span className={`tw:px-2 tw:py-0.5 tw:rounded tw:text-xs tw:font-bold tw:uppercase ${
                    isPaid ? 'tw:bg-emerald-100 tw:text-emerald-800 tw:dark:bg-emerald-950 tw:dark:text-emerald-300' :
                    isHouse ? 'tw:bg-amber-100 tw:text-amber-800 tw:dark:bg-amber-950 tw:dark:text-amber-300' :
                    'tw:bg-slate-100 tw:text-slate-800'
                  }`}>
                    ● {row.inventoryClass.replaceAll('_', ' ')}
                  </span>
                  <span className="tw:font-semibold tw:text-[var(--text-primary)]">
                    Gate: {stage.replaceAll('_', ' ').toUpperCase()}
                  </span>
                </div>
                <span className="tw:text-[var(--text-muted)]"><DateTime value={row.createdAt} time /></span>
              </div>

              <div className="tw:mt-2 tw:text-xs">
                <span className="tw:text-[var(--text-muted)]">Primary Fallback Code: </span>
                <span className="tw:font-mono tw:font-semibold tw:text-[var(--color-crimson)]">{primaryReason}</span>
              </div>

              <p className="cf-muted tw:font-mono tw:mt-1 tw:text-xs">Request ID: {row.requestId}</p>

              <div className="tw:mt-2 tw:pt-2 tw:border-t tw:border-[var(--border-subtle)] tw:flex tw:items-center tw:justify-between tw:text-xs tw:text-[var(--text-muted)]">
                <span>Evaluated Candidates: <strong>{row.candidateCount}</strong></span>
                <span>Policy Version: <code>{(row as any).policyVersion || 'v1'}</code></span>
              </div>
            </li>
          );
        })}
      </ul>
    </>}
  </section>;
}

type OperationsSnapshot = {
  campaigns: number;
  inactiveAccountCampaigns: number;
  unverifiedAdvertisers: number;
  managerReviewCampaigns: number;
  oldestPendingSubmissionAt: string | null;
  slots: number;
  staleInstallations: number;
  evaluatedAt: string;
};

export function ReadinessOperations({ compact = false }: { compact?: boolean } = {}) {
  const [result, setResult] = useState<OperationsSnapshot>();
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  useEffect(() => {
    if (state !== 'loading') return;
    let active = true;
    void sessionFetch('/api/v1/admin/ads/readiness/operations').then(async response => {
      if (!response.ok) throw Error('Unavailable');
      const data = (await response.json()).data;
      if (!data || !Number.isInteger(data.campaigns) || !Number.isInteger(data.slots)) throw Error('Unavailable');
      if (active) { setResult(data); setState('idle'); }
    }).catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, [state]);
  if (compact) {
    const formatCount = (value: number) => Number.isInteger(value) ? value.toLocaleString() : 'Unavailable';
    const metrics = result ? [
      { label: 'Campaigns sampled', value: formatCount(result.campaigns), detail: 'Up to 100 newest active or in-review campaigns' },
      { label: 'Campaigns with inactive advertiser accounts', value: formatCount(result.inactiveAccountCampaigns) },
      { label: 'Distinct unverified advertisers', value: formatCount(result.unverifiedAdvertisers) },
      { label: 'Campaigns awaiting manager approval', value: formatCount(result.managerReviewCampaigns) },
      { label: 'Oldest submission still in review', value: result.oldestPendingSubmissionAt ? <DateTime value={result.oldestPendingSubmissionAt} time /> : 'No timestamp observed' },
      { label: 'Stale installations', value: `${formatCount(result.staleInstallations)} of ${formatCount(result.slots)}`, detail: 'Recently updated active, previously verified slots. Checks older than 24 hours or missing timestamps count as stale.' },
    ] : [];
    return (
      <Card className={styles.operations} role="region" aria-label="Operations snapshot">
        <header className={styles.operationsHeader}>
          <h2 className="cf-section-title">Operations snapshot</h2>
          <Button type="button" variant="outline" size="sm" disabled={state === 'loading'} onClick={() => setState('loading')}>
            {state === 'loading' ? 'Loading…' : result ? 'Refresh' : 'Load snapshot'}
          </Button>
        </header>
        {state === 'failed' && <p role="alert">{result ? 'Refresh failed. Showing the previous snapshot.' : 'Operations snapshot is unavailable.'}</p>}
        {result && <>
          <dl className={styles.operationsMetrics} aria-busy={state === 'loading'}>
            {metrics.map(metric => <div key={metric.label}>
              <dt>{metric.label}</dt>
              <dd>{metric.value}{metric.detail && <small>{metric.detail}</small>}</dd>
            </div>)}
          </dl>
          <p className={styles.operationsChecked}>Snapshot checked <DateTime value={result.evaluatedAt} time /></p>
        </>}
      </Card>
    );
  }
  return <section className="cf-section" aria-label="Readiness operations">
    <h2 className="cf-section-title">Operations snapshot</h2>
    <Button variant="outline" disabled={state === 'loading'} onClick={() => { setResult(undefined); setState('loading'); }}>
      {state === 'loading' ? 'Checking readiness…' : 'Load operations snapshot'}
    </Button>
    {state === 'failed' && <p role="alert">Operations evidence is unavailable.</p>}
    {result && <dl>
      <dt>Campaign population</dt><dd>{result.campaigns} of up to 100 newest active or in-review campaigns</dd>
      <dt>Campaigns with inactive advertiser accounts</dt><dd>{result.inactiveAccountCampaigns}</dd>
      <dt>Distinct unverified advertisers in this sample</dt><dd>{result.unverifiedAdvertisers}</dd>
      <dt>Campaigns awaiting manager approval</dt><dd>{result.managerReviewCampaigns}</dd>
      <dt>Oldest recorded submission still in review</dt><dd>{result.oldestPendingSubmissionAt ? <DateTime value={result.oldestPendingSubmissionAt} time /> : 'No timestamp observed'}</dd>
      <dt>Stale installations</dt><dd>{result.staleInstallations} of {result.slots} recently updated active, previously verified slots sampled. Checks older than 24 hours or missing timestamps count as stale.</dd>
      <dt>Snapshot checked</dt><dd><DateTime value={result.evaluatedAt} time /></dd>
    </dl>}
  </section>;
}
