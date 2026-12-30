export type BillingTab = 'overview' | 'cards' | 'subscriptions' | 'bank_accounts' | 'transactions' | 'rewards' | 'support';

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

/** The page an address shows. `/rewards/leaderboard` is an old address that still works. */
export function tabForPath(path: string): BillingTab {
  const found = (Object.keys(TAB_PATHS) as BillingTab[]).find(tab => path === TAB_PATHS[tab] || path.startsWith(`${TAB_PATHS[tab]}/`));
  return found ?? 'overview';
}
