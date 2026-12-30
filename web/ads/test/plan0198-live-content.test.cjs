// PLAN-0198 Phase 2: wording goes live without a review, a save conflict keeps typed values, and staff can stop an ad.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
let dom, root, previous, calls, details, failure, staff, saved;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns/c1', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  calls = []; failure = null; saved = 0;
  details = {
    id: 'c1', title: 'Spring', status: 'active', moderationStatus: 'approved', contentRevision: 3, updatedAt: '2026-12-01T00:00:00Z', budgetUsdCents: 5000,
    pricingModel: 'cpc', costPerClickUsdCents: 20, adStacks: [{ id: 's1', name: 'Header' }],
    creatives: [{ id: 'a1', adStackId: 's1', headline: 'Old headline', bodyText: 'Body', ctaText: 'Buy', adType: 'image', sizePolicy: 'dynamic', reviewStatus: 'approved', destinationUrl: 'https://example.test/' }],
  };
  staff = { contentRevision: 3, reasons: [{ code: 'MISLEADING', label: 'Misleading content' }], ads: [
    { id: 'a1', headline: 'Free money', bodyText: null, ctaText: null, destinationUrl: 'https://example.test/', imageUrl: null, status: 'active',
      lastWordingChange: { changedAt: '2026-12-02T00:00:00Z', headline: 'Spring sale', bodyText: null, ctaText: null } }] };
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const record = name => async (...args) => {
  calls.push([name, ...args]);
  if (failure) { const error = failure; failure = null; throw error; }
  return {};
};
const load = file => require('./fixtures/ui-components.cjs').loadSource(file, {
  '../../../../../shared/ui/datetime/DateTime': { DateTime: ({ value }) => value },
  'ads-api-client': { adsApi: () => ({
    details: async () => details, liveCreativeContent: record('content'), liveSettings: record('settings'),
    approvedAds: async () => staff, stopApprovedAd: record('stop'),
  }) },
  'lib/campaigns-api': { loadCreationCapabilities: async () => ({ geoTargetingEnabled: true }) },
  AdSizePolicy: { AdSizePolicy: ({ onChange }) => h('button', { type: 'button', onClick: () => onChange('selected', ['300x250']) }, 'Pick size') },
  ScheduleEditor: { ScheduleEditor: () => null },
  LocationTargeting: { LocationTargeting: () => null },
  ConsequentialConfirmDialog: { ConsequentialConfirmDialog: ({ open, description, children, confirmLabel, confirmDisabled, onConfirm }) => open
    ? h('div', { role: 'dialog' }, description, children, h('button', { type: 'button', disabled: confirmDisabled, onClick: onConfirm }, 'Confirm ' + confirmLabel)) : null },
});
const button = name => [...document.querySelectorAll('button')].find(element => element.textContent.trim().startsWith(name));
const click = element => React.act(async () => element.click());
const field = label => [...document.querySelectorAll('label')].find(item => item.textContent.startsWith(label)).control;
const type = (element, value) => React.act(async () => {
  const kind = { TEXTAREA: 'HTMLTextAreaElement', SELECT: 'HTMLSelectElement' }[element.tagName] ?? 'HTMLInputElement';
  Object.getOwnPropertyDescriptor(window[kind].prototype, 'value').set.call(element, value);
  element.dispatchEvent(new window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const submit = () => React.act(async () => document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
const conflict = () => Object.assign(new Error('Conflict'), { status: 409 });
const wording = async () => {
  const { AdLiveContent } = load('components/console/AdLiveContent.tsx');
  await React.act(async () => root.render(h(AdLiveContent, { campaign: details, ad: details.creatives[0], onSaving() {}, onSaved() { saved++; } })));
};

test('only the changed wording is sent, and nothing can be saved before a change', async () => {
  await wording();
  assert.equal(button('Save and go live').disabled, true);
  await type(field('Headline'), 'New headline');
  await submit();
  const { requestId, ...body } = calls[0][3];
  assert.ok(requestId);
  assert.deepEqual({ ...body }, { headline: 'New headline', expectedRevision: 3, expectedUpdatedAt: '2026-12-01T00:00:00Z' });
  assert.equal(saved, 1);
});

test('sizes are sent together, and a refused save is explained', async () => {
  await wording();
  await click(button('Pick size'));
  failure = new Error('No matching size.');
  await submit();
  assert.equal(calls[0][3].sizePolicy, 'selected');
  assert.deepEqual([...calls[0][3].allowedPresetIds], ['300x250']);
  assert.match(document.querySelector('.cf-alert--destructive').textContent, /No matching size\./);
  assert.equal(saved, 0);
});

test('a save conflict keeps the typed wording, names what changed, and the next save uses the newer campaign', async () => {
  await wording();
  await type(field('Headline'), 'Mine');
  details = { ...details, updatedAt: '2026-12-03T00:00:00Z', creatives: [{ ...details.creatives[0], bodyText: 'Theirs' }] };
  failure = conflict();
  await submit();
  assert.match(document.body.textContent, /Not saved yet.*Body text\. What you typed is still here/);
  assert.equal(field('Headline').value, 'Mine');
  await submit();
  assert.equal(calls[1][3].expectedUpdatedAt, '2026-12-03T00:00:00Z');
  assert.equal(calls[1][3].bodyText, undefined);
  assert.equal(saved, 1);
});

test('campaign settings also keep typed values after a conflict', async () => {
  const { CampaignLiveSettings } = load('components/console/CampaignLiveSettings.tsx');
  await React.act(async () => root.render(h(CampaignLiveSettings, { campaign: details, onSaved: async () => {} })));
  await type(field('Campaign name'), 'Mine');
  details = { ...details, updatedAt: '2026-12-03T00:00:00Z', dailyBudgetUsdCents: 900 };
  failure = conflict();
  await submit();
  assert.match(document.body.textContent, /Changed since you opened this page: Daily budget\./);
  assert.equal(field('Campaign name').value, 'Mine');
  await submit();
  assert.equal(calls[1][2].expectedUpdatedAt, '2026-12-03T00:00:00Z');
});

test('staff see the earlier wording and must choose a reason before stopping an ad', async () => {
  const { StaffApprovedAds } = load('components/console/StaffApprovedAds.tsx');
  await React.act(async () => root.render(h(StaffApprovedAds, { campaignId: 'c1' })));
  assert.match(document.body.textContent, /Free money/);
  assert.match(document.body.textContent, /Before: Spring sale/);
  await click(button('Stop ad'));
  assert.equal(button('Confirm').disabled, true);
  await type(field('Reason shown'), 'MISLEADING');
  await click(button('Confirm'));
  assert.equal(calls[0][1], 'a1');
  assert.equal(calls[0][2].reasonCode, 'MISLEADING');
  assert.match(document.body.textContent, /Free money was stopped/);
});
