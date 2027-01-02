import { billingData } from './billing-api';
import { transactionLabel } from './billing-copy';
import { SUBSCRIPTIONS_ON } from './billing-tabs';
import { transactionRow } from './funding-api';
import { sessionFetch } from './session';

export const PAGE_SIZE = 20;
export type HistoryFilters = { type: string; from: string; to: string };
export type HistoryRow = ReturnType<typeof transactionRow> & { label: string; details: string | null; direction: 'in' | 'out' | 'none'; rate: number | null };

/** What each choice sends to the server. */
export const TYPE_CHOICES: [value: string, label: string][] = [
  ['', 'All types'], ['wallet_fund', 'Money added'], ['wallet_withdraw', 'Withdrawals'], ['ads_spend', 'Ad spend'], ['ads_earning', 'Ad earnings'],
  ['internal_debit,internal_credit', 'Budgets and credits'], ['rewards_credit', 'Points redeemed'], ['reversal', 'Card returns'],
  ...(SUBSCRIPTIONS_ON ? [['subscription_charge,subscription_renewal,one_time_payment', 'Subscriptions'] as [string, string]] : []),
];
export const PERIOD_CHOICES = [['all', 'All dates'], ['month', 'This month'], ['last-month', 'Last month'], ['3-months', 'Last 3 months'], ['12-months', 'Last 12 months'], ['custom', 'Choose dates']] as const;
export type Period = (typeof PERIOD_CHOICES)[number][0];

/** A day for the server, never shown. Months and days outside their range roll over. */
function day(year: number, month: number, date: number) {
  const value = new Date(Date.UTC(year, month, date));
  return value.toISOString().slice(0, 10);
}

/** The first and last day of a choice, both included. Days are Lagos days, as on the server. */
export function periodDates(period: Period, now = new Date()): { from: string; to: string } {
  const lagos = new Date(now.getTime() + 3_600_000), y = lagos.getUTCFullYear(), m = lagos.getUTCMonth(), d = lagos.getUTCDate();
  if (period === 'month') return { from: day(y, m, 1), to: day(y, m, d) };
  if (period === 'last-month') return { from: day(y, m - 1, 1), to: day(y, m, 0) };
  if (period === '3-months') return { from: day(y, m - 3, d + 1), to: day(y, m, d) };
  if (period === '12-months') return { from: day(y - 1, m, d + 1), to: day(y, m, d) };
  return { from: '', to: '' };
}

function query(filters: HistoryFilters, page?: { limit: number; offset: number }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...page })) if (value !== '') params.set(key, String(value));
  return params.toString();
}

export async function loadHistory(filters: HistoryFilters, offset: number): Promise<{ rows: HistoryRow[]; total: number }> {
  const data = await billingData(`/api/v1/transactions?${query(filters, { limit: PAGE_SIZE, offset })}`);
  if (!Array.isArray(data?.items) || !Number.isSafeInteger(data.total) || data.total < data.items.length) throw new Error('Transaction history is unavailable.');
  return { total: data.total, rows: data.items.map((row: any) => {
    const rate = Number(row?.exchangeRateNumeric), details = row?.parsedMetadata?.description;
    return { ...transactionRow(row), label: typeof row.label === 'string' && row.label ? row.label : transactionLabel(row.type),
      details: typeof details === 'string' && details ? details : null,
      direction: row.direction === 'in' || row.direction === 'out' ? row.direction : 'none', rate: rate > 0 && Number.isFinite(rate) ? rate : null };
  }) };
}

const REFUSED: Record<string, string> = {
  EXPORT_DATES: 'Choose dates first. One file holds up to 12 months.',
  EXPORT_TOO_LONG: 'This list is too long for one file. Choose fewer days or one type.',
};

export async function downloadHistory(filters: HistoryFilters): Promise<void> {
  if (!filters.from) throw new Error(REFUSED.EXPORT_DATES);
  const response = await sessionFetch(`/api/v1/transactions/export?${query(filters)}`).catch(() => null);
  if (!response?.ok || !response.headers.get('content-type')?.startsWith('text/csv')) {
    const code = (await response?.json().catch(() => null))?.code;
    throw new Error((typeof code === 'string' && Object.hasOwn(REFUSED, code) && REFUSED[code]) || 'The file could not be downloaded. Please try again.');
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `crimfig-transactions-${filters.from}${filters.to ? `-to-${filters.to}` : ''}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
