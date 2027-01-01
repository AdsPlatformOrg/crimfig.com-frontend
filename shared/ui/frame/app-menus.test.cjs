// Billing and Account in the shared menu (PLAN-0209): every page is in the menu, old addresses still open the right one, and only staff see Admin.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const web = path.resolve(__dirname, '../../../web');
function load(file, dependencies = {}) {
  const exports = {};
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState: initial => [initial, () => {}], useEffect: () => {},
  };
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(web, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  vm.runInNewContext(outputText, { exports, URLSearchParams, process: { env: {} }, require: name => {
    if (name === 'react') return react;
    // The server's list of admin pages this person can open.
    if (name.endsWith('/admin-access')) return { useAdminAccess: () => ({ access: { open: dependencies.open ?? [] } }) };
    if (name.endsWith('/AuthAdminGuard')) return { AUTH_ADMIN_PAGES: ['admin_support', 'deletions', 'error_monitor', 'email_templates'] };
    if (name.endsWith('/origins')) return { ecosystemOrigin: app => `https://staging-${app}.crimfig.com` };
    if (name.endsWith('/places')) return { PLACES: Object.fromEntries(['advertiser', 'promoter', 'billing', 'account', 'admin'].map(id => [id, { id, label: id }])) };
    if (name.endsWith('/frame/pages')) return load('../shared/ui/frame/pages.ts');
    if (name.endsWith('/security-alert')) return { useSecurityWatch: () => ({ state: 'none', newCount: 0 }), securityBadge: () => ({}), SecurityAlertBar: 'SecurityAlertBar' };
    if (name.endsWith('/localization/locale')) return { publishedLocales: ['en'] };
    if (name.endsWith('/LocalizationProvider')) return { useLanguage: () => ({ locale: 'en' }) };
    if (name === 'next/navigation') return { usePathname: () => '/dashboard' };
    if (name.endsWith('/workspace-navigation')) return load('ads/src/lib/workspace-navigation.ts');
    if (name.endsWith('/start-place')) return { placeOf: () => null };
    if (name.endsWith('/billing-copy')) return load('billing/src/lib/billing-copy.ts');
    if (name.endsWith('/billing-tabs')) return load('billing/src/lib/billing-tabs.ts');
    if (/session|consent/.test(name)) return { dashboardSession: () => ({}), consentSession: () => ({}) };
    return new Proxy({}, { get: (_target, key) => String(key) });
  } });
  return exports;
}
const plain = value => JSON.parse(JSON.stringify(value));
const nodes = tree => Array.isArray(tree) ? tree.flatMap(nodes) : tree && typeof tree === 'object' ? [tree, ...nodes(tree.children)] : [];
const menu = frame => plain(frame.props.items.map(({ label, href, low }) => [label, href, !!low]));
const places = frame => plain(frame.props.places.map(({ id, href }) => [id, href]));
const tabs = frame => nodes(frame.children).find(node => node.type === 'FrameTabs')?.props;

const ADS = 'https://staging-ads.crimfig.com', BILLING = 'https://staging-billing.crimfig.com', AUTH = 'https://staging-auth.crimfig.com';
const billing = (tab, open, subscriptions) => load('billing/src/components/console/BillingShell.tsx', { open }).BillingShell({ children: null, tab, onAddMoney() {}, subscriptions });
const account = (activePath, open) => load('auth/src/components/AuthConsoleShell.tsx', { open }).AuthConsoleShell({ children: null, activePath });

test('Billing has one menu', () => {
  assert.deepEqual(menu(billing('overview')), [
    ['Wallet', '/dashboard', false], ['Transactions', '/transactions', false], ['Payouts', '/payouts', false], ['Rewards', '/rewards', false],
    ['Payment methods', '/cards', false], ['Support', '/support', true], ['Help', `${ADS}/faq`, true],
  ]);
});

test('every Billing address opens and marks the right page', () => {
  const { tabForPath } = load('billing/src/lib/billing-tabs.ts');
  for (const [address, current, tab] of [
    ['/dashboard', 'overview'], ['/transactions', 'transactions'], ['/payouts', 'bank_accounts'], ['/rewards', 'rewards'], ['/rewards/leaderboard', 'rewards'],
    ['/cards', 'payment_methods', 'cards'], ['/subscriptions', 'payment_methods', 'subscriptions'], ['/support', 'support'],
  ]) {
    const frame = billing(tabForPath(address), [], true);
    assert.equal(frame.props.activeId, current, address);
    assert.equal(tabs(frame)?.activeId, tab, address);
  }
});

// Team is left out until it works (PLAN-0210). Its page still opens from old links.
test('Account has one menu, and every address marks the right page', () => {
  assert.deepEqual(menu(account('/profile')), [
    ['Profile', '/profile', false], ['Security', '/security', false], ['Devices', '/sessions', false], ['Connected apps', '/apps', false],
    ['Support', '/support', true], ['Help', `${ADS}/faq`, true],
  ]);
  for (const [address, current, tab] of [
    ['/profile', 'profile'], ['/security', 'security', 'security'], ['/dashboard', 'security', 'dashboard'], ['/sessions', 'sessions'],
    ['/apps', 'apps'], ['/org', 'org'], ['/org/accept-invite', 'org'], ['/support', 'support'],
  ]) {
    const frame = account(address);
    assert.equal(frame.props.activeId, current, address);
    assert.equal(tabs(frame)?.activeId, tab, address);
  }
});

test('the switcher keeps to the same environment and shows Admin to staff only', () => {
  const own = { billing: [['billing', '/dashboard'], ['account', `${AUTH}/profile`]], account: [['billing', `${BILLING}/dashboard`], ['account', '/profile']] };
  const expected = app => [['advertiser', `${ADS}/dashboard`], ['promoter', `${ADS}/publisher`], ...own[app]];
  assert.deepEqual(places(billing('overview', [])), expected('billing'));
  assert.deepEqual(places(account('/profile', [])), expected('account'));
  assert.deepEqual(places(billing('overview', ['admin_overview', 'billing_admin'])), [...expected('billing'), ['admin', '/admin']]);
  assert.deepEqual(places(account('/profile', ['admin_overview', 'email_templates'])), [...expected('account'), ['admin', '/admin']]);
  // Without an admin page in this app, Admin opens the first one elsewhere, never a refused page.
  assert.deepEqual(places(billing('overview', ['admin_reports'])).at(-1), ['admin', `${ADS}/admin/reports`]);
  assert.deepEqual(places(account('/profile', ['billing_admin'])).at(-1), ['admin', `${BILLING}/admin`]);
});

const { customerPages, findPages } = load('../shared/ui/frame/pages.ts');
const found = (frame, id) => plain(frame.props.find.find(group => group.id === id)?.pages.map(page => page.href) ?? null);

test('Find a page has every page in the customer menus, and each one exists', () => {
  const groups = customerPages({ ads: '', billing: '', account: '' });
  const hrefs = id => plain(groups.find(group => group.id === id).pages.map(page => page.href));
  const { workspaceNavigation } = load('ads/src/lib/workspace-navigation.ts');
  const { TAB_PATHS } = load('billing/src/lib/billing-tabs.ts');
  const ads = place => plain(workspaceNavigation(place).flatMap(item => item.tabs ?? [item]).map(page => page.href));
  // Support and Help are listed once for Ads, under Advertiser Studio.
  for (const href of ads('advertiser')) assert.ok(hrefs('advertiser').includes(href), href);
  for (const href of ads('promoter').filter(href => !/^\/(support|how-to-use)/.test(href))) assert.ok(hrefs('promoter').includes(href), href);
  for (const href of Object.values(TAB_PATHS).filter(href => href !== TAB_PATHS.subscriptions)) assert.ok(hrefs('billing').includes(href), href);
  // Team does not work yet, so it cannot be found (PLAN-0210). Nothing else outside the Account menu can be found either.
  const accountMenu = [...menu(account('/profile')).map(item => item[1]), '/dashboard'].filter(href => href.startsWith('/') && href !== '/org');
  assert.deepEqual(hrefs('account').sort(), accountMenu.sort());

  const roots = { advertiser: 'ads', promoter: 'ads', billing: 'billing', account: 'auth' };
  for (const { id, pages } of plain(groups)) for (const { href } of pages) {
    const page = href.split('?')[0], app = path.join(web, roots[id], 'src/app');
    assert.ok(fs.readdirSync(app, { recursive: true }).some(file => file.replaceAll('\\', '/').replace(/\([^/]+\)\//g, '') === `${page.slice(1)}/page.tsx`)
      || id === 'billing', `${roots[id]} ${href}`);
  }
});

test('Find a page keeps to the same environment and shows Admin to staff only', () => {
  assert.equal(found(billing('overview', []), 'admin'), null);
  assert.equal(found(account('/profile', []), 'admin'), null);
  // The same pages in every app.
  const open = ['admin_overview', 'billing_admin', 'deletions'];
  assert.deepEqual(found(billing('overview', open), 'admin'), [`${ADS}/admin/overview`, '/admin', `${AUTH}/admin/deletions`]);
  assert.deepEqual(found(account('/profile', open), 'admin'), [`${ADS}/admin/overview`, `${BILLING}/admin`, '/admin/deletions']);
  assert.equal(found(billing('overview'), 'billing')[0], '/dashboard');
  assert.equal(found(billing('overview'), 'account')[0], `${AUTH}/profile`);
  assert.equal(found(account('/profile'), 'advertiser')[0], `${ADS}/dashboard`);
});

test('Find a page puts the best match and the current place first', () => {
  const groups = customerPages({ ads: 'ads', billing: 'billing', account: '' });
  const top = (query, place = 'advertiser') => { const [group] = findPages(groups, query, place); return group && `${group.id} ${group.pages[0].label}`; };
  assert.equal(top(''), 'advertiser Home');
  assert.equal(top('', 'account'), 'account Profile');
  assert.equal(top('withdraw'), 'billing Payouts');
  assert.equal(top('rew'), 'advertiser Rewards');
  assert.equal(top('rew', 'promoter'), 'promoter Rewards');
  assert.equal(top('billing rewards'), 'billing Rewards');
  assert.equal(top('  2FA '), 'account Password and 2FA');
  assert.equal(top('\u0052\u00e9ports'), 'advertiser Reports');
  assert.equal(top('zzz'), undefined);
  assert.equal(top('.*('), undefined);
});

test('in Ads, people who are not staff find no Admin page, and staff find only what the server opens', () => {
  const ads = (open, role = 'advertiser') => load('ads/src/components/console/AdsConsoleShell.tsx', { open }).AdsConsoleShell({ children: null, role, activeNavId: '' }).children.find(node => node.type === 'AppFrame');
  for (const frame of [ads([]), ads([], 'promoter'), ads([], 'admin')]) {
    assert.equal(found(frame, 'admin'), null);
    const pages = plain(frame.props.find).flatMap(group => group.pages);
    assert.ok(pages.length > 20);
    assert.deepEqual(pages.filter(page => page.href.includes('/admin')), []);
    assert.equal(findPages(frame.props.find, 'admin', 'advertiser').length, 0);
  }
  assert.equal(places(ads([])).some(([id]) => id === 'admin'), false);
  assert.deepEqual(found(ads(['admin_overview', 'admin_reports', 'report_access']), 'admin'), ['/admin/overview', '/admin/reports']);
  assert.deepEqual(places(ads(['admin_support'])).at(-1), ['admin', '/admin/support']);
  assert.deepEqual(menu(ads(['admin_support', 'admin_reports'], 'admin')).map(item => item[1]), ['/admin/support', '/admin/reports']);
});

test('every Admin menu link can be found too, under the same id', () => {
  const { workspaceNavigation } = load('ads/src/lib/workspace-navigation.ts');
  const { staffPages } = load('../shared/ui/frame/pages.ts');
  for (const { id, href } of plain(workspaceNavigation('admin', undefined, { auth: AUTH, billing: BILLING })).flatMap(item => item.tabs ?? [item]))
    assert.deepEqual(plain(staffPages({ ads: '', billing: BILLING, account: AUTH }, [id]))[0]?.pages.map(page => page.href), [href], id);
});

test('Subscriptions are hidden, except for someone who already has one or is finishing a payment', () => {
  const { showSubscriptions, SUBSCRIPTIONS_ON } = load('billing/src/lib/billing-tabs.ts');
  assert.equal(SUBSCRIPTIONS_ON, false);
  assert.equal(showSubscriptions(0, ''), false);
  assert.equal(showSubscriptions(0, '?tab=subscriptions'), false);
  assert.equal(showSubscriptions(1, ''), true);
  assert.equal(showSubscriptions(0, '?subscription_request=1'), true);
  assert.equal(showSubscriptions(0, '?renewal_request=1'), true);
  assert.equal(showSubscriptions(0, '', true), true);
  assert.equal(tabs(billing('cards')), undefined);
  assert.equal(tabs(billing('cards', [], true)).tabs.length, 2);
  const groups = customerPages({ ads: '', billing: '', account: '' });
  assert.deepEqual(plain(groups).flatMap(group => group.pages).filter(page => /subscription/i.test(JSON.stringify(page))), []);
});
