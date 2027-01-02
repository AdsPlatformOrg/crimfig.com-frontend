import type { ComponentProps, ReactNode } from 'react';
import Link from 'next/link';
import { REVIEW_TIME, type CampaignDetails } from '@/lib/campaign-editor';
import { reviewReason, type CampaignState } from '@/lib/campaign-next-step';
import { campaignsReturnHref, withCampaignReturnTo } from '@/lib/campaign-navigation';
import { ActionFeedback } from '../ui/action-feedback';
import { DateTime } from '../../../../../shared/ui/datetime/DateTime';
import styles from './CampaignPage.module.css';

type Message = { variant: ComponentProps<typeof ActionFeedback>['variant']; title: string; text: ReactNode };
const SHOWN = 3;

/** Says what is happening to a campaign and what the advertiser should do next. */
export function CampaignNextStep({ campaign, state, returnTo }: {
  campaign: CampaignDetails;
  state: CampaignState;
  returnTo: ReturnType<typeof campaignsReturnHref>;
}) {
  const live = campaign.moderationStatus === 'approved' && ['active', 'paused'].includes(campaign.status);
  const second = campaign.moderationStatus === 'pending_manager_approval' || campaign.status === 'pending_manager_approval';
  const help = `/support?about=campaign:${campaign.id}`;
  const messages: Record<Exclude<CampaignState, 'unconfirmed'>, Message> = {
    draft: { variant: 'info', title: 'Finish your campaign', text: 'Your ads will not run until you submit the campaign and we approve it.' },
    review: {
      variant: 'info', title: 'We are reviewing your campaign',
      text: <>This is the {second ? 'second' : 'first'} of two checks. {REVIEW_TIME} You do not need to do anything. Your ads can start
        {campaign.startsAt && new Date(campaign.startsAt) > new Date() ? <> on <DateTime value={campaign.startsAt} time /></> : ''} once we approve the campaign. Come back to this page to see the result.</>,
    },
    rejected: { variant: 'destructive', title: 'Your campaign was not approved', text: <>Your ads are not running. Choose “Fix and resubmit” to make changes and send it for a new review. <Link href={help}>Ask us for help</Link> if the reason is not clear.</> },
    scheduled: { variant: 'success', title: 'Your campaign is approved', text: <>Your ads can start on <DateTime value={campaign.startsAt} time />. You do not need to do anything.</> },
    on: { variant: 'success', title: 'Your campaign is on', text: 'Your approved ads can show to the people you chose.' },
    noAds: { variant: 'warning', title: 'None of your ads can run', text: 'Your campaign is on, but it has no approved ad that is switched on. Open an ad group below to check your ads.' },
    paused: { variant: 'info', title: 'Your campaign is paused', text: <>Your ads are not showing. Resume it from <Link href={returnTo}>My Ad Campaigns</Link>.</> },
    ended: { variant: 'info', title: 'Your campaign has ended', text: live ? 'To run it again, set a new end date in the settings below.' : 'Your ads are not showing. Create a new campaign to advertise again.' },
    spent: { variant: 'info', title: 'Your campaign has used its budget', text: 'Your ads are not showing. Create a new campaign to keep advertising.' },
    suspended: { variant: 'destructive', title: 'Your campaign is suspended', text: <>Your ads are not showing, and you cannot change this campaign. <Link href={help}>Ask us for help</Link>.</> },
    closed: { variant: 'info', title: campaign.status === 'trash' ? 'This campaign is in the trash' : 'This campaign was cancelled', text: 'Your ads are not showing.' },
  };
  const message = state === 'unconfirmed' ? undefined : messages[state];

  return <>
    {message && <ActionFeedback variant={message.variant} title={message.title}>{message.text}</ActionFeedback>}
    <NotApproved campaign={campaign} returnTo={returnTo} />
  </>;
}

/** What reviewers turned down and why. It stays while the campaign is being fixed, until it is submitted again. */
export function NotApproved({ campaign, returnTo }: {
  campaign: CampaignDetails;
  /** Leave out in the editor, where a link would take people away from their changes. */
  returnTo?: ReturnType<typeof campaignsReturnHref>;
}) {
  const stackHref = (stackId: string) => `/campaigns/${campaign.id}/stacks/${stackId}`;
  const refused = [
    { id: campaign.id, name: 'Whole campaign', reason: campaign.reviewFeedback?.some(item => item.targetId === campaign.id) ? reviewReason(campaign, campaign) : undefined, href: undefined },
    ...campaign.adStacks.map(stack => ({ id: stack.id, name: `Ad group: ${stack.name}`, href: stackHref(stack.id),
      reason: reviewReason(campaign, { id: stack.id, reviewStatus: typeof stack.reviewStatus === 'string' ? stack.reviewStatus : null, rejectionReason: typeof stack.rejectionReason === 'string' ? stack.rejectionReason : null }) })),
    ...campaign.creatives.filter(ad => ad.status !== 'archived').map(ad => ({ id: ad.id, name: `${ad.replacesCreativeId ? 'New version of ' : ''}${ad.headline || 'Image ad'}`,
      href: ad.adStackId ? `${stackHref(ad.adStackId)}/ads/${ad.id}` : undefined, reason: reviewReason(campaign, ad) })),
  ].filter(item => item.reason);
  if (!refused.length) return null;
  const shown = returnTo ? refused.slice(0, SHOWN) : refused;
  const fixing = campaign.moderationStatus === 'draft';

  return <ActionFeedback variant="warning" title={fixing ? 'Fix this before you submit again' : refused.length === 1 ? '1 item was not approved' : `${refused.length} items were not approved`}>
    {shown.map(item => <span key={item.id} className={styles.reason}>
      {item.href && returnTo ? <Link href={withCampaignReturnTo(item.href, returnTo)}>{item.name}</Link> : <strong>{item.name}</strong>}: {item.reason}
    </span>)}
    {refused.length > shown.length && <span className={styles.reason}>Open the ad groups below to see the other {refused.length - shown.length}.</span>}
  </ActionFeedback>;
}
