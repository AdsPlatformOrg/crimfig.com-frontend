// PLAN-0210: the first steps for new people, and the place a sign-in opens. All data is made up.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');

let ui, profile, campaigns, websites, slots, wallet, opened;
beforeEach(() => {
  ui = dom.page('https://ads.example.test/dashboard');
  profile = { userId: 'person', emailVerified: true }; campaigns = []; websites = []; slots = []; wallet = 0; opened = [];
});
afterEach(() => ui.close());

const give = value => { if (value instanceof Error) throw value; return value; };
const stubs = () => ({
  'lib/session': { dashboardSession: () => ({ getProfile: async () => give(profile) }) },
  'lib/campaigns-api': { loadCampaigns: async () => give(campaigns), loadWebsites: async () => give(websites) },
  'lib/billing-api': { fetchBillingOverview: async () => ({ wallet: { totalUsdCents: give(wallet) } }) },
  'lib/api-data': { apiData: async () => give(slots), arrayData: value => value },
  './session': { dashboardSession: () => ({ getProfile: async () => give(profile) }) },
  './campaigns-api': { loadCampaigns: async () => give(campaigns), loadWebsites: async () => give(websites) },
  './billing-api': { fetchBillingOverview: async () => ({ wallet: { totalUsdCents: give(wallet) } }) },
  './api-data': { apiData: async () => give(slots), arrayData: value => value },
  'next/link': dom.link, 'next/navigation': { useRouter: () => router },
});
const router = { replace: path => opened.push(path) };
const lib = file => dom.source(`lib/${file}.ts`, stubs(), { localStorage: ui.window.localStorage });
const summary = async kind => {
  const { advertiserSteps, publisherSteps, nextStep } = lib('start-steps');
  const steps = await (kind === 'ads' ? advertiserSteps : publisherSteps)();
  if (!steps) return null;
  const next = nextStep(steps);
  return { done: Array.from(steps, step => step.done), next: next && `${next.action.label} ${next.action.href}` };
};
const draft = { id: 'c1', status: 'draft', moderationStatus: 'draft' };
const site = extra => ({ id: 'w1', isVerified: true, policyStatus: 'approved', isSuspended: false, ...extra });

test('an advertiser gets the next step from saved facts', async () => {
  assert.deepEqual(await summary('ads'), { done: [true, false, false, false], next: 'Create a campaign /campaigns/new' });
  campaigns = [draft];
  assert.match((await summary('ads')).next, /^Add money https?:\/\/.+\/dashboard\?funding_source=ads$/);
  wallet = 500;
  assert.deepEqual(await summary('ads'), { done: [true, true, true, false], next: 'Open your campaign /campaigns/c1' });
});

test('money waits for a confirmed email, and creating a campaign does not', async () => {
  profile = { userId: 'person', emailVerified: false };
  assert.equal((await summary('ads')).next, 'Create a campaign /campaigns/new');
  campaigns = [draft];
  assert.deepEqual(await summary('ads'), { done: [false, true, false, false], next: undefined });
});

test('a campaign that was ever submitted brings the reports back', async () => {
  for (const [status, moderationStatus] of [['paused', 'pending_primary_review'], ['active', 'approved'], ['completed', 'approved'], ['rejected', 'rejected'], ['draft', 'pending_manager_approval']]) {
    campaigns = [draft, { id: 'c2', status, moderationStatus }];
    assert.equal(await summary('ads'), null, status);
  }
  campaigns = [{ id: 'c3', status: 'trash', moderationStatus: 'approved' }];
  assert.equal((await summary('ads')).done[1], false);
});

test('a fact we could not check is never shown as done', async () => {
  profile = new Error('down'); wallet = new Error('down'); campaigns = [draft];
  assert.deepEqual(await summary('ads'), { done: [null, true, null, false], next: 'Open your campaign /campaigns/c1' });
  websites = [site()]; slots = new Error('down');
  assert.deepEqual(await summary('websites'), { done: [null, true, true, true, null], next: undefined });
});

test('a website owner is led from adding the website to a working ad', async () => {
  const at = async (sites, list = []) => { websites = sites; slots = list; return summary('websites'); };
  assert.deepEqual(await at([]), { done: [true, false, false, false, false], next: 'Add your website /publisher/websites?action=new' });
  assert.equal((await at([site({ isVerified: false, policyStatus: 'unverified' })])).next, 'Prove it is yours /publisher/websites/w1#ownership-verification');
  assert.equal((await at([site({ policyStatus: 'testing' })])).next, 'Ask for approval /publisher/websites/w1#paid-ad-approval');
  assert.equal((await at([site({ policyStatus: 'rejected' })])).next, 'See why /publisher/websites/w1#paid-ad-approval');
  assert.equal((await at([site({ policyStatus: 'pending_approval' })])).next, 'Create an ad slot /publisher/websites/w1/slots/new');
  assert.equal((await at([site()], [{ installationStatus: 'unchecked', lifecycleStatus: 'testing' }])).next, 'Get the ad code /publisher/websites/w1/slots');
  assert.equal((await at([site()], [{ installationStatus: 'verified', retiredAt: '2026-12-01T00:00:00Z' }])).next, 'Create an ad slot /publisher/websites/w1/slots/new');
  assert.equal(await at([site()], [{ installationStatus: 'verified' }]), null);
  // Waiting for our check, with everything else done: nothing to press.
  assert.deepEqual(await at([site({ policyStatus: 'pending_approval' })], [{ installationStatus: 'verified' }]), { done: [true, true, true, false, true], next: undefined });
});

test('the steps follow the website that is furthest along', async () => {
  websites = [site({ id: 'old', isSuspended: true }), site({ id: 'new', isVerified: false }), site({ id: 'best', policyStatus: 'testing' })];
  assert.match((await summary('websites')).next, /\/best#/);
});

test('only accounts with nothing to report are asked for their steps', () => {
  const { nothingAdvertisedYet, nothingEarnedYet } = lib('start-steps');
  const ads = (counts, spent = 0, views = 0, alerts = []) => nothingAdvertisedYet({ summary: { campaignCounts: counts, financials: { totalSpentUsd: spent }, performance: { impressions: views } }, alerts });
  const none = { active: 0, paused: 0, underReview: 0 };
  assert.equal(ads(none), true);
  assert.deepEqual([ads({ ...none, active: 1 }), ads(none, 2), ads(none, 0, 3), ads(none, 0, 0, [{}]), ads(undefined)], [false, false, false, false, false]);
  const earned = (clearedUsd, impressions) => nothingEarnedYet({ earnings: { clearedUsd, pendingUsd: 0, withdrawnUsd: 0 }, performance: { impressions } });
  assert.deepEqual([earned(0, 0), earned(1, 0), earned(0, 1)], [true, false, false]);
});

test('the list shows one button, marks finished steps in words and gives way to the reports', async () => {
  const steps = [{ label: 'One', done: true }, { label: 'Two', done: null }, { label: 'Three', done: false, note: 'Do this.', action: { label: 'Go', href: '/go' } },
    { label: 'Four', done: false, action: { label: 'Later', href: '/later' } }];
  let result = steps;
  const load = async () => give(result);
  const open = () => ui.open('components/console/StartHere.tsx', 'StartHere', { title: 'Home', load, help: '/how-to-use', children: 'REPORTS' }, stubs());
  await open();
  assert.match(ui.text(), /One \(done\)/);
  assert.match(ui.text(), /We could not check this/);
  assert.ok(ui.link('Go'));
  assert.equal(ui.link('Later'), undefined);
  assert.doesNotMatch(ui.text(), /REPORTS/);
  // A failed check afterwards keeps the list. A finished setup shows the reports.
  result = new Error('down');
  ui.window.dispatchEvent(new ui.window.Event('focus')); await ui.settle();
  assert.ok(ui.link('Go'));
  result = null;
  ui.window.dispatchEvent(new ui.window.Event('focus')); await ui.settle();
  assert.match(ui.text(), /REPORTS/);
  await ui.reopen();
  result = new Error('down');
  await open();
  assert.match(ui.text(), /REPORTS/);
});

const choose = () => ui.open('components/console/FirstChoice.tsx', 'FirstChoice', {}, stubs(), { localStorage: ui.window.localStorage });
test('a new person is asked once, and can skip', async () => {
  await choose();
  assert.match(ui.text(), /What would you like to do first\?/);
  assert.deepEqual(['Advertise', 'Earn from my website', 'Skip'].map(name => ui.link(name).getAttribute('href')), ['/dashboard', '/publisher', '/dashboard']);
  assert.deepEqual(opened, []);
  await lib('start-place').rememberPlace('promoter');
  await ui.reopen(); await choose();
  assert.deepEqual(opened, ['/publisher']);
});

test('without a remembered place, saved work decides, and an outage opens the dashboard', async () => {
  const place = () => lib('start-place').startPlace();
  websites = [site()];
  assert.equal(await place(), 'promoter');
  campaigns = [draft];
  assert.equal(await place(), 'advertiser');
  campaigns = new Error('down');
  assert.equal(await place(), 'advertiser');
  // Another account on this device does not get this one's place.
  campaigns = []; await lib('start-place').rememberPlace('promoter');
  websites = []; profile = { userId: 'someone-else' };
  assert.equal(await place(), null);
});

test('shared and staff pages do not change the remembered place', () => {
  const { placeOf } = lib('start-place');
  assert.deepEqual(['/dashboard', '/campaigns/new', '/publisher', '/publisher/websites/1', '/start', '/settings', '/admin/overview', '/publishers'].map(placeOf),
    ['advertiser', 'advertiser', 'promoter', 'promoter', null, null, null, null]);
});
