import { billingData } from './billing-api';
import { step } from './withdrawal-api';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-9a-f][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const amount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;
const states = ['waiting', 'sending', 'completed', 'failed', 'refused', 'cancelled'] as const;
export interface CardReturn { id: string; depositId: string; status: typeof states[number]; amountUsdCents: number; amountNgnKobo: number; feeNgnKobo: number; canCancel: boolean; createdAt: string }
export interface CardReturnQuote { depositId: string; amountUsdCents: number; returnKobo: number; feeKobo: number }
export interface CardReturnToReview extends CardReturn { ownerEmail: string; depositReference: string; own: boolean }

const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const said = (message: string) => message;
function row<T extends CardReturn>(data: T, id?: string): T {
  if (!uuid.test(data?.id) || (id && data.id !== id) || !uuid.test(data.depositId) || !states.includes(data.status) || !amount(data.amountUsdCents) || !amount(data.amountNgnKobo)
    || !Number.isSafeInteger(data.feeNgnKobo) || data.feeNgnKobo < 0 || !Number.isFinite(Date.parse(data.createdAt))) throw new Error('This card return could not be confirmed. Refresh to check.');
  return data;
}
export async function listCardReturns(): Promise<CardReturn[]> {
  const data = await billingData<CardReturn[]>('/api/v1/card-returns');
  if (!Array.isArray(data)) throw new Error('Your card returns could not be loaded.');
  return data.map(item => row(item));
}
export async function quoteCardReturn(depositId: string): Promise<CardReturnQuote> {
  if (!uuid.test(depositId)) throw new Error('Invalid deposit.');
  const data = await step<CardReturnQuote>(`/api/v1/card-returns/quotes/${depositId}`, undefined, { 409: said });
  if (data.depositId !== depositId || !amount(data.amountUsdCents) || !amount(data.returnKobo) || !Number.isSafeInteger(data.feeKobo) || data.feeKobo < 0) throw new Error('The amount could not be confirmed. Try again.');
  return data;
}
/** Safe to repeat with the same request ID. The amounts are the ones on screen, so a change is refused. */
export async function requestCardReturn(requestId: string, quote: CardReturnQuote): Promise<CardReturn> {
  return row(await step<CardReturn>('/api/v1/card-returns', post({ requestId, depositId: quote.depositId, amountUsdCents: quote.amountUsdCents, returnKobo: quote.returnKobo }), { 409: said }), requestId.toLowerCase());
}
export async function cancelCardReturn(id: string) {
  if (row(await step<CardReturn>(`/api/v1/card-returns/${id}/cancel`, post({}), { 409: 'This can no longer be cancelled. It may already be on its way to your card.' }), id).status !== 'cancelled') throw new Error('The cancellation could not be confirmed. Refresh to check.');
}

// Staff only from here.
export async function loadCardReturnsToReview(): Promise<CardReturnToReview[]> {
  const data = await billingData<CardReturnToReview[]>('/api/v1/admin/card-returns');
  if (!Array.isArray(data) || data.some(item => typeof item?.ownerEmail !== 'string' || typeof item.own !== 'boolean')) throw new Error('Card returns could not be loaded.');
  return data.map(item => row(item));
}
const staff = { 403: 'You need the Withdrawal approvals permission.', 409: said };
export async function decideCardReturn(id: string, decision: 'approve' | 'refuse', reason = ''): Promise<CardReturn> {
  return row(await step<CardReturn>(`/api/v1/admin/card-returns/${id}/${decision}`, post(decision === 'refuse' ? { reason: reason.trim() } : {}), staff), id);
}
