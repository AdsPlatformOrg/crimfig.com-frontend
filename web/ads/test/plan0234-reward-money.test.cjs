const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { loadSource } = require('./fixtures/load-source.cjs');
const { rewardMoney, request, row } = require('./fixtures/reward-money.cjs');

const money = '/api/v1/admin/rewards/money', codes = '/api/v1/auth/platform-access/action-confirmations';
const ok = data => ({ ok: true, status: 200, json: async () => ({ status: 'success', data }) });
const refused = (status, message, code) => ({ ok: false, status, json: async () => ({ status: 'error', message, code }) });
let root, dom;
afterEach(async () => { await React.act(async () => root?.unmount()); dom?.window.close(); root = dom = undefined; });
async function mount(answers, replies = {}) {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const calls = [], sessionFetch = async (url, init) => {
    if (init?.method !== 'POST') return url === `${codes}/status` ? ok({ authenticator: 'ready', readyFrom: null }) : ok(answers.length > 1 ? answers.shift() : answers[0]);
    calls.push({ url, body: JSON.parse(init.body) }); return replies[url] ?? ok({ impact: [row('x', 1, 2)] });
  };
  const { RewardMoney } = loadSource('components/console/RewardMoney.tsx', { 'lib/session': { sessionFetch }, LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) } });
  root = require('react-dom/client').createRoot(document.getElementById('root'));
  await React.act(async () => root.render(React.createElement(RewardMoney)));
  const button = label => [...document.querySelectorAll('button')].find(item => item.textContent === label || item.getAttribute('aria-label') === label);
  const press = label => React.act(async () => button(label).click());
  const type = (selector, value) => React.act(async () => {
    const field = document.querySelector(selector); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, value); field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  return { calls, button, press, type, text: () => document.body.textContent, confirm: async () => { await type('input[autocomplete="one-time-code"]', '123456'); await press('Confirm'); } };
}

test('your own request and one you may not approve have no Approve button', async () => {
  const view = await mount([rewardMoney({ changes: [request({ own: true, canApprove: false }), request({ id: '00000000-0000-4000-8000-000000000333', canApprove: false })] })]);
  assert.equal(view.button('Approve'), undefined); assert.ok(view.button('Take back')); assert.match(view.text(), /A different Platform Admin with Ads Finance or Withdrawal approvals must decide/);
});
test('someone without the permission cannot pause refills', async () => {
  const view = await mount([rewardMoney({ can: { ask: true, approve: false, pause: false } })]);
  assert.equal(view.button('Pause all refills'), undefined); assert.ok(view.button('See old and new numbers'));
});
test('an approval sends the numbers that were shown, and changed numbers must be read again', async () => {
  const changed = request({ numbers: 'b'.repeat(64), numbersChanged: true, impact: [row('Bonus ads: left to give', 2500, 3500)] }), url = `${money}/changes/${changed.id}/approve`;
  const view = await mount([rewardMoney({ changes: [request()] }), rewardMoney({ changes: [changed] })], { [url]: refused(409, 'The numbers changed while you were reading.', 'NUMBERS_CHANGED') });
  await view.press('Approve'); assert.equal(view.calls.length, 0); await view.confirm();
  assert.deepEqual(view.calls[0].body.details, { changeId: changed.id, numbers: 'a'.repeat(64) }); assert.equal(view.calls[0].body.kind, 'reward_change_approve');
  assert.deepEqual(view.calls[1], { url, body: { requestId: view.calls[0].body.requestId, numbers: 'a'.repeat(64) } });
  assert.match(view.text(), /The numbers changed while you were reading/); assert.match(view.text(), /\$25\.00\$35\.00/); assert.ok(view.button('Approve'));
});
test('a request that the pots cannot carry explains why and cannot be approved', async () => {
  const view = await mount([rewardMoney({ changes: [request({ impact: null, numbers: null, problem: 'Bonus ads has $1.00 left to give.' })] })]);
  assert.equal(view.button('Approve'), undefined); assert.ok(view.button('Refuse')); assert.match(view.text(), /Bonus ads has \$1\.00 left to give/);
});
test('refusing needs no reason and no code', async () => {
  const view = await mount([rewardMoney({ changes: [request()] }), rewardMoney()]);
  await view.press('Refuse'); assert.match(view.text(), /Reason \(optional\)/); await view.press('Refuse');
  assert.deepEqual(view.calls, [{ url: `${money}/changes/${request().id}/close`, body: { reason: 'No reason given' } }]); assert.match(view.text(), /Refused\./);
});
test('one pot can be paused with a code', async () => {
  const view = await mount([rewardMoney()]); await view.press('Pause refills: Bonus ads'); assert.equal(view.calls.length, 0); await view.confirm();
  assert.equal(view.calls[0].body.kind, 'reward_refills'); assert.deepEqual(view.calls[1].body, { requestId: view.calls[0].body.requestId, pot: 'promotional_ad_reserve', paused: true, reason: 'No reason given' });
  assert.match(view.text(), /Bonus ads: refills are paused/);
});
test('the pots say what is left, promised and kept for safety, and who waits', async () => {
  const view = await mount([rewardMoney({ waiting: { people: 2, costCents: 550 } })]);
  assert.match(view.text(), /\$20\.00 left to give.*Total\$47\.50Already promised\$27\.50.*Days left12/); assert.match(view.text(), /Kept for safety\$100\.00/); assert.match(view.text(), /2 people are waiting to claim/); assert.match(view.text(), /A day: No limit\. 30 days: \$90\.00/);
});
test('an advertiser whose claim must wait reads nothing about money pots', async () => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const data = { evaluatedAt: '2027-01-02T09:00:00Z', monetaryProgram: { status: 'active', reason: 'Claim when ready.' }, achievements: [], definitions: [{ tier: 'A1', title: 'First campaign', requirement: 'Spend $5', state: 'CLAIMABLE', bonusCreditCents: 500 }],
    progress: { totalCampaigns: 1, completedCampaignsAwaitingVerification: 0, verifiedCompletedCampaigns: 1, eligibleClearedSpendCents: 500, explanation: '' } };
  const sessionFetch = async (_url, init) => init?.method === 'POST' ? refused(409, 'You can claim this soon.', 'CLAIM_WAITING') : ok(data);
  const { AdvertiserMilestonesCard } = loadSource('components/console/AdvertiserMilestonesCard.tsx', { 'lib/session': { sessionFetch }, LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) }, 'next/link': { __esModule: true, default: 'a' } });
  root = require('react-dom/client').createRoot(document.getElementById('root')); await React.act(async () => root.render(React.createElement(AdvertiserMilestonesCard)));
  await React.act(async () => document.querySelector('input[type="checkbox"]').click());
  await React.act(async () => [...document.querySelectorAll('button')].find(item => /Claim \$5/.test(item.textContent)).click());
  const text = document.body.textContent; assert.match(text, /You can claim this soonWe saved your place and will email you/); assert.doesNotMatch(text, /Could not claim|\bpot\b|reserve|refill/i);
  assert.equal([...document.querySelectorAll('button')].some(item => /^Claim/.test(item.textContent)), false);
});
