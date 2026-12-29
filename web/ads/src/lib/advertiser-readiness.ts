import { isPassingReadinessStatus } from './delivery-readiness-view';

type Gate = { gateCode: string; status: string; explanation: string };

const passed: Record<string, string> = {
  ADVERTISER_ACCOUNT: 'Your account is active.',
  ADVERTISER_EMAIL: 'Your email address is confirmed.',
  CAMPAIGN_APPROVAL: 'Your campaign is approved.',
  CAMPAIGN_ACTIVE: 'Your campaign is on.',
  CAMPAIGN_WINDOW: 'Today is within your campaign dates.',
  CAMPAIGN_ESCROW: 'Your campaign budget is set aside.',
};
const failed: Record<string, string> = {
  ADVERTISER_ACCOUNT: 'Your account is not active, so your ads cannot run. Contact support.',
  ADVERTISER_EMAIL: 'Confirm your email address so your ads can run.',
  CAMPAIGN_ACTIVE: 'Your campaign is paused. Resume it from My Ad Campaigns.',
  CAMPAIGN_WINDOW: 'Your campaign has not started yet, or its end date has passed.',
  CAMPAIGN_ESCROW: 'No budget is available for this campaign.',
};

/**
 * The advertiser's view of the campaign checks, in plain words. A check that fails only because approval is
 * outstanding is left out, because the advertiser cannot act on it. Unknown results keep the server's explanation.
 */
export function advertiserReadiness<G extends Gate>(gates: readonly G[]): { gates: G[]; waiting: boolean } {
  const approval = gates.find(gate => gate.gateCode === 'CAMPAIGN_APPROVAL');
  const unapproved = !!approval && !isPassingReadinessStatus(approval.status);
  const waiting = approval?.status === 'pending';
  const notSubmitted = approval?.status === 'action_required';
  const unfunded = gates.some(gate => gate.gateCode === 'CAMPAIGN_ESCROW' && gate.status === 'blocked');

  const shown = gates.filter(gate => {
    // Repeats the account and email checks.
    if (gate.gateCode === 'BILLING_RESERVATION_ELIGIBILITY') return false;
    if (gate === approval) return !waiting;
    if (gate.status !== 'blocked') return true;
    if (gate.gateCode === 'CAMPAIGN_ACTIVE') return !unapproved;
    return !(gate.gateCode === 'CAMPAIGN_ESCROW' && notSubmitted);
  });
  return {
    waiting,
    gates: shown.map(gate => {
      const text = gate.status === 'eligible' ? passed[gate.gateCode]
        : gate === approval && notSubmitted
          ? `Submit your campaign for review when it is ready.${unfunded ? ' We set your budget aside when you submit it.' : ''}`
          : gate.status === 'blocked' || gate.status === 'action_required' ? failed[gate.gateCode] : undefined;
      return text ? { ...gate, explanation: text } : gate;
    }),
  };
}
