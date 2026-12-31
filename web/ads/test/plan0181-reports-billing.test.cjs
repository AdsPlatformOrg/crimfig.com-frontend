// Pins what the reports and billing screens do. Tests marked "keeps" also pass on the controls they replaced.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { modalBrowser, modalClosed } = require('./fixtures/modal-browser.cjs');

const h = React.createElement;
let dom, root, previous, pushed, requests, params, failing, overview, transactions, report;

const amounts = n => ({
  spend: String(n * 1_000_000_000), cpmSpend: '0', cpcSpend: '0', posted: '0', credits: '0', billableImpressions: String(n * 1000),
  billableClicks: String(n), impressions: String(n * 1000), clicks: String(n), validClicks: String(n), billedClicks: String(n),
});

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/reports', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    ...modalBrowser(window),
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  pushed = []; requests = []; failing = false; params = 'from=2026-12-01&to=2026-12-02';
  report = {
    role: 'advertiser', timezone: 'Africa/Lagos', updatedAt: '2026-12-28T08:00:00Z', from: '2026-12-01', to: '2026-12-02',
    daily: [{ date: '2026-12-01', incomplete: false, ...amounts(3) }, { date: '2026-12-02', incomplete: true, ...amounts(1) }], totals: amounts(4),
    breakdown: Array.from({ length: 22 }, (_, i) => ({ campaignId: 'c' + (i >> 1), creativeId: 'a' + i, campaign: 'Campaign ' + (i >> 1), creative: 'Ad ' + i, ...amounts(1) })),
    comparison: null,
  };
  overview = {
    wallet: { availableUsdCents: 1234550, lockedUsdCents: 351000, totalUsdCents: 1585550, exchangeRate: 1500, estimatedNgn: 1 },
    campaignEscrows: { items: [{ id: 'e1', campaignId: 'c1', campaignTitle: 'Spring', allocatedUsd: 5000, consumedUsd: 1400, remainingUsd: 3500, refundedUsd: 100, status: 'active', updatedAt: '' }] },
  };
  transactions = [{ id: 't1', type: 'ads_spend', status: 'completed', amountUsdCents: 125050, createdAt: '2026-12-20T12:00:00Z' }];
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  await modalClosed();
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const stubs = {
  'next/navigation': { useRouter: () => ({ push: url => pushed.push(url) }), useSearchParams: () => new URLSearchParams(params) },
  'next/link': { __esModule: true, default: ({ children, ...props }) => h('a', props, children) },
  SessionGate: { useSessionSnapshot: () => ({ identityVersion: 1 }) },
  'shared/ui/origins': { ecosystemOrigin: () => 'https://billing.example.test' },
  'api-data': {
    arrayData: value => value,
    apiData: async url => {
      requests.push(url);
      if (failing) throw new Error('Service unavailable.');
      return url.includes('/reports/') ? report : url.endsWith('/overview') ? overview : { items: transactions };
    },
  },
};
async function open(file, name = 'default') {
  const loaded = require('./fixtures/ui-components.cjs').loadSource(file, { LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) }, ...stubs });
  await React.act(async () => root.render(h(loaded[name])));
}
const openReport = () => open('app/(workspace)/reports/page.tsx');
const openBilling = () => open('components/console/billing/BillingLedger.tsx', 'BillingLedger');
const text = () => document.body.textContent;
const button = name => [...document.querySelectorAll('button')].find(item => item.textContent.trim().startsWith(name));
const click = target => React.act(async () => target.click());
const choose = (target, value) => React.act(async () => {
  target.value = value;
  target.dispatchEvent(new window.Event('change', { bubbles: true }));
});

test('keeps the report filters, their limits and the submitted address', async () => {
  await openReport();
  const [from, to] = document.querySelectorAll('input[type=date]');
  assert.deepEqual([from.value, from.max, to.value, to.min, from.required, to.required], ['2026-12-01', '2026-12-02', '2026-12-02', '2026-12-01', true, true]);
  const period = document.querySelector('form select');
  assert.deepEqual([...period.options].map(option => option.value), ['7', '30', 'today', 'yesterday', 'month', 'last-month', 'custom']);
  assert.equal(period.value, 'custom');
  await choose(period, 'today');
  assert.equal(from.value, to.value);
  await click(document.querySelector('input[type=checkbox]'));
  await React.act(async () => document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
  const next = new URL(pushed[0], 'https://ads.example.test');
  assert.equal(next.pathname, '/reports');
  assert.deepEqual(Object.fromEntries(next.searchParams), { from: from.value, to: to.value, preset: 'today', compare: 'true' });
  assert.equal(requests.length, 1);
});

test('keeps grouping by campaign or ad, and paging', async () => {
  params += '&view=breakdown';
  await openReport();
  const rows = () => [...document.querySelectorAll('tbody tr')].map(row => row.firstChild.textContent);
  assert.equal(rows().length, 11);
  await choose([...document.querySelectorAll('select')].at(-1), 'ad');
  assert.equal(rows().length, 20);
  assert.equal(button('Previous').disabled, true);
  await click(button('Next'));
  assert.deepEqual(rows(), ['Campaign 10 / Ad 20', 'Campaign 10 / Ad 21']);
  assert.equal(button('Next').disabled, true);
});

test('keeps the failed report message and Try again', async () => {
  failing = true;
  await openReport();
  assert.match(text(), /Report could not be loaded/);
  failing = false;
  await click(button('Try again'));
  assert.equal(requests.length, 2);
  assert.match(text(), /\$4\.00/);
});

test('keeps wallet amounts, the Fund Wallet link and the reserved funds panel', async () => {
  await openBilling();
  assert.match(text(), /₦18,518,250/);
  assert.match(text(), /3,?500\.00/);
  const fund = [...document.querySelectorAll('a')].find(link => link.textContent.includes('Fund Wallet'));
  assert.deepEqual([fund.href, fund.target, fund.rel], ['https://billing.example.test/dashboard?funding_source=ads', '_blank', 'noopener noreferrer']);
  await click(button('Reserved campaign funds'));
  const panel = document.querySelector('[role=dialog][aria-modal=true]');
  assert.equal(document.getElementById(panel.getAttribute('aria-labelledby')).textContent, 'Reserved campaign funds');
  assert.match(panel.textContent, /Spring/);
  assert.match(panel.textContent, /28%/);
  await click(panel.querySelector('button[aria-label^=Close]'));
  assert.equal(document.querySelector('[role=dialog]'), null);
});

test('report tables name every value on phones and dates read plainly', async () => {
  params += '&view=daily';
  await openReport();
  const headings = [...document.querySelectorAll('thead th')].map(item => item.textContent);
  assert.deepEqual(headings.slice(1), ['Event spend', 'Posted debits', 'Posted credits', 'Billable impressions', 'Billable clicks']);
  const row = document.querySelectorAll('tbody tr')[1];
  assert.equal(row.querySelector('th[scope=row]').textContent, '2 Dec 2026 · In progress');
  assert.deepEqual([...row.querySelectorAll('td')].map(cell => cell.dataset.label), headings.slice(1));
  assert.equal(document.querySelectorAll('[tabindex="0"]').length, 1);
});

test('the period comparison shows whether spend went up or down', async () => {
  params += '&compare=true';
  report.comparison = { from: '2026-11-29', to: '2026-11-30', totals: amounts(2) };
  await openReport();
  assert.match(text(), /Change in event spend \+\$2\.00 · \+100\.00%/);
  assert.match(text(), /Highest day: \$3\.00 on 1 Dec 2026/);
});

test('a smaller period reads as a decrease', async () => {
  params += '&compare=true';
  report.comparison = { from: '2026-11-29', to: '2026-11-30', totals: amounts(8) };
  await openReport();
  assert.match(text(), /Change in event spend −\$4\.00 · −50\.00%/);
});

test('wallet amounts are grouped, spend names its scope and refunds add up', async () => {
  await openBilling();
  assert.equal(document.querySelectorAll('h1').length, 1);
  assert.match(text(), /\$12,345\.50/);
  assert.match(text(), /1 campaign with reserved funds/);
  assert.match(text(), /Spent by these campaigns\$1,400\.00Finished campaigns are not included/);
  assert.doesNotMatch(text(), /Total Ad Spend/);
  const row = document.querySelector('tbody tr');
  assert.deepEqual([...row.cells].map(cell => cell.dataset.label), ['Date', 'Transaction', 'Amount', 'Status']);
  assert.match(row.textContent, /Ad spend\$1,250\.50Completed/);
  await click(button('Reserved campaign funds'));
  assert.match(document.querySelector('[role=dialog] dl').textContent, /\$5,000\.00.*\$1,400\.00.*Refunded\$100\.00.*\$3,500\.00/);
});

test('the wallet and its transactions can be loaded again after a failure', async () => {
  failing = true;
  await openBilling();
  assert.match(document.querySelector('[role=alert]').textContent, /Wallet could not be loaded/);
  assert.ok(button('Open Billing'));
  failing = false;
  await click(button('Try again'));
  assert.match(text(), /\$12,345\.50/);
  await React.act(async () => root.render(null));
  failing = true;
  await open('components/console/billing/RecentBillingTransactions.tsx', 'RecentBillingTransactions');
  assert.match(text(), /Recent transactions are unavailable/);
  failing = false;
  await click(button('Try again'));
  assert.match(text(), /Ad spend/);
});

test('the report opens on four main numbers and keeps the rest one tap away', async () => {
  await openReport();
  const names = scope => [...document.querySelectorAll(scope + ' dt')].map(item => item.textContent);
  assert.deepEqual(names('details'), ['Bonus credit spend', 'Bonus impressions', 'Posted debits', 'Posted credits', 'Observed clicks', 'Valid clicks', 'Billed clicks', 'Cost per billable click', 'Cost per 1,000 billable impressions']);
  assert.deepEqual(names('').slice(0, 4), ['Event spend (cash)', 'Billable impressions', 'Billable clicks', 'Observed CTR']);
  assert.equal(names('').length, 13);
});

test('Fund Wallet sits with the available balance', async () => {
  await openBilling();
  const fund = [...document.querySelectorAll('a')].find(link => link.textContent.includes('Fund Wallet'));
  assert.match(fund.parentElement.textContent, /^Available wallet balance/);
});
