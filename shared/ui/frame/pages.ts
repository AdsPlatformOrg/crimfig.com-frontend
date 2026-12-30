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
      ['Support', '/support', 'contact message ticket'],
      ['Help', '/how-to-use', 'guide how to use'],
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
      ['Subscriptions', '/subscriptions', 'payment methods plan renew'],
      ['Support', '/support', 'contact message ticket'],
    ]),
    group('account', account, [
      ['Profile', '/profile', 'avatar picture name time zone'],
      ['Password and 2FA', '/security', 'security two factor authenticator sign in'],
      ['Security overview', '/dashboard', 'activity'],
      ['Devices', '/sessions', 'sessions sign out phone computer'],
      ['Connected apps', '/apps', 'access permissions'],
      ['Team', '/org', 'organisation organization members invite'],
      ['Support', '/support', 'contact message ticket'],
    ]),
  ];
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
