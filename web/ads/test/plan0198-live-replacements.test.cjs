// PLAN-0198: the owner sees the running ad and its new version, and a live campaign opens its live settings first.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
let dom, root, previous, calls, details, failing;
beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns', pretendToBeVisual: true });
  const { window } = dom;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  calls = []; failing = false;
  details = {
    id: 'c1', title: 'Spring', status: 'active', moderationStatus: 'approved', contentRevision: 3, updatedAt: '2026-12-01T00:00:00Z', budgetUsdCents: 5000, remainingBudgetUsdCents: 5000,
    capabilities: { canEdit: false, canBeginEdit: true }, adStacks: [{ id: 's1', name: 'Header' }],
    creatives: [
      { id: 'a1', adStackId: 's1', headline: 'Running', adType: 'image', imageUrl: '/a.webp', reviewStatus: 'approved', destinationUrl: 'https://example.test/' },
      { id: 'a2', adStackId: 's1', headline: 'Newer', adType: 'image', imageUrl: '/b.webp', reviewStatus: 'rejected', rejectionReason: 'Too much text.', replacesCreativeId: 'a1', destinationUrl: 'https://new.example.test/' },
    ],
  };
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const pass = ({ children }) => h('div', null, children);
const item = ({ children, onSelect, onClick, disabled }) => h('button', { type: 'button', role: 'menuitem', disabled, onClick: onSelect ?? onClick }, children);
const load = file => require('./fixtures/ui-components.cjs').loadSource(file, {
  'next/navigation': { useRouter: () => ({ push() {} }), useSearchParams: () => new URLSearchParams(), useParams: () => ({ id: 'c1', stackId: 's1', adId: 'a1' }) },
  'next/link': { __esModule: true, default: ({ children, ...props }) => h('a', props, children) },
  'dropdown-menu': { DropdownMenu: pass, DropdownMenuTrigger: ({ children }) => children, DropdownMenuContent: pass, DropdownMenuItem: item, DropdownMenuSeparator: () => null },
  'lib/campaigns-api': { loadCampaignDetails: async () => details },
  'lib/ads-api-client': { adsApi: () => ({
    details: async () => details,
    liveCreativeStatus: async (...args) => {
      calls.push(args);
      if (failing) throw new Error('Withdrawal refused.');
      details = { ...details, creatives: details.creatives.slice(0, 1) };
    },
  }) },
  LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) },
  CampaignReadiness: { CampaignReadiness: () => null },
  CampaignCategoryChange: { CampaignCategoryChange: () => null },
  CampaignLiveSettings: { CampaignLiveSettings: ({ open, children }) => h('section', { id: 'live-settings', 'data-open': String(open) }, h('summary', { tabIndex: 0 }), children) },
  CampaignCreationWizard: { CampaignCreationWizard: () => null },
  StackLiveSettings: { StackLiveSettings: () => null },
  ReplaceCreativeModal: { ReplaceCreativeModal: () => null },
  MediaPreview: { MediaPreview: ({ source }) => h('i', { 'data-preview': source }) },
  ConsequentialConfirmDialog: { ConsequentialConfirmDialog: ({ open, title }) => open ? h('div', { role: 'dialog' }, title) : null },
});
const open = async (file, name) => { const loaded = load(file); await React.act(async () => root.render(h(loaded[name]))); };
const stack = () => open('app/(workspace)/campaigns/[id]/stacks/[stackId]/page.tsx', 'default');
const ad = () => open('app/(workspace)/campaigns/[id]/stacks/[stackId]/ads/[adId]/page.tsx', 'default');
const page = () => document.body.textContent;
const button = name => [...document.querySelectorAll('button')].find(element => element.textContent.trim().startsWith(name));
const click = element => React.act(async () => element.click());

test('a live campaign opens its live settings, and restarting the review is the second choice', async () => {
  await open('components/console/CampaignPage.tsx', 'CampaignPage');
  assert.match(page(), /1 of 1 ads approved/);
  assert.equal(button('Edit and restart review'), undefined);
  assert.equal(button('Edit in Editor'), undefined);
  assert.equal(document.getElementById('live-settings').dataset.open, 'false');
  await click(button('Edit campaign'));
  assert.equal(document.getElementById('live-settings').dataset.open, 'true');
  assert.equal(document.activeElement.tagName, 'SUMMARY');
  assert.equal(document.querySelector('[role="dialog"]'), null);
  await click(button('Restart full review'));
  assert.ok(document.querySelector('[role="dialog"]'));
});

test('the stack lists one ad with the status of its new version, which can be withdrawn', async () => {
  await stack();
  assert.equal(document.querySelectorAll('tbody tr').length, 1);
  assert.match(document.querySelector('tbody tr').textContent, /New version/);
  assert.equal(button('Edit in Campaign Editor'), undefined);
  await click(button('Withdraw new version'));
  assert.equal(calls[0][1], 'a2');
  assert.equal(calls[0][2].status, 'archived');
  assert.doesNotMatch(document.querySelector('tbody tr').textContent, /New version/);
});

test('the ad page shows both versions, explains a failed withdrawal, then shows one version', async () => {
  await ad();
  assert.match(page(), /Current ad/);
  assert.match(page(), /This version was rejected\. Your current ad has not changed\./);
  assert.match(page(), /Too much text\./);
  failing = true;
  await click(button('Withdraw new version'));
  assert.match(page(), /Withdrawal refused\./);
  failing = false;
  await click(button('Withdraw new version'));
  assert.doesNotMatch(page(), /New version|Withdraw/);
  assert.equal(calls.length, 2);
  assert.equal(calls[1][2].expectedUpdatedAt, '2026-12-01T00:00:00Z');
});

test('the submit notice only says the budget is reserved for a reserved wallet budget', () => {
  const { submitNotice, creativeToReplace } = load('lib/campaign-editor.ts');
  assert.match(submitNotice({ bonus: false, reserved: true }), /already reserved, so you won’t be charged again/);
  assert.match(submitNotice({ bonus: true, reserved: true }), /reserves your bonus credit/);
  assert.match(submitNotice({ bonus: false, reserved: false }), /reserves your campaign budget/);
  assert.equal(creativeToReplace(details, details.creatives[0]).keepsRunning, true);
  assert.equal(creativeToReplace(details, details.creatives[1]).keepsRunning, true);
  assert.equal(creativeToReplace(details, { ...details.creatives[1], replacesCreativeId: null }).keepsRunning, false);
});
