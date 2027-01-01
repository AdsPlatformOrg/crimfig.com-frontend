export type BillingTab = 'overview' | 'cards' | 'subscriptions' | 'bank_accounts' | 'transactions' | 'rewards' | 'support';

/** CrimFig Ads has no subscriptions, so nobody is offered one (JED, 2026-12-30). Kept for other CrimFig apps: set to true to show the plans again. */
export const SUBSCRIPTIONS_ON: boolean = false;

/** Someone who already has a subscription, or is finishing a payment for one, can still open the page. */
export function showSubscriptions(count: number, search: string, on = SUBSCRIPTIONS_ON): boolean {
  const query = new URLSearchParams(search);
  return on || count > 0 || query.has('subscription_request') || query.has('renewal_request');
}

/** The address of each Billing page. */
export const TAB_PATHS: Record<BillingTab, string> = {
  overview: '/dashboard',
  cards: '/cards',
  subscriptions: '/subscriptions',
  bank_accounts: '/payouts',
  transactions: '/transactions',
  rewards: '/rewards',
  support: '/support',
};

/** The page an address shows. The old `/rewards/leaderboard` address goes to `/rewards` (next.config.ts). */
export function tabForPath(path: string): BillingTab {
  const found = (Object.keys(TAB_PATHS) as BillingTab[]).find(tab => path === TAB_PATHS[tab] || path.startsWith(`${TAB_PATHS[tab]}/`));
  return found ?? 'overview';
}
