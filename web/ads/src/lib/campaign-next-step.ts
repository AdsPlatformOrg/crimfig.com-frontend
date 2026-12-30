import type { CampaignDetails } from './campaign-editor';

export type CampaignState = 'unconfirmed' | 'draft' | 'review' | 'rejected' | 'scheduled' | 'on' | 'noAds'
  | 'paused' | 'ended' | 'spent' | 'suspended' | 'closed';

const past = (value: string | null | undefined, now: Date) => !!value && new Date(value) <= now;

/** The one thing an advertiser needs to know about a campaign. Display only: the server decides what is allowed. */
export function campaignState(campaign: CampaignDetails, now = new Date()): CampaignState {
  const { status, moderationStatus } = campaign;
  if (status === 'completed') return campaign.remainingBudgetUsdCents <= 0 ? 'spent' : 'ended';
  if (status === 'cancelled' || status === 'trash') return 'closed';
  if (status === 'suspended') return 'suspended';
  if (campaign.submissionIntentId) return 'unconfirmed';
  if (status === 'rejected' || moderationStatus === 'rejected') return 'rejected';
  if (moderationStatus !== 'approved') return moderationStatus === 'draft' ? 'draft' : 'review';
  if (campaign.remainingBudgetUsdCents <= 0) return 'spent';
  if (past(campaign.endsAt, now)) return 'ended';
  if (status !== 'active') return 'paused';
  if (!campaign.creatives.some(ad => !ad.replacesCreativeId && ad.reviewStatus === 'approved' && (ad.status ?? 'active') === 'active')) return 'noAds';
  return campaign.startsAt && !past(campaign.startsAt, now) ? 'scheduled' : 'on';
}

const reasons: Record<string, string> = {
  POLICY_VIOLATION: 'It breaks one of our ad policies.',
  MISLEADING: 'The content could mislead people.',
  PROHIBITED: 'It promotes something we do not allow.',
  BROKEN_URL: 'There is a problem with the link people open.',
  LOW_QUALITY: 'The ad is incomplete or its quality is too low.',
  TRADEMARK: 'It may use a brand or identity without permission.',
  BUDGET_OR_TARGETING_ISSUE: 'There is a problem with the budget or targeting.',
};

/** Reviewers can pick a reason, write to the advertiser, or both. Advertisers should never see a code. */
export function rejectionReasonText(reason?: string | null, note?: string | null): string {
  const known = reason && (reasons[reason] ?? (/^[A-Z][A-Z0-9_]*$/.test(reason) ? '' : reason));
  const words = note?.trim();
  if (!words || words === known) return known || 'No reason was given.';
  return known ? `${known} Reviewer’s note: ${words}` : words;
}

/** Why one item was not approved, or nothing. The reviewer's decision outlives the item's own status once editing starts. */
export function reviewReason(campaign: CampaignDetails, item: { id: string; reviewStatus?: string | null; rejectionReason?: string | null }): string | undefined {
  const feedback = campaign.reviewFeedback?.find(entry => entry.targetId === item.id);
  if (feedback) return rejectionReasonText(feedback.reasonCode, feedback.advertiserNote);
  return item.reviewStatus === 'rejected' || item.rejectionReason ? rejectionReasonText(item.rejectionReason) : undefined;
}
