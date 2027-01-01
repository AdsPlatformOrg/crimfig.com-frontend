'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { CampaignBreadcrumbs } from '@/components/console/CampaignBreadcrumbs';
import { campaignsReturnHref, withCampaignReturnTo } from '@/lib/campaign-navigation';
import { MediaPreview } from '@/components/MediaPreview';
import { Button, Card } from '@/components/ui';
import { ActionFeedback } from '@/components/ui/action-feedback';
import { adsApi } from '@/lib/ads-api-client';
import { TextAdPreview } from '@/components/console/TextAdPreview';
import { AdLiveContent } from '@/components/console/AdLiveContent';
import { ReplaceCreativeModal } from '@/components/console/ReplaceCreativeModal';
import { ReviewStatusBadge } from '@/components/console/StatusBadges';
import { reviewReason } from '@/lib/campaign-next-step';
import { creativeToReplace, isLiveCampaign, newVersionOf, type CampaignDetails } from '@/lib/campaign-editor';
import styles from './page.module.css';

export default function CampaignAdDetails() {
  const { id, stackId, adId } = useParams<{ id: string; stackId: string; adId: string }>();
  const searchParams = useSearchParams();
  const returnTo = campaignsReturnHref(searchParams.get('returnTo'));
  const [attempt, setAttempt] = useState(0);
  const [replacing, setReplacing] = useState(false);
  const [wordingSaved, setWordingSaved] = useState(false);
  const [openWording, setOpenWording] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState('');
  const [result, setResult] = useState<{ key: string; campaign?: CampaignDetails; error?: string }>();
  const key = JSON.stringify([id, stackId, adId, attempt]);

  useEffect(() => {
    let current = true;
    void adsApi().details(id).then(
      campaign => { if (current) setResult({ key, campaign }); },
      error => { if (current) setResult({ key, error: error instanceof Error ? error.message : 'Could not load this ad.' }); },
    );
    return () => { current = false; };
  }, [id, key]);

  const loaded = result?.key === key && Boolean(result.campaign);
  useEffect(() => {
    if (!loaded || window.location.hash !== '#wording') return;
    setOpenWording(true);
    document.getElementById('wording')?.scrollIntoView();
  }, [loaded]);

  if (result?.key !== key) return <p role="status">Loading ad…</p>;
  if (result.error) return (
    <ActionFeedback variant="destructive" title="Ad could not be loaded"
      action={<Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry</Button>}>
      {result.error}
    </ActionFeedback>
  );

  const campaign = result.campaign;
  const stack = campaign?.adStacks.find(item => item.id === stackId);
  const ad = campaign?.creatives.find(item => item.id === adId && item.adStackId === stackId);
  const stackHref = withCampaignReturnTo(`/campaigns/${id}/stacks/${stackId}`, returnTo);
  if (!campaign || !stack || !ad) return (
    <ActionFeedback variant="destructive" title="Ad not found in this ad group"
      action={<Button asChild variant="outline"><Link href={stackHref}>Back to ad group</Link></Button>} />
  );

  const title = ad.headline || (ad.adType === 'text' ? 'Text ad' : 'Image ad');
  const replacement = creativeToReplace(campaign, ad);
  const replaceButton = replacement && <Button variant="outline" onClick={() => setReplacing(true)}>Replace creative</Button>;
  const rejected = ad.reviewStatus === 'rejected';
  const reason = reviewReason(campaign, ad);
  const newVersion = newVersionOf(campaign, ad);
  const newVersionReason = newVersion && reviewReason(campaign, newVersion);
  const editable = isLiveCampaign(campaign) && ad.reviewStatus === 'approved';
  const withdraw = async () => {
    if (!newVersion || withdrawing) return;
    setWithdrawing(true);
    setWithdrawError('');
    try {
      await adsApi().liveCreativeStatus(id, newVersion.id, {
        status: 'archived', requestId: crypto.randomUUID(), expectedRevision: campaign.contentRevision ?? 1, expectedUpdatedAt: campaign.updatedAt,
      });
      setAttempt(value => value + 1);
    } catch (failure) {
      setWithdrawError(failure instanceof Error ? failure.message : 'The new version could not be withdrawn.');
    } finally {
      setWithdrawing(false);
    }
  };
  return (
    <section className={styles.page}>
      <CampaignBreadcrumbs items={[
        { label: campaign.title, href: withCampaignReturnTo(`/campaigns/${id}`, returnTo) },
        { label: stack.name, href: stackHref },
        { label: title },
      ]} campaignsHref={returnTo} />
      <h1 className="cf-page-title">{title}</h1>
      {reason && (
        <ActionFeedback variant={rejected ? 'destructive' : 'warning'} title={rejected ? 'This ad was rejected' : 'Fix this ad before you submit again'} action={rejected ? replaceButton : undefined}>{reason}</ActionFeedback>
      )}
      {ad.replacesCreativeId && (
        <ActionFeedback variant="info" title="This is a new version of another ad"
          action={<Button asChild variant="outline"><Link href={withCampaignReturnTo(`/campaigns/${id}/stacks/${stackId}/ads/${ad.replacesCreativeId}`, returnTo)}>View current ad</Link></Button>}>
          The current ad stays until this version is approved.
        </ActionFeedback>
      )}
      {newVersion && <h2 className="cf-section-title">Current ad</h2>}
      <Card className={styles.details}>
        {ad.imageUrl && <MediaPreview source={ad.imageUrl} />}
        <div className={styles.text}>
          {ad.adType === 'text' ? <TextAdPreview ad={ad} /> : ad.bodyText && <p>{ad.bodyText}</p>}
          <dl>
            <dt>Ad type</dt><dd>{ad.adType}</dd>
            <dt>Review status</dt>
            <dd>{ad.reviewStatus ? <ReviewStatusBadge status={ad.reviewStatus} draft={campaign.moderationStatus === 'draft'} /> : 'Unavailable'}</dd>
            <dt>Destination</dt><dd>{ad.destinationUrl || 'Unavailable'}</dd>
          </dl>
          {!rejected && replaceButton}
        </div>
      </Card>
      {editable && ad.adType === 'text' && <p className="cf-field-hint">To change the words or the link, use Replace creative. Your current ad keeps running until we approve the new version.</p>}
      {editable && ad.adType !== 'text' && <Card style={{ padding: 16 }}>
        <AdLiveContent campaign={campaign} ad={ad} open={openWording} onSaving={() => setWordingSaved(false)}
          onSaved={() => { setWordingSaved(true); setAttempt(value => value + 1); }} />
        {newVersion && newVersion.reviewStatus !== 'rejected' && <p className="cf-field-hint">Your new version keeps its own wording, and uses it once approved.</p>}
      </Card>}
      {wordingSaved && <ActionFeedback variant="success" title="Changes are live" />}
      {newVersion && <>
        <h2 className="cf-section-title">New version</h2>
        <Card className={styles.details}>
          {newVersion.imageUrl && <MediaPreview source={newVersion.imageUrl} />}
          <div className={styles.text}>
            {newVersion.adType === 'text' && <TextAdPreview ad={newVersion} />}
            <p>{newVersion.reviewStatus === 'rejected'
              ? 'This version was rejected. Your current ad has not changed.'
              : 'Your current ad stays until this version is approved.'}</p>
            <dl>
              <dt>Review status</dt><dd><ReviewStatusBadge status={newVersion.reviewStatus} /></dd>
              {newVersionReason && <><dt>Reason</dt><dd>{newVersionReason}</dd></>}
              <dt>Destination</dt><dd>{newVersion.destinationUrl}</dd>
            </dl>
            {withdrawError && <ActionFeedback variant="destructive" title={withdrawError} />}
            {isLiveCampaign(campaign) && <Button variant="outline" loading={withdrawing} onClick={() => void withdraw()}>Withdraw new version</Button>}
          </div>
        </Card>
      </>}
      {replacing && replacement && (
        <ReplaceCreativeModal isOpen creative={replacement} onClose={() => setReplacing(false)}
          onReplaceSuccess={() => { setReplacing(false); setAttempt(value => value + 1); }} />
      )}
    </section>
  );
}
