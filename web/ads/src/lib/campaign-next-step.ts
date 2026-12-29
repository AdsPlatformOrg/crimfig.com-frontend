import type { CampaignDetails } from './campaign-editor';

export type CampaignState = 'unconfirmed' | 'draft' | 'review' | 'rejected' | 'scheduled' | 'on' | 'noAds'
  | 'paused' | 'ended' | 'spent' | 'suspended' | 'closed';

const past = (value: string | null | undefined, now: Date) => !!value && new Date(value) <= now;

/** The one thing an advertiser needs to know about a campaign. Display only: the server decides what is allowed. */
export function campaignState(campaign: CampaignDetails, now = new Date()): CampaignState {
  const { status, moderationStatus } = campaign;
  if (status === 'completed') return 'ended';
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

/** Reviewers save either a code or their own words. Advertisers should never see a code. */
export function rejectionReasonText(reason?: string | null): string {
  if (!reason) return 'No reason was given.';
  return reasons[reason] ?? (/^[A-Z][A-Z0-9_]*$/.test(reason) ? 'No reason was given.' : reason);
}
