import { sessionFetch } from '@/lib/session';

/** Calls the local partner link routes and keeps the server's own message when it refuses. */
export async function partnerLinks<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await sessionFetch(`/api/v1/partner-links/${path}`, {
      method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error('The server could not be reached. Try again.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== 'success') throw new Error(result?.message ?? 'Something went wrong. Try again.');
  return result.data as T;
}

export const idTypes = { nin: 'NIN', passport: 'International passport', drivers_licence: "Driver's licence", voters_card: "Voter's card" } as const;
export type IdType = keyof typeof idTypes;
/** What a tracking state is called, and its badge colour. */
export const trackingStates = {
  working: { name: 'Tracking works', badge: 'success' }, not_set_up: { name: 'Tracking not set up', badge: 'outline' },
  check: { name: 'Check tracking', badge: 'warning' }, problem: { name: 'Tracking problem', badge: 'destructive' },
} as const;
export type TrackingStatus = keyof typeof trackingStates;
export interface Tracking { status: TrackingStatus; message: string }

export const dollars = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.';

/** Whole cents from what someone typed, or null. Never uses decimals for money. */
export function centsFrom(text: string): number | null {
  const match = /^(\d{1,4})(?:\.(\d{1,2}))?$/.exec(text.trim());
  const cents = match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : 0;
  return cents > 0 ? cents : null;
}
