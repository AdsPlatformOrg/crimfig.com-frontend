const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const React = require('react');
const { loadSource } = require('./fixtures/load-source.cjs');
const LocalizationProvider = { useLanguage: () => ({ locale: 'en' }) };

let root, dom;
afterEach(async () => { await React.act(async () => root?.unmount()); dom?.window.close(); });
async function mount(file, name, respond) {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { createRoot } = require('react-dom/client');
  const calls = [];
  const apiData = async (path, init) => { calls.push({ path, body: init?.body && JSON.parse(init.body) }); return respond(path, init); };
  const link = { __esModule: true, default: props => React.createElement('a', props) };
  const component = loadSource(file, { LocalizationProvider, 'next/link': link, 'lib/api-data': { apiData, arrayData: value => { assert.ok(Array.isArray(value)); return value; }, jsonBody: value => ({ method: 'POST', body: JSON.stringify(value) }) } })[name];
  root = createRoot(document.getElementById('root'));
  await React.act(async () => root.render(React.createElement(component)));
  const text = () => document.body.textContent;
  const button = label => [...document.querySelectorAll('button')].find(item => (item.getAttribute('aria-label') ?? item.textContent) === label);
  const press = label => React.act(async () => button(label).click());
  const type = (selector, value) => React.act(async () => {
    const field = document.querySelector(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, value);
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  return { calls, text, button, press, type };
}
const at = '2026-12-28T10:00:00Z';
const signals = { high_signals: ['publisher_ctr_spike'], supporting_signals: ['single_advertiser_concentration'] };
const hold = { id: 'hold-1', domain: 'news.example', event_count: 10, billed_count: 2, visitor_count: 12, click_count: 10, created_at: at, ...signals };
const audit = {
  account: { id: 'p1', display_name: 'News Ltd', email: 'owner@news.example', trust_score: 60, is_suspended: false, suspension_reason: null, domains: [] },
  websites: [{ id: 'w1', domain: 'news.example', trust_score: 50 }], clicksLast30Days: { total: 12, accepted: 11, rejected: 1 },
  rejectedByReason: [{ reason: 'SAME_NETWORK_CLICK', domain: 'news.example', clicks: 1, last_at: at }],
  cohorts: [{ id: 'c1', domain: 'news.example', status: 'rejected', event_count: 11, created_at: at, resolved_at: at, resolution_note: 'Group clicks', reviewer_email: 'staff@example.test', ...signals }],
  scoreHistory: [{ entity_type: 'website', domain: 'news.example', from_state: '70', to_state: '50', reason: 'Held clicks rejected after review', created_at: at, actor_email: 'staff@example.test' }],
};
const page = 'app/(workspace)/admin/traffic-quality/page.tsx';
const respond = path => path.endsWith('/holds') ? [hold] : path.includes('/accounts?') ? [{ ...audit.account, domains: ['news.example'] }] : path.endsWith('/publishers/p1') ? audit : path.endsWith('/publishers') ? [] : { id: 'hold-1' };

test('staff see held clicks in plain words and must confirm a rejection with a reason', async () => {
  const view = await mount(page, 'default', respond);
  assert.match(view.text(), /news\.example.*10 clicks held.*Far more clicks than normal · Most clicked the same advertiser.*2 were already charged/);
  await view.press('Reject clicks');
  assert.equal(view.button('Reject clicks').disabled, true);
  await view.press('Cancel');
  await view.press('Reject clicks');
  await view.type('textarea', 'Coordinated group clicks');
  await view.press('Reject clicks');
  assert.deepEqual(view.calls.at(-1), { path: '/api/v1/admin/ads/traffic-quality/quarantine/hold-1/resolve', body: { decision: 'rejected', note: 'Coordinated group clicks' } });
  assert.match(document.querySelector('[role="status"].cf-action-feedback').textContent, /10 clicks on news\.example rejected/);
  assert.match(view.text(), /Nothing is waiting/);
});

test('a failed decision stays on screen and can be retried', async () => {
  const view = await mount(page, 'default', path => { if (path.endsWith('/resolve')) throw new Error('You do not have permission for this action.'); return respond(path); });
  await view.press('Approve clicks');
  await view.press('Approve clicks');
  assert.match(document.querySelector('[role="alert"]').textContent, /not confirmed.*do not have permission/);
  assert.match(view.text(), /10 clicks held/);
  assert.equal(view.button('Approve clicks').disabled, false);
});

test('a load failure is not shown as an empty queue', async () => {
  const view = await mount(page, 'default', () => { throw new Error('Service down'); });
  assert.match(document.querySelector('[role="alert"]').textContent, /Service down/);
  assert.doesNotMatch(view.text(), /Nothing is waiting/);
});

test('staff can answer a ticket from the account audit', async () => {
  const view = await mount(page, 'default', respond);
  await view.type('input', 'owner@news.example');
  await view.press('Find account');
  assert.equal(view.calls.at(-1).path, '/api/v1/admin/ads/traffic-quality/accounts?search=owner%40news.example');
  await view.press('Open audit for owner@news.example');
  assert.match(view.text(), /Account trust score60.*Clicks, last 30 days12.*Accepted11.*Not paid1/);
  assert.match(view.text(), /Another click from the same network within 24 hours · 1/);
  assert.match(view.text(), /Rejected · 11 clicks.*Decided by staff@example\.test: Group clicks/);
  assert.match(view.text(), /news\.example: 70 to 50/);
});

test('publishers see only whether the account is active, even if an old API still sends a score', async () => {
  const card = ['components/console/PromoterQualityCard.tsx', 'PromoterQualityCard'];
  const active = await mount(...card, () => ({ isSuspended: false, suspensionReason: null, trustScore: 41, invalidInteractions: 9, invalidRatePct: 30 }));
  assert.match(active.text(), /account is active/);
  assert.equal(document.querySelector('a').getAttribute('href'), '/support?workspace=promoter&topic=account');
  assert.doesNotMatch(active.text(), /41|30|score|invalid|flagged|filtered|review/i);
  await React.act(async () => root.unmount());
  const stopped = await mount(...card, () => ({ isSuspended: true, suspensionReason: 'Unverified identity' }));
  assert.match(stopped.text(), /suspended.*Unverified identity/);
});
