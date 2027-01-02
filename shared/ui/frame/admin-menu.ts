import {
  BadgeDollarSign, ChartNoAxesCombined, ClipboardCheck, CreditCard, Globe, Headphones, House, Image, KeyRound, Radar, Server, ShieldAlert, UserX,
} from 'lucide-react';
import type { FrameItem } from './menu';

/** The site a page is on. Pass '' for the one you are in, and leave out a site to leave out its pages. */
export type AdminSite = 'ads' | 'billing' | 'account';
export type AdminOrigins = Partial<Record<AdminSite, string>>;

/** A page that shares a menu item with others. They show as tabs at the top of the page. */
export interface AdminTab {
  id: string;
  label: string;
  href: string;
  /** Keeps the chosen dates and filters when moving between these tabs. */
  keepFilters?: boolean;
}
export interface AdminItem extends FrameItem { tabs?: AdminTab[] }

interface Page {
  id: string;
  site: AdminSite;
  path: string;
  /** The name in Find a page. */
  name: string;
  /** The name on its tab. */
  tab?: string;
  /** The page's id in the server's list, when it is not `id`. */
  access?: string;
  /** Other words people may type for it. */
  words?: string;
  keepFilters?: boolean;
}
interface Entry { id: string; label: string; shortLabel?: string; group?: string; icon: FrameItem['icon']; pages: Page[] }

/**
 * The one list of admin pages, for the menu and Find a page in Ads, Billing and Account (PLAN-0235).
 * The server's list (shared/ui/admin-access.tsx) decides what shows, and each page checks access itself.
 * `group` is the heading. It follows the subject, not the site the page is on.
 */
const ADMIN: Entry[] = [
  { id: 'admin_overview', label: 'Home', icon: House, pages: [
    { id: 'admin_overview', site: 'ads', path: '/admin/overview', name: 'Admin home', words: 'staff overview' }] },
  { id: 'admin_support', label: 'Support', icon: Headphones, pages: [
    { id: 'admin_support', site: 'ads', path: '/admin/support', name: 'Support requests', words: 'tickets messages' }] },
  { id: 'reviews', label: 'Reviews', group: 'Ads', icon: ClipboardCheck, pages: [
    { id: 'moderation', site: 'ads', path: '/admin/moderation', name: 'Campaign reviews', tab: 'Campaigns', words: 'moderation approve ads' },
    { id: 'admin_website_approvals', site: 'ads', path: '/admin/websites/review', name: 'Website reviews', tab: 'Websites', words: 'approve' }] },
  { id: 'websites_slots', label: 'Websites and slots', shortLabel: 'Websites', group: 'Ads', icon: Globe, pages: [
    { id: 'admin_websites', site: 'ads', path: '/admin/websites', name: 'Websites', words: 'publishers', keepFilters: true },
    { id: 'admin_slots', site: 'ads', path: '/admin/ad-slots', name: 'Ad slots', keepFilters: true },
    { id: 'admin_adstation', site: 'ads', path: '/admin/adstation', name: 'AdStation deals', words: 'direct' }] },
  { id: 'house', label: 'House ads', group: 'Ads', icon: Image, pages: [
    { id: 'house_ads', site: 'ads', path: '/admin/house-ads', name: 'House ads', tab: 'Ads', keepFilters: true },
    { id: 'house_performance', site: 'ads', path: '/admin/house-ads/performance', name: 'House ad performance', tab: 'Performance', keepFilters: true }] },
  { id: 'ad_checks', label: 'Ad checks', group: 'Ads', icon: Radar, pages: [
    { id: 'click_audit', site: 'ads', path: '/admin/click-audit', name: 'Click audit', words: 'ad checks' },
    { id: 'admin_traffic_quality', site: 'ads', path: '/admin/traffic-quality', name: 'Traffic quality', words: 'ad checks holds' },
    { id: 'admin_auction_logs', site: 'ads', path: '/admin/auction-logs', name: 'Auction logs', words: 'ad checks' },
    { id: 'admin_campaign_readiness', site: 'ads', path: '/admin/campaigns/readiness', name: 'Campaign checks', words: 'ad checks' }] },
  { id: 'report_pages', label: 'Reports', group: 'Ads', icon: ChartNoAxesCombined, pages: [
    { id: 'admin_reports', site: 'ads', path: '/admin/reports', name: 'Admin reports', tab: 'Reports', words: 'contacts finance' },
    { id: 'ad_feedback', site: 'ads', path: '/admin/ad-feedback', name: 'Ad feedback', words: 'reports' }] },
  { id: 'rewards', label: 'Rewards', group: 'Ads', icon: BadgeDollarSign, pages: [
    { id: 'admin_rewards_controls', site: 'ads', path: '/admin/rewards/controls', name: 'Program switches', words: 'rewards money pots refills' },
    { id: 'admin_cfig', site: 'ads', path: '/admin/rewards/cfig', name: 'House ad rewards' },
    { id: 'cfig_policies', site: 'ads', path: '/admin/rewards/cfig/policies', name: 'Reward policies', tab: 'Policies' },
    { id: 'cfig_reserve', site: 'ads', path: '/admin/rewards/cfig/reserve', name: 'Funding status', words: 'rewards' }] },
  { id: 'money', label: 'Money to review', shortLabel: 'Money', group: 'Billing', icon: CreditCard, pages: [
    { id: 'money_review', access: 'billing_admin', site: 'billing', path: '/admin/review', name: 'Money to review', words: 'billing withdrawals payouts approve earnings' },
    { id: 'billing_admin', site: 'billing', path: '/admin', name: 'Billing overview', words: 'admin money' }] },
  { id: 'security', label: 'Security', group: 'Billing', icon: ShieldAlert, pages: [
    { id: 'security', site: 'billing', path: '/admin/security', name: 'Security', words: 'alerts device computer' }] },
  { id: 'deletions', label: 'Account deletions', shortLabel: 'Deletions', group: 'Account', icon: UserX, pages: [
    { id: 'deletions', site: 'account', path: '/admin/deletions', name: 'Account deletions', words: 'delete' }] },
  { id: 'access', label: 'Access', group: 'Account', icon: KeyRound, pages: [
    { id: 'platform_access', site: 'ads', path: '/admin/access', name: 'Platform access', words: 'admins roles' },
    { id: 'admin_env_keys', site: 'ads', path: '/admin/env-keys', name: 'Admins on env keys', words: 'access' }] },
  { id: 'system', label: 'System', group: 'Account', icon: Server, pages: [
    { id: 'admin_tests', site: 'ads', path: '/admin/tests', name: 'API tests', words: 'system' },
    { id: 'error_monitor', site: 'account', path: '/admin/error-monitor', name: 'Error monitor', words: 'system' },
    { id: 'email_templates', site: 'account', path: '/admin/email-templates', name: 'Email templates', words: 'system' }] },
];

/** Only what this person can open. With pages in one area only, the headings say nothing, so they go. */
function allowed(origins: AdminOrigins, open?: string[]): Entry[] {
  const entries = ADMIN
    .map(entry => ({ ...entry, pages: entry.pages.filter(page => origins[page.site] !== undefined && (!open || open.includes(page.access ?? page.id))) }))
    .filter(entry => entry.pages.length);
  const headings = new Set(entries.flatMap(entry => entry.group ?? []));
  return headings.size > 1 ? entries : entries.map(entry => ({ ...entry, group: undefined }));
}

/** The admin menu. Each item opens its first allowed page. */
export function adminMenu(origins: AdminOrigins, open?: string[]): AdminItem[] {
  return allowed(origins, open).map(({ pages, ...item }) => {
    const tabs = pages.map(({ id, site, path, name, tab, keepFilters }) => ({ id, label: tab ?? name, href: origins[site] + path, ...(keepFilters && { keepFilters }) }));
    const only = ADMIN.find(entry => entry.id === item.id)!.pages.length === 1;
    return { ...item, href: tabs[0].href, ...(!only && { tabs }) };
  });
}

/** The same pages for Find a page, in the same order and under the same headings. */
export function adminFindGroups(origins: AdminOrigins, open: string[], label: string) {
  const groups: { id: string; label: string; pages: { label: string; href: string; words?: string }[] }[] = [];
  for (const { group, pages } of allowed(origins, open)) {
    const id = group ? `admin-${group.toLowerCase()}` : 'admin';
    let found = groups.find(entry => entry.id === id);
    if (!found) groups.push(found = { id, label: group ? `${label}: ${group}` : label, pages: [] });
    found.pages.push(...pages.map(({ site, path, name, words }) => ({ label: name, href: origins[site] + path, words })));
  }
  return groups;
}

/** The page an address on this site shows. Empty when it is not in the menu. */
export function adminPageAt(site: AdminSite, pathname: string): string {
  const path = pathname.replace(/\/+$/, '');
  if (site === 'account' && /^\/admin\/support(\/|$)/.test(path)) return 'admin_support'; // Account has its own copy of Support.
  return ADMIN.flatMap(entry => entry.pages)
    .filter(page => page.site === site && (path === page.path || path.startsWith(`${page.path}/`)))
    .sort((a, b) => b.path.length - a.path.length)[0]?.id ?? '';
}

/** Where Admin in the switcher goes: this site's own admin pages first, then the first page this person can open. */
export function adminHome(site: AdminSite, origins: AdminOrigins, open: string[]): string | undefined {
  const pages = allowed(origins, open).flatMap(entry => entry.pages);
  const page = (site === 'billing' && pages.find(entry => entry.id === 'billing_admin')) || pages.find(entry => entry.site === site) || pages[0];
  return page && origins[page.site] + page.path;
}
