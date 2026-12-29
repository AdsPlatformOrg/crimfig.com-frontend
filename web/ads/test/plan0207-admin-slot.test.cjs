// PLAN-0207: the admin ad slot page, its ad code, and the links that lead to it. All data is made up.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');
const { loadSource } = require('./fixtures/ui-components.cjs');

const slotId = '11111111-1111-4111-8111-111111111111', siteId = '22222222-2222-4222-8222-222222222222', ownerId = '33333333-3333-4333-8333-333333333333';
const slot = { id: slotId, label: 'Article top', slotTagId: 'cf-slot-network-demo', slotType: 'hybrid', format: 'general', responsive: true,
  allowedPresetIds: null, lifecycleStatus: 'testing', installationStatus: 'verified', manualReviewStatus: 'approved', retiredAt: null };
const website = { id: siteId, label: 'news.example.test', verificationStatus: 'verified', verificationExpiresAt: '2027-12-01T00:00:00.000Z', policyStatus: 'approved', isActive: true, isSuspended: false };
const counts = { serves: 10, renders: 9, impressions: 8, viewable: 4, clicks: 2, ctr: 25 };
const gate = { gateCode: 'WEBSITE_SUITABILITY', status: 'pending', explanation: 'Website review is waiting.', owner: 'Moderation', source: 'Website review', action: 'review_website', observedAt: null };
const embed = { sdkSnippet: '<script src="/embed.js"></script>', slotSnippet: '<ins data-ad-slot="cf-slot-network-demo"></ins>', htmlSnippet: '<ins></ins><script></script>',
  nextJsSnippet: '<CrimFigAdSlot />', domain: website.label, ownershipVerified: true, retired: false };

let ui, sent, copied, state;
beforeEach(() => {
  ui = dom.page('https://ads.example.test/admin/ad-slots/' + slotId);
  sent = []; copied = [];
  state = { slot, website, embed, check: {}, decisions: { items: [], total: 0 },
    items: [
      { ...counts, id: 'h1', inventoryClass: 'house', label: 'Try Crimfig' },
      { ...counts, id: 'p1', inventoryClass: 'paid', label: 'Buy shoes', campaignId: 'c1', campaignTitle: 'Shoes sale' },
      { ...counts, id: 'd1', inventoryClass: 'direct', label: 'Local bakery', serves: 0 },
    ] };
  Object.defineProperty(ui.window.navigator, 'clipboard', { configurable: true, value: { writeText: async text => { copied.push(text); } } });
});
afterEach(() => ui.close());

const sessionFetch = async (path, init = {}) => {
  sent.push({ path, method: init.method ?? 'GET', body: init.body && JSON.parse(init.body) });
  const data = path.includes('/analytics') ? { subject: { slotId: state.slot, websiteId: state.website, promoterId: { id: ownerId, name: 'Ada News' } }, readiness: { version: 1, evaluatedAt: '2026-12-29T10:00:00.000Z', gates: [gate] },
      summary: counts, items: state.items, series: [], inventory: [], page: 1, total: state.items.length, limit: 25, asOf: '2026-12-29T10:00:00.000Z', definitions: {} }
    : path.endsWith('/embed') ? state.embed : path.includes('/auction-decisions') ? state.decisions : path.endsWith('/check-installation') ? state.check : { ok: true };
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ status: 'success', data }) };
};
const stubs = { 'lib/session': { sessionFetch }, 'lib/ads-api-client': { adsApi: () => ({}) }, 'localization/LocalizationProvider': { useLanguage: () => ({ locale: 'en' }) }, 'next/link': dom.link };
const open = () => ui.open('components/console/AdminSlotPage.tsx', 'AdminSlotPage', { slotId }, stubs);
const posts = () => sent.filter(item => item.method === 'POST');
const href = name => ui.link(name)?.getAttribute('href');

test('the heading names the slot, its website and its owner, with links', async () => {
  await open();
  assert.equal(ui.window.document.querySelector('h1').textContent, 'Article top');
  assert.equal(href('news.example.test'), `/admin/websites/review/${siteId}`);
  assert.equal(href('Ada News'), `/admin/promoters/${ownerId}/performance`);
  assert.match(ui.text(), /Network and sponsor ads/);
  assert.match(ui.text(), /cf-slot-network-demo/);
  assert.doesNotMatch(ui.text(), /telemetry|beacon|lifecycle|Transition|Inst:|House Ads.*Reporting|Slot format/i);
});

test('staff copy the code, and one message for the client, from the staff address', async () => {
  await open();
  assert.ok(sent.some(item => item.path === `/api/v1/admin/ads/slots/${slotId}/embed` && item.method === 'GET'));
  assert.equal(sent.some(item => item.path.includes('/publisher/')), false, 'never the owner address');
  assert.deepEqual([...ui.window.document.querySelectorAll('[role="tab"]')].map(item => item.textContent), ['HTML', 'React / Next.js', 'WordPress']);
  await ui.click(ui.window.document.querySelector('[aria-label="Copy Slot markup"]'));
  assert.equal(copied[0], embed.slotSnippet);
  await ui.click(ui.button('Copy instructions for client'));
  for (const part of [embed.slotSnippet, embed.sdkSnippet, '[crimfig_ad slot="cf-slot-network-demo"]', 'news.example.test']) assert.ok(copied[1].includes(part), part);
  assert.match(ui.text(), /Copied\. Paste it into your message/);
});

test('when copying is blocked the message is shown to copy by hand', async () => {
  Object.defineProperty(ui.window.navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('blocked'); } } });
  await open();
  await ui.click(ui.button('Copy instructions for client'));
  assert.match(ui.named('Instructions for client').value, /cf-slot-network-demo/);
  assert.doesNotMatch(ui.text(), /Copied\./);
});

test('unverified ownership and a retired slot are shown beside the code', async () => {
  state.embed = { ...embed, ownershipVerified: false };
  await open();
  assert.match(ui.text(), /Website ownership is not verified/);
  await ui.reopen();
  state.slot = { ...slot, retiredAt: '2026-12-01T00:00:00.000Z' };
  state.embed = { ...embed, retired: true };
  await open();
  assert.match(ui.text(), /This slot is retired/);
  for (const name of ['Copy instructions for client', 'Activate slot', 'Check ad code', 'Block sponsor ads']) assert.equal(ui.button(name), undefined, name);
});

test('checking the code shows the real answer and never breaks the page', async () => {
  state.check = { isInstalled: false, changed: false, installationStatus: 'verified', serveCount: 0 };
  await open();
  await ui.click(ui.button('Check ad code'));
  assert.match(ui.text(), /No ad views in the last 24 hours/);
  assert.match(ui.text(), /Nothing was changed/);
  state.check = { isInstalled: true, changed: true, installationStatus: 'verified', serveCount: 4 };
  await ui.click(ui.button('Check ad code'));
  assert.match(ui.text(), /The ad code is working/);
});

test('Activate follows the website\'s real approval and says what is missing', async () => {
  await open();
  assert.equal(ui.button('Activate slot').disabled, false);
  for (const [change, message] of [[{ policyStatus: 'rejected' }, /website was rejected/], [{ policyStatus: 'pending_approval' }, /waiting for approval/], [{ verificationExpiresAt: null }, /ownership is not verified/], [{ isSuspended: true }, /website is suspended/]]) {
    await ui.reopen();
    state.website = { ...website, ...change };
    await open();
    assert.equal(ui.button('Activate slot').disabled, true);
    assert.match(ui.text(), message);
  }
});

test('the checks are written for staff and link to the website review', async () => {
  await open();
  assert.match(ui.text(), /Can this slot show paid ads\?/);
  assert.doesNotMatch(ui.text(), /your campaign/i);
  assert.match(ui.text(), /Website review is waiting/);
  assert.equal(href('Open suitability review'), `/admin/websites/review/${siteId}`);
});

test('the table shows house, paid and sponsor ads', async () => {
  await open();
  const rows = [...ui.window.document.querySelectorAll('tbody tr')].map(row => row.textContent);
  assert.equal(rows.length, 3);
  assert.match(rows[0], /Try Crimfig/); assert.match(rows[1], /Buy shoes.*Shoes sale/); assert.match(rows[2], /Local bakery.*Not counted/);
  assert.equal(href('Buy shoes'), '/admin/campaigns/readiness/c1');
});

test('an old link cannot hide ads with a filter this page does not show', async () => {
  ui.window.history.replaceState(null, '', '?format=video&creativeId=x&range=30d');
  await open();
  assert.match(sent.find(item => item.path.includes('/analytics')).path, /analytics\?range=30d$/);
});

test('sponsor ads can be blocked with a reason and allowed again', async () => {
  await open();
  await ui.click(ui.button('Block sponsor ads'));
  assert.equal(ui.button('Confirm: block sponsor ads').disabled, true);
  await ui.set(ui.named('Reason'), 'A sponsor ad is misleading');
  await ui.click(ui.button('Confirm: block sponsor ads'));
  assert.deepEqual(posts(), [{ path: `/api/v1/admin/ads/slots/${slotId}/direct-review`, method: 'POST', body: { decision: 'rejected', reason: 'A sponsor ad is misleading' } }]);
  await ui.reopen(); sent = [];
  state.slot = { ...slot, manualReviewStatus: 'rejected', reviewReason: 'Unsafe sponsor' };
  await open();
  assert.match(ui.text(), /Blocked\. Reason: Unsafe sponsor/);
  await ui.click(ui.button('Allow sponsor ads'));
  assert.deepEqual(posts()[0].body, { decision: 'approved' });
  await ui.reopen();
  state.slot = { ...slot, slotType: 'network' };
  await open();
  assert.equal(ui.button('Block sponsor ads'), undefined);
});

test('ad decisions load only when opened and give readable reasons', async () => {
  state.decisions = { items: [{ requestId: 'r1', createdAt: '2026-12-29T09:00:00.000Z', inventoryClass: 'house', excludedCandidates: [{ reasonCode: 'WEBSITE_POLICY_NOT_APPROVED' }] }], total: 1 };
  await open();
  assert.equal(sent.some(item => item.path.includes('auction-decisions')), false);
  const section = [...ui.window.document.querySelectorAll('details')].find(item => item.textContent.startsWith('Why ads did'));
  section.open = true;
  await ui.settle(); await ui.settle();
  assert.ok(sent.some(item => item.path.includes('slotTagId=cf-slot-network-demo')));
  assert.equal(href('View details'), '/admin/auction-logs/r1');
  assert.match(section.textContent, /The website is not approved for paid ads/);
});

test('the ad slot list links each slot to this page', async () => {
  state.items = [{ ...counts, id: slotId, label: 'Article top', renderRate: 90 }];
  ui.window.history.replaceState(null, '', '/admin/ad-slots?range=30d&format=video');
  await ui.open('components/console/AdminPerformanceView.tsx', 'AdminPerformanceView', { kind: 'slots' }, stubs);
  assert.equal(href('Article top'), `/admin/ad-slots/${slotId}?range=30d`);
});

test('every reason the ad server records has plain words', () => {
  const { auctionReason } = loadSource('lib/auction-reasons.ts');
  assert.equal(auctionReason(undefined), undefined);
  for (const code of ['WEBSITE_POLICY_NOT_APPROVED', 'SOMETHING_NEW']) assert.doesNotMatch(auctionReason(code), /[A-Z]{2,}_|_/);
});
