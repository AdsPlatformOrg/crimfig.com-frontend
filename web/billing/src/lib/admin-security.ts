import { billingData } from './billing-api';
import type { AdminActionProof } from './reviewer-device';
import { rateReason } from './withdrawal-pauses';

export interface Person { you: boolean; name: string }
export interface SharedRequest { requestId: string; expiresAt: string; people: Person[] }
export interface Stop { scope: string; since: string; cause: string; causeOpen: boolean; incidentId: string | null; seenBy: Person | null; stoppedBy: Person | null; lift: SharedRequest | null }
export interface Problem { id: string; kind: string; since: string; seenBy: Person | null; close: SharedRequest | null }
export interface SetupPerson { you: boolean; name: string; permission: boolean; twoStep: boolean; onHold: boolean; computer: boolean | null; readyAt: string | null }
export interface SecurityStatus {
  available: boolean; stops: Stop[]; problems: Problem[]; unconfirmedPayouts: number; lowBalanceSince: string | null; checks: { ready: boolean; reasons: string[] } | null;
  you: { actorId: string; personId: string | null; keyIds: string[]; canReview: boolean }; setup: SetupPerson[];
}
export interface SecurityNotice {
  id: string; kind: string; at: string; severity: 'urgent' | 'important' | 'info'; actor: Person | null; detail: Record<string, string | number>; open: boolean;
  emailed: string[]; securityAddresses: number; sent: number; failed: number; waiting: number;
}
export interface SecurityLog { entries: SecurityNotice[]; next: string | null; complete: boolean; readAt: string | null }
export type LogFilter = 'all' | 'action' | 'failed';
export type ActionResult = 'recorded' | 'applied' | 'cause_still_open' | 'already_requested' | 'changed';
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export async function loadSecurityStatus(): Promise<SecurityStatus> {
  const data = await billingData<SecurityStatus>('/api/v1/admin/security/status');
  if (typeof data?.available !== 'boolean' || ![data.stops, data.problems, data.setup, data.you?.keyIds].every(Array.isArray) || typeof data.you.canReview !== 'boolean') throw new Error('Security status could not be loaded.');
  return data;
}
export async function loadSecurityLog(filter: LogFilter, before: string | null): Promise<SecurityLog> {
  const data = await billingData<SecurityLog>(`/api/v1/admin/security/notifications?${new URLSearchParams({ filter, ...(before ? { before } : {}) })}`);
  if (!Array.isArray(data?.entries) || data.entries.some(e => typeof e?.kind !== 'string' || !Number.isFinite(Date.parse(e.at)))) throw new Error('Notifications could not be loaded.');
  return data;
}
export const markSecurityRead = (upTo: string) => billingData('/api/v1/admin/security/notifications/read', post({ upTo })).catch(() => undefined);
export async function sendSecurityAction(proof: AdminActionProof): Promise<ActionResult> {
  const data = await billingData<{ state: string; reason?: string }>('/api/v1/admin/security/incidents/actions', post({ proof })), result = data?.state === 'refused' ? data.reason : data?.state;
  if (!['recorded', 'applied', 'cause_still_open', 'already_requested', 'changed'].includes(result ?? '')) throw new Error('The action could not be confirmed. Refresh to check.');
  return result as ActionResult;
}

const causes: Record<string, string> = {
  admin: 'An administrator stopped them.', protection_outage: 'The safety checks stopped running.', unmatched_outflow: 'Money left Paystack without an approved withdrawal.', authorization_bypass: 'A withdrawal skipped approval.',
};
export const causeText = (cause: string) => causes[cause] ?? 'A safety check found a problem.';
const usd = (cents: unknown) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(cents) / 100);
const areas: Record<string, string> = { ads: 'Ads', auth: 'Accounts', billing: 'Billing', auth_finance: 'Withdrawal approvals' };
/** Title and one sentence for each kind of entry. */
export function noticeCopy({ kind, detail, actor }: Pick<SecurityNotice, 'kind' | 'detail' | 'actor'>): [string, string] {
  const who = actor ? actor.you ? 'You' : actor.name : 'An administrator', area = areas[String(detail.scope)] ?? 'CrimFig', given = detail.access ?? detail.role ?? `${area} admin`;
  const copy: Record<string, [string, string]> = {
    protection_outage: ['Safety checks stopped', 'Withdrawals stopped until the checks are healthy again.'], unmatched_outflow: ['Money left Paystack without an approved withdrawal', 'Withdrawals stopped. Check the transfer in Paystack.'],
    authorization_bypass: ['A withdrawal skipped approval', 'Withdrawals stopped. Check the transfer in Paystack.'],
    payouts_approved: ['Withdrawals approved', `${who} approved ${detail.count} withdrawal${detail.count === 1 ? '' : 's'}, ${usd(detail.totalUsdCents)} in total.`],
    withdrawals_frozen: ['Withdrawals stopped', `${who} stopped withdrawals.`], withdrawals_unfrozen: ['Withdrawals allowed again', 'Two administrators allowed withdrawals again.'],
    withdrawals_resumed: ['Withdrawals are working again', 'The safety checks were healthy for 5 minutes, so the stop ended by itself.'], withdrawals_lift_requested: ['Approval needed to allow withdrawals', `${who} asked to allow withdrawals again.`],
    paystack_balance_low: ['Paystack balance is too low', 'An approved withdrawal is waiting. Add money to Paystack.'], payout_unconfirmed: ['A withdrawal result is not confirmed', 'Its money stays locked and nothing is sent again. Check the transfer in Paystack.'],
    device_registered: ['Approval computer registered', 'It can approve 48 hours after registration, if its owner has had Withdrawal approvals access for 48 hours.'], device_revoked: ['Approval computer removed', 'It can no longer approve withdrawals.'],
    withdrawal_checks_stopped: ['Withdrawal checks are not running', 'Withdrawals wait until the checks run again.'],
    rate_problem: ['Payments and withdrawals were paused', `${rateReason(String(detail.reason ?? ''))} New ones wait for a good rate, or one that two Platform Admins set.`],
    rate_approval_needed: ['A rate is waiting for your approval', `Market rate for $1: ₦${detail.rate}.${detail.previousRate ? ` Last rate: ₦${detail.previousRate}.` : ''}`],
    rate_set_by_hand: ['The rate was set by hand', `Market rate for $1: ₦${detail.rate}.${detail.previousRate ? ` Before: ₦${detail.previousRate}.` : ''}`],
    rate_check_failed: ['A rate check failed', `${rateReason(String(detail.reason ?? ''))} The last good rate stays in use until it is 5 days old.`],
    dispute_opened: ['A card payment was disputed', detail.held ? `Withdrawals for the account that paid ${detail.reference} are stopped.` : `Payment ${detail.reference} does not match a CrimFig account. Check it in Paystack.`],
    dispute_closed: ['A payment dispute was closed', `Payment ${detail.reference}. Result: ${detail.resolution}. Withdrawals stay stopped until an administrator allows them.`],
    card_return_needed: ['A card return is waiting for approval', `${detail.amountUsdCents ? `${usd(detail.amountUsdCents)}. ` : ''}Open Money to review.`],
    approval_needed: ['A withdrawal is waiting for approval', `${detail.amountUsdCents ? `${usd(detail.amountUsdCents)}. ` : ''}Open Money to review.`], approval_reminder: ['Withdrawals are still waiting for approval', 'Open Money to review.'],
    computer_waiting: ['An approval computer is waiting for you', 'Approve or refuse it on this page, under Approval computers.'], computer_refused: ['Your approval computer was refused', 'You can ask again from the computer you want to use.'],
    computer_expired: ['Your approval computer request expired', 'You can ask again from the computer you want to use.'], computer_failed: ['Your approval computer could not be registered', 'Ask again from that computer.'],
    admin_access_given: [detail.role ? 'Staff access given' : 'Admin access given', `An account received ${given} access.`], admin_access_removed: [detail.role ? 'Staff access removed' : 'Admin access removed', `An account lost ${given} access.`],
    admin_password_changed: ['An admin password changed', 'An administrator changed their password.'],
    admin_two_step_on: ['Two-step sign-in turned on', 'An administrator turned on two-step sign-in.'], admin_two_step_off: ['Two-step sign-in turned off', 'An administrator turned off two-step sign-in.'],
  };
  return copy[kind] ?? ['Security event', 'Details are in the email.'];
}
export function emailText({ emailed, securityAddresses, sent, failed, waiting }: SecurityNotice): string {
  const people = [...emailed, ...(securityAddresses ? [`${securityAddresses} security address${securityAddresses === 1 ? '' : 'es'}`] : [])].join(', ');
  const counts = [sent && `${sent} sent`, waiting && `${waiting} waiting`, failed && `${failed} failed`].filter(Boolean).join(', ');
  return counts ? `Email${sent + failed + waiting === 1 ? '' : 's'} to ${people || 'administrators'}: ${counts}` : 'No email was sent';
}
/** Where to act on an open entry. */
export const noticeLink = (kind: string) => /^(approval_|card_return_)/.test(kind) ? '/admin/review' : kind === 'rate_approval_needed' ? '/admin/security#rate' : kind.startsWith('computer_') ? '/admin/security#computers' : null;
