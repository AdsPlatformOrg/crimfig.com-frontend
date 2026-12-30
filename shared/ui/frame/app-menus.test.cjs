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
    // The staff answer is the shell's only state.
    useState: () => [dependencies.staff ?? false, () => {}], useEffect: () => {},
  };
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(web, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  vm.runInNewContext(outputText, { exports, process: { env: {} }, require: name => {
    if (name === 'react') return react;
    if (name.endsWith('/origins')) return { ecosystemOrigin: app => `https://staging-${app}.crimfig.com` };
    if (name.endsWith('/frame/places')) return { PLACES: Object.fromEntries(['advertiser', 'promoter', 'billing', 'account', 'admin'].map(id => [id, { id }])) };
    if (name.endsWith('/localization/locale')) return { publishedLocales: ['en'] };
    if (name.endsWith('/LocalizationProvider')) return { useLanguage: () => ({ locale: 'en' }) };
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
const billing = (tab, staff) => load('billing/src/components/console/BillingShell.tsx', { staff }).BillingShell({ children: null, tab, onAddMoney() {} });
const account = (activePath, isStaff) => load('auth/src/components/AuthConsoleShell.tsx').AuthConsoleShell({ children: null, activePath, isStaff });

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
    const frame = billing(tabForPath(address));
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
  assert.deepEqual(places(billing('overview', false)), expected('billing'));
  assert.deepEqual(places(account('/profile', false)), expected('account'));
  assert.deepEqual(places(billing('overview', true)), [...expected('billing'), ['admin', '/admin']]);
  assert.deepEqual(places(account('/profile', true)), [...expected('account'), ['admin', '/admin']]);
});
