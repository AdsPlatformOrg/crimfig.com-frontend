import { billingData } from './billing-api';
import { step } from './withdrawal-api';

/** Staff only. Why withdrawals wait: the CrimFig rate for everyone, or a dispute for one account. */
export interface WaitingRate { rateId: string; buyRate: number; sellRate: number; officialRate: number; lastBuyRate: number | null; lastSellRate: number | null }
export interface RateStatus { paused: boolean; reason: string | null; buyRate: number | null; sellRate: number | null; providerUpdatedAt: string | null; lastCheckedAt: string | null; waiting: WaitingRate | null }
export interface DisputeHold { id: string; ownerEmail: string; reference: string; disputeId: string; disputeStatus: string; resolution: string | null; placedAt: string; own: boolean }

const optional = (value: unknown) => value === null || (Number.isFinite(value) && Number(value) > 0);
const reasons: Record<string, string> = {
  no_rate: 'No rate has been received yet.', rate_too_old: 'The newest rate is more than 24 hours old.', official_rate_missing: 'The official rate used for comparison is missing.', buy_not_above_sell: 'The rate did not make sense.',
  below_official_rate: 'The rate is below the official rate.', too_far_above_official_rate: 'The rate is more than 15% above the official rate.', sudden_change: 'The rate changed by more than 5% at once.',
};
export const pauseReason = (reason: string | null) => reasons[reason ?? ''] ?? 'There is no safe rate.';
export async function loadRateStatus(): Promise<RateStatus> {
  const data = await billingData<RateStatus>('/api/v1/admin/exchange-rate');
  if (typeof data?.paused !== 'boolean' || !optional(data.buyRate) || !optional(data.sellRate) || (!data.paused && (data.buyRate === null || data.sellRate === null))
    || (data.waiting && (typeof data.waiting.rateId !== 'string' || ![data.waiting.buyRate, data.waiting.sellRate, data.waiting.officialRate].every(n => Number.isFinite(n) && n > 0)))) throw new Error('The rate could not be loaded.');
  return data;
}
export async function loadDisputeHolds(): Promise<DisputeHold[]> {
  const data = await billingData<DisputeHold[]>('/api/v1/admin/withdrawal-holds');
  if (!Array.isArray(data) || data.some(item => [item?.id, item?.ownerEmail, item?.reference, item?.disputeStatus].some(v => typeof v !== 'string') || typeof item.own !== 'boolean' || !Number.isFinite(Date.parse(item.placedAt)))) throw new Error('Disputes could not be loaded.');
  return data;
}
const send = (reason: string): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: reason.trim() }) });
const problems = { 403: 'You need the Withdrawal approvals permission.', 404: 'This is no longer waiting. Refresh the page.', 409: (message: string) => message };
export async function acceptRate(rateId: string, reason: string) {
  const data = await step<{ buyRate: number; sellRate: number }>(`/api/v1/admin/exchange-rate/${rateId}/accept`, send(reason), problems);
  if (!Number.isFinite(data.buyRate) || !Number.isFinite(data.sellRate)) throw new Error('The rate could not be confirmed. Refresh to check.');
}
export async function liftHold(id: string, reason: string): Promise<{ stillHeld: boolean }> {
  const data = await step<{ id: string; lifted: boolean; stillHeld: boolean }>(`/api/v1/admin/withdrawal-holds/${id}/lift`, send(reason), problems);
  if (data.id !== id || data.lifted !== true) throw new Error('This could not be confirmed. Refresh to check.');
  return { stillHeld: data.stillHeld };
}
