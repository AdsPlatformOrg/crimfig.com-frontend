// The campaign page says what is happening and what to do next, without internal words or false alarms.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./fixtures/ui-components.cjs');

const h = React.createElement;
const ad = extra => ({ id: 'a1', adStackId: 's1', headline: 'Health check', adType: 'image', status: 'active', reviewStatus: 'pending', ...extra });
const stack = (id, extra) => ({ id, name: `Stack ${id}`, geoMode: 'inherit', reviewStatus: 'pending', ...extra });
const make = extra => ({
  id: 'c1', title: 'Screening', category: 'Health', status: 'paused', moderationStatus: 'pending_primary_review', contentRevision: 3,
  updatedAt: '2026-12-29T13:00:00Z', submittedAt: '2026-12-29T12:00:00Z', currentSubmissionId: 'sub', submissionIntentId: null, budgetUsdCents: 800, remainingBudgetUsdCents: 800,
  pricingModel: 'cpm', costPerImpressionUsdCents: 50, costPerClickUsdCents: 10, frequencyCapPerDay: 2, targetDevices: ['desktop', 'mobile'], geoMode: 'global', geoLocations: [],
  adStacks: [stack('s1')], creatives: [ad()], capabilities: { canEdit: false, canBeginEdit: true }, ...extra,
});
const approved = extra => make({ status: 'active', moderationStatus: 'approved', creatives: [ad({ reviewStatus: 'approved' })], ...extra });

let dom, root, previous, campaign, begun;
const pass = ({ children }) => h('div', null, children);
const stubs = {
  'next/navigation': { useRouter: () => ({ push() {} }), useSearchParams: () => new URLSearchParams(), useParams: () => ({ id: 'c1', stackId: 's1' }) },
  'next/link': { __esModule: true, default: ({ children, ...props }) => h('a', props, children) },
  'dropdown-menu': { DropdownMenu: pass, DropdownMenuTrigger: pass, DropdownMenuContent: pass, DropdownMenuItem: ({ children }) => h('button', { role: 'menuitem' }, children), DropdownMenuSeparator: () => null },
  'lib/ads-api-client': { adsApi: () => ({ details: async () => campaign, beginEdit: async () => { begun += 1; } }) },
  LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) },
  DeliveryReadinessPanel: { CampaignReadiness: () => h('i', { 'data-checks': '' }) },
  CampaignCategoryChange: { CampaignCategoryChange: () => null },
  CampaignLiveSettings: { CampaignLiveSettings: () => null },
  CampaignCreationWizard: { CampaignCreationWizard: ({ notice }) => h('i', { 'data-editor': '' }, notice) },
  ConsequentialConfirmDialog: { ConsequentialConfirmDialog: ({ open, title, description, consequenceSummary, confirmLabel, onConfirm }) => open
    ? h('div', { role: 'dialog' }, title, description, consequenceSummary, h('button', { onClick: onConfirm }, confirmLabel)) : null },
};

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns/c1', pretendToBeVisual: true });
  const { window } = dom;
  const values = { window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, IS_REACT_ACT_ENVIRONMENT: true };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  begun = 0;
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

async function open(value, props) {
  campaign = value;
  const { CampaignPage } = loadSource('components/console/CampaignPage.tsx', stubs);
  await React.act(async () => root.render(h(CampaignPage, { id: 'c1', key: Math.random(), ...props })));
}
const page = () => document.body.textContent;
const button = name => [...document.querySelectorAll('button')].find(element => element.textContent.trim() === name);
const click = element => React.act(async () => element.click());

test('every campaign state has one clear message', async () => {
  const cases = [
    [make({ status: 'draft', moderationStatus: 'draft', capabilities: { canEdit: true } }), /Finish your campaign/],
    [make(), /We are reviewing your campaign.*first of two checks\. We usually finish a review within 1 business day\. You do not need to do anything/],
    [make({ moderationStatus: 'pending_manager_approval' }), /second of two checks/],
    [make({ status: 'rejected', moderationStatus: 'rejected' }), /Your campaign was not approved/],
    [make({ status: 'draft', moderationStatus: 'draft', submissionIntentId: 'i1' }), /could not confirm your submission.*Check submission/],
    [approved(), /Your campaign is on/],
    [approved({ startsAt: '2999-01-01T00:00:00Z' }), /Your campaign is approved.*can start on/],
    [approved({ status: 'paused' }), /Your campaign is paused.*My Ad Campaigns/],
    [approved({ endsAt: '2020-01-01T00:00:00Z' }), /Your campaign has ended.*set a new end date/],
    [approved({ remainingBudgetUsdCents: 0 }), /has used its budget/],
    [approved({ creatives: [ad({ reviewStatus: 'approved', status: 'paused' })] }), /None of your ads can run/],
    [approved({ status: 'suspended' }), /Your campaign is suspended.*Ask us for help/],
    [approved({ status: 'cancelled' }), /This campaign was cancelled/],
    [approved({ status: 'trash' }), /This campaign is in the trash/],
  ];
  for (const [value, expected] of cases) {
    await open(value);
    assert.match(page(), expected);
    assert.doesNotMatch(page(), /Revision|Geo Mode|user agent|escrow|inherit/i);
  }
});

test('an ended or used-up campaign does not claim to be active', async () => {
  for (const [value, label] of [[approved({ endsAt: '2020-01-01T00:00:00Z' }), 'Ended'], [approved({ remainingBudgetUsdCents: 0 }), 'Budget used']]) {
    await open(value);
    assert.equal(document.querySelector('.cf-badge').textContent, label);
  }
});

test('leaving a review is a secondary action, and nothing changes until it is confirmed', async () => {
  await open(make());
  assert.ok(button('Edit and restart review').className.includes('outline'));
  await click(button('Edit and restart review'));
  assert.equal(begun, 0);
  assert.match(document.querySelector('[role="dialog"]').textContent, /stop reviewing.*starts from the beginning/);
  assert.doesNotMatch(document.querySelector('[role="dialog"]').textContent, /delivery/i);
  await click(button('Edit campaign'));
  assert.equal(begun, 1);
});

test('a rejected campaign lists plain reasons and says they stay until the next submit', async () => {
  await open(make({
    status: 'rejected', moderationStatus: 'rejected', adStacks: [stack('s1', { reviewStatus: 'rejected', rejectionReason: 'POLICY_VIOLATION' })],
    creatives: [ad({ reviewStatus: 'rejected', rejectionReason: 'BROKEN_URL' }), ad({ id: 'a2', headline: 'Second', reviewStatus: 'rejected', rejectionReason: 'Use a larger logo.' }), ad({ id: 'a3', headline: 'Old', status: 'archived', reviewStatus: 'rejected' })],
  }));
  assert.match(page(), /3 items were not approved/);
  assert.match(page(), /breaks one of our ad policies.*problem with the link people open.*Use a larger logo\./);
  assert.doesNotMatch(page(), /BROKEN_URL|POLICY_VIOLATION/);
  assert.ok(document.querySelector('a[href^="/campaigns/c1/stacks/s1/ads/a1"]'));
  await click(button('Fix and resubmit'));
  assert.match(document.querySelector('[role="dialog"]').textContent, /stay on screen until you submit again/);
});

const feedback = (targetType, targetId, extra) => ({ targetType, targetId, reasonCode: null, advertiserNote: null, decidedAt: '2026-12-29T13:00:00Z', ...extra });

test('the reviewer’s note is shown with the reason, including for the whole campaign', async () => {
  await open(make({ status: 'rejected', moderationStatus: 'rejected', creatives: [ad({ reviewStatus: 'rejected', rejectionReason: 'LOW_QUALITY' })], reviewFeedback: [
    feedback('campaign', 'c1', { advertiserNote: 'The landing page is down.' }), feedback('creative', 'a1', { reasonCode: 'LOW_QUALITY', advertiserNote: 'Use a sharper picture.' }),
    feedback('stack', 's1', { reasonCode: 'INTERNAL_ONLY' }),
  ] }));
  assert.match(page(), /3 items were not approved/);
  assert.match(page(), /Whole campaign: The landing page is down\./);
  assert.match(page(), /Ad group: Stack s1: No reason was given\./);
  assert.match(page(), /Health check: The ad is incomplete or its quality is too low\. Reviewer’s note: Use a sharper picture\./);
  assert.doesNotMatch(page(), /INTERNAL_ONLY|LOW_QUALITY/);
});

test('reasons stay on the draft and above the editor while the owner fixes them', async () => {
  const fixing = make({ status: 'draft', moderationStatus: 'draft', currentSubmissionId: null, capabilities: { canEdit: true }, reviewFeedback: [feedback('creative', 'a1', { reasonCode: 'BROKEN_URL' })] });
  await open(fixing);
  assert.equal([...document.querySelectorAll('td .cf-badge')].at(-1).textContent, 'Not submitted');
  assert.match(page(), /Finish your campaign.*Fix this before you submit again.*problem with the link people open/);
  await open(fixing, { edit: true });
  assert.ok(document.querySelector('[data-editor]'));
  assert.match(page(), /Fix this before you submit again.*problem with the link people open/);
  assert.equal(document.querySelector('a'), null, 'the editor offers no link that would leave unsaved changes');
  await open(make({ ...fixing, reviewFeedback: [] }), { edit: true });
  assert.equal(page(), '');
});

test('a rejected new version is named as one, and the running ad still counts as on', async () => {
  await open(approved({ creatives: [ad({ reviewStatus: 'approved' }), ad({ id: 'a2', reviewStatus: 'rejected', rejectionReason: 'MISLEADING', replacesCreativeId: 'a1' })] }));
  assert.match(page(), /Your campaign is on/);
  assert.match(page(), /1 item was not approved.*New version of Health check: The content could mislead people/);
  assert.match(page(), /1 of 1 ads approved/);
  assert.ok(button('Edit campaign'));
  assert.equal(button('Edit and restart review'), undefined);
});

test('a finished campaign offers no edit button or checks', async () => {
  await open(approved({ status: 'suspended', capabilities: { canEdit: false, canBeginEdit: false } }));
  assert.equal(button('Edit and restart review'), undefined);
  assert.equal(document.querySelector('[data-checks]'), null);
});

test('ad group search and filters appear only when there are many ad groups', async () => {
  await open(make());
  assert.equal(document.querySelector('input[type="search"]'), null);
  assert.equal([...document.querySelectorAll('[role="menuitem"]')].some(item => /Editor/.test(item.textContent)), false);
  await open(make({ adStacks: ['1', '2', '3', '4', '5', '6'].map(id => stack(id)) }));
  assert.ok(document.querySelector('input[type="search"]'));
  await open(make({ adStacks: ['1', '2', '3', '4', '5', '6'].map(id => stack(id, { reviewStatus: id === '1' ? 'pending_manager_approval' : 'pending' })) }));
  assert.equal([...document.querySelectorAll('option')].filter(option => option.textContent === 'In review').length, 1, 'both reviews are one choice');
  assert.doesNotMatch(page(), /\bstacks?\b/);
});

test('checks caused only by waiting are not counted, but real problems are', () => {
  const { advertiserReadiness } = loadSource('lib/advertiser-readiness.ts');
  const gate = (gateCode, status) => ({ gateCode, status, explanation: 'Server text' });
  const run = (...gates) => { const { gates: shown, waiting } = advertiserReadiness(gates); return { waiting, codes: shown.map(item => item.gateCode), text: shown.map(item => item.explanation).join(' ') }; };
  const waiting = run(gate('CAMPAIGN_APPROVAL', 'pending'), gate('CAMPAIGN_ACTIVE', 'blocked'), gate('CAMPAIGN_ESCROW', 'eligible'));
  assert.deepEqual([waiting.waiting, waiting.codes], [true, ['CAMPAIGN_ESCROW']]);
  assert.match(waiting.text, /budget is set aside/);
  assert.deepEqual(run(gate('CAMPAIGN_APPROVAL', 'pending'), gate('ADVERTISER_EMAIL', 'action_required'), gate('CAMPAIGN_ESCROW', 'blocked')).codes, ['ADVERTISER_EMAIL', 'CAMPAIGN_ESCROW']);
  const draft = run(gate('CAMPAIGN_APPROVAL', 'action_required'), gate('CAMPAIGN_ACTIVE', 'blocked'), gate('CAMPAIGN_ESCROW', 'blocked'));
  assert.deepEqual(draft.codes, ['CAMPAIGN_APPROVAL']);
  assert.match(draft.text, /Submit your campaign.*set your budget aside/);
  assert.deepEqual(run(gate('CAMPAIGN_APPROVAL', 'eligible'), gate('CAMPAIGN_ACTIVE', 'blocked')).codes, ['CAMPAIGN_APPROVAL', 'CAMPAIGN_ACTIVE']);
  assert.equal(run(gate('ADVERTISER_ACCOUNT', 'unknown')).text, 'Server text');
});

test('the checks card is calm while waiting, and staff still see every check', () => {
  const { renderToStaticMarkup } = require('react-dom/server');
  const { DeliveryReadinessPanel } = loadSource('components/console/DeliveryReadinessPanel.tsx', { 'lib/ads-api-client': {}, 'lib/session': {}, LocalizationProvider: stubs.LocalizationProvider });
  const gate = (gateCode, status, owner = 'Advertiser') => ({ gateCode, status, owner, explanation: 'Server text', source: 'Fixture', observedAt: null });
  const report = { version: 1, evaluatedAt: '2026-12-29T13:00:00Z', gates: [gate('CAMPAIGN_APPROVAL', 'pending', 'Moderation'), gate('CAMPAIGN_ACTIVE', 'blocked')] };
  const render = canAct => renderToStaticMarkup(h(DeliveryReadinessPanel, { report, canAct }));
  assert.match(render(true), /data-tone="neutral".*Nothing for you to do/s);
  assert.doesNotMatch(render(true), /attention|Blocked/);
  assert.match(render(false), /data-tone="attention".*2 checks need attention.*Blocked/s);
});

test('a rejected ad is replaceable only when the server would accept it', () => {
  const { creativeToReplace } = loadSource('lib/campaign-editor.ts', stubs);
  const rejected = ad({ reviewStatus: 'rejected', rejectionReason: 'MISLEADING' });
  assert.equal(creativeToReplace(make({ status: 'rejected', moderationStatus: 'rejected' }), rejected), null);
  assert.equal(creativeToReplace(make({ status: 'draft', moderationStatus: 'draft', currentSubmissionId: null }), rejected).rejectionReason, 'The content could mislead people.');
  assert.equal(creativeToReplace(approved(), rejected).live, true);
});
