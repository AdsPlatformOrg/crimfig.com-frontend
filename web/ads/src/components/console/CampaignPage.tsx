'use client';

import { ActionFeedback } from '../ui/action-feedback';
import { Field } from '@/components/ui/field';
import { reviewStatusLabel } from '@/lib/campaign-list-status';
import { campaignState, type CampaignState } from '@/lib/campaign-next-step';
import { CampaignNextStep } from './CampaignNextStep';
import { CampaignStatusBadge, ReviewStatusBadge, approvedAdsLabel } from './StatusBadges';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import styles from './CampaignPage.module.css';
import reflow from './WorkspaceReflow.module.css';
import { legacySchedule, scheduleText } from '../../lib/daily-schedule';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { adsApi } from '../../lib/ads-api-client';
import { currentAds, isLiveCampaign, type CampaignDetails } from '../../lib/campaign-editor';
import { CampaignCreationWizard } from './CampaignCreationWizard';
import { CampaignLiveSettings } from './CampaignLiveSettings';
import { CampaignCategoryChange } from './CampaignCategoryChange';
import { CampaignReadiness } from './DeliveryReadinessPanel';
import { useCampaignTable } from './useCampaignTable';
import { CampaignBreadcrumbs } from './CampaignBreadcrumbs';
import { campaignsReturnHref, withCampaignReturnTo } from '../../lib/campaign-navigation';
import { ActionHelp } from '../ActionHelp';
import { ConsequentialConfirmDialog } from './ConsequentialConfirmDialog';
import {
  Card,
  Table as ShadTable,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Button,
  Badge,
} from '../ui';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu';
import {
  Layers,
  ArrowRight,
  MoreVertical,
  Edit,
  Play,
  Pause,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';

const deviceNames: Record<string, string> = { ios: 'iPhone and iPad', android: 'Android', desktop: 'Desktop', mobile: 'Mobile', tablet: 'Tablet' };
const deviceName = (device: string) => deviceNames[device] ?? device;
const stackLocations: Record<string, string> = { inherit: 'Same as campaign', global: 'All countries', targeted: 'Selected locations' };
/** Below this, everything is already in view, so search and filters only add clutter. */
const FILTER_FROM = 6;

function priceText(campaign: CampaignDetails) {
  const price = (cents?: number | null) => cents == null ? null : `$${(cents / 100).toFixed(2)}`;
  if (campaign.pricingModel === 'cpm') {
    const bid = price(campaign.costPerImpressionUsdCents);
    return bid ? `${bid} per 1,000 viewable impressions (CPM)` : 'Unavailable';
  }
  const bid = campaign.pricingModel === 'cpc' ? price(campaign.costPerClickUsdCents) : null;
  return bid ? `${bid} per click (CPC)` : 'Unavailable';
}

/** Restarting a review means something different depending on where the campaign is now. */
function editWarning(state: CampaignState, title?: string | null) {
  const name = <strong>{title || 'this campaign'}</strong>;
  if (state === 'review') return {
    title: 'Edit and start the review again?',
    description: <>We will stop reviewing {name}. When you finish editing, submit it again. The review then starts from the beginning.</>,
    consequenceSummary: 'The budget you set aside stays with this campaign.',
    confirmLabel: 'Edit campaign',
    cancelLabel: 'Keep it in review',
  };
  if (state === 'rejected') return {
    title: 'Fix this campaign?',
    description: <>You can now change {name} and submit it for a new review.</>,
    consequenceSummary: 'The reasons shown on this page will be cleared. Note what to fix before you continue.',
    confirmLabel: 'Start fixing',
    cancelLabel: 'Not yet',
  };
  return {
    title: 'Stop delivery and begin editing?',
    description: <>New ad delivery for {name} will stop immediately. The current submission will be withdrawn, and you’ll need to submit the campaign for a fresh review.</>,
    consequenceSummary: 'Existing escrow funding stays in place and will be preserved for the revised campaign.',
    confirmLabel: 'Stop delivery and begin editing',
    cancelLabel: 'Keep current submission',
  };
}

function Fact({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return <div><dt>{label}</dt><dd><strong>{value}</strong>{children && <span className={styles.factNote}>{children}</span>}</dd></div>;
}

export function CampaignPage({ id, edit = false }: { id: string; edit?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = campaignsReturnHref(searchParams.get('returnTo'));
  const campaignsHref = returnTo;
  const table = useCampaignTable();
  const [stackGeo, setStackGeo] = useState('all');
  const [stackReview, setStackReview] = useState('all');
  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newStackName,setNewStackName] = useState('');
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reconcile, setReconcile] = useState<{ requestId: string; expectedRevision: number } | null>(null);

  async function load() {
    try {
      const data = await adsApi().details(id);
      setCampaign(data);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Campaign could not be loaded.');
    }
  }

  useEffect(() => {
    let active = true;
    setCampaign(null);
    void adsApi()
      .details(id)
      .then((c) => {
        if (active) setCampaign(c);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Campaign unavailable.');
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function begin() {
    if (!campaign || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await adsApi().beginEdit(id, {
        expectedRevision: campaign.contentRevision!,
        requestId: crypto.randomUUID(),
        submissionId: campaign.currentSubmissionId ?? undefined,
      });
      await load();
      setConfirmEdit(false);
      router.push(withCampaignReturnTo(`/campaigns/${id}/edit`, returnTo));
    } catch (e) {
      setConfirmEdit(false);
      setActionError(e instanceof Error ? e.message : 'Editing could not be confirmed. Reload the campaign.');
    } finally {
      setBusy(false);
    }
  }

  async function resumeSubmission() {
    if (!reconcile || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await adsApi().submit(id, reconcile);
      setReconcile(null);
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Funding remains unconfirmed.');
    } finally {
      setBusy(false);
    }
  }

  if (error && !campaign) {
    return (
      <ActionFeedback variant="destructive" title="Campaign could not be loaded" action={
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <Button onClick={() => void load()}>Retry</Button>
          <Button variant="outline" onClick={() => router.push(campaignsHref)}>Back to campaigns</Button>
        </div>
      }>{error}</ActionFeedback>
    );
  }

  if (!campaign) {
    return <p role="status" style={{ padding: '32px 0', color: 'var(--text-muted)' }}>Loading campaign details…</p>;
  }

  if (edit && campaign.capabilities?.canEdit) {
    return (
      <CampaignCreationWizard
        campaign={campaign}
        onCancel={() => router.push(withCampaignReturnTo(`/campaigns/${id}`, returnTo))}
        onSuccess={() => router.push(withCampaignReturnTo(`/campaigns/${id}`, returnTo))}
      />
    );
  }

  const can = campaign.capabilities;
  const state = campaignState(campaign);
  const live = isLiveCampaign(campaign);
  const finished = state === 'suspended' || state === 'closed' || campaign.status === 'completed';
  const targeted = campaign.geoMode === 'targeted';
  const devices = (Array.isArray(campaign.targetDevices) ? campaign.targetDevices : [campaign.targetDevices]).filter((device): device is string => typeof device === 'string' && !!device);
  const showFilters = campaign.adStacks.length >= FILTER_FROM;
  const ads = currentAds(campaign.creatives);
  const reviewStatuses = [...new Set(campaign.adStacks.map(stack => String(stack.reviewStatus ?? 'pending')))].sort();
  const stackCounts = new Map<string, { total: number; approved: number }>();
  for (const stack of campaign.adStacks) {
    const stackAds = ads.filter(creative => creative.adStackId === stack.id);
    stackCounts.set(stack.id, { total: stackAds.length, approved: stackAds.filter(creative => creative.reviewStatus === 'approved').length });
  }
  const stacks = table.paginate(table.rows(
    campaign.adStacks.filter(stack => (stackGeo === 'all' || stack.geoMode === stackGeo) &&
      (stackReview === 'all' || (String(stack.reviewStatus ?? 'pending')) === stackReview)),
    stack => stack.name,
    {
      geo: stack => String(stack.geoMode ?? ''),
      approved: stack => stackCounts.get(stack.id)?.approved ?? 0,
      review: stack => String(stack.reviewStatus ?? 'pending'),
    },
  ));
  const totalApprovedAds = ads.filter((c) => c.reviewStatus === 'approved').length;
  const totalAds = ads.length;

  const dailySchedule = campaign.schedule ?? legacySchedule(campaign.targetHours);

  return (
    <div className={`${styles.detail} ${reflow.content}`} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <CampaignBreadcrumbs items={[{ label: campaign.title || 'Campaign' }]} campaignsHref={campaignsHref} />
      {(actionError || (error && !settingsSaved)) && <ActionFeedback variant="destructive" title={actionError || error} />}


      {/* Campaign Summary Card */}
      <Card style={{ padding: '24px', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ minWidth: 0, maxWidth: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 className="cf-page-title" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{campaign.title}</h1>
              {state === 'ended' || state === 'spent'
                ? <Badge variant="outline">{state === 'ended' ? 'Ended' : 'Budget used'}</Badge>
                : <CampaignStatusBadge status={campaign.status} moderationStatus={campaign.moderationStatus} />}
            </div>

            <p style={{ margin: '8px 0 0 0', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Category: {campaign.category || 'General'}{state === 'review' && campaign.submittedAt && <> · Submitted: <DateTime value={campaign.submittedAt} time /></>} · Last updated: {campaign.updatedAt ? <DateTime value={campaign.updatedAt} time /> : 'Time unavailable'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {totalApprovedAds > 0 && <Badge variant="secondary">{totalApprovedAds} of {totalAds} ads approved</Badge>}

            {can?.canEdit ? (
              <Button onClick={() => router.push(withCampaignReturnTo(`/campaigns/${id}/edit`, returnTo))}>Continue editing draft</Button>
            ) : live ? (
              <Button onClick={() => {
                setSettingsOpen(true);
                const panel = document.getElementById('live-settings');
                panel?.scrollIntoView({ block: 'start' });
                panel?.querySelector('summary')?.focus({ preventScroll: true });
              }}>Edit campaign</Button>
            ) : !finished && (
              <div className={reflow.actions} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Button variant={state === 'review' ? 'outline' : 'default'} disabled={!can?.canBeginEdit || busy} onClick={() => setConfirmEdit(true)}>
                  {state === 'rejected' ? 'Fix and resubmit' : 'Edit and restart review'}
                </Button>
                {!can?.canBeginEdit && (
                  <ActionHelp
                    action="Edit"
                    reason={can?.blocker ?? 'Editing is unavailable. Reload the campaign to check its current status.'}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        <ConsequentialConfirmDialog
          open={confirmEdit}
          onOpenChange={setConfirmEdit}
          {...editWarning(state, campaign.title)}
          confirmVariant="default"
          isPending={busy}
          onConfirm={() => void begin()}
          onCancel={() => setConfirmEdit(false)}
        />

        <div className={styles.messages}>
          <CampaignNextStep campaign={campaign} state={state} returnTo={returnTo} />
          {campaign.submissionIntentId && <ActionFeedback variant="warning" title="We could not confirm your submission" action={
            <div className={styles.messageActions}>
              <Button
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  try {
                    const detail = await adsApi().details(id);
                    setCampaign(detail);
                    const requestId = typeof detail.submissionRequestId === 'string' ? detail.submissionRequestId : undefined;
                    if (requestId) setReconcile({ requestId, expectedRevision: detail.contentRevision! });
                    else setError('We couldn’t confirm this submission. Contact support before submitting again.');
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Status is unavailable.');
                  }
                }}
              >
                Check submission
              </Button>
              {reconcile && <Button disabled={busy} onClick={() => void resumeSubmission()}>Finish submitting</Button>}
            </div>
          }>Check it before you change this campaign.</ActionFeedback>}
        </div>

        <dl className={`${styles.facts} ${styles.budget}`}>
          <Fact label="Total budget" value={`$${(campaign.budgetUsdCents / 100).toFixed(2)} USD`} />
          <Fact label="Budget left" value={`$${(campaign.remainingBudgetUsdCents / 100).toFixed(2)} USD`} />
          <Fact label="What you pay" value={priceText(campaign)} />
        </dl>
      </Card>

      {/* Campaign Targeting & Delivery Details */}
      <Card style={{ padding: '24px', borderRadius: '12px' }}>
        <h2 style={{ fontSize: '0.8125rem', fontWeight: 700, margin: '0 0 16px 0', color: 'var(--text-primary)' }}>Who sees your ads, and when</h2>
        <dl className={styles.facts}>
          <Fact label="Locations" value={targeted ? 'Selected locations' : 'All countries'}>
            {targeted && (campaign.geoLocations?.length ? (
              <span className={styles.locations}>
                {campaign.geoLocations.map((loc: any, idx: number) => (
                  <Badge key={typeof loc?.id === 'string' ? loc.id : String(idx)} variant="outline" style={{ fontSize: '12px' }}>
                    {loc?.name || loc?.id || 'Location'}
                  </Badge>
                ))}
              </span>
            ) : 'No locations are selected, so your ads cannot show.')}
          </Fact>
          <Fact label="Devices" value={devices.length ? devices.map(deviceName).join(', ') : 'All devices'}>
            {devices.length ? 'Your ads show only on these devices.' : undefined}
          </Fact>
          <Fact label="Times" value={dailySchedule.mode === 'custom' ? 'Set times each day' : 'All day, every day'}>
            {dailySchedule.mode === 'custom' && <>{scheduleText(dailySchedule)}<br /></>}
            {campaign.startsAt && <>{new Date(campaign.startsAt) > new Date() ? 'Starts' : 'Started'} <DateTime value={campaign.startsAt} time /><br /></>}
            {campaign.endsAt && <>{state === 'ended' ? 'Ended' : 'Ends'} <DateTime value={campaign.endsAt} time /></>}
          </Fact>
          <Fact label="Daily limit per visitor" value={campaign.frequencyCapPerDay ? `${campaign.frequencyCapPerDay} ${campaign.frequencyCapPerDay === 1 ? 'view' : 'views'}` : 'No limit'}>
            {campaign.frequencyCapPerDay ? 'People who share an internet connection count as one visitor.' : undefined}
          </Fact>
        </dl>
      </Card>

      {live &&
        <Card style={{padding:16}}>
          <CampaignLiveSettings key={campaign.updatedAt} campaign={campaign} open={settingsOpen} onOpenChange={setSettingsOpen}
            onSaving={() => setSettingsSaved(false)} onSaved={async () => {
            await load();
            setSettingsOpen(false);
            setSettingsSaved(true);
          }}>
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12, display: 'grid', gap: 12, justifyItems: 'start' }}>
              <p className="cf-field-hint">To change anything else, restart the full review. All your ads stop until the campaign is approved again.</p>
              <Button variant="outline" disabled={!can?.canBeginEdit || busy} onClick={() => setConfirmEdit(true)}>Restart full review</Button>
            </div>
          </CampaignLiveSettings>
          {settingsSaved && <ActionFeedback variant={error ? "warning" : "success"}
            title={error ? "Campaign settings saved. Details could not be refreshed." : "Campaign settings saved"} />}
        </Card>}
      {live && <CampaignCategoryChange campaign={campaign} />}
      {live &&
        <form style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'end'}} onSubmit={async event=>{
          event.preventDefault();if(busy)return;setBusy(true);setActionError('');
          try {
            await adsApi().liveCreateStack(id,newStackName,{requestId:crypto.randomUUID(),expectedRevision:campaign.contentRevision??1,expectedUpdatedAt:campaign.updatedAt});
            setNewStackName('');await load();
          } catch(failure) {setActionError(failure instanceof Error?failure.message:'Stack creation could not be confirmed.');}
          finally {setBusy(false);}
        }}>
          <Field label="New stack name" hint="It goes live when added. Only the ads you put in it are reviewed."><Input required maxLength={100} value={newStackName} onChange={event=>setNewStackName(event.target.value)} /></Field>
          <Button type="submit" disabled={busy}>Add stack</Button>
        </form>}
      {!finished && <CampaignReadiness key={id} campaignId={id} />}

      {/* Ad Stacks Table */}
      <Card style={{ overflow: 'hidden' }}>
        <div className={styles.stackToolbar}>
          <div>
            <h2 style={{ fontSize: '0.8125rem', fontWeight: 700, margin: 0 }}>Ad Stacks</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
              A stack is a group of ads with the same settings. Open one to see its ads.
            </p>
          </div>
          {showFilters && <div className={styles.stackFilters}>
            {table.controls('stacks')}
            <Field label="Locations"><Select value={stackGeo} onChange={event => { setStackGeo(event.target.value); table.resetPage(); }}>
              <option value="all">All</option>
              {Object.entries(stackLocations).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select></Field>
            <Field label="Review status"><Select value={stackReview} onChange={event => { setStackReview(event.target.value); table.resetPage(); }}>
              <option value="all">All statuses</option>
              {reviewStatuses.map(status => <option key={status} value={status}>{reviewStatusLabel(status)}</option>)}
            </Select></Field>
          </div>}
        </div>

          <ShadTable scrollLabel="Ad stacks" density="compact" pinLast style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
            <TableHeader>
              <TableRow style={{ backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                <TableHead aria-sort={table.sortDirection('title')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('title', 'Stack Name')}</TableHead>
                <TableHead aria-sort={table.sortDirection('geo')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('geo', 'Locations')}</TableHead>
                <TableHead aria-sort={table.sortDirection('approved')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('approved', 'Approved Ads')}</TableHead>
                <TableHead aria-sort={table.sortDirection('review')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('review', 'Review Status')}</TableHead>
                <TableHead style={{ padding: '12px var(--cf-table-pad)', width: '60px', textAlign: 'right', textTransform: 'none' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stacks.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    {campaign.adStacks.length ? "No ad stacks match these filters." : "No ad stacks created yet for this campaign."}
                  </TableCell>
                </TableRow>
              ) : (
                stacks.items.map((stack) => {
                  const stackCount = stackCounts.get(stack.id) ?? { total: 0, approved: 0 };
                  const stackApproved = stackCount.approved;

                  return (
                    <TableRow key={stack.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Layers style={{ width: 16, height: 16, color: 'var(--color-crimson)', flexShrink: 0 }} />
                          <Link href={withCampaignReturnTo(`/campaigns/${id}/stacks/${stack.id}`, returnTo)}>{stack.name}</Link>
                        </div>
                      </TableCell>

                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        {stackLocations[stack.geoMode || 'inherit'] ?? stack.geoMode}
                      </TableCell>

                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        {approvedAdsLabel(stackApproved, stackCount.total)}
                      </TableCell>

                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <ReviewStatusBadge status={stack.reviewStatus} />
                      </TableCell>

                      <TableCell
                        style={{ padding: '12px var(--cf-table-pad)', textAlign: 'right', verticalAlign: 'middle' }}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Actions for ${stack.name}`}>
                              <MoreVertical style={{ width: 16, height: 16 }} />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {can?.canEdit && <>
                              <DropdownMenuItem onClick={() => router.push(withCampaignReturnTo(`/campaigns/${campaign.id}/edit`, returnTo))}>
                                Edit in Editor
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                            </>}
                            <DropdownMenuItem onClick={() => navigator.clipboard.writeText(stack.id)}>
                              Copy Stack ID
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </ShadTable>
          {stacks.footer}
      </Card>
    </div>
  );
}
