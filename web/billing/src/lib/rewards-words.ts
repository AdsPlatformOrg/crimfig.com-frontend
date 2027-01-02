import type { RewardsMeData } from './rewards-api';

export const AVAILABLE_AFTER = 'You can use these after our 72-hour check.';

/** Somebody who already has points always sees them, even if earning has not started. */
export function showsPointsNotStarted(rewards: RewardsMeData) {
  return rewards.earningStarted !== true && !rewards.isSuspended && !rewards.availablePoints && !rewards.pendingPoints
    && !rewards.reservedPoints && !rewards.lifetimeEarned && !rewards.recentLedger.length;
}

const activities: Record<string, string> = {
  point_redemption_wallet: 'Points turned into ad money',
  reward_points_reversal: 'Points taken back',
  reward_points_restore: 'Points given back',
  reward_clearance_pending: 'Check finished',
  reward_clearance_available: 'Points ready to use',
  reward_program_available: 'Points ready to use',
};
/** The server sends codes. People see words, also for a code added later. */
export const activityLabel = (code: string, points: number) =>
  activities[code] ?? (points > 0 ? 'Points earned' : 'Points used');

const states: Record<string, string> = {
  available: 'Ready', pending: 'Being checked', redemption_reserved: 'In use', redeemed: 'Used', reversed: 'Taken back', expired: 'Ended',
};
export const pointsStateLabel = (state: string) => states[state] ?? 'Recorded';
