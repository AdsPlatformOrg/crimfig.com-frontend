import { billingData } from './billing-api';
import { step } from './withdrawal-api';

export interface HeldEarning {
  itemId: string; escrowId: string; promoterId: string; promoter: string; promoterEmail: string; campaign: string; earnedUsdCents: number; billedUsdCents: number;
  holdExpiresAt: string; reason: string; yours: boolean; rejection: { draftId: string; reason: string; preparedByYou: boolean } | null;
}
const reasons: Record<string, string> = {
  being_rejected: 'Someone asked to reject it.', promoter_suspended: 'The publisher is suspended or not active.', account_not_active: 'The publisher’s account is not active.', website_suspended: 'A website it came from is suspended.',
  clicks_held: 'Some clicks are held for traffic review.', invalid_clicks: 'Some of the activity was found invalid.',
};
export const heldReason = (reason: string) => reasons[reason] ?? 'Its records do not match.';
export async function loadHeldEarnings(): Promise<{ items: HeldEarning[]; more: boolean }> {
  const data = await billingData<{ items: HeldEarning[]; more: boolean }>('/api/v1/ad-settlements/items');
  if (!Array.isArray(data?.items) || data.items.some(i => typeof i?.itemId !== 'string' || !Number.isSafeInteger(i.earnedUsdCents))) throw new Error('Held earnings could not be loaded.');
  return data;
}
const said = (message: string) => message, problems = { 400: said, 403: said, 409: said };
export const decideHeldEarning = (item: HeldEarning, action: '' | '/approve' | '/dismiss', body: { evidenceId?: string; draftId?: string }) =>
  step(`/api/v1/ad-settlements/escrows/${item.escrowId}/promoters/${item.promoterId}/rejection${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, problems);
