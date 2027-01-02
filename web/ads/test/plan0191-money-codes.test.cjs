const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { loadSource } = require('./fixtures/load-source.cjs');
const { rewardMoney, row } = require('./fixtures/reward-money.cjs');

const controls = '/api/v1/admin/rewards/controls', money = '/api/v1/admin/rewards/money', codes = '/api/v1/auth/platform-access/action-confirmations';
const overview = (role = 'super_admin') => ({
  actorCapabilities: { canTurnSwitchesOn: role === 'super_admin' },
  limits: { perActionCents: 50000, perDayCents: 100000, confirmationRequired: true },
  switches: [
    { key: 'bonus_ad_delivery', enabled: false, isLockedOff: false, label: 'Bonus ads', description: 'Shows bonus ads' },
    { key: 'house_cfig_earning', enabled: true, isLockedOff: false, label: 'House earning', description: 'Earning' },
  ],
  switchAudit: [], transfers: [], alerts: [],
});
const ok = data => ({ ok: true, status: 200, json: async () => ({ status: 'success', data }) });
const refused = (status, message, code) => ({ ok: false, status, json: async () => ({ status: 'error', message, code }) });

let root, dom;
afterEach(async () => { await React.act(async () => root?.unmount()); dom?.window.close(); root = dom = undefined; });
const ask = 'See old and new numbers';
/** `replies` holds answers for each POST address, used in order. The last one repeats. */
async function mount({ role, access = { authenticator: 'ready', readyFrom: null }, replies = {} } = {}) {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/admin/rewards/controls' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { createRoot } = require('react-dom/client');
  const calls = [];
  const sessionFetch = async (url, init) => {
    if (init?.method !== 'POST') return ok(url === `${codes}/status` ? access : url === money ? rewardMoney() : overview(role));
    if (url === `${money}/preview`) return ok({ impact: [row('Bonus ads: left to give', 2000, 3250)] });
    calls.push({ url, body: JSON.parse(init.body) });
    const list = replies[url]; if (!list) return ok({});
    const reply = list.length > 1 ? list.shift() : list[0];
    if (reply instanceof Error) throw reply;
    return reply;
  };
  const { AdminRewardsControlsView } = loadSource('components/console/AdminRewardsControlsView.tsx', { 'lib/session': { sessionFetch }, LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) } });
  root = createRoot(document.getElementById('root'));
  await React.act(async () => root.render(React.createElement(AdminRewardsControlsView)));
  const button = label => [...document.querySelectorAll('button')].find(item => item.textContent === label);
  const press = label => React.act(async () => button(label).click());
  const type = (selector, value) => React.act(async () => {
    const field = document.querySelector(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, value);
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  const code = 'input[autocomplete="one-time-code"]';
  const field = label => { const found = [...document.querySelectorAll('section[aria-label="Ask for a change"] label')].find(item => item.textContent === label); return `[id="${found.htmlFor}"]`; };
  const openTransfer = async (amount = '12.50', reason = 'Fund promo') => {
    await type(field('Amount, in dollars'), amount); await type(field('Reason (optional)'), reason); await press(ask);
  };
  return { calls, text: () => document.body.textContent, button, press, type, code, field, openTransfer };
}

test('a change needs no reason, and the same saved words are confirmed and sent', async () => {
  const view = await mount();
  await view.openTransfer('12.50', '');
  assert.match(view.text(), /No reason given/);
  await view.type(view.code, '123456'); await view.press('Confirm');
  const [confirm, transfer] = view.calls;
  assert.equal(confirm.body.details.reason, 'No reason given'); assert.equal(transfer.body.reason, 'No reason given');
});

test('a change shows the old and new numbers and is sent only after the code is accepted', async () => {
  const view = await mount();
  assert.match(view.text(), /Up to \$500 at a time and \$1,000 in 24 hours/);
  await view.openTransfer();
  assert.equal(view.calls.length, 0);
  assert.match(view.text(), /Add \$12\.50 to Bonus ads.*ReasonFund promo.*left to give\$20\.00\$32\.50/);
  assert.equal(view.button('Confirm').disabled, true);
  await view.type(view.code, '1'); await view.type(view.code, '1a');
  assert.equal(document.querySelector(view.code).value, '1');
  await view.type(view.code, '012345'); assert.equal(view.calls.length, 0, 'a full code waits for the button'); await view.press('Confirm');
  const [confirm, transfer] = view.calls, details = { change: { type: 'add_money', pot: 'promotional_ad_reserve', amountCents: 1250 }, reason: 'Fund promo' };
  assert.deepEqual(confirm, { url: codes, body: { requestId: confirm.body.requestId, kind: 'reward_change_ask', details, code: '012345' } });
  assert.deepEqual(transfer, { url: `${money}/changes`, body: { ...details, requestId: confirm.body.requestId } });
  assert.match(document.querySelector('.cf-action-feedback').textContent, /Another Platform Admin must approve it/);
  assert.equal(document.querySelector(view.code), null);
  await view.openTransfer('1'); await view.type(view.code, '123456'); await view.press('Confirm');
  assert.notEqual(view.calls[2].body.requestId, confirm.body.requestId);
});

test('a wrong code keeps the action open and moves nothing', async () => {
  const view = await mount({ replies: { [codes]: [refused(403, 'That code was not accepted', 'CODE_REJECTED'), ok({})] } });
  await view.openTransfer(); await view.type(view.code, '111111'); await view.press('Confirm');
  assert.match(view.text(), /That code was not accepted/); assert.match(view.text(), /Add \$12\.50/);
  assert.equal(view.calls.length, 1); assert.equal(document.querySelector(view.code).value, '');
  await view.press('Cancel');
  assert.equal(document.querySelector(view.field('Amount, in dollars')).value, '12.50');
});

test('after a lost answer, trying again sends the same request without another code', async () => {
  const url = `${money}/changes`;
  const view = await mount({ replies: { [url]: [new TypeError('Failed to fetch'), ok({})] } });
  await view.openTransfer(); await view.type(view.code, '123456'); await view.press('Confirm');
  assert.match(view.text(), /not confirmed.*never counts twice/);
  await view.press('Try again');
  assert.deepEqual(view.calls.map(call => call.url), [codes, url, url]); assert.deepEqual(view.calls[1], view.calls[2]);
  assert.match(view.text(), /Another Platform Admin must approve it/);
});

test('changing the form after the request already went through is explained and starts a new request', async () => {
  const url = `${money}/changes`;
  const view = await mount({ replies: { [codes]: [refused(409, 'This request was already used. Start the action again.'), ok({})], [url]: [refused(409, 'This request conflicts with the current state.'), ok({})] } });
  await view.openTransfer(); await view.type(view.code, '123456'); await view.press('Confirm');
  assert.match(view.text(), /An earlier try already went through/); assert.equal(view.button('Try again'), undefined);
  await view.press('Close'); await view.press(ask); await view.type(view.code, '654321'); await view.press('Confirm');
  assert.notEqual(view.calls[2].body.requestId, view.calls[0].body.requestId);
});

test('an expired confirmation asks for a new code, and a limit refusal is shown', async () => {
  const url = `${money}/changes`;
  const view = await mount({ replies: { [url]: [refused(403, 'Confirm this action with a new code from your authenticator app.', 'CONFIRMATION_REQUIRED'), refused(409, 'This passes the $1000 limit for 24 hours. $5.00 is left.')] } });
  await view.openTransfer(); await view.type(view.code, '123456'); await view.press('Confirm');
  assert.match(view.text(), /Confirm this action with a new code/); assert.ok(document.querySelector(view.code));
  await view.type(view.code, '654321'); await view.press('Confirm');
  assert.match(view.text(), /\$5\.00 is left/);
});

test('an amount that is not one is refused before asking for a code', async () => {
  const view = await mount(); await view.openTransfer('-5');
  assert.match(view.text(), /Enter an amount in dollars/); assert.equal(document.querySelector(view.code), null);
  await view.openTransfer('500'); assert.ok(document.querySelector(view.code));
});

test('people without a ready authenticator see what to do', async () => {
  let view = await mount({ access: { authenticator: 'missing', readyFrom: null } }); await view.openTransfer();
  assert.match(view.text(), /Set up an authenticator app first/); assert.match(document.querySelector('.cf-action-feedback a').href, /\/security$/);
  assert.equal(view.button('Confirm'), undefined);
  await React.act(async () => root.unmount()); dom.window.close();
  view = await mount({ access: { authenticator: 'waiting', readyFrom: '2027-01-02T09:00:00Z' } }); await view.openTransfer();
  assert.match(view.text(), /still new.*from .*2027/); assert.equal(document.querySelector(view.code), null);
});

test('finance staff can turn a switch off without a code but not on', async () => {
  const view = await mount({ role: 'ads_finance' });
  assert.equal(view.button('Turn ON'), undefined); assert.match(view.text(), /Only a super admin can turn this on/);
  await view.press('Turn OFF');
  assert.equal(view.calls.length, 1); assert.equal(view.calls[0].body.enabled, false);
  assert.match(view.text(), /House earning is now OFF/);
});

test('a super admin needs a code to turn a switch on', async () => {
  const view = await mount(); await view.press('Turn ON');
  assert.equal(view.calls.length, 0);
  await view.type(view.code, '123456'); await view.press('Confirm');
  assert.equal(view.calls[0].body.kind, 'switch_on');
  assert.deepEqual(view.calls[0].body.details, { key: 'bonus_ad_delivery', reason: view.calls[1].body.reason });
  assert.equal(view.calls[1].url, `${controls}/switches/bonus_ad_delivery`); assert.equal(view.calls[1].body.enabled, true);
});
