import { billingData } from './billing-api';

export interface SavedCard { id: string; provider: 'paystack' | 'stripe'; cardBrand: string; last4: string; expMonth: string; expYear: string; isDefault: boolean }
const names: Record<string, string> = { visa: 'Visa', mastercard: 'Mastercard', verve: 'Verve', amex: 'American Express', 'american express': 'American Express' };
export const cardName = (card: SavedCard) => `${names[card.cardBrand.trim().toLowerCase()] ?? 'Card'} ending ${card.last4}`;
export const cardExpiry = (card: SavedCard) => `${card.expMonth.padStart(2, '0')}/${card.expYear}`;
/** The same rule Billing uses: a card works until the end of its expiry month. */
export const cardExpired = (card: SavedCard, now = Date.now()) => Date.UTC(Number(card.expYear), Number(card.expMonth), 1, 12) <= now;

export async function loadSavedCards(): Promise<SavedCard[]> {
  const rows = await billingData('/api/v1/cards');
  if (!Array.isArray(rows)) throw new Error('Your saved cards could not be loaded.');
  return rows.map((row: any) => {
    if (typeof row?.id !== 'string' || !row.id || !/^\d{4}$/.test(row.last4) || !/^(0?[1-9]|1[0-2])$/.test(row.expMonth) || !/^\d{4}$/.test(row.expYear)) throw new Error('Your saved cards could not be loaded.');
    return { id: row.id, provider: row.provider, cardBrand: typeof row.brand === 'string' ? row.brand : '', last4: row.last4, expMonth: row.expMonth, expYear: row.expYear, isDefault: row.isDefault === true };
  });
}
export async function removeSavedCard(id: string): Promise<void> {
  try { await billingData(`/api/v1/cards/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
  catch { throw new Error('We could not confirm that this card was removed. Try again.'); }
}
