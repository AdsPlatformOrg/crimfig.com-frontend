import { PLACES } from './places';

/** A page that Find a page can open. */
export interface FindPage {
  label: string;
  href: string;
  /** Other words people may type for it. */
  words?: string;
}

export interface FindGroup {
  /** The place these pages belong to. */
  id: string;
  label: string;
  pages: FindPage[];
}

/** Pages anyone signed in may open, in every app. Pass '' for the app you are in. Each page still checks access itself. */
export function customerPages({ ads, billing, account }: Record<'ads' | 'billing' | 'account', string>): FindGroup[] {
  const group = (id: keyof typeof PLACES, origin: string, pages: [label: string, path: string, words?: string][]): FindGroup =>
    ({ id, label: PLACES[id].label, pages: pages.map(([label, path, words]) => ({ label, href: origin + path, words })) });
  return [
    group('advertiser', ads, [
      ['Home', '/dashboard', 'dashboard overview'],
      ['Campaigns', '/campaigns', 'ads adverts'],
      ['New campaign', '/campaigns/new', 'create ad advert start'],
      ['Reports', '/reports', 'results clicks views statistics'],
      ['Wallet', '/billing', 'money balance budget add funds'],
      ['Rewards', '/advertiser/rewards', 'points cfig'],
      ['Notifications', '/notifications', 'alerts messages'],
      ['Settings', '/settings', 'preferences'],
      ['Help & Support', '/support', 'contact message ticket faq questions answers'],
      ['How to Use', '/how-to-use', 'guide help steps pictures'],
    ]),
    group('promoter', ads, [
      ['Home', '/publisher', 'dashboard overview earnings'],
      ['Account status', '/publisher/quality', 'quality warnings'],
      ['Websites', '/publisher/websites', 'property domain ad slots'],
      ['Ad slots', '/publisher/slots', 'code spaces'],
      ['Reports', '/reports?workspace=promoter', 'results earnings clicks views statistics'],
      ['AdStation', '/publisher/adstation', 'direct deals'],
      ['Rewards', '/publisher/rewards', 'points cfig'],
    ]),
    group('billing', billing, [
      ['Wallet', '/dashboard', 'money balance add funds deposit pay'],
      ['Transactions', '/transactions', 'history receipts payments'],
      ['Payouts', '/payouts', 'withdraw withdrawal bank account'],
      ['Rewards', '/rewards', 'points cfig leaderboard'],
      ['Saved cards', '/cards', 'payment methods'],
      ['Help & Support', '/support', 'contact message ticket faq questions answers'],
    ]),
    group('account', account, [
      ['Profile', '/profile', 'avatar picture name time zone'],
      ['Password and 2FA', '/security', 'security two factor authenticator sign in'],
      ['Security overview', '/dashboard', 'activity'],
      ['Devices', '/sessions', 'sessions sign out phone computer'],
      ['Connected apps', '/apps', 'access permissions'],
      ['Help & Support', '/support', 'contact message ticket faq questions answers'],
    ]),
  ];
}

/** Every admin page, by its id in the server's list. */
const ADMIN: [id: string, app: 'ads' | 'billing' | 'account', label: string, path: string, words?: string][] = [
  ['admin_overview', 'ads', 'Admin home', '/admin/overview', 'staff overview'],
  ['moderation', 'ads', 'Campaign reviews', '/admin/moderation', 'moderation approve ads'],
  ['admin_website_approvals', 'ads', 'Website reviews', '/admin/websites/review', 'approve'],
  ['admin_support', 'ads', 'Support requests', '/admin/support', 'tickets messages'],
  ['admin_websites', 'ads', 'Websites', '/admin/websites', 'publishers'],
  ['admin_slots', 'ads', 'Ad slots', '/admin/ad-slots'],
  ['admin_adstation', 'ads', 'AdStation deals', '/admin/adstation', 'direct'],
  ['house_ads', 'ads', 'House ads', '/admin/house-ads'],
  ['house_performance', 'ads', 'House ad performance', '/admin/house-ads/performance'],
  ['click_audit', 'ads', 'Click audit', '/admin/click-audit', 'ad checks'],
  ['admin_traffic_quality', 'ads', 'Traffic quality', '/admin/traffic-quality', 'ad checks holds'],
  ['admin_auction_logs', 'ads', 'Auction logs', '/admin/auction-logs', 'ad checks'],
  ['admin_campaign_readiness', 'ads', 'Campaign checks', '/admin/campaigns/readiness', 'ad checks'],
  ['admin_reports', 'ads', 'Admin reports', '/admin/reports', 'contacts finance'],
  ['ad_feedback', 'ads', 'Ad feedback', '/admin/ad-feedback', 'reports'],
  ['admin_rewards_controls', 'ads', 'Program switches', '/admin/rewards/controls', 'rewards'],
  ['admin_cfig', 'ads', 'House ad rewards', '/admin/rewards/cfig'],
  ['cfig_policies', 'ads', 'Reward policies', '/admin/rewards/cfig/policies'],
  ['cfig_reserve', 'ads', 'Funding status', '/admin/rewards/cfig/reserve', 'rewards'],
  ['platform_access', 'ads', 'Platform access', '/admin/access', 'admins roles'],
  ['admin_env_keys', 'ads', 'Admins on env keys', '/admin/env-keys', 'access'],
  ['billing_admin', 'billing', 'Billing admin', '/admin', 'withdrawals money review'],
  ['security', 'billing', 'Security', '/admin/security', 'alerts device computer phone'],
  ['deletions', 'account', 'Account deletions', '/admin/deletions', 'delete'],
  ['admin_tests', 'ads', 'API tests', '/admin/tests', 'system'],
  ['error_monitor', 'account', 'Error monitor', '/admin/error-monitor', 'system'],
  ['email_templates', 'account', 'Email templates', '/admin/email-templates', 'system'],
];
/** The admin pages the server says this person can open, in every app. Empty for everyone else. Pass '' for the app you are in. */
export function staffPages(origins: Record<'ads' | 'billing' | 'account', string>, open: string[]): FindGroup[] {
  const pages = ADMIN.filter(([id]) => open.includes(id)).map(([, app, label, path, words]) => ({ label, href: origins[app] + path, words }));
  return pages.length ? [{ id: 'admin', label: PLACES.admin.label, pages }] : [];
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Pages matching every word typed, best first. The place the person is in comes first, both here and with nothing typed. */
export function findPages(groups: FindGroup[], query: string, placeId: string): FindGroup[] {
  const ordered = [...groups.filter(group => group.id === placeId), ...groups.filter(group => group.id !== placeId)];
  const typed = plain(query).split(/\s+/).filter(Boolean);
  if (!typed.length) return ordered;
  const score = (page: FindPage, place: string) => {
    const label = plain(page.label), words = plain(`${page.label} ${page.words ?? ''} ${place}`).split(/\s+/);
    if (!typed.every(part => words.some(word => word.startsWith(part)))) return 0;
    if (label.startsWith(typed.join(' '))) return 3;
    return typed.some(part => label.split(/\s+/).some(word => word.startsWith(part))) ? 2 : 1;
  };
  return ordered
    .map(group => {
      const found = group.pages.map(page => ({ page, points: score(page, group.label) })).filter(entry => entry.points)
        .sort((a, b) => b.points - a.points);
      return { ...group, pages: found.map(entry => entry.page), best: found[0]?.points ?? 0 };
    })
    .filter(group => group.best)
    .sort((a, b) => b.best - a.best)
    .map(({ id, label, pages }) => ({ id, label, pages }));
}
