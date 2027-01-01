import { billingData } from './billing-api';
import { step } from './withdrawal-api';

/** Staff only. The CrimFig rate, and accounts whose withdrawals wait for a dispute. */
export interface WaitingRate { rateId: string; buyRate: number; sellRate: number; officialRate: number; lastBuyRate: number | null; lastSellRate: number | null }
export interface RateStatus { problem: string | null; buyRate: number | null; sellRate: number | null; providerUpdatedAt: string | null; lastCheckedAt: string | null; waiting: WaitingRate | null;
  /** New payments and withdrawals wait: no good rate for 5 days. These are missing from an older Billing API. */
  paused?: boolean; canSet?: boolean; officialRate?: number | null;
  last?: { rateId: string; rate: number; buyRate: number; sellRate: number; at: string; manual: boolean; enteredBy: string | null; approvedBy: string | null } | null;
  proposal?: RateProposal | null }
/** A rate one Platform Admin entered. It is not used until another one approves it. */
export interface RateProposal { id: string; rate: number; buyRate: number; sellRate: number; lastRate: number | null; officialRate: number | null; largeChange: boolean; enteredBy: string; enteredAt: string; expiresAt: string; own: boolean; canApprove: boolean }
export interface DisputeHold { id: string; ownerEmail: string; reference: string; disputeId: string; disputeStatus: string; resolution: string | null; placedAt: string; own: boolean }

const optional = (value: unknown) => value === null || (Number.isFinite(value) && Number(value) > 0);
const reasons: Record<string, string> = {
  no_rate: 'No rate has been received yet.', rate_too_old: 'The newest rate was already more than 24 hours old.', last_rate_too_old: 'The last good rate is more than 5 days old.', check_failed: 'No usable answer came back.', official_rate_missing: 'The official rate used for comparison is missing.', buy_not_above_sell: 'The rate did not make sense.',
  below_official_rate: 'The rate is below the official rate.', too_far_above_official_rate: 'The rate is more than 15% above the official rate.', sudden_change: 'The rate changed by more than 5% at once.',
};
export const rateReason = (reason: string | null) => reasons[reason ?? ''] ?? 'The newest rate could not be used.';
function rateStatus(data: RateStatus): RateStatus {
  if (!data || (data.problem !== null && typeof data.problem !== 'string') || !optional(data.buyRate) || !optional(data.sellRate) || (data.buyRate === null) !== (data.sellRate === null)
    || (data.last && (typeof data.last.rateId !== 'string' || ![data.last.rate, data.last.buyRate, data.last.sellRate].every(n => Number.isFinite(n) && n > 0)))
    || (data.proposal && (typeof data.proposal.id !== 'string' || typeof data.proposal.canApprove !== 'boolean' || ![data.proposal.rate, data.proposal.buyRate, data.proposal.sellRate].every(n => Number.isFinite(n) && n > 0)))
    || (data.waiting && (typeof data.waiting.rateId !== 'string' || ![data.waiting.buyRate, data.waiting.sellRate, data.waiting.officialRate].every(n => Number.isFinite(n) && n > 0)))) throw new Error('The rate could not be loaded.');
  return data;
}
export const loadRateStatus = async () => rateStatus(await billingData<RateStatus>('/api/v1/admin/exchange-rate'));
/** One paid request for a new rate. */
export async function checkRate(): Promise<{ before: { buyRate: number; sellRate: number } | null; status: RateStatus }> {
  const data = await step<{ before: { buyRate: number; sellRate: number } | null; status: RateStatus }>('/api/v1/admin/exchange-rate/check', { method: 'POST' },
    { ...problems, 429: (message: string) => message, 503: 'A new rate could not be loaded, so nothing changed. Try again in a minute.' });
  return { before: data.before, status: rateStatus(data.status) };
}
export async function loadDisputeHolds(): Promise<DisputeHold[]> {
  const data = await billingData<DisputeHold[]>('/api/v1/admin/withdrawal-holds');
  if (!Array.isArray(data) || data.some(item => [item?.id, item?.ownerEmail, item?.reference, item?.disputeStatus].some(v => typeof v !== 'string') || typeof item.own !== 'boolean' || !Number.isFinite(Date.parse(item.placedAt)))) throw new Error('Disputes could not be loaded.');
  return data;
}
const send = (reason: string): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: reason.trim() }) });
const problems = { 403: 'You need the Withdrawal approvals permission.', 404: 'This is no longer waiting. Refresh the page.', 409: (message: string) => message };
export async function acceptRate(rateId: string) {
  const data = await step<{ buyRate: number; sellRate: number }>(`/api/v1/admin/exchange-rate/${rateId}/accept`, { method: 'POST' }, problems);
  if (!Number.isFinite(data.buyRate) || !Number.isFinite(data.sellRate)) throw new Error('The rate could not be confirmed. Refresh to check.');
}
export type Authenticator = { authenticator: 'ready' | 'waiting' | 'missing' | 'not_allowed'; readyFrom: string | null };
const confirmations = '/api/v1/auth/platform-access/action-confirmations', post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const said = (message: string) => message, spoken = { 400: said, 403: said, 409: said, 429: (message: string) => /attempts/i.test(message) ? message : 'Too many tries. Wait a minute, then try again.' };
export const loadAuthenticator = () => step<Authenticator>(`${confirmations}/status`, undefined, {});
export interface NewRate { requestId: string; rate: string; replaces: string | null; largeChange: boolean }
/** The code is good for exactly this rate. */
export async function confirmRate({ requestId, ...details }: NewRate, code: string) {
  await step(confirmations, post({ requestId, kind: 'rate_set', details, code }), spoken);
}
const manual = '/api/v1/admin/exchange-rate/manual', unsure = { ...spoken, 404: 'This is no longer waiting. Refresh the page.', ...Object.fromEntries([500, 502, 503, 504].map(status => [status, 'We could not see if this was saved. Try again. It is only saved once.'])) };
/** Asks another Platform Admin to approve. Sending the same request again is safe: it is saved once. */
export async function enterRate(input: NewRate) {
  const data = await step<{ id: string; status: string }>(manual, post(input), unsure);
  if (data.id !== input.requestId) throw new Error('This could not be confirmed. Refresh to check.');
}
/** The code is good for approving exactly this rate. */
export const confirmApproval = (requestId: string, proposal: RateProposal, code: string) =>
  step(confirmations, post({ requestId, kind: 'rate_approve', details: { proposalId: proposal.id, rate: proposal.rate.toFixed(2) }, code }), spoken);
export async function approveRate(requestId: string, proposal: RateProposal) {
  const data = await step<{ buyRate: number; sellRate: number }>(`${manual}/${proposal.id}/approve`, post({ requestId }), unsure);
  if (!Number.isFinite(data.buyRate) || !Number.isFinite(data.sellRate)) throw new Error('The rate could not be confirmed. Refresh to check.');
  return data;
}
export const cancelRate = (id: string) => step<{ id: string }>(`${manual}/${id}/cancel`, post({}), unsure);
export const SPREAD = 0.015;
/** What the server also checks: more than 5% from the last rate, below the official rate, or more than 15% above it. */
export function needsSecondLook(rate: number, last: number | null, official: number | null) {
  return last === null || official === null || Math.abs(rate - last) > last * 0.05 || rate < official || rate > official * 1.15;
}
export async function liftHold(id: string, reason: string): Promise<{ stillHeld: boolean }> {
  const data = await step<{ id: string; lifted: boolean; stillHeld: boolean }>(`/api/v1/admin/withdrawal-holds/${id}/lift`, send(reason), problems);
  if (data.id !== id || data.lifted !== true) throw new Error('This could not be confirmed. Refresh to check.');
  return { stillHeld: data.stillHeld };
}
