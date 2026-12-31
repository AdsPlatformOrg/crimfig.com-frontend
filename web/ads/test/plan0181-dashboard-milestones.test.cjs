// Pins what the advertiser dashboard and rewards screens do. The first four tests also pass on the controls they replaced.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
let dom, root, previous, pushed, periods, claims, failing, data, rewards, pending;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/dashboard', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    window, document: window.document, localStorage: window.localStorage, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  pushed = []; periods = []; claims = []; failing = false; pending = null;
  data = {
    summary: { financials: { totalBudgetUsd: 12500, totalSpentUsd: 4200, netSettledSpendUsd: 4190.25, remainingBudgetUsd: 8289.6 }, performance: { impressions: 1284500, validClicks: 9210, billedClicks: 9120, ctr: 0.71 } },
    timeseries: [{ date: '2026-12-27', impressions: 400, spendUsd: 1200.5 }, { date: '2026-12-28', impressions: 900, spendUsd: 3 }],
    channels: [{ channel: 'Websites', impressions: 1284500, clicks: 9210, validClicks: 7, percentage: 100 }],
    alerts: [
      { id: 'low', type: 'warning', title: 'Low Campaign Budget: Spring', message: 'Only $4.10 remaining.', actionLabel: 'Manage Budget', actionUrl: '/ads/campaigns/c-1' },
      { id: 'bad', type: 'error', title: 'Creative Asset Rejected', message: 'Too much text.', actionLabel: 'Replace Asset', actionUrl: '/ads/campaigns/c-2?replaceCreative=a-1' },
      { id: 'odd', type: 'error', title: 'Odd', message: 'Odd.', actionLabel: 'Open', actionUrl: 'https://elsewhere.test/ads/campaigns/c-3' },
    ],
  };
  const milestone = (tier, state, extra) => ({ tier, title: `Milestone ${tier}`, requirement: 'Spend $2,000.', state, bonusCreditCents: 150000, cumulativeSpendTargetCents: 200000, ...extra });
  rewards = {
    evaluatedAt: '2026-12-28T00:00:00Z', monetaryProgram: { reason: 'Claim when ready.' }, achievements: [], badges: [],
    progress: { totalCampaigns: 2, completedCampaignsAwaitingVerification: 0, verifiedCompletedCampaigns: 1, eligibleClearedSpendCents: 123400, explanation: 'Verified spend counts.' },
    definitions: [milestone('M1', 'CLAIMED'), milestone('M2', 'CLAIMABLE'), milestone('M3', 'UNDER_INVESTIGATION')],
    bonusWallet: { availableBonusCreditCents: 300, reservedBonusCreditCents: 100, consumedBonusCreditCents: 100, lifetimeClaimedCents: 500,
      claims: [{ id: 'c1', milestoneId: 'M1', creditCents: 500, remainingCreditCents: 300, reservedCreditCents: 100, consumedCreditCents: 100, state: 'available', claimedAt: '2026-12-01T00:00:00Z' }] },
  };
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const stubs = {
  'next/navigation': { useRouter: () => ({ push: url => pushed.push(url) }) },
  'next/link': { __esModule: true, default: ({ children, ...props }) => h('a', props, children) },
  LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) },
  'lib/analytics-api': { dashboardData: async period => { periods.push(period); if (pending) await pending; if (failing) throw new Error('Service unavailable.'); return data; } },
  // This account has campaigns, so its first steps are never loaded.
  './campaigns-api': {}, './billing-api': {},
  'lib/session': { dashboardSession: () => ({ getProfile: async () => ({ userId: 'user-a' }) }), sessionFetch: async (url, init) => {
    if (init?.method === 'POST') { claims.push([url, JSON.parse(init.body)]); return { ok: false, status: 409, json: async () => ({ message: 'No longer available.' }) }; }
    return { ok: !failing, json: async () => ({ status: 'success', data: rewards }) };
  } },
};
async function open(file, name = 'default') {
  const loaded = require('./fixtures/ui-components.cjs').loadSource(file, stubs);
  await React.act(async () => root.render(h(loaded[name])));
}
const dashboard = () => open('app/(workspace)/dashboard/page.tsx');
const milestones = () => open('components/console/AdvertiserMilestonesCard.tsx', 'AdvertiserMilestonesCard');
const all = selector => [...document.querySelectorAll(selector)];
const page = () => document.body.textContent;
const button = name => all('button').find(element => element.textContent.trim().startsWith(name));
const link = name => all('a').find(element => element.textContent.trim().startsWith(name));
const click = element => React.act(async () => element.click());

test('the dashboard opens on 30 days and loads the chosen period', async () => {
  await dashboard();
  assert.equal(button('30 Days').getAttribute('aria-pressed'), 'true');
  await click(button('7 Days'));
  assert.deepEqual(periods, ['30d', '7d']);
  assert.equal(button('7 Days').getAttribute('aria-pressed'), 'true');
  for (const text of ['Ad Spend', '1,284,500', '9,210', '0.71%', '9,120 billed clicks', 'Websites']) assert.ok(page().includes(text), text);
});

test('a failed dashboard load shows the reason, not zeros, and can be retried', async () => {
  failing = true;
  await dashboard();
  assert.match(document.querySelector('[role="alert"]').textContent, /Service unavailable/);
  assert.doesNotMatch(page(), /Ad Spend/);
  failing = false;
  await click(button('Retry'));
  assert.match(page(), /Ad Spend/);
});

test('claiming needs the terms, and a retry sends the same request', async () => {
  await milestones();
  assert.equal(button('Claim').disabled, true);
  await click(document.querySelector('input[type="checkbox"]'));
  await click(button('Claim'));
  assert.match(document.querySelector('[role="alert"]').textContent, /No longer available/);
  await click(button('Claim'));
  assert.equal(claims.length, 2);
  assert.deepEqual(claims[0], claims[1]);
  const [url, body] = claims[0];
  assert.equal(url, '/api/v1/advertiser/milestones/claim');
  assert.deepEqual({ ...body, requestId: '' }, { milestoneId: 'M2', requestId: '', acceptTerms: true });
});

test('a failed rewards load can be retried', async () => {
  failing = true;
  await milestones();
  assert.match(document.querySelector('[role="alert"]').textContent, /temporarily unavailable/);
  failing = false;
  await click(button('Try again'));
  assert.match(page(), /Milestone M2/);
});

test('each dashboard alert opens its own campaign, and never another site', async () => {
  await dashboard();
  assert.deepEqual(['Manage Budget', 'Replace Asset', 'Open'].map(name => link(name).getAttribute('href')), ['/campaigns/c-1', '/campaigns/c-2', '/campaigns']);
});

test('dashboard shortcuts are links that work from the keyboard', async () => {
  await dashboard();
  assert.deepEqual(['New Campaign', 'Manage Campaigns'].map(name => link(name).getAttribute('href')), ['/campaigns/new', '/campaigns']);
  assert.equal(all('a[href^="/publisher"]').length, 0);
});

test('the period choice stays on screen while loading and after a failure', async () => {
  await dashboard();
  let release;
  pending = new Promise(resolve => { release = resolve; });
  await click(button('3 Months'));
  assert.ok(button('7 Days'));
  assert.equal(document.querySelector('[role="status"]').textContent.trim(), 'Loading account analytics…');
  assert.doesNotMatch(page(), /1,284,500/);
  failing = true;
  await React.act(async () => release());
  assert.ok(button('7 Days'));
});

test('dashboard money is grouped, and the daily numbers include the spend the chart does not draw', async () => {
  await dashboard();
  assert.match(page(), /7 clicks/, 'channel clicks count valid clicks only');
  for (const text of ['$4,190.25', '$8,289.60', 'of $12,500.00']) assert.ok(page().includes(text), text);
  assert.doesNotMatch(page(), /Estimated spend/);
  assert.deepEqual(all('details tbody tr').map(row => [...row.children].map(cell => cell.textContent)), [['28 Dec 2026', '900', '$3.00'], ['27 Dec 2026', '400', '$1,200.50']]);
});

test('a period without activity says so instead of drawing a flat chart', async () => {
  data.timeseries = data.timeseries.map(day => ({ ...day, impressions: 0, spendUsd: 0 }));
  await dashboard();
  assert.match(page(), /No ad views in this period/);
  assert.ok(!document.querySelector('[data-chart]'));
});

test('spend on days without views keeps its daily numbers', async () => {
  data.timeseries = data.timeseries.map(day => ({ ...day, impressions: 0 }));
  await dashboard();
  assert.ok(all('details tbody tr').length);
});

test('milestones name every state in plain words', async () => {
  await milestones();
  const states = all('li').map(item => item.textContent);
  assert.match(states[0], /Credit claimed$/);
  assert.match(states[2], /Under review$/);
  assert.match(states[3], /Used \$1\.00.*Available$/);
  assert.match(page(), /\$1,234\.00/);
  assert.doesNotMatch(page(), /US\$|Unavailable/);
});

test('claim terms are only asked for when there is something to claim', async () => {
  rewards.definitions = rewards.definitions.filter(item => item.state !== 'CLAIMABLE');
  await milestones();
  assert.ok(!document.querySelector('input[type="checkbox"]'));
  assert.match(page(), /How Bonus Ad Credit works/);
});

test('the dashboard shows three alerts until the rest are asked for', async () => {
  data.alerts = Array.from({ length: 5 }, (_, index) => ({ ...data.alerts[0], id: `alert-${index}`, title: `Alert ${index}` }));
  await dashboard();
  assert.equal(all('[role="alert"], .cf-alert').length, 3);
  assert.equal(button('Show all 5 alerts').getAttribute('aria-expanded'), 'false');
  await click(button('Show all 5 alerts'));
  assert.equal(all('.cf-alert').length, 5);
  await click(button('Show fewer alerts'));
  assert.equal(all('.cf-alert').length, 3);
});

test('three alerts need no button', async () => {
  await dashboard();
  assert.ok(!button('Show all'));
});

test('dashboard sections have plain names', async () => {
  await dashboard();
  for (const name of ['Views over time', 'Where your ads were shown', 'Budget and performance']) assert.ok(page().includes(name), name);
});

test('milestones in progress show counted spend against the target', async () => {
  rewards.definitions.push(
    { tier: 'M4', title: 'Four', requirement: 'Spend.', state: 'IN_PROGRESS', cumulativeSpendTargetCents: 200000 },
    { tier: 'M5', title: 'Five', requirement: 'Spend, 12 months.', state: 'IN_PROGRESS', cumulativeSpendTargetCents: 100000 },
    { tier: 'M6', title: 'Six', requirement: 'Old service.', state: 'IN_PROGRESS' },
  );
  await milestones();
  const [claimed, claimable, , four, five, six] = all('li');
  assert.ok(!claimed.querySelector('progress') && !claimable.querySelector('progress') && !six.querySelector('progress'));
  assert.deepEqual([four, five].map(item => [item.querySelector('progress').value, item.querySelector('progress').max]), [[123400, 200000], [100000, 100000]]);
  assert.match(four.textContent, /\$1,234\.00 of \$2,000\.00/);
  assert.match(five.textContent, /Spend target reached/);
});

test('unverified spend is never shown as progress', async () => {
  rewards.progress.eligibleClearedSpendCents = null;
  await milestones();
  assert.ok(!document.querySelector('progress'));
});

test('milestone figures are split into progress and bonus credit', async () => {
  await milestones();
  const figures = name => [...all('h2').find(heading => heading.textContent === name).parentElement.querySelectorAll('dt')].length;
  assert.deepEqual([figures('Progress'), figures('Bonus credit')], [4, 3]);
});

test('an unfinished campaign is offered on the home screen, and an untouched form is not', async () => {
  const save = changed => localStorage.setItem('crimfig:campaign-draft:v1:user-a', JSON.stringify({ version: 1, savedAt: Date.now(), stacks: [], title: 'Shoe sale', changed }));
  save(false);
  await dashboard();
  assert.equal(link('Continue'), undefined);
  await React.act(async () => root.unmount());
  root = require('react-dom/client').createRoot(document.getElementById('root'));
  save(true);
  await dashboard();
  assert.equal(link('Continue').getAttribute('href'), '/campaigns/new');
  assert.match(page(), /“Shoe sale” is not finished/);
});
