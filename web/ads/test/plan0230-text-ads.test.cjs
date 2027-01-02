// PLAN-0230: making, previewing, replacing and allowing text ads. All data is made up.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');

const rules = { headlineMax: 40, bodyMax: 90, buttons: ['Learn more', 'Shop now'] };
const websiteId = '22222222-2222-4222-8222-222222222222', slotId = '11111111-1111-4111-8111-111111111111';
const campaign = { id: 'c1', title: 'Spring', moderationStatus: 'approved', status: 'active', contentRevision: 3, updatedAt: '2027-01-01T00:00:00.000Z',
  adStacks: [{ id: 's1', name: 'Main' }], creatives: [] };
let ui, sent, textAds, slots, adTypes;
beforeEach(() => { ui = dom.page('https://ads.example.test/'); sent = []; textAds = rules; slots = []; adTypes = ['image', 'text']; });
afterEach(() => ui.close());

const save = async (...args) => { sent.push(JSON.parse(JSON.stringify(args))); return { id: 'new' }; };
const api = () => ({ details: async () => campaign, capabilities: async () => ({ supportedAdTypes: ['image'], textAds }), liveCreativeAddition: save, liveCreativeReplacement: save });
const sessionFetch = async (path, init = {}) => {
  if (init.method && init.method !== 'GET') { sent.push([init.method, JSON.parse(init.body)]); return { ok: true, status: 200, json: async () => ({ data: { id: slotId } }) }; }
  return { ok: true, status: 200, json: async () => path.endsWith('/embed') ? { data: { htmlSnippet: '<ins></ins>' } }
    : { data: slots, availableAdTypes: adTypes, websiteStatus: { policyStatus: 'approved', verificationStatus: 'verified', isSuspended: false } } };
};
const stubs = {
  'lib/ads-api-client': { adsApi: api }, 'next/link': dom.link, ImagePreparation: { ImagePreparation: () => 'picture upload' }, HouseSizeSamples: { HouseSizeSamples: () => null },
  'next/navigation': { useParams: () => ({ id: 'c1', stackId: 's1' }), useRouter: () => ({ push() {}, replace() {} }), useSearchParams: () => new URLSearchParams() },
  'lib/session': { sessionFetch, dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner' }) }) },
  AdStationSlotAds: { AdStationSlotAds: () => null }, AdStationSlotSwitch: { AdStationSlotSwitch: () => null }, 'datetime/DateTime': { DateTime: () => null },
  'modal/Modal': { Modal: ({ children, footer, message, onSubmit }) => require('react').createElement('form', { onSubmit }, message, children, footer) },
};
const advert = () => ui.open('app/(workspace)/campaigns/[id]/stacks/[stackId]/adverts/new/page.tsx', 'default', {}, stubs);
const submit = async () => {
  await require('react').act(async () => ui.window.document.querySelector('form').dispatchEvent(new ui.window.Event('submit', { bubbles: true, cancelable: true })));
  await ui.settle();
};

test('while text ads are closed the button stays off', async () => {
  textAds = null;
  await advert();
  assert.equal(ui.button('Text Ads — Coming Soon').disabled, true);
  assert.equal(ui.named('Headline'), undefined);
});

test('bad words and links are explained and nothing is sent', async () => {
  await advert();
  await ui.click(ui.button('Text ad'));
  assert.equal(ui.button('Submit new Advert for review').disabled, true);
  await ui.set(ui.named('Headline'), 'a'.repeat(41));
  await ui.set(ui.named('Website link'), 'https://bola.com/');
  assert.match(ui.text(), /1 too many/);
  await submit();
  assert.match(ui.text(), /40 letters or fewer/);
  await ui.set(ui.named('Headline'), 'Fresh bread');
  await ui.set(ui.named('Website link'), 'http://bola.com/');
  await submit();
  assert.match(ui.text(), /starts with https/);
  assert.equal(sent.length, 0);
});

test('a text ad is previewed in each size and sent without a picture', async () => {
  await advert();
  await ui.click(ui.button('Text ad'));
  await ui.set(ui.named('Headline'), 'Ẹ káàbọ̀ <b>sí</b> ọjà');
  assert.match(ui.text(), /2\d of 40 letters/);
  await ui.set(ui.named('Website link'), 'https://www.bola.com/bread');
  await ui.set(ui.named('Button'), 'Shop now');
  const cards = [...ui.window.document.querySelectorAll('[data-cf-text-ad]')];
  assert.deepEqual(cards.map(card => card.dataset.cfTextAd), ['300x250', '320x100', '320x50']);
  for (const card of cards) {
    assert.match(card.textContent, /^Adbola\.comẸ káàbọ̀ <b>sí<\/b>/);
    assert.equal(card.querySelector('a, b'), null);
  }
  await submit();
  const { requestId, ...body } = sent[0][1];
  assert.ok(requestId);
  assert.deepEqual(body, { expectedRevision: 3, expectedUpdatedAt: campaign.updatedAt, adStackId: 's1', destinationUrl: 'https://www.bola.com/bread', adType: 'text', adFormat: 'card',
    sizePolicy: 'dynamic', headline: 'Ẹ káàbọ̀ <b>sí</b> ọjà', bodyText: '', ctaText: 'Shop now' });
});

test('replacing a text ad sends new words, and only a picture while text ads are closed', async () => {
  const creative = { id: 'a1', campaignId: 'c1', live: true, keepsRunning: true, adType: 'text', headline: 'Old words', bodyText: 'More', ctaText: 'Learn More', destinationUrl: 'https://bola.com/' };
  const open = () => ui.open('components/console/ReplaceCreativeModal.tsx', 'ReplaceCreativeModal', { isOpen: true, creative, onClose() {}, onReplaceSuccess() {} }, stubs);
  await open();
  await ui.set(ui.named('Headline'), 'New words');
  await ui.set(ui.named('Text'), '');
  await submit();
  const { requestId, ...body } = sent[0][2];
  assert.deepEqual(body, { expectedRevision: 1, headline: 'New words', bodyText: '', destinationUrl: 'https://bola.com/', ctaText: 'Learn more', adType: 'text' });
  await ui.reopen();
  textAds = null;
  await open();
  assert.match(ui.text(), /picture upload/);
});

test('an owner can allow text ads, and live slots keep pictures until they do', async () => {
  const slot = { id: slotId, websiteId, name: 'Header', slotTagId: 'tag', slotType: 'network', format: 'general', allowedPresetIds: null, allowedAdTypes: null,
    lifecycleStatus: 'active', installationStatus: 'verified', updatedAt: '2026-12-30T10:00:00.000Z', retiredAt: null };
  slots = [slot];
  const open = mode => ui.open('components/console/WebsiteAdSlots.tsx', 'WebsiteAdSlots', { websiteId, mode, ...(mode === 'detail' ? { slotId } : {}) }, stubs);
  await open('detail');
  assert.equal(ui.named('Picture ads').disabled, true);
  assert.equal(ui.named('Text ads').checked, false);
  await ui.click(ui.button('Save settings'));
  assert.equal('allowedAdTypes' in sent[0][1], false);
  await ui.click(ui.named('Text ads'));
  await ui.click(ui.button('Save settings'));
  assert.deepEqual(sent[1][1].allowedAdTypes, ['image', 'text']);
  await ui.reopen();
  adTypes = ['image'];
  await open('new');
  assert.equal(ui.named('Text ads'), undefined);
  assert.match(ui.text(), /This slot shows image ads/);
  await ui.set(ui.named('Slot name'), 'Sidebar');
  await ui.click(ui.button('Create ad slot'));
  assert.deepEqual(sent[2][1].allowedAdTypes, ['image']);
});
