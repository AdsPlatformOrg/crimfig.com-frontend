import { getApiUrl } from './config';
import { consentSession } from './consent';

export type DeletionState = 'waiting_for_owner' | 'to_review' | 'approved_once' | 'deleting' | 'done' | 'refused' | 'cancelled';
export interface Blocker { code: string; count?: number; amountUsdCents?: number }
export interface OwnerRequest { id: string; state: DeletionState; receivedAt: string; dueAt: string; smallBalanceAgreed: boolean; finishedAt: string | null; reason: string | null }
export interface DeletionCase extends OwnerRequest {
  userId: string; email: string | null; name: string | null; source: 'profile' | 'ticket' | 'email'; ownership: 'password' | 'email_link' | null; ownerConfirmedAt: string | null;
  firstDecidedAt: string | null; secondDecidedAt: string | null;
}
export interface DeletionStep { step: string; service: string; state: 'waiting' | 'done'; attempts: number; lastErrorCode: string | null; doneAt: string | null }
export interface DeletionDetail extends DeletionCase {
  admin: boolean; deletionOn: boolean; accountCreatedAt: string; firstAdminEmail: string | null; secondAdminEmail: string | null; recordKept?: boolean; ownAccount: boolean; youApproved: boolean;
  blockers: Blocker[]; preview: { deleted: Record<string, number>; kept: Record<string, number> } | null; steps: DeletionStep[];
}
/** `message` is safe to show: it is the server's own sentence, or ours when there is none. */
export class DeletionError extends Error {
  constructor(message: string, readonly code: string | null, readonly status: number) { super(message); }
}
const UNAVAILABLE = 'We could not confirm the result. Refresh the page to see what was saved.';

async function read(response: Response): Promise<any> {
  const body = await response.json().catch(() => null);
  if (response.ok && body?.data) return body.data;
  const message = response.status === 429 ? 'Too many attempts. Wait a few minutes, then try again.' : response.status < 500 && typeof body?.message === 'string' ? body.message : body?.code === 'DELETION_OFF' ? body.message : UNAVAILABLE;
  throw new DeletionError(message, typeof body?.code === 'string' ? body.code : null, response.status);
}
async function call(path: string, method = 'GET', body?: object): Promise<any> {
  const session = consentSession();
  let response: Response;
  try {
    await session.bootstrap();
    response = await session.request(new URL(`/api/v1/auth/${path}`, window.location.origin), { method, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch { throw new DeletionError(UNAVAILABLE, null, 0); }
  return read(response);
}
export const loadMyDeletion = (): Promise<{ request: OwnerRequest | null; blockers: Blocker[] }> => call('account-deletion');
export const askForDeletion = (password: string, smallBalanceAgreed: boolean): Promise<OwnerRequest> => call('account-deletion', 'POST', { password, smallBalanceAgreed });
export const cancelDeletion = (): Promise<OwnerRequest> => call('account-deletion', 'DELETE');
export const loadDeletions = (group: 'open' | 'finished'): Promise<{ admin: boolean; cases: DeletionCase[] }> => call(`platform-access/deletions?group=${group}`);
export const loadDeletion = (id: string): Promise<DeletionDetail> => call(`platform-access/deletions/${encodeURIComponent(id)}`);
export const addDeletion = (input: { email?: string; ticketId?: string; source: 'ticket' | 'email'; receivedAt: string }): Promise<{ id: string; state: DeletionState; joined: boolean }> => call('platform-access/deletions', 'POST', input);
export const decideDeletion = (id: string, decision: 'approve' | 'refuse', reason?: string) => call(`platform-access/deletions/${encodeURIComponent(id)}/decision`, 'POST', { decision, ...(reason ? { reason } : {}) });
export const confirmDeletion = (id: string, code: string) => call(`platform-access/deletions/${encodeURIComponent(id)}/confirm`, 'POST', { code });
/** Ticks a step done outside CrimFig, or tries one of ours again now. */
export const runDeletionStep = (id: string, step: string): Promise<{ state: 'waiting' | 'done' }> => call(`platform-access/deletions/${encodeURIComponent(id)}/steps/${encodeURIComponent(step)}`, 'POST', {});
export interface ClosedRecord { name: string | null; email: string; country: string | null; owedUsdCents: number; closedAt: string; keepUntil: string }
export const openClosedRecord = (id: string, reason: string): Promise<ClosedRecord> => call(`platform-access/deletions/${encodeURIComponent(id)}/record`, 'POST', { reason });
/** The person may be signed out, so this uses only the emailed link. */
export async function confirmDeletionLink(token: string, smallBalanceAgreed: boolean): Promise<void> {
  let response: Response;
  try { response = await fetch(getApiUrl('/api/v1/auth/account-deletion/confirm'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, smallBalanceAgreed }) }); }
  catch { throw new DeletionError('We could not reach CrimFig. Check your connection, then try again.', null, 0); }
  await read(response);
}

export const STEP_LABELS: Record<string, string> = {
  sign_in: 'Sign-in details', profile: 'Profile', support: 'Support tickets', activity: 'Activity history', newsletter: 'CRIMFIG news: remove from Mailchimp', saved_cards: 'Saved cards', bank_accounts: 'Bank accounts', payment_details: 'Personal details on payments',
  files: 'Uploaded files', campaigns: 'Campaigns and ads', publisher: 'Websites and apps', email_sender: 'Brevo: delete the contact and its email logs', mailbox: 'Support mailbox: delete emails from this person', address: 'Email address (last)',
};
const STEP_PROBLEMS: Record<string, string> = { PAYSTACK_NOT_CONFIRMED: 'Paystack did not confirm. Trying again.', STORAGE_NOT_CONFIRMED: 'File storage did not confirm. Trying again.', MAILCHIMP_NOT_CONFIRMED: 'Mailchimp did not confirm. Trying again.', MAILCHIMP_BUSY: 'A change is still being sent. Trying again.', MAILCHIMP_NOT_SET: 'Mailchimp is not connected here. Contact a developer.', LEGAL_HOLD: 'A campaign is on legal hold.', CARD_PROVIDER_UNKNOWN: 'This card type cannot be switched off here. Contact a developer.' };
export const stepStatus = (step: DeletionStep): string => step.state === 'done' ? 'Done' : step.service === 'outside' ? 'To do by hand' : step.lastErrorCode ? STEP_PROBLEMS[step.lastErrorCode] ?? 'It did not finish. Trying again.' : 'Waiting';
export const STATE_LABELS: Record<DeletionState, string> = { waiting_for_owner: 'Waiting for the owner', to_review: 'To review', approved_once: 'Needs a second admin', deleting: 'Deleting', done: 'Deleted', refused: 'Refused', cancelled: 'Cancelled' };
export function daysLeft(dueAt: string, now = Date.now()): string {
  const days = Math.ceil((Date.parse(dueAt) - now) / 86_400_000);
  return days < 0 ? `${-days} ${days === -1 ? 'day' : 'days'} late` : days === 0 ? 'Due today' : `${days} ${days === 1 ? 'day' : 'days'} left`;
}
const usd = (cents = 0) => `$${(cents / 100).toFixed(2)}`;
/** Written so the same sentence works for the owner and for staff. */
export function blockerText({ code, count = 0, amountUsdCents }: Blocker): string {
  const money = usd(amountUsdCents), many = (one: string, more: string) => `${count} ${count === 1 ? one : more}`;
  switch (code) {
    case 'wallet_money': return `${money} is in the wallet. Withdraw it first.`;
    case 'small_balance': return `${money} is in the wallet. This is too little to withdraw, so the account owner must agree to close the account anyway.`;
    case 'wallet_debt': return `The wallet is ${money} below zero.`;
    case 'open_deposit': return `${many('payment', 'payments')} into the wallet ${count === 1 ? 'is' : 'are'} not finished.`;
    case 'open_withdrawal': return `${many('withdrawal', 'withdrawals')} ${count === 1 ? 'is' : 'are'} not finished.`;
    case 'card_return': return `${many('card refund', 'card refunds')} ${count === 1 ? 'is' : 'are'} not finished.`;
    case 'withdrawal_hold': return 'Withdrawals are on hold for this account.';
    case 'campaign_running': return `${many('campaign is', 'campaigns are')} running, paused or in review. Move ${count === 1 ? 'it' : 'them'} to the trash first.`;
    case 'campaign_money': return 'Unspent campaign money has not returned to the wallet yet.';
    case 'unsettled_ads': return 'Recent ad activity is still being counted.';
    case 'publisher_earnings': return `Publisher earnings of ${money} are not paid into the wallet yet.`;
    case 'open_dispute': return `${many('dispute is', 'disputes are')} open.`;
    case 'traffic_review': return 'Clicks on a website are being reviewed.';
    case 'legal_hold': return 'The records of a campaign must be kept for now.';
    case 'penalty': return `${money} is still owed after a review.`;
    case 'reward_payout': return 'A reward payout is not finished.';
    case 'subscription': return 'A subscription is active.';
    case 'staff_role': return 'This account has a staff role. It must be removed first.';
    case 'admin_computer': return 'This account has an approval computer. It must be removed first.';
    case 'sole_owner': return 'This account is the only owner of an organization with other members. Another owner is needed first.';
    default: return 'Something else must be finished first. Contact support.';
  }
}
