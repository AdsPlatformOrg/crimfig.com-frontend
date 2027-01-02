import { billingData, checkoutUrl } from './billing-api';
import { sessionFetch } from './session';

export function validFundingReference(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9._=-]{1,200}$/.test(value);
}
export function fundingReturn(search: string): { kind: 'none' | 'invalid'; reference?: never } | { kind: 'valid'; reference: string } {
  const query = new URLSearchParams(search);
  const references = [...query.getAll('reference'), ...query.getAll('trxref')];
  if (!references.length) return { kind: 'none' };
  if (!references.every(validFundingReference) || new Set(references).size !== 1) return { kind: 'invalid' };
  return { kind: 'valid', reference: references[0] };
}
const DECLINED = 'Your bank did not accept this payment. Nothing was added to your wallet.';
const shortText = (value: unknown, fallback: string) => typeof value === 'string' && value && value.length <= 200 ? value : fallback;
export async function verifyFundingReference(reference: string): Promise<{ status: 'pending' | 'confirmed' | 'declined'; reference: string; message?: string }> {
  if (!validFundingReference(reference)) throw new Error('The payment reference is invalid.');
  const data = await billingData(`/api/v1/wallet/verify/${encodeURIComponent(reference)}`);
  if (data?.status === 'pending' && data.reference === reference && typeof data.transactionId === 'string' && data.transactionId) {
    return { status: 'pending', reference };
  }
  if (data?.status === 'failed' && data.reference === reference && typeof data.transactionId === 'string' && data.transactionId) return { status: 'declined', reference, message: shortText(data.message, DECLINED) };
  const tx = data?.transaction;
  if (['completed', 'already_completed'].includes(data?.status) && tx?.status === 'completed' &&
      tx.type === 'wallet_fund' && tx.provider === 'paystack' && tx.reference === reference &&
      typeof tx.id === 'string' && tx.id && Number.isSafeInteger(tx.amountUsdCents) && tx.amountUsdCents > 0) {
    return { status: 'confirmed', reference };
  }
  throw new Error('Payment confirmation is unavailable. This payment may still complete.');
}
export function validFundingRequestId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function fundingRequest(search: string): { kind: 'none' | 'invalid'; requestId?: never } | { kind: 'valid'; requestId: string } {
  const values = new URLSearchParams(search).getAll('funding_request');
  if (!values.length) return { kind: 'none' };
  if (!values.every(validFundingRequestId) || new Set(values.map(value => value.toLowerCase())).size !== 1) return { kind: 'invalid' };
  return { kind: 'valid', requestId: values[0].toLowerCase() };
}
/** Billing refuses more than this. */
export const MAX_DEPOSIT_USD = 1000;
/** Changes together with the words about card returns in the deposit window. Billing saves it with the payment. */
export const CARD_RETURN_TERMS = '2026-12-31';
/** The exact price Billing saved for one checkout. An older Billing API does not send it. */
export type FundingPrice = { amountNgn: number; rate: number; endsAt: string };
type FundingAttempt = { kind: 'checkout' | 'pending' | 'expired' | 'completed' | 'declined'; requestId: string; reference: string; amountUsd: number; url?: string; price?: FundingPrice; bankCheck?: boolean; message?: string };
function fundingPrice(data: any): { price?: FundingPrice } {
  if (data.quoteExpiresAt === undefined) return {};
  if (![data.amountNgn, data.rate].every(value => Number.isFinite(value) && value > 0) || !Number.isFinite(Date.parse(data.quoteExpiresAt))) throw new Error('Funding request recovery could not be validated.');
  return { price: { amountNgn: data.amountNgn, rate: data.rate, endsAt: data.quoteExpiresAt } };
}
function fundingAttempt(data: any, requestId: string): FundingAttempt {
  if (data?.requestId !== requestId.toLowerCase() || !validFundingReference(data.reference) ||
      !['pending', 'completed', ...(data.savedCard === true ? ['failed'] : [])].includes(data.status) || typeof data.transactionId !== 'string' || !data.transactionId ||
      !Number.isFinite(data.amountUsd) || data.amountUsd < 1 || data.amountUsd * 100 > 2147483647 || Math.abs(data.amountUsd * 100 - Math.round(data.amountUsd * 100)) > 0.000001 ||
      typeof data.checkoutReady !== 'boolean' || (data.status !== 'pending' && data.checkoutReady)) throw new Error('Funding request recovery could not be validated.');
  const shared = { requestId, reference: data.reference, amountUsd: data.amountUsd, ...fundingPrice(data) };
  if (data.status === 'failed') return { kind: 'declined', ...shared, message: shortText(data.message, DECLINED) };
  // For a saved card, this page is the bank's own extra check.
  if (data.checkoutReady) return { kind: 'checkout', ...shared, url: checkoutUrl(data.authorizationUrl), ...(data.bankCheck === true ? { bankCheck: true } : {}) };
  return { kind: data.status === 'completed' ? 'completed' : data.expired === true ? 'expired' : 'pending', ...shared };
}
export async function recoverFundingRequest(requestId: string): Promise<FundingAttempt | { kind: 'missing'; requestId: string }> {
  if (!validFundingRequestId(requestId)) throw new Error('Invalid funding request ID.');
  const response = await sessionFetch(`/api/v1/wallet/funding-requests/${encodeURIComponent(requestId)}`);
  if (response.status === 404) return { kind: 'missing', requestId };
  if (!response.ok) throw new Error('Payment lookup is unavailable. The existing payment may still complete; lookup is optional for a separate deposit.');
  const body = await response.json();
  if (body?.status !== 'success') throw new Error('Funding request recovery could not be validated.');
  return fundingAttempt(body.data, requestId);
}
const fundingSetupMessages:Record<string,string>={PROVIDER_GATEWAY_NOT_CONFIGURED:'Checkout is not configured yet. Please contact support.',PROVIDER_WORKLOAD_NOT_CONFIGURED:'Checkout connection setup is incomplete. Please contact support.',PROVIDER_RECEIPT_KEYS_NOT_CONFIGURED:'Checkout verification setup is incomplete. Please contact support.',FUNDING_GATEWAY_NOT_READY:'Checkout setup is unavailable. Please contact support.',FUNDING_QUOTE_UNAVAILABLE:'We could not get the CrimFig rate, so this payment did not start. Try again shortly.',FUNDING_RETURN_URL_NOT_CONFIGURED:'The payment return page is not configured for this environment. Please contact support.'};
export class FundingStartError extends Error {
  constructor(message: string, readonly uncertain: boolean, readonly reference?: string) { super(message); }
}
const cardRefusals: Record<string, string> = { SAVED_CARD_UNAVAILABLE: 'This saved card cannot be used. Choose another card. Nothing was charged.', SAVED_CARD_EXPIRED: 'This saved card has expired. Choose another card. Nothing was charged.', SAVED_CARD_BUSY: 'We are still checking your last payment with this card. Check it in Transactions, use another card, or try again in 30 minutes.' };
/** With `savedCardId`, Billing charges that card once for this request ID. Without it, the customer pays on the Paystack page. */
export async function startFunding(amountUsd: number, saveCard: boolean, requestId: string, savedCardId?: string) {
  if (!validFundingRequestId(requestId)) throw new FundingStartError('A valid funding request ID is required.', false);
  const cents = Math.round(amountUsd * 100);
  if (!Number.isFinite(amountUsd) || cents < 100 || cents > 2147483647 || Math.abs(amountUsd * 100 - cents) > 0.000001) {
    throw new FundingStartError('Enter at least $1.00 using whole cents.', false);
  }
  let res: Response;
  try {
    res = await sessionFetch('/api/v1/wallet/fund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ amountUsd, saveCard, requestId, cardReturnTerms: CARD_RETURN_TERMS, ...(savedCardId ? { savedCardId } : {}) }) });
  } catch { throw new FundingStartError('Payment initialization could not be confirmed. Retry this same request or check its status; it may still complete.', true); }
  let json: any;
  try { json = await res.json(); } catch { throw new FundingStartError('Payment initialization could not be confirmed. Review pending transactions.', true); }
  if (!res.ok) {
    if (res.status === 403 && json?.code === 'EMAIL_NOT_CONFIRMED') throw new FundingStartError('Confirm your email before you add money. Nothing was charged.', false);
    if (res.status === 400 && json?.code === 'FUNDING_LIMIT') throw new FundingStartError(typeof json.message === 'string' && json.message.length <= 200 ? json.message : 'This is more than you can add right now. Nothing was charged.', false);
    if (json?.fundingOutcome === 'not_started' && typeof json.code === 'string' && Object.hasOwn(cardRefusals, json.code)) throw new FundingStartError(cardRefusals[json.code], false);
    if(res.status===503&&typeof json?.code==='string'&&Object.hasOwn(fundingSetupMessages,json.code))throw new FundingStartError(fundingSetupMessages[json.code],json?.fundingOutcome!=='not_started');
    throw new FundingStartError('Payment initialization could not be confirmed. Check the payment status before trying again.',
      ![400, 401, 403].includes(res.status), validFundingReference(json?.reference) ? json.reference : undefined);
  }
  try {
    if (json?.status !== 'success') throw new Error('Invalid acknowledgement');
    const attempt = fundingAttempt(json.data, requestId);
    if (attempt.amountUsd !== cents / 100) throw new Error('Funding amount mismatch');
    return attempt;
  } catch { throw new FundingStartError('Checkout could not be confirmed. Retry the same request or check the existing payment.', true,
    validFundingReference(json?.data?.reference) ? json.data.reference : undefined); }
}

/** Checks one ledger row from the server before any screen shows it. */
export function transactionRow(row: any) {
  if (typeof row?.id !== 'string' || !row.id || typeof row.type !== 'string' || typeof row.status !== 'string' ||
      !Number.isSafeInteger(row.amountUsdCents) || row.amountUsdCents < 0 ||
      (row.amountNgnKobo !== null && (!Number.isSafeInteger(row.amountNgnKobo) || row.amountNgnKobo < 0)) ||
      !Number.isFinite(new Date(row.createdAt).getTime()) || typeof row.description !== 'string' ||
      (row.reference !== null && typeof row.reference !== 'string')) throw new Error('Transaction history returned an invalid entry.');
  return { id: row.id, type: row.type, status: row.status, description: row.description,
    fundingRequestId:row.type==='wallet_fund'&&row.provider==='paystack'&&validFundingRequestId(row.parsedMetadata?.fundingRequestId)?row.parsedMetadata.fundingRequestId.toLowerCase():null,
    reference: row.reference, amountUsd: row.amountUsdCents / 100,
    amountNgn: row.amountNgnKobo === null ? null : row.amountNgnKobo / 100,
    createdAt: row.createdAt };
}

export async function loadTransactions() {
  const data = await billingData('/api/v1/transactions');
  if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.total) || data.total < data.items.length) throw new Error('Transaction history is unavailable.');
  return data.items.map(transactionRow);
}
