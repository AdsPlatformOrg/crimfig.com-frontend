// PLAN-0198 Phase 3: a live campaign asks for a new category, and two staff reviews decide.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
let dom, root, previous, calls, change, queue, failure;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  calls = []; change = null; failure = null;
  queue = { reasons: [{ code: 'PROHIBITED', label: 'Prohibited material' }], items: [
    { id: 'r1', campaignId: 'c1', campaignTitle: 'Spring', contentRevision: 3, currentCategory: 'Retail', toCategory: 'Finance', status: 'pending', createdAt: '2026-12-01T00:00:00Z' }] };
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const answer = (name, result) => async (...args) => {
  calls.push([name, ...args]);
  if (failure) throw failure;
  return result(...args);
};
const load = file => require('./fixtures/ui-components.cjs').loadSource(file, {
  'next/link': { __esModule: true, default: ({ href, children }) => h('a', { href }, children) },
  'lib/ads-api-client': { adsApi: () => ({
    categoryChange: async () => ({ change }),
    requestCategoryChange: answer('request', (id, body) => ({ change: { toCategory: body.category, status: 'pending' } })),
    withdrawCategoryChange: answer('withdraw', () => ({ change: null })),
    categoryChanges: async () => queue,
    reviewCategoryChange: answer('review', (id, body) => { queue = { ...queue, items: [] }; return { status: body.decision === 'rejected' ? 'rejected' : body.stage === 'manager' ? 'approved' : 'pending_manager_approval', toCategory: 'Finance' }; }),
  }) },
  ConsequentialConfirmDialog: { ConsequentialConfirmDialog: ({ open, description, children, confirmLabel, confirmDisabled, onConfirm }) => open
    ? h('div', { role: 'dialog' }, description, children, h('button', { type: 'button', disabled: confirmDisabled, onClick: onConfirm }, 'Confirm ' + confirmLabel)) : null },
});
const button = name => [...document.querySelectorAll('button')].find(element => element.textContent.trim().startsWith(name));
const click = element => React.act(async () => element.click());
const choose = (label, value) => React.act(async () => {
  const element = [...document.querySelectorAll('label')].find(item => item.textContent.startsWith(label)).control;
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(element, value);
  element.dispatchEvent(new window.Event('change', { bubbles: true }));
});
const submit = () => React.act(async () => document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
const owner = async () => {
  const { CampaignCategoryChange } = load('components/console/CampaignCategoryChange.tsx');
  await React.act(async () => root.render(h(CampaignCategoryChange, { campaign: { id: 'c1', category: 'Retail', contentRevision: 3 } })));
};
const staff = async () => {
  const { StaffCategoryChanges } = load('components/console/StaffCategoryChanges.tsx');
  await React.act(async () => root.render(h(StaffCategoryChanges)));
};

test('an advertiser sends a new category, sees it waiting and can withdraw it', async () => {
  await owner();
  assert.equal(button('Send for review').disabled, true);
  assert.ok(![...document.querySelectorAll('option')].some(option => option.value === 'Retail'));
  await choose('New category', 'Finance');
  await submit();
  assert.equal(calls[0][2].category, 'Finance');
  assert.equal(calls[0][2].expectedRevision, 3);
  assert.match(document.body.textContent, /New category in review: Finance.*keep running with Retail/);
  assert.equal(button('Send for review'), undefined);
  await click(button('Withdraw'));
  assert.equal(calls[1][0], 'withdraw');
  assert.ok(button('Send for review'));
});

test('a rejected category shows why, and another can be sent', async () => {
  change = { toCategory: 'Finance', status: 'rejected', reason: 'Prohibited material', advertiserNote: 'No licence shown' };
  await owner();
  assert.match(document.body.textContent, /Finance was not approved.*Prohibited material\. No licence shown/);
  await choose('New category', 'Health');
  failure = new Error('This campaign changed.');
  await submit();
  assert.match(document.body.textContent, /Category not changed.*This campaign changed\./);
});

test('staff approve each stage, and nothing shows when no request is waiting', async () => {
  queue.items[0].status = 'pending_manager_approval';
  await staff();
  assert.match(document.body.textContent, /Retail → Finance.*Review 2 of 2/);
  await click(button('Approve'));
  assert.equal(calls[0][2].stage, 'manager');
  assert.match(document.body.textContent, /Spring now uses Finance/);
  await React.act(async () => root.render(null));
  await staff();
  assert.equal(document.getElementById('root').textContent, '');
});

test('staff must choose a reason before rejecting', async () => {
  await staff();
  await click(button('Reject'));
  assert.equal(button('Confirm').disabled, true);
  await choose('Reason shown', 'PROHIBITED');
  await click(button('Confirm'));
  assert.equal(calls[0][2].stage, 'primary');
  assert.equal(calls[0][2].decision, 'rejected');
  assert.equal(calls[0][2].reasonCode, 'PROHIBITED');
  assert.match(document.body.textContent, /Spring keeps its category/);
});
