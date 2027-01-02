// One admin menu on Ads, Billing and Account (PLAN-0235): one list, only what the server opens, and headings for the areas.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const ts = require('typescript');

for (const extension of ['.ts', '.tsx']) require.extensions[extension] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);
require.extensions['.css'] = module => { module.exports = {}; };
const { window } = new JSDOM('<div id="root"></div>', { url: 'https://auth.example.test/admin/deletions', pretendToBeVisual: true });
window.Element.prototype.getClientRects = () => [{}];
window.matchMedia = () => Object.assign(new window.EventTarget(), { matches: false });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLIFrameElement', 'Node', 'NodeFilter', 'MutationObserver', 'CustomEvent', 'localStorage']) Object.defineProperty(globalThis, key, { value: key === 'window' ? window : window[key], configurable: true, writable: true });
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { createRoot } = require('react-dom/client');
const { adminFindGroups, adminHome, adminMenu, adminPageAt } = require('./admin-menu.ts');
const { AdminAccessProvider, AdminGate } = require('../admin-access.tsx');
const { AdminFrame } = require('./AdminFrame.tsx');
const { findPages } = require('./pages.ts');

// The server's list (backend admin-pages.ts). Parts of Reports, and approving withdrawals, are not pages of their own.
const ALL = ['admin_overview', 'moderation', 'admin_website_approvals', 'admin_websites', 'admin_slots', 'admin_adstation', 'house_ads', 'house_performance', 'click_audit', 'admin_traffic_quality',
  'admin_auction_logs', 'admin_campaign_readiness', 'admin_reports', 'ad_feedback', 'admin_rewards_controls', 'admin_cfig', 'cfig_policies', 'cfig_reserve', 'admin_env_keys', 'admin_tests',
  'billing_admin', 'security', 'admin_support', 'deletions', 'error_monitor', 'email_templates', 'platform_access'];
const PARTS = ['report_delivery', 'report_finance', 'report_contacts', 'report_contact_reveal', 'report_access', 'approve_withdrawals'];
const FINANCE = ['admin_overview', 'admin_traffic_quality', 'admin_reports', 'report_finance', 'admin_rewards_controls', 'admin_cfig', 'cfig_policies', 'cfig_reserve'];
const ADS = 'https://ads.test', BILLING = 'https://billing.test', AUTH = 'https://auth.test';
const full = { ads: ADS, billing: BILLING, account: AUTH };
const pages = items => items.flatMap(item => item.tabs ?? [item]);

test('every page in the server list has one place, and the menu and Find a page match', () => {
  const menu = pages(adminMenu(full, ALL));
  assert.deepEqual([...new Set(menu.map(page => page.id))].sort(), [...ALL, 'money_review'].sort());
  assert.deepEqual(adminFindGroups(full, ALL, 'Admin').flatMap(group => group.pages.map(page => page.href)), menu.map(page => page.href));
  assert.deepEqual(adminMenu(full, PARTS), []);
  assert.deepEqual(adminMenu(full, []), []); assert.deepEqual(adminFindGroups(full, [], 'Admin'), []);
});
test('every address exists and marks its own page', () => {
  const sites = { [ADS]: ['ads', 'web/ads/src/app/(workspace)'], [BILLING]: ['billing', 'web/billing/src/app'], [AUTH]: ['account', 'web/auth/src/app'] };
  for (const { id, href } of pages(adminMenu(full))) {
    const { origin, pathname } = new URL(href), [site, folder] = sites[origin];
    assert.equal(adminPageAt(site, pathname), id, href);
    assert.ok(fs.existsSync(path.join(__dirname, '../../..', folder, pathname, 'page.tsx')), href);
  }
  assert.equal(adminPageAt('account', '/admin/support/1'), 'admin_support');
  assert.equal(adminPageAt('account', '/admin/deletions/1/'), 'deletions');
  assert.equal(adminPageAt('account', '/admin'), '');
});
test('the areas are headings, in one run each, and the phone bar keeps its four pages', () => {
  const menu = adminMenu(full, ALL);
  assert.deepEqual(menu.map(item => item.group).filter((group, index, all) => group !== all[index - 1]), ['Ads', 'Billing', 'Account']);
  assert.deepEqual(menu.slice(0, 4).map(item => item.label), ['Home', 'Support', 'Reviews', 'Websites and slots']);
});
test('someone with one area sees only its pages, without headings', () => {
  const menu = adminMenu(full, FINANCE);
  assert.deepEqual(menu.map(item => item.label), ['Home', 'Ad checks', 'Reports', 'Rewards']);
  assert.ok(menu.every(item => item.group === undefined));
  assert.equal(menu[1].href, `${ADS}/admin/traffic-quality`);
  assert.deepEqual(adminFindGroups(full, FINANCE, 'Admin').map(group => group.label), ['Admin']);
});
test('Admin in the switcher opens this site\'s own admin pages first, and never a page that would be refused', () => {
  assert.equal(adminHome('ads', { ...full, ads: '' }, ALL), '/admin/overview');
  assert.equal(adminHome('billing', { ...full, billing: '' }, ALL), '/admin');
  assert.equal(adminHome('account', { ...full, account: '' }, ALL), '/admin/deletions');
  assert.equal(adminHome('billing', { ...full, billing: '' }, FINANCE), `${ADS}/admin/overview`);
  assert.equal(adminHome('account', full, []), undefined);
});
test('in Admin, Find a page lists admin pages first', () => {
  const groups = [{ id: 'billing', label: 'Billing', pages: [{ label: 'Rewards', href: '/rewards' }] }, ...adminFindGroups(full, ALL, 'Admin')];
  assert.equal(findPages(groups, '', 'admin')[0].id, 'admin');
  assert.equal(findPages(groups, 'money', 'admin')[0].pages[0].label, 'Money to review');
});

const Link = ({ children, ...props }) => React.createElement('a', props, children);
async function open(answer, run) {
  const asked = [], request = async url => {
    asked.push(url);
    if (url.endsWith('/platform-access/me')) return Response.json({ data: answer });
    if (url.endsWith('/unread')) return Response.json({ data: { count: 2 } });
    return Response.json({ data: { available: true, stops: [], problems: [], newCount: 1 } });
  };
  const root = createRoot(document.getElementById('root'));
  const gate = (props, child) => React.createElement(AdminGate, { back: null, retry: () => null, ...props }, child);
  await React.act(async () => root.render(React.createElement(AdminAccessProvider, { request }, gate({ full: true },
    React.createElement(AdminFrame, { site: 'account', origins: { ads: ADS, billing: BILLING, account: '' }, pathname: '/admin/deletions', request, securityPath: '/security-status', Link, logo: null }, gate({ page: 'deletions' }, 'PRIVATE'))))));
  await React.act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
  try { await run(document.getElementById('root'), asked); } finally { await React.act(async () => root.unmount()); }
}
const links = (root, name) => [...root.querySelectorAll(`nav[aria-label="${name}"] a`)];
test('an Account admin page has the full menu, with its area, numbers and current page', async () => {
  await open({ staff: true, open: ALL, needs: {}, givers: [] }, root => {
    const menu = links(root, 'Admin');
    assert.deepEqual(menu.map(link => link.getAttribute('href')), adminMenu({ ads: ADS, billing: BILLING, account: '' }, ALL).map(item => item.href));
    assert.deepEqual([...root.querySelectorAll('nav[aria-label="Admin"] h2')].map(heading => heading.textContent), ['Ads', 'Billing', 'Account']);
    assert.deepEqual(menu.filter(link => link.getAttribute('aria-current')).map(link => link.getAttribute('href')), ['/admin/deletions']);
    assert.match(menu[1].textContent, /2 unread messages/); assert.match(menu.find(link => /Security/.test(link.textContent)).textContent, /1 new notification/);
    assert.ok(root.querySelector('header [aria-label="Change app. Now in Admin, Account"]')); assert.match(root.textContent, /PRIVATE/);
  });
});
test('staff without this page keep their own menu around the message, and nothing else is asked', async () => {
  await open({ staff: true, open: FINANCE, needs: { deletions: 'Platform Admin' }, givers: ['Ada'] }, (root, asked) => {
    assert.match(root.textContent, /You need Platform Admin\. Ada can give it to you/); assert.doesNotMatch(root.textContent, /PRIVATE/);
    assert.equal(links(root, 'Admin').length, 4); assert.equal(root.querySelector('nav[aria-label="Admin"] h2'), null);
    assert.deepEqual(asked, ['/api/v1/auth/platform-access/me']);
  });
});
test('a customer sees no admin menu and no admin page names', async () => {
  await open({ staff: false, open: [], needs: {}, givers: [] }, (root, asked) => {
    assert.equal(root.querySelector('nav'), null); assert.match(root.textContent, /This page is for CRIMFIG staff/); assert.doesNotMatch(root.textContent, /PRIVATE|Money|Security|Platform/);
    assert.equal(asked.length, 1);
  });
});
