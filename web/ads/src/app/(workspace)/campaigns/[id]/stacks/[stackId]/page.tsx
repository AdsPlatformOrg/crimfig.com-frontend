'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { adsApi } from '@/lib/ads-api-client';
import { creativeToReplace, currentAds, isLiveCampaign, newVersionOf, type CampaignDetails } from '@/lib/campaign-editor';
import { reviewReason } from '@/lib/campaign-next-step';
import { ReviewStatusBadge } from '@/components/console/StatusBadges';
import { useCampaignTable } from '@/components/console/useCampaignTable';
import { CampaignBreadcrumbs } from '@/components/console/CampaignBreadcrumbs';
import { campaignsReturnHref, withCampaignReturnTo } from '@/lib/campaign-navigation';
import { MediaPreview } from '@/components/MediaPreview';
import { ConsequentialConfirmDialog } from '@/components/console/ConsequentialConfirmDialog';
import { StackLiveSettings } from '@/components/console/StackLiveSettings';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ReplaceCreativeModal } from '@/components/console/ReplaceCreativeModal';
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
} from '@/components/ui';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { MoreVertical, ArrowLeft, Layers, Image as ImageIcon } from 'lucide-react';

export default function AdStackDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = campaignsReturnHref(searchParams.get('returnTo'));
  const id = params?.id as string;
  const stackId = params?.stackId as string;

  const table = useCampaignTable();
  const [campaign, setCampaign] = useState<CampaignDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [archiveTarget,setArchiveTarget] = useState<string|null>(null);
  const [actionPending,setActionPending] = useState(false);
  const [settingsResult, setSettingsResult] = useState<'success' | 'warning'>();
  async function changeCreative(creativeId:string,status:'active'|'paused'|'archived',targetStack?:string) {
    if(!campaign || actionPending)return;
    setActionPending(true);
    try {
      await adsApi().liveCreativeStatus(id,creativeId,{
        status,adStackId:targetStack,requestId:crypto.randomUUID(),expectedRevision:campaign.contentRevision??1,expectedUpdatedAt:campaign.updatedAt,
      });
      setArchiveTarget(null);
      await loadData();
    } catch(failure) {setError(failure instanceof Error?failure.message:'Creative status could not be confirmed.');}
    finally {setActionPending(false);}
  }


  // Creative replacement modal
  const [replacementCreative, setReplacementCreative] = useState<React.ComponentProps<typeof ReplaceCreativeModal>['creative']>(null);

  const loadData = async (background = false) => {
    if (!id) return false;
    try {
      if (!background) setIsLoading(true);
      const data = await adsApi().details(id);
      setCampaign(data);
      setError(null);
      return true;
    } catch (err: any) {
      if (!background) setError(err?.message || 'Failed to load ad group details.');
      return false;
    } finally {
      if (!background) setIsLoading(false);
    }
  };

  useEffect(() => {
    setSettingsResult(undefined);
    loadData();
  }, [id, stackId]);

  if (isLoading) {
    return (
      <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
        <p>Loading ads…</p>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <ActionFeedback variant="destructive" title={error || 'Campaign not found'}
        action={<Button onClick={() => void loadData()} variant="outline">Retry</Button>} />
    );
  }

  const stack = campaign.adStacks.find((s) => s.id === stackId);
  const creatives = currentAds(campaign.creatives).filter((c) => c.adStackId === stackId);
  const adPage = table.paginate(table.rows(creatives.filter(ad =>
    reviewFilter === 'all' || [ad, newVersionOf(campaign, ad)].some(item => item && (item.reviewStatus === 'pending_manager_approval' ? 'pending' : item.reviewStatus || 'pending') === reviewFilter),
  ), ad => ad.headline || 'Image ad', {
    format: ad => String(ad.adFormat ?? ad.adType ?? ''),
    review: ad => String(ad.reviewStatus ?? 'pending'),
    destination: ad => String(ad.destinationUrl ?? ''),
  }));
  const visibleCreatives = adPage.items;

  const live = isLiveCampaign(campaign);
  const approvedCount = creatives.filter((c) => c.reviewStatus === 'approved').length;
  const totalCount = creatives.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <CampaignBreadcrumbs
        campaignsHref={returnTo}
        items={[
          { label: campaign.title || 'Campaign', href: withCampaignReturnTo(`/campaigns/${campaign.id}`, returnTo) },
          { label: stack?.name || 'Ad group' },
        ]}
      />

      {/* Header Overview Card */}
      <Card style={{ padding: '20px', borderRadius: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Layers style={{ width: 22, height: 22, color: 'var(--color-crimson)' }} />
              <h1 style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>{stack?.name || 'Ad group'}</h1>
              <ReviewStatusBadge status={stack?.reviewStatus} draft={campaign.moderationStatus === 'draft'} />
            </div>
            <p style={{ margin: '8px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
              Campaign: <strong>{campaign.title}</strong> · Locations: <strong>{stack?.geoMode === 'targeted' ? 'Selected locations' : stack?.geoMode === 'global' ? 'All countries' : 'Same as campaign'}</strong>
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            <Badge variant="secondary">{totalCount ? `${approvedCount} of ${totalCount} ads approved` : 'No ads yet'}</Badge>

            {live && stack?.position !== 1 && <Button variant="outline" disabled={actionPending} onClick={()=>setArchiveTarget('stack')}>Archive ad group</Button>}
            {live && stack && <Button onClick={() => router.push(withCampaignReturnTo('/campaigns/' + id + '/stacks/' + stackId + '/adverts/new', returnTo))}>Add an Advert</Button>}
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(withCampaignReturnTo(`/campaigns/${campaign.id}`, returnTo))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <ArrowLeft style={{ width: 14, height: 14 }} /> Back to ad groups
            </Button>
          </div>
        </div>
      </Card>

      {/* Creatives Table */}
      <Card style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'end' }}>
          <div style={{ flex: '1 1 260px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>Ads</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
              We review each ad separately. Only approved ads show, and only while the campaign is on.
            </p>
          </div>
          {table.controls('ads')}
          <Field label="Review status">
            <Select value={reviewFilter} onChange={event => { setReviewFilter(event.target.value); table.resetPage(); }}>
              <option value="all">All statuses</option>
              <option value="pending">{campaign.moderationStatus === 'draft' ? 'Not submitted' : 'In review'}</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </Select>
          </Field>
        </div>

          <ShadTable scrollLabel="Ads" density="compact" pinLast style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
            <TableHeader>
              <TableRow style={{ backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}>
                <TableHead style={{ width: '80px', padding: '12px var(--cf-table-pad)', textTransform: 'none' }}>Preview</TableHead>
                <TableHead aria-sort={table.sortDirection('title')} style={{ padding: '12px var(--cf-table-pad)' }}>{table.sortButton('title', 'Headline & Body')}</TableHead>
                <TableHead aria-sort={table.sortDirection('format')} style={{ width: '110px', padding: '12px var(--cf-table-pad)' }}>{table.sortButton('format', 'Format')}</TableHead>
                <TableHead aria-sort={table.sortDirection('review')} style={{ width: '150px', padding: '12px var(--cf-table-pad)' }}>{table.sortButton('review', 'Review Status')}</TableHead>
                <TableHead aria-sort={table.sortDirection('destination')} style={{ width: '180px', padding: '12px var(--cf-table-pad)' }}>{table.sortButton('destination', 'Destination')}</TableHead>
                <TableHead style={{ width: '60px', padding: '12px var(--cf-table-pad)', textAlign: 'right', textTransform: 'none' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleCreatives.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    {creatives.length ? 'No ads match these filters.' : 'No ads in this ad group yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                visibleCreatives.map((ad) => {
                  const replacement = creativeToReplace(campaign, ad);
                  const newVersion = newVersionOf(campaign, ad);
                  const reason = reviewReason(campaign, ad);

                  return (
                    <TableRow key={ad.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      {/* Thumbnail Preview */}
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <div
                          style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-subtle)',
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {ad.imageUrl ? (
                            <MediaPreview source={ad.imageUrl} mode="owner" />
                          ) : (
                            <ImageIcon style={{ width: 20, height: 20, color: 'var(--text-muted)' }} />
                          )}
                        </div>
                      </TableCell>

                      {/* Headline & Body */}
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                          <Link href={withCampaignReturnTo(`/campaigns/${id}/stacks/${stackId}/ads/${ad.id}`, returnTo)} style={{ color: 'inherit' }}>{ad.headline || (ad.adType === 'text' ? 'Text ad' : 'Image ad')}</Link>
                        </div>
                        {ad.bodyText && (
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {ad.bodyText}
                          </div>
                        )}
                        {reason && (
                          <div className="cf-field-error">
                            Not approved: {reason}
                          </div>
                        )}
                      </TableCell>

                      {/* Format */}
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <Badge variant="outline" style={{ textTransform: 'uppercase', fontWeight: 600 }}>
                          {ad.adType === 'text' ? 'text' : ad.adFormat || ad.adType}
                        </Badge>
                      </TableCell>

                      {/* Review Status */}
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <ReviewStatusBadge status={ad.reviewStatus} draft={campaign.moderationStatus === 'draft'} />
                        {newVersion && (
                          <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
                            <Link style={{ color: 'var(--text-primary)', textDecoration: 'underline' }} href={withCampaignReturnTo(`/campaigns/${id}/stacks/${stackId}/ads/${ad.id}`, returnTo)}>New version</Link>{' '}
                            <ReviewStatusBadge status={newVersion.reviewStatus} />
                          </div>
                        )}
                      </TableCell>

                      {/* Destination URL */}
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', verticalAlign: 'middle' }}>
                        <span
                          style={{
                            fontSize: '12px',
                            color: 'var(--color-crimson)',
                            maxWidth: '160px',
                            display: 'inline-block',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {ad.destinationUrl || 'Not set'}
                        </span>
                      </TableCell>

                      {/* Actions with 3 vertical dots */}
                      <TableCell style={{ padding: '12px var(--cf-table-pad)', textAlign: 'right', verticalAlign: 'middle' }}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Actions for ${ad.headline || 'ad'}`}>
                              <MoreVertical style={{ width: 16, height: 16 }} />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {replacement && <DropdownMenuItem onClick={() => setReplacementCreative(replacement)}>Replace Creative</DropdownMenuItem>}
                            {live && ad.reviewStatus === 'approved' && <DropdownMenuItem onClick={() => router.push(withCampaignReturnTo(`/campaigns/${id}/stacks/${stackId}/ads/${ad.id}`, returnTo) + '#wording')}>Edit wording and sizes</DropdownMenuItem>}
                            {live && newVersion && <DropdownMenuItem disabled={actionPending} onClick={() => void changeCreative(newVersion.id, 'archived')}>Withdraw new version</DropdownMenuItem>}
                            {campaign.capabilities?.canEdit && <DropdownMenuItem
                              onClick={() => {
                                router.push(`/campaigns/${campaign.id}/edit`);
                              }}
                            >
                              Edit in Campaign Editor
                            </DropdownMenuItem>}
                            {live && ad.reviewStatus === 'approved' && <>
                              <DropdownMenuItem disabled={actionPending} onClick={()=>void changeCreative(ad.id,ad.status==='active'?'paused':'active')}>
                                {ad.status==='active'?'Pause creative':'Resume creative'}
                              </DropdownMenuItem>
                              {campaign.adStacks.filter(row=>row.id!==stackId && row.reviewStatus==='approved').map(target=>
                                <DropdownMenuItem key={target.id} disabled={actionPending} onClick={()=>void changeCreative(ad.id,ad.status==='paused'?'paused':'active',target.id)}>
                                  Move to {target.name}
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem disabled={actionPending} onClick={()=>setArchiveTarget(ad.id)}>Archive creative</DropdownMenuItem>
                            </>}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => {
                                navigator.clipboard.writeText(ad.id);
                              }}
                            >
                              Copy Asset ID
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
          {adPage.footer}
      </Card>

      {live && stack && <Card style={{padding:16}}>
        <StackLiveSettings key={campaign.updatedAt} campaign={campaign} stackId={stackId}
          onSaving={() => setSettingsResult(undefined)}
          onSaved={async () => setSettingsResult(await loadData(true) ? 'success' : 'warning')} />
        {settingsResult && <ActionFeedback variant={settingsResult} title={settingsResult === 'success'
          ? 'Ad group settings saved' : 'Ad group settings saved. Details could not be refreshed.'} />}
      </Card>}

      {/* Replacement Modal if active */}
      <ConsequentialConfirmDialog open={archiveTarget!==null} onOpenChange={open=>{if(!open)setArchiveTarget(null);}}
        title={archiveTarget==='stack'?"Archive ad group?":"Archive creative?"} description="Archived items stop serving. A campaign with no approved active creatives will have no eligible ad to deliver."
        confirmLabel="Archive creative" isPending={actionPending}
        onConfirm={async()=>{
          if(!archiveTarget || actionPending)return;
          if(archiveTarget!=='stack') {await changeCreative(archiveTarget,'archived');return;}
          setActionPending(true);
          try {
            await adsApi().liveArchiveStack(id,stackId,{requestId:crypto.randomUUID(),expectedRevision:campaign.contentRevision??1,expectedUpdatedAt:campaign.updatedAt});
            router.push(withCampaignReturnTo(`/campaigns/${id}`,returnTo));
          } catch(failure) {setArchiveTarget(null);setError(failure instanceof Error?failure.message:'Ad group archive could not be confirmed.');}
          finally {setActionPending(false);}
        }} />
      {replacementCreative && (
        <ReplaceCreativeModal
          creative={replacementCreative}
          isOpen={true}
          onClose={() => setReplacementCreative(null)}
          onReplaceSuccess={() => {
            setReplacementCreative(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}
