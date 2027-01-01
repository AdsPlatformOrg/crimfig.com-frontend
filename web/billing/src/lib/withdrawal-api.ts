import { billingData } from './billing-api';
import { sessionFetch } from './session';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export interface WithdrawalQuote {
  quoteId: string; requestId: string; reference: string; bankAccountId: string;
  amountUsdCents: number; grossKobo: number; netKobo: number;
  transferFeeKobo: number; stampDutyKobo: number; totalFeeKobo: number;
  rate: number; expiresAt: string;
  /** Which money pays this out, and the naira for $1 of each part. An older Billing API does not send it. */
  split?: { depositId: string | null; amountUsdCents: number; rate: string }[];
}
export interface WithdrawalStatus { reference: string; status: string; confirmation?: string; refund?: { grossUsdCents: number; refundUsdCents: number; retainedUsdCents: number; retainedKobo: number } }

export interface FinancialProof {
  version: 2;
  keyId: string;
  purpose: 'owner_authorization' | 'independent_review';
  method: 'email' | 'totp' | 'device';
  audience: 'financial-executor';
  environment: 'test' | 'live';
  digest: string;
  actorId: string;
  personId: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
  signature: string;
}

/** A refusal with wording we wrote for this step. Anything else stays a general message. */
export class WithdrawalProblem extends Error { constructor(message: string, readonly status: number) { super(message); } }
export async function step<T>(path: string, init: RequestInit | undefined, problems: Record<number, string | ((message: string) => string)>): Promise<T> {
  const res = await sessionFetch(path, init), body: any = await res.json().catch(() => null);
  if (!res.ok) {
    const problem = problems[res.status], said = typeof body?.message === 'string' && body.message.length <= 200 ? body.message : '';
    throw new WithdrawalProblem((typeof problem === 'function' ? problem(said) : problem) || 'This could not be confirmed. Refresh the page and try again.', res.status);
  }
  if (body?.status !== 'success' || !body.data) throw new Error('Invalid billing response.');
  return body.data;
}
const said = (message: string) => message;
const cents = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

export const availabilityReasons = ['not_open', 'temporarily_unavailable', 'account_not_active', 'email_not_verified', 'bank_account_needed', 'waiting_period', 'below_minimum', 'contact_support'] as const;
export interface WithdrawalAvailability {
  available: boolean; reason: typeof availabilityReasons[number] | null; availableUsdCents: number | null; readyAt: string | null; minimumUsdCents: number; maximumUsdCents: number;
  /** Deposits still in their 7-day wait. */
  waiting: { amountUsdCents: number; readyAt: string }[];
  /** Unspent money from cards outside Nigeria. It only goes back to the same card. */
  cardDeposits: { depositId: string; amountUsdCents: number; canReturn: boolean }[];
}
export async function withdrawalAvailability(): Promise<WithdrawalAvailability> {
  const data = await billingData<WithdrawalAvailability>('/api/v1/withdrawals/availability');
  if (!data || typeof data.available !== 'boolean' || data.available !== (data.reason === null) || (data.reason !== null && !availabilityReasons.includes(data.reason))
    || !(cents(data.availableUsdCents) || (data.availableUsdCents === null && !data.available)) || !cents(data.minimumUsdCents) || !cents(data.maximumUsdCents)
    || (data.reason === 'waiting_period' && !Number.isFinite(Date.parse(data.readyAt ?? '')))) throw new Error('Withdrawal availability could not be confirmed.');
  // An older Billing API does not send these two lists.
  const waiting = data.waiting ?? [], cardDeposits = data.cardDeposits ?? [];
  if (!Array.isArray(waiting) || waiting.some(item => !cents(item?.amountUsdCents) || !Number.isFinite(Date.parse(item.readyAt)))
    || !Array.isArray(cardDeposits) || cardDeposits.some(item => !uuid.test(item?.depositId) || !cents(item.amountUsdCents) || typeof item.canReturn !== 'boolean')) throw new Error('Withdrawal availability could not be confirmed.');
  return { ...data, waiting, cardDeposits };
}
const states = ['pending', 'processing', 'completed', 'failed', 'reversed', 'cancelled'];
export interface WithdrawalRow {
  reference: string; status: string; amountUsdCents: number; amountNgnKobo: number; amountIsEstimate: boolean; canCancel: boolean; refused: boolean; confirmAgain: boolean; createdAt: string;
  bankAccount: { id: string; bankName: string; accountNumber: string } | null;
}
export async function listWithdrawals(): Promise<WithdrawalRow[]> {
  const data = await billingData<WithdrawalRow[]>('/api/v1/withdrawals');
  if (!Array.isArray(data) || data.some(row => !states.includes(row?.status) || !cents(row.amountUsdCents) || !cents(row.amountNgnKobo))) throw new Error('Your withdrawals could not be loaded.');
  return data;
}
export function withdrawalRequest(search: string): string | null {
  const values = new URLSearchParams(search).getAll('withdrawal_request');
  if (!values.length) return null;
  if (values.length !== 1 || !uuid.test(values[0])) throw new Error('Invalid withdrawal recovery link.');
  return values[0];
}
export function validateWithdrawalQuote(data: WithdrawalQuote, input: { requestId: string; bankAccountId: string; amountUsd: number }) {
  const money = [data?.amountUsdCents, data?.grossKobo, data?.netKobo, data?.transferFeeKobo, data?.stampDutyKobo, data?.totalFeeKobo];
  if (!data || !uuid.test(data.quoteId) || data.requestId !== input.requestId || data.bankAccountId !== input.bankAccountId ||
      !/^wd_[a-f0-9]{40}$/.test(data.reference) || money.some(n => !Number.isSafeInteger(n) || n < 0 || n > 2147483647) ||
      data.amountUsdCents !== Math.round(input.amountUsd * 100) || data.netKobo <= 0 ||
      data.grossKobo !== data.netKobo + data.totalFeeKobo || data.totalFeeKobo !== data.transferFeeKobo + data.stampDutyKobo ||
      !Number.isFinite(data.rate) || data.rate <= 0 || !Number.isFinite(Date.parse(data.expiresAt)) || Date.parse(data.expiresAt) <= Date.now() ||
      (data.split !== undefined && (!Array.isArray(data.split) || data.split.some(part => !cents(part?.amountUsdCents) || !(Number(part.rate) > 0)) || data.split.reduce((sum, part) => sum + part.amountUsdCents, 0) !== data.amountUsdCents))) {
    throw new Error('A current, matching payout quote could not be confirmed.');
  }
  return data;
}
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
/** One line for each different rate in a withdrawal, highest first. */
export function payoutRates(quote: WithdrawalQuote): { rate: number; amountUsdCents: number }[] {
  const sums = new Map<number, number>();
  for (const part of quote.split?.length ? quote.split : [{ rate: String(quote.rate), amountUsdCents: quote.amountUsdCents }]) sums.set(Number(part.rate), (sums.get(Number(part.rate)) ?? 0) + part.amountUsdCents);
  return [...sums].map(([rate, amountUsdCents]) => ({ rate, amountUsdCents })).sort((a, b) => b.rate - a.rate);
}
export async function quoteWithdrawal(input: { requestId: string; bankAccountId: string; amountUsd: number }) {
  return validateWithdrawalQuote(await step('/api/v1/withdrawals/quote', post(input), { 400: said, 409: 'This withdrawal cannot be prepared. Check your bank account, or try a slightly different amount.' }), input);
}
function status(data: WithdrawalStatus, reference?: string) {
  if (!data || !/^wd_[a-f0-9]{40}$/.test(data.reference) || (reference && data.reference !== reference) ||
      !states.includes(data.status)) throw new Error('Withdrawal status could not be confirmed.');
  if (data.refund && (!['failed', 'reversed'].includes(data.status) ||
      ![data.refund.grossUsdCents, data.refund.refundUsdCents, data.refund.retainedUsdCents, data.refund.retainedKobo].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 2147483647) ||
      data.refund.refundUsdCents + data.refund.retainedUsdCents !== data.refund.grossUsdCents)) throw new Error('Refund breakdown could not be confirmed.');
  return data;
}
export async function prepareWithdrawalAuthorization(quote: WithdrawalQuote): Promise<{ reference: string; digest: string; state: string }> {
  validateWithdrawalQuote(quote, { requestId: quote.requestId, bankAccountId: quote.bankAccountId, amountUsd: quote.amountUsdCents / 100 });
  const data = await step<any>('/api/v1/withdrawals/authorizations', post({
    requestId: quote.requestId, quoteId: quote.quoteId, bankAccountId: quote.bankAccountId, amountUsd: quote.amountUsdCents / 100,
  }), { 503: 'This withdrawal cannot start right now. New bank accounts can be used after 24 hours.' });
  if (!data || typeof data.reference !== 'string' || !/^wd_[a-f0-9]{40}$/.test(data.reference) || typeof data.digest !== 'string') {
    throw new Error('Withdrawal authorization could not be prepared.');
  }
  return data;
}

const codePath = '/api/v1/financial-authorizations/';
const wrongCode = 'That code is wrong or has expired. Check it and try again.';
export interface EmailedCode { challengeId: string; sentTo: string; resendAt: number }
/** Emails a code for this one withdrawal. Asking again cancels the earlier code. */
export async function emailWithdrawalCode(reference: string): Promise<EmailedCode> {
  if (!/^wd_[a-f0-9]{40}$/.test(reference)) throw new Error('Invalid withdrawal reference.');
  const data = await step<EmailedCode>(`${codePath}withdrawals/${reference}/challenges`, post({}), { 429: said, 503: 'We could not send your code. Wait a minute, then try again.' });
  if (!uuid.test(data.challengeId) || typeof data.sentTo !== 'string' || !data.sentTo || !Number.isSafeInteger(data.resendAt)) throw new Error('Your code could not be confirmed. Ask for a new one.');
  return data;
}
function financialProof(data: FinancialProof, purpose: FinancialProof['purpose']): FinancialProof {
  if (!data || data.version !== 2 || data.purpose !== purpose || data.method !== (purpose === 'owner_authorization' ? 'email' : 'totp') || data.audience !== 'financial-executor' || !['test', 'live'].includes(data.environment)
    || !/^[a-f0-9]{64}$/.test(data.digest) || ![data.keyId, data.actorId, data.personId, data.nonce, data.signature].every(v => typeof v === 'string' && v.length > 0)
    || !Number.isSafeInteger(data.issuedAt) || !Number.isSafeInteger(data.expiresAt)) throw new Error('Your confirmation could not be read. Start again.');
  return data;
}
/** Confirms one code. If only the reply was lost, the same confirmation is read back; a code is never used twice. */
export async function confirmFinancialCode(challengeId: string, code: string, purpose: FinancialProof['purpose']): Promise<FinancialProof> {
  if (!uuid.test(challengeId)) throw new Error('Invalid confirmation.');
  if (!/^\d{6}$/.test(code)) throw new Error('Enter the 6-digit code.');
  const path = `${codePath}challenges/${challengeId}`;
  try { return financialProof(await step<FinancialProof>(`${path}/confirm`, post({ code }), { 403: wrongCode, 429: said }), purpose); }
  catch (problem) {
    if (problem instanceof WithdrawalProblem && [403, 429].includes(problem.status)) throw problem;
    const saved = await billingData<{ challengeId: string; state: string; proof: FinancialProof }>(path).catch(() => null);
    if (saved?.challengeId !== challengeId || saved.state !== 'confirmed') throw problem;
    return financialProof(saved.proof, purpose);
  }
}

/** Sets the money aside and waits for an administrator. Safe to repeat with the same quote. */
export async function requestWithdrawal(quote: WithdrawalQuote, ownerProof: FinancialProof) {
  validateWithdrawalQuote(quote, { requestId: quote.requestId, bankAccountId: quote.bankAccountId, amountUsd: quote.amountUsdCents / 100 });
  return status(await billingData('/api/v1/withdrawals', post({ requestId: quote.requestId, quoteId: quote.quoteId, bankAccountId: quote.bankAccountId,
    amountUsd: quote.amountUsdCents / 100, ownerProof })), quote.reference);
}
export async function recoverWithdrawal(requestId: string) {
  if (!uuid.test(requestId)) throw new Error('Invalid withdrawal request.');
  return status(await step<WithdrawalStatus>(`/api/v1/withdrawals/requests/${requestId}`, undefined, { 404: 'This request was not made and no money was set aside. You can start again.' }));
}
export async function cancelUndispatchedWithdrawal(reference: string) {
  if (!/^wd_[a-f0-9]{40}$/.test(reference)) throw new Error('Invalid withdrawal reference.');
  const data = await step<any>(`/api/v1/withdrawals/${reference}/cancel`, post({}), { 409: 'This can no longer be cancelled. It may already be on its way to your bank.' });
  if (!data || data.status !== 'cancelled' || data.reference !== reference || typeof data.withdrawalId !== 'string') throw new Error('Cancellation could not be confirmed. Check withdrawal status.');
  return { reference, status: 'cancelled', confirmation: 'confirmed' };
}
