import { sessionFetch } from './session';

export interface RewardsMeData {
  availablePoints: number;
  paidEarningEnabled?: boolean;
  /** False until points can really be earned. An older server does not send it. */
  earningStarted?: boolean;
  pendingPoints: number;
  reservedPoints: number;
  usdValueEquivalent: string;
  lifetimeEarned: number;
  lifetimeRedeemed: number;
  isSuspended: boolean;
  badges: Array<{
    id: string;
    badgeKey: string;
    badgeTitle: string;
    badgeIcon: string;
    tier: number | null;
    achievedAt: string;
  }>;
  deferredEntitlements: Array<{
    id: string;
    rewardKey: string;
    pointsEntitled: number;
    badgeTitle: string;
    badgeIcon: string;
    status: string;
  }>;
  recentLedger: Array<{
    id: string;
    deltaPoints: number;
    state: string;
    activityCode: string;
    sourceRef: string;
    createdAt: string;
  }>;
}

export async function fetchRewardsData(): Promise<RewardsMeData> {
  const res = await sessionFetch('/api/v1/rewards/me');
  if (!res.ok) {
    throw new Error('Unable to load rewards data.');
  }
  return await res.json();
}

export async function redeemRewardsPoints(points: number, idempotencyKey: string) {
  const res = await sessionFetch('/api/v1/rewards/redeem', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ points, idempotencyKey }),
  });
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || 'Points redemption could not be processed.');
  }
  return await res.json();
}
