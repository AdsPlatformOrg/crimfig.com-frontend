import { billingData } from './billing-api';
import { type ReviewerDevice, signReview } from './reviewer-device';
import { confirmFinancialCode, step } from './withdrawal-api';

export const APPROVAL_LIMIT = 20;
export interface WaitingWithdrawal {
  reference: string; digest: string; environment: 'test' | 'live'; requestedAt: string; amountUsdCents: number; minimumKobo: number;
  details: { ownerEmail: string; ownerName: string | null; bankName: string; accountEnding: string; accountName: string; availableUsdCents: number } | null;
  reviews: number; reviewersRequired: 1 | 2; reviewedByYou: boolean; approved: boolean; reason: string | null; recentChange: boolean;
  blocked: 'changed' | 'own_request' | 'shared_bank_account' | null;
}
export interface WithdrawalQueue { actorId: string; personId: string; total: number; items: WaitingWithdrawal[] }
export interface LeftOut { reference: string; reason: string }
export interface StartedApproval { challengeId: string; items: WaitingWithdrawal[]; leftOut: LeftOut[] }

const reference = /^wd_[a-f0-9]{40}$/, digest = /^[a-f0-9]{64}$/, count = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0;
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const leftOut = (value: unknown): value is LeftOut[] => Array.isArray(value) && value.every(v => reference.test(v?.reference) && typeof v.reason === 'string');

/** Why a withdrawal is waiting or cannot be approved. Staff only: these reasons are never shown to its owner. */
export const staffReasons: Record<string, string> = {
  changed: 'Something changed since this request. It cannot be approved as it is.', own_request: 'This is your own request. Another admin must decide.',
  shared_bank_account: 'You have used this bank account. Another admin must decide.', not_covered: 'It was not part of the code you entered.', computer_not_registered: 'This computer is not registered to approve withdrawals.',
  assessment_unavailable: 'Safety checks have not finished yet.', frozen: 'Withdrawals are stopped.', protection_unavailable: 'A safety check is not running.', funds_not_cleared: 'The money is not proven yet.',
  risk_denied: 'Safety checks do not allow this payout.', new_bank_account: 'The bank account is less than 24 hours old.', recent_account_change: 'The account changed in the last 48 hours.', invalid_exposure: 'Limits could not be checked.',
  limit_reached: 'A withdrawal limit is reached. It will be sent when there is room.', stale_policy: 'The rules changed since this request. Refuse it and ask for a new one.', below_minimum: 'The amount is below the minimum.', bank_account_changed: 'The bank account changed since this request.',
};
export const staffReason = (reason: string) => staffReasons[reason] ?? 'It could not be checked.';

export async function loadWaitingWithdrawals(): Promise<WithdrawalQueue> {
  const data = await billingData<WithdrawalQueue>('/api/v1/admin/withdrawals');
  if (!data?.personId || !count(data.total) || !Array.isArray(data.items) || data.items.some(i => !reference.test(i?.reference) || !digest.test(i.digest) || !['test', 'live'].includes(i.environment)
    || !count(i.amountUsdCents) || !count(i.minimumKobo) || !count(i.reviews) || ![1, 2].includes(i.reviewersRequired) || !Number.isFinite(Date.parse(i.requestedAt))
    || (i.details ? [i.details.ownerEmail, i.details.bankName, i.details.accountEnding, i.details.accountName].some(v => typeof v !== 'string' || !v) || !count(i.details.availableUsdCents) : i.blocked === null)))
    throw new Error('Withdrawal requests could not be loaded. Nothing is being assumed.');
  return data;
}
/** This admin's registered computers, and whether their account can approve at all. */
export interface ApprovalComputers { keyIds: string[]; waiting: { keyId: string; usableFrom: string }[]; canReview: boolean }
export async function loadApprovalComputers(): Promise<ApprovalComputers> {
  const data = await billingData<ApprovalComputers>('/api/v1/admin/withdrawals/computers');
  if (typeof data?.canReview !== 'boolean' || !Array.isArray(data.keyIds) || data.keyIds.some(id => typeof id !== 'string')) throw new Error('This computer could not be checked. Refresh to try again.');
  return { keyIds: data.keyIds, waiting: Array.isArray(data.waiting) ? data.waiting.filter(item => typeof item?.keyId === 'string' && Number.isFinite(Date.parse(item.usableFrom))) : [], canReview: data.canReview };
}
export const canSelect = (item: WaitingWithdrawal) => item.blocked === null && !item.reviewedByYou && !item.approved;

/** Asks which of the chosen withdrawals this admin can approve now. Only what is on screen can be covered by the code. */
export async function startApproval(chosen: WaitingWithdrawal[]): Promise<StartedApproval> {
  if (!chosen.length || chosen.length > APPROVAL_LIMIT) throw new Error(`Choose 1 to ${APPROVAL_LIMIT} withdrawals.`);
  const data = await step<any>('/api/v1/financial-authorizations/withdrawal-reviews', post({ items: chosen.map(({ reference, digest }) => ({ reference, digest })) }),
    { 403: 'You cannot approve yet. Set up your authenticator app under Security in your CRIMFIG account. You can approve 48 hours after that, or after a password change.' });
  if (!leftOut(data?.leftOut) || !Array.isArray(data.items)) throw new Error('The approval could not be started. Refresh the list.');
  const items = data.items.map((item: WaitingWithdrawal) => {
    const shown = chosen.find(c => c.reference === item.reference && c.digest === item.digest && c.amountUsdCents === item.amountUsdCents);
    if (!shown) throw new Error('The list changed. Refresh it before you approve.');
    return shown;
  });
  return { challengeId: data.challengeId ?? '', items, leftOut: data.leftOut };
}
export async function approveWithdrawals(started: StartedApproval, code: string, device: ReviewerDevice): Promise<{ approved: string[]; leftOut: LeftOut[] }> {
  const stepUp = await confirmFinancialCode(started.challengeId, code, 'independent_review'), items = [];
  for (const { reference, digest } of started.items) items.push({ reference, proof: await signReview(device, stepUp, digest) });
  const data = await billingData('/api/v1/admin/withdrawals/approvals', post({ items, covered: started.items.map(i => i.digest), stepUp }));
  if (!Array.isArray(data?.approved) || data.approved.some((r: string) => !started.items.some(i => i.reference === r)) || !leftOut(data.leftOut)) throw new Error('The approval could not be confirmed. Refresh the list to check.');
  return data;
}
export async function refuseWithdrawal(item: string, reason: string) {
  if (!reference.test(item) || reason.trim().length < 3) throw new Error('Write a short reason.');
  const data = await step<any>(`/api/v1/admin/withdrawals/${item}/refuse`, post({ reason: reason.trim() }), { 409: 'This can no longer be refused. It was already sent, cancelled or decided. Refresh the list.' });
  if (data?.reference !== item || data.status !== 'cancelled') throw new Error('The refusal could not be confirmed. Refresh the list to check.');
}
