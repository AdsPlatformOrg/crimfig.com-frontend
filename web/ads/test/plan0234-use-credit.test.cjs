// PLAN-0234: "Use it on a campaign" opens a new campaign that is paid with ad credit and never costs more than the credit.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');

let ui, credit, oldFetch;
beforeEach(() => {
  oldFetch = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ data: { bonusWallet: { availableBonusCreditCents: credit } } }) });
});
afterEach(() => { ui.close(); global.fetch = oldFetch; });

async function budgetStep(url) {
  ui = dom.page(url);
  Object.defineProperty(ui.window, 'crypto', { value: globalThis.crypto, configurable: true });
  await ui.open('components/console/CampaignCreationWizard.tsx', 'CampaignCreationWizard', { onCancel() {}, onSuccess() {} }, {
    'next/link': dom.link,
    '@crimfig/api-client': { ApiError: class extends Error {} },
    'lib/session': { dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner' }), getSnapshot: () => ({ status: 'authenticated', identityVersion: 1 }) }) },
    'lib/ads-api-client': { adsApi: () => ({}) },
    'lib/campaigns-api': { CampaignWorkflowError: class extends Error {}, loadCreationCapabilities: async () => ({ geoTargetingEnabled: true }) },
    'lib/billing-api': { fetchBillingOverview: async () => ({ wallet: { availableUsd: 3 }, escrows: [] }) },
    'lib/locations-api': { getLocation: async () => null },
    'shared/ui/origins': { ecosystemOrigin: () => 'https://billing.example.test' },
    AdStackEditor: { AdStackEditor: () => null, createStackDraft: n => ({
      key: 's' + n, id: 'stack-' + n, name: 'Stack', schedule: { version: 1, mode: 'inherit' }, geoMode: 'inherit', locations: [], targetDevices: [],
      ads: [{ adType: 'image', headline: '', destinationUrl: 'https://shop.example.test/', mediaAssetId: 'asset', sizePolicy: 'dynamic', allowedPresetIds: [], imageUrl: '/a.webp' }],
    }) },
    'lib/campaign-editor': { hydrateCampaign: () => ({ stacks: [] }), editorRecoveryScope: owner => owner, submitNotice: () => '' },
    LocationTargeting: { LocationTargeting: () => null },
    MediaPreview: { MediaPreview: () => null },
  }, { fetch: global.fetch });
  await ui.set(ui.named('Campaign title'), 'Launch');
  for (let i = 0; i < 3; i++) await ui.click(ui.button('Continue'));
}

test('the link from the rewards page chooses ad credit and keeps the budget within it', async () => {
  credit = 1550;
  await budgetStep('https://ads.example.test/campaigns/new?credit=1');
  assert.equal(ui.named('Fund 100% with Bonus Ad Credit').checked, true);
  assert.equal(ui.named('Total budget').value, '15');
});

test('a normal new campaign is not changed', async () => {
  credit = 1550;
  await budgetStep('https://ads.example.test/campaigns/new');
  assert.equal(ui.named('Fund 100% with Bonus Ad Credit').checked, false);
  assert.equal(ui.named('Total budget').value, '25');
});

test('too little credit changes nothing', async () => {
  credit = 499;
  await budgetStep('https://ads.example.test/campaigns/new?credit=1');
  assert.equal(ui.named('Fund 100% with Bonus Ad Credit'), undefined);
  assert.equal(ui.named('Total budget').value, '25');
});
