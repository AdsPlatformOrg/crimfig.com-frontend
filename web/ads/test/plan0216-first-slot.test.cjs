// PLAN-0216: creating a first ad slot. All data is made up.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');

const websiteId = '22222222-2222-4222-8222-222222222222', slotId = '11111111-1111-4111-8111-111111111111';
const verified = { policyStatus: 'approved', verificationStatus: 'verified', isSuspended: false };
const slot = { id: slotId, websiteId, name: 'Header', slotTagId: 'cf-slot-network-demo', slotType: 'network', format: 'general', allowedPresetIds: null,
  lifecycleStatus: 'testing', installationStatus: 'unchecked', updatedAt: '2026-12-30T10:00:00.000Z', retiredAt: null };
let ui, slots, websiteStatus, sent, opened, refuse;
beforeEach(() => { ui = dom.page('https://ads.example.test/'); slots = []; websiteStatus = verified; sent = []; opened = []; refuse = false; });
afterEach(() => ui.close());

const sessionFetch = async (path, init = {}) => {
  if (init.method === 'POST') {
    sent.push(JSON.parse(init.body));
    return refuse ? { ok: false, status: 400, json: async () => ({ message: 'Not saved' }) } : { ok: true, status: 200, json: async () => ({ data: { id: slotId } }) };
  }
  return { ok: true, status: 200, json: async () => path.endsWith('/embed') ? { data: { htmlSnippet: '<ins></ins>' } } : { data: slots, websiteStatus } };
};
const stubs = { 'lib/session': { sessionFetch, dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner' }) }) }, 'next/link': dom.link,
  'next/navigation': { useRouter: () => ({ push: path => opened.push(path) }) }, HouseSizeSamples: { HouseSizeSamples: () => null },
  AdStationSlotAds: { AdStationSlotAds: () => null }, AdStationSlotSwitch: { AdStationSlotSwitch: () => null } };
const open = props => ui.open('components/console/WebsiteAdSlots.tsx', 'WebsiteAdSlots', { websiteId, ...props }, stubs);
const heading = () => ui.window.document.querySelector('h1').textContent;

test('unverified and suspended websites show the next step, never the form', async () => {
  for (const mode of ['new', 'list']) {
    websiteStatus = { ...verified, verificationStatus: 'pending' };
    await open({ mode });
    assert.equal(ui.named('Slot name'), undefined);
    assert.match(ui.text(), /Verify your website first/);
    assert.equal(ui.link('Verify your website').getAttribute('href'), `/publisher/websites/${websiteId}#ownership-verification`);
    await ui.reopen();
  }
  for (const blocked of [{ isSuspended: true }, { policyStatus: 'suspended' }]) {
    websiteStatus = { ...verified, ...blocked };
    await open({ mode: 'new' });
    assert.equal(ui.named('Slot name'), undefined);
    assert.match(ui.text(), /This website is suspended/);
    await ui.reopen();
  }
});

test('a refused save keeps the typed name, and saving again works', async () => {
  refuse = true;
  await open({ mode: 'new' });
  await ui.set(ui.named('Slot name'), 'Header');
  await ui.click(ui.button('Create ad slot'));
  assert.match(ui.text(), /Not saved/);
  assert.equal(ui.named('Slot name').value, 'Header');
  assert.deepEqual(opened, []);
  refuse = false;
  await ui.click(ui.button('Create ad slot'));
  assert.deepEqual(opened, [`/publisher/websites/${websiteId}/slots/${slotId}?created=1`]);
  assert.deepEqual(sent.map(body => body.name), ['Header', 'Header']);
});

test('a website without slots opens the form, one with slots opens the list', async () => {
  await open({ mode: 'list' });
  assert.equal(heading(), 'Create ad slot');
  assert.ok(ui.named('Slot name'));
  await ui.reopen();
  slots = [slot];
  await open({ mode: 'list' });
  assert.equal(heading(), 'Ad Slots');
  assert.equal(ui.named('Slot name'), undefined);
  assert.equal(ui.link('Create ad slot').getAttribute('href'), `/publisher/websites/${websiteId}/slots/new`);
});

test('a repeated name warns but can be saved', async () => {
  slots = [slot, { ...slot, id: websiteId, name: 'Old', retiredAt: '2026-12-01T00:00:00.000Z' }];
  await open({ mode: 'new' });
  await ui.set(ui.named('Slot name'), 'old');
  assert.doesNotMatch(ui.text(), /already have a slot/, 'a stopped slot does not count');
  await ui.set(ui.named('Slot name'), ' header ');
  assert.match(ui.text(), /already have a slot with this name/);
  await ui.click(ui.button('Create ad slot'));
  assert.equal(sent[0].name, 'header');
});

test('a new slot opens with its code, and a confirmed one keeps it closed', async () => {
  slots = [slot];
  await open({ mode: 'detail', slotId, created: true });
  assert.match(ui.text(), /Ad slot created\./);
  assert.match(ui.text(), /300 or more is best/);
  assert.ok(ui.window.document.querySelector('[aria-label="Copy Website code"]'));
  await ui.reopen();
  slots = [{ ...slot, installationStatus: 'verified' }];
  await open({ mode: 'detail', slotId, created: true });
  assert.doesNotMatch(ui.text(), /Ad slot created/);
  assert.equal(ui.window.document.querySelector('[aria-label="Copy Website code"]'), null);
});
