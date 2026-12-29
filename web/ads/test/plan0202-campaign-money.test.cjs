// PLAN-0202: a budget refusal must not lock the campaign form. An unclear result still must.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const React = require('react');
const dom = require('./fixtures/dom.cjs');

class ApiError extends Error {
  constructor(status, code, outcome = 'rejected') { super('Request refused'); Object.assign(this, { status, code, outcome }); }
}
const key = 'crimfig:campaign-draft:v1:owner';
const savedId = '11111111-1111-4111-8111-111111111111';
let ui, sent, submitError, wallet, escrows, submission, overviewFails, done;

beforeEach(() => {
  ui = dom.page('https://ads.example.test/campaigns/new');
  Object.defineProperty(ui.window, 'crypto', { value: globalThis.crypto, configurable: true });
  sent = []; submitError = null; wallet = 3; escrows = []; submission = null; overviewFails = false; done = [];
});
afterEach(() => ui.close());

const stack = n => ({
  key: 's' + n, id: 'stack-' + n, name: 'Stack', schedule: { version: 1, mode: 'inherit' }, geoMode: 'inherit', locations: [], targetDevices: [],
  ads: [{ adType: 'image', headline: '', destinationUrl: 'https://shop.example.test/', mediaAssetId: 'asset', sizePolicy: 'dynamic', allowedPresetIds: [], imageUrl: '/a.webp' }],
});
const open = () => ui.open('components/console/CampaignCreationWizard.tsx', 'CampaignCreationWizard', { onCancel() {}, onSuccess: id => done.push(id) }, {
  'next/link': dom.link,
  '@crimfig/api-client': { ApiError },
  'lib/session': { dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner' }), getSnapshot: () => ({ status: 'authenticated', identityVersion: 1 }) }) },
  'lib/ads-api-client': { adsApi: () => ({
    submit: async (id, control) => { sent.push(['submit', id, control.expectedRevision, control.requestId]); if (submitError) throw submitError; },
    details: async () => ({ id: savedId }), creation: async () => null, mutation: async () => ({ mutation: null, submission }),
  }) },
  'lib/campaigns-api': {
    CampaignWorkflowError: class extends Error {}, loadCreationCapabilities: async () => ({ geoTargetingEnabled: true }),
    saveCampaignEditor: async (values, stacks, existing) => { sent.push(['save', values.title, values.budgetUsd, existing?.contentRevision]); return { id: savedId, contentRevision: 4 }; },
  },
  'lib/billing-api': { fetchBillingOverview: async () => { if (overviewFails) throw new Error('down'); return { wallet: { availableUsd: wallet }, escrows }; } },
  'lib/locations-api': { getLocation: async () => null },
  'shared/ui/origins': { ecosystemOrigin: () => 'https://billing.example.test' },
  AdStackEditor: { AdStackEditor: () => null, createStackDraft: stack },
  'lib/campaign-editor': { hydrateCampaign: () => ({ stacks: [stack(1)] }), editorRecoveryScope: owner => owner, submitNotice: () => '' },
  LocationTargeting: { LocationTargeting: () => null },
  MediaPreview: { MediaPreview: () => null },
});
const storedDraft = () => JSON.parse(ui.window.localStorage.getItem(key));
async function toReview() {
  await open();
  await ui.set(ui.named('Campaign title'), 'Launch');
  for (let i = 0; i < 4; i++) await ui.click(ui.button('Continue'));
  assert.ok(ui.button('Submit for review'), ui.text());
}

test('a budget refusal unlocks the form, keeps the entries and survives a reload', async () => {
  submitError = new ApiError(409, 'BUDGET_REJECTED');
  await toReview();
  await ui.click(ui.button('Submit for review'));
  assert.match(ui.text(), /was not submitted\. Your wallet does not have enough money/);
  assert.equal(ui.named('Total budget').value, '25');
  assert.equal(ui.button('Save Draft').disabled, false);
  assert.equal(ui.button('Check campaign status'), undefined);
  assert.deepEqual([storedDraft().submissionUncertain, storedDraft().pendingOperation, storedDraft().title], [false, null, 'Launch']);

  await ui.reopen();
  await open();
  assert.equal(ui.named('Campaign title').value, 'Launch');
  assert.equal(ui.button('Save Draft').disabled, false);
});

test('after a refusal a smaller budget is saved to the same campaign and submitted as a new request', async () => {
  submitError = new ApiError(409, 'BUDGET_REJECTED');
  await toReview();
  await ui.click(ui.button('Submit for review'));
  submitError = null;
  await ui.set(ui.named('Total budget'), '10');
  await ui.set(ui.named('Daily budget limit'), '5');
  await ui.click(ui.button('Continue'));
  await ui.click(ui.button('Submit for review'));
  const saves = sent.filter(item => item[0] === 'save'), submits = sent.filter(item => item[0] === 'submit');
  assert.deepEqual(saves[1], ['save', 'Launch', 10, 4]);
  assert.deepEqual(submits.map(item => item[1]), [savedId, savedId]);
  assert.notEqual(submits[0][3], submits[1][3]);
  assert.deepEqual(done, [savedId]);
});

test('an unclear or conflicting result keeps the form locked', async () => {
  for (const error of [new ApiError(503, 'SERVICE_UNAVAILABLE', 'unknown'), new ApiError(409, 'CONFLICT'), new Error('Network lost')]) {
    submitError = error;
    await toReview();
    await ui.click(ui.button('Submit for review'));
    assert.equal(ui.button('Submit for review').disabled, true);
    assert.equal(ui.button('Save Draft').disabled, true);
    assert.equal(storedDraft().submissionUncertain, true);
    await ui.click(ui.button('Submit for review'));
    assert.equal(sent.filter(item => item[0] === 'submit').length, 1);
    await ui.reopen(); ui.window.localStorage.clear(); sent = [];
  }
});

test('checking the status unlocks a campaign whose budget was refused', async () => {
  submitError = new ApiError(503, 'SERVICE_UNAVAILABLE', 'unknown');
  await toReview();
  await ui.click(ui.button('Submit for review'));
  submission = { state: 'funding_unknown' };
  await ui.click(ui.button('Check campaign status'));
  assert.equal(ui.button('Save Draft').disabled, true);
  submission = { state: 'funding_rejected' };
  await ui.click(ui.button('Check campaign status'));
  assert.equal(ui.button('Save Draft').disabled, false);
  assert.match(ui.text(), /was not submitted/);
});

async function toBudget() { await open(); await ui.set(ui.named('Campaign title'), 'Launch'); for (let i = 0; i < 3; i++) await ui.click(ui.button('Continue')); }

test('the balance is shown beside the budget, and money already reserved for the campaign counts', async () => {
  await toBudget();
  assert.match(ui.text(), /Wallet balance: \$3\.00/);
  assert.match(ui.text(), /Add \$22\.00 or choose a smaller budget/);
  await ui.set(ui.named('Total budget'), '3');
  assert.equal(ui.button('Add money'), undefined);
  await ui.reopen(); ui.window.localStorage.clear();

  overviewFails = true;
  await toBudget();
  assert.match(ui.text(), /balance could not be loaded/);
  assert.doesNotMatch(ui.text(), /\$0\.00/);
  overviewFails = false;
  await ui.click(ui.button('Try again'));
  assert.match(ui.text(), /Wallet balance: \$3\.00/);
});

test('CampaignWallet counts reserved money and sends only a campaign reference to Billing', async () => {
  const opened = [];
  const show = props => ui.open('components/console/CampaignWallet.tsx', 'CampaignWallet', { budgetUsd: 25, campaignId: savedId, returnTo: 'new', refresh: 0, onAddMoney: url => opened.push(url), ...props }, {
    'lib/billing-api': { fetchBillingOverview: async () => ({ wallet: { availableUsd: 3 }, escrows }) },
    'shared/ui/origins': { ecosystemOrigin: () => 'https://billing.example.test' },
  });
  await show({});
  await ui.click(ui.button('Add money'));
  assert.deepEqual(opened, ['https://billing.example.test/dashboard?funding_source=ads&campaign=new']);
  escrows = [{ campaignId: savedId, status: 'active', remainingUsd: 22 }];
  await ui.reopen(); await show({});
  assert.equal(ui.button('Add money'), undefined);
  escrows = [{ campaignId: savedId, status: 'released', remainingUsd: 22 }];
  await ui.reopen(); await show({});
  assert.ok(ui.button('Add money'));
});

test('coming back from Billing opens the budget step with the draft', async () => {
  submitError = new ApiError(409, 'BUDGET_REJECTED');
  await toReview();
  await ui.click(ui.button('Submit for review'));
  await ui.reopen();
  ui.window.history.replaceState(null, '', '/campaigns/new?step=budget');
  wallet = 100;
  await open();
  assert.equal(ui.named('Total budget').value, '25');
  assert.match(ui.text(), /Wallet balance: \$100\.00/);
});
