'use client';

import { ActionFeedback } from '../ui/action-feedback';
import { Field } from '@/components/ui/field';
import { reviewStatusLabel } from '@/lib/campaign-list-status';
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
  const live = isLiveCampaign(campaign);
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
              <CampaignStatusBadge status={campaign.status} moderationStatus={campaign.moderationStatus} />
            </div>

            <p style={{ margin: '8px 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Revision {campaign.contentRevision} · Category: {campaign.category || 'General'} · Pricing: {campaign.pricingModel?.toUpperCase()} · Last updated: {campaign.updatedAt ? <DateTime value={campaign.updatedAt} time /> : 'Time unavailable'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <Badge variant="secondary">{totalAds ? `${totalApprovedAds} of ${totalAds} ads approved` : 'No ads yet'}</Badge>

            {can?.canEdit ? (
              <Button onClick={() => router.push(withCampaignReturnTo(`/campaigns/${id}/edit`, returnTo))}>Continue editing draft</Button>
            ) : live ? (
              <Button onClick={() => {
                setSettingsOpen(true);
                const panel = document.getElementById('live-settings');
                panel?.scrollIntoView({ block: 'start' });
                panel?.querySelector('summary')?.focus({ preventScroll: true });
              }}>Edit campaign</Button>
            ) : (
              <div className={reflow.actions} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Button disabled={!can?.canBeginEdit || busy} onClick={() => setConfirmEdit(true)}>
                  Edit and restart review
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
          title="Stop delivery and begin editing?"
          description={
            <>
              New ad delivery for <strong>{campaign.title || 'this campaign'}</strong> will stop immediately. The current submission will be withdrawn, and you’ll need to submit the campaign for a fresh review.
            </>
          }
          consequenceSummary="Existing escrow funding stays in place and will be preserved for the revised campaign."
          confirmLabel="Stop delivery and begin editing"
          cancelLabel="Keep current submission"
          confirmVariant="default"
          isPending={busy}
          onConfirm={() => void begin()}
          onCancel={() => setConfirmEdit(false)}
        />

        {campaign.submissionIntentId && (
          <div
            style={{
              marginTop: '16px',
              padding: '16px',
              borderRadius: '8px',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
            }}
          >
            <p style={{ margin: '0 0 12px 0', fontSize: '0.75rem', color: '#B45309' }}>
              A submission needs funding confirmation. Check its status before changing this campaign.
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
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
          </div>
        )}

        {/* Budget Row */}
        <div style={{ display: 'flex', gap: '24px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-subtle)', flexWrap: 'wrap' }}>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>Total Budget</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-primary)' }}>${(campaign.budgetUsdCents / 100).toFixed(2)} USD</div>
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>Remaining Budget</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-primary)' }}>${(campaign.remainingBudgetUsdCents / 100).toFixed(2)} USD</div>
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>Pricing</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-primary)' }}>{campaign.pricingModel?.toUpperCase()}</div>
          </div>
        </div>
      </Card>

      {/* Campaign Targeting & Delivery Details */}
      <Card style={{ padding: '24px', borderRadius: '12px' }}>
        <h2 style={{ fontSize: '0.8125rem', fontWeight: 700, margin: '0 0 16px 0', color: 'var(--text-primary)' }}>Targeting & Delivery Rules</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '20px' }}>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>Geo Mode & Locations</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
              {campaign.geoMode === 'targeted' ? 'Targeted Geographic Locations' : 'Global (All Countries)'}
            </div>
            {campaign.geoLocations && campaign.geoLocations.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                {campaign.geoLocations.map((loc: any, idx: number) => (
                  <Badge key={typeof loc?.id === 'string' ? loc.id : String(idx)} variant="outline" style={{ fontSize: '12px' }}>
                    {loc?.name || loc?.id || 'Location'}
                  </Badge>
                ))}
              </div>
            ) : (
              <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                {campaign.geoMode === 'targeted' ? 'No specific locations selected (Restricted)' : 'Delivers to all visitors worldwide'}
              </p>
            )}
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>Target Devices</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
              {Array.isArray(campaign.targetDevices) && campaign.targetDevices.length > 0
                ? campaign.targetDevices.map((d: string) => d.toUpperCase()).join(', ')
                : typeof campaign.targetDevices === 'string' && campaign.targetDevices
                  ? campaign.targetDevices.toUpperCase()
                  : 'All Devices (Desktop & Mobile)'}
            </div>
            <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
              {(Array.isArray(campaign.targetDevices) && campaign.targetDevices.length > 0) || (typeof campaign.targetDevices === 'string' && campaign.targetDevices)
                ? 'Only serves on matching user agent devices'
                : 'Desktop, Android, and iOS eligible'}
            </p>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>Schedule & Active Hours</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
              {dailySchedule.mode === 'custom' ? 'Custom daily schedule' : 'All hours of the day'}
            </div>
            <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
              {dailySchedule.mode === 'custom' ? `Custom daily time windows configured · ${scheduleText(dailySchedule)}` : 'Active around the clock within campaign dates'}
            </p>
          </div>

          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>How your campaign spends its budget</span>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: '4px' }}>
              {campaign.frequencyCapPerDay ? `${campaign.frequencyCapPerDay} views / user / day` : 'No Frequency Cap'}
            </div>
            <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
              {campaign.pricingModel === 'cpm'
                ? <>Pricing: CPM · Bid: {campaign.costPerImpressionUsdCents == null ? 'Unavailable' : `$${(campaign.costPerImpressionUsdCents / 100).toFixed(2)} per 1,000 viewable impressions`}</>
                : campaign.pricingModel === 'cpc'
                  ? <>Pricing: CPC · Bid: {campaign.costPerClickUsdCents == null ? 'Unavailable' : `$${(campaign.costPerClickUsdCents / 100).toFixed(2)} per click`}</>
                  : 'Pricing unavailable'}
            </p>
          </div>
        </div>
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
      {live &&
        <form style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'end'}} onSubmit={async event=>{
          event.preventDefault();if(busy)return;setBusy(true);setActionError('');
          try {
            await adsApi().liveCreateStack(id,newStackName,{requestId:crypto.randomUUID(),expectedRevision:campaign.contentRevision??1,expectedUpdatedAt:campaign.updatedAt});
            setNewStackName('');await load();
          } catch(failure) {setActionError(failure instanceof Error?failure.message:'Stack creation could not be confirmed.');}
          finally {setBusy(false);}
        }}>
          <Field label="New stack name"><Input required maxLength={100} value={newStackName} onChange={event=>setNewStackName(event.target.value)} /></Field>
          <Button type="submit" disabled={busy}>Add stack for review</Button>
        </form>}
      <CampaignReadiness key={id} campaignId={id} />

      {/* Ad Stacks Table */}
      <Card style={{ overflow: 'hidden' }}>
        <div className={styles.stackToolbar}>
          <div>
            <h2 style={{ fontSize: '0.8125rem', fontWeight: 700, margin: 0 }}>Ad Stacks</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Click on any ad stack to view and manage its individual creatives.
            </p>
          </div>
          <div className={styles.stackFilters}>
            {table.controls('stacks')}
            <Field label="Targeting"><Select value={stackGeo} onChange={event => { setStackGeo(event.target.value); table.resetPage(); }}>
              <option value="all">All</option>
              <option value="inherit">Inherited</option>
              <option value="global">Global</option>
              <option value="targeted">Targeted</option>
            </Select></Field>
            <Field label="Review status"><Select value={stackReview} onChange={event => { setStackReview(event.target.value); table.resetPage(); }}>
              <option value="all">All statuses</option>
              {reviewStatuses.map(status => <option key={status} value={status}>{reviewStatusLabel(status)}</option>)}
            </Select></Field>
          </div>
        </div>

          <ShadTable scrollLabel="Ad stacks" density="compact" pinLast style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
            <TableHeader>
              <TableRow style={{ backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                <TableHead aria-sort={table.sortDirection('title')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('title', 'Stack Name')}</TableHead>
                <TableHead aria-sort={table.sortDirection('geo')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('geo', 'Geo Mode')}</TableHead>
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
                        <Badge variant="outline" style={{ textTransform: 'capitalize' }}>
                          {stack.geoMode || 'inherit'}
                        </Badge>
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
