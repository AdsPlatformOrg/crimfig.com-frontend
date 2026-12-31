// Pins what the campaign list and ad details do. The first four tests also pass on the controls they replaced.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
const campaign = (id, extra) => ({ id, title: `Campaign ${id}`, format: 'card', status: 'draft', moderationStatus: 'draft', budgetUsd: 50, spentUsd: 5, metricsLoaded: true, impressions: 1000, billedClicks: 20, totalCreativesCount: 2, approvedCreativesCount: 1, ...extra });
const items = [
  campaign('on', { status: 'active', moderationStatus: 'approved', capabilities: { canPause: true } }),
  campaign('off', { status: 'paused', moderationStatus: 'approved', capabilities: { canActivate: true } }),
  campaign('new', { capabilities: { canEdit: true } }),
  campaign('over', { status: 'active', moderationStatus: 'approved', endsAt: '2020-01-01T00:00:00Z', remainingBudgetUsdCents: 500, capabilities: { canPause: true } }),
  campaign('refused', { status: 'rejected', moderationStatus: 'rejected' }),
];
const details = {
  id: 'c1', title: 'Spring', status: 'active', moderationStatus: 'approved', budgetUsdCents: 5000, remainingBudgetUsdCents: 5000, adStacks: [{ id: 's1', name: 'Header' }],
  creatives: [{ id: 'a1', adStackId: 's1', headline: 'Fresh', bodyText: 'Body text', adType: 'image', imageUrl: '/a.webp', reviewStatus: 'rejected', rejectionReason: 'Too much text.', destinationUrl: 'https://example.test/' }],
};
let dom, root, previous, calls, pushed, failing, adId, listed;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, NodeFilter: window.NodeFilter, HTMLInputElement: window.HTMLInputElement, Event: window.Event, CustomEvent: window.CustomEvent,
    getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  calls = []; pushed = []; failing = false; adId = 'a1'; listed = undefined;
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const pass = ({ children }) => h('div', null, children);
const item = ({ children, onSelect, onClick, disabled }) => h('button', { type: 'button', role: 'menuitem', disabled, onClick: onSelect ?? onClick }, children);
const stubs = {
  'next/navigation': {
    useRouter: () => ({ push: url => pushed.push(url) }), useSearchParams: () => new URLSearchParams(),
    useParams: () => ({ id: 'c1', stackId: 's1', adId }),
  },
  'next/link': { __esModule: true, default: ({ children, ...props }) => h('a', props, children) },
  'dropdown-menu': { DropdownMenu: pass, DropdownMenuTrigger: ({ children }) => children, DropdownMenuContent: pass, DropdownMenuItem: item, DropdownMenuSeparator: () => null },
  'lib/campaigns-api': {
    loadCampaignPage: async (...args) => { calls.push(['load', ...args]); if (failing) throw new Error('Service unavailable.'); return listed ?? { items, total: 3, counts: { all: 3, active: 1 } }; },
    setCampaignStatus: async (...args) => { calls.push(['status', ...args]); return { status: args[1] }; },
  },
  'lib/ads-api-client': { adsApi: () => ({ details: async id => { calls.push(['details', id]); if (failing) throw new Error('Service unavailable.'); return details; },
    liveCreateStack: async (...args) => { calls.push(['stack', args[0], args[1]]); throw new Error('Stack refused.'); },
  }) },
  CampaignReadiness: { CampaignReadiness: () => null },
  CampaignCategoryChange: { CampaignCategoryChange: () => null },
  CampaignLiveSettings: { CampaignLiveSettings: () => null },
  CampaignCreationWizard: { CampaignCreationWizard: () => null },
  StackLiveSettings: { StackLiveSettings: () => h('div', { 'data-settings': '' }) },
  ReplaceCreativeModal: { ReplaceCreativeModal: ({ creative, onReplaceSuccess }) => h('div', { 'data-replace': JSON.stringify(creative) }, h('button', { onClick: onReplaceSuccess }, 'Replaced')) },
  MediaPreview: { MediaPreview: ({ source }) => h('i', { 'data-preview': source }) },
  ConsequentialConfirmDialog: { ConsequentialConfirmDialog: ({ open, title, onConfirm }) => open ? h('div', { role: 'dialog' }, title, h('button', { onClick: onConfirm }, 'Confirm')) : null },
};
async function open(file, name) {
  const loaded = require('./fixtures/ui-components.cjs').loadSource(file, stubs);
  await React.act(async () => root.render(h(loaded[name])));
}
const list = () => open('components/console/advertiser/CampaignsManager.tsx', 'CampaignsManager');
const ad = () => open('app/(workspace)/campaigns/[id]/stacks/[stackId]/ads/[adId]/page.tsx', 'default');
const all = selector => [...document.querySelectorAll(selector)];
const page = () => document.body.textContent;
const button = (name, scope = document) => [...scope.querySelectorAll('button')].find(element => element.textContent.trim().startsWith(name));
const click = element => React.act(async () => element.click());
const row = title => all('tbody tr').find(element => element.textContent.includes(title));
const written = () => calls.filter(([name]) => name === 'status');

test('pause writes at once; resume and trash wait for confirmation', async () => {
  await list();
  await click(button('Pause Campaign', row('Campaign on')));
  assert.deepEqual(written(), [['status', 'on', 'paused']]);
  await click(button('Resume Campaign', row('Campaign off')));
  assert.equal(written().length, 1);
  await click(button('Confirm'));
  await click(button('Move to Trash', row('Campaign new')));
  assert.equal(written().length, 2);
  await click(button('Confirm'));
  assert.deepEqual(written().slice(1), [['status', 'off', 'active'], ['status', 'new', 'trash']]);
});

test('the list marks an ended campaign as finished, and a rejected one leads to its reasons', async () => {
  await list();
  assert.equal(row('Campaign over').querySelector('.cf-badge').textContent, 'Ended');
  assert.equal(button('Pause Campaign', row('Campaign over')), undefined);
  assert.equal(button('Resume Campaign', row('Campaign over')), undefined);
  await click(button('Finished'));
  assert.equal(calls.at(-1)[1], 'completed');
  assert.equal(button('Replace Rejected Creative'), undefined);
  await click(button('See Reasons and Fix', row('Campaign refused')));
  assert.ok(pushed.at(-1).startsWith('/campaigns/refused'));
});

test('filters and column sorting ask the server for the matching page', async () => {
  await list();
  await click(button('In Review'));
  await click(document.querySelector('[aria-label="Sort Spend ascending"]'));
  assert.deepEqual(calls.map(call => call.slice(1)), [['all', 1, 25, '', 'newest'], ['under_review', 1, 25, '', 'newest'], ['under_review', 1, 25, '', 'spend']]);
});

test('saving column choices hides that column', async () => {
  await list();
  await click(button('Customize Columns'));
  await click(all('[role="dialog"] input')[6]);
  await click(button('Save Preferences'));
  assert.equal(all('thead th').some(element => element.textContent.startsWith('CTR')), false);
  assert.equal(all('thead th').length, 8);
});

test('ad details show the ad from this stack, and a failed load can be retried', async () => {
  failing = true;
  await ad();
  assert.match(page(), /Service unavailable/);
  failing = false;
  await click(button('Retry'));
  assert.match(page(), /Fresh.*Body text.*image.*rejected.*https:\/\/example\.test\//i);
  assert.equal(document.querySelector('[data-preview]').dataset.preview, '/a.webp');
  assert.deepEqual(calls, [['details', 'c1'], ['details', 'c1']]);
});

test('a failed list does not claim there are no campaigns, and can be retried', async () => {
  failing = true;
  await list();
  assert.match(document.querySelector('.cf-alert--destructive').textContent, /Service unavailable/);
  assert.doesNotMatch(page(), /No campaigns yet/);
  assert.doesNotMatch(button('Active').textContent, /0/);
  failing = false;
  await click(button('Retry'));
  assert.ok(row('Campaign on'));
  assert.equal(document.querySelector('.cf-alert--destructive'), null);
});

test('cancelling column choices discards them', async () => {
  await list();
  await click(button('Customize Columns'));
  await click(all('[role="dialog"] input')[6]);
  await click(button('Cancel'));
  await click(button('Customize Columns'));
  assert.equal(all('[role="dialog"] input')[6].checked, true);
});

test('column choices survive a reload, and the title and actions cannot be hidden', async () => {
  await list();
  assert.ok(document.querySelector('table.cf-table--pin-last.cf-table--cards'));
  await click(button('Customize Columns'));
  assert.deepEqual(all('[role="dialog"] label').map(element => element.textContent), ['Status', 'Approved Ads', 'Total Budget', 'Spend', 'Impressions', 'Clicks', 'CTR']);
  await click(all('[role="dialog"] input')[6]);
  await click(button('Save Preferences'));
  await React.act(async () => root.render(null));
  await list();
  assert.deepEqual(all('thead th').map(element => element.textContent.replace(/[ ↕↑↓]+$/, '')), ['Campaign Title', 'Status', 'Approved Ads', 'Total Budget', 'Spend', 'Impressions', 'Clicks', 'Actions']);
});

test('unreadable saved columns show every column', async () => {
  for (const value of ['{oops', '{"ctr":true}', '["campaign","actions","unknown"]']) {
    dom.window.localStorage.setItem('crimfig-ads-hidden-campaign-columns', value);
    await list();
    assert.equal(all('thead th').length, 9, value);
    await React.act(async () => root.render(null));
  }
});

test('each campaign shows one plain status, and a block never reads as active', async () => {
  await list();
  assert.deepEqual(all('tbody .cf-badge').map(element => element.textContent), ['Active', 'Paused', 'Draft', 'Ended', 'Rejected']);
  const { campaignStatusView, reviewStatusLabel } = require('./fixtures/ui-components.cjs').loadSource('lib/campaign-list-status.ts');
  const label = (...args) => campaignStatusView(...args).label;
  assert.equal(label('active', 'rejected'), 'Rejected');
  assert.equal(label('suspended', 'approved'), 'Suspended');
  assert.equal(label('paused', 'pending_primary_review'), 'In review');
  assert.equal(label('active', 'pending_manager_approval'), 'In review');
  assert.equal(label('trash', 'rejected'), 'Trash');
  assert.equal(label('completed', 'approved'), 'Ended');
  const past = { endsAt: '2020-01-01T00:00:00Z', remainingBudgetUsdCents: 500 };
  assert.equal(label('active', 'approved', past), 'Ended');
  assert.equal(label('paused', 'approved', { endsAt: null, remainingBudgetUsdCents: 0 }), 'Budget used');
  assert.equal(label('active', 'approved', { endsAt: '2999-01-01T00:00:00Z', remainingBudgetUsdCents: 500 }), 'Active');
  assert.equal(label('paused', 'pending_primary_review', past), 'In review');
  assert.equal(label('draft', 'draft', past), 'Draft');
  assert.deepEqual([null, 'pending', 'pending_manager_approval', 'approved', 'some_new_state'].map(value => reviewStatusLabel(value)), ['In review', 'In review', 'In review', 'Approved', 'Some new state']);
  assert.deepEqual(['pending', 'approved'].map(value => reviewStatusLabel(value, true)), ['Not submitted', 'Approved']);
});

test('an ad can be replaced from its own page, which then reloads', async () => {
  await ad();
  await click(button('Replace creative'));
  const sent = JSON.parse(document.querySelector('[data-replace]').dataset.replace);
  assert.equal(sent.id, 'a1');
  assert.equal(sent.live, true);
  assert.equal(sent.expectedRevision, 1);
  await click(button('Replaced'));
  assert.equal(document.querySelector('[data-replace]'), null);
  assert.equal(calls.length, 2);
  const { creativeToReplace } = require('./fixtures/ui-components.cjs').loadSource('lib/campaign-editor.ts', stubs);
  const draft = { status: 'draft', moderationStatus: 'draft' };
  assert.equal(creativeToReplace(draft, { reviewStatus: 'pending' }), null);
  assert.equal(creativeToReplace(draft, { reviewStatus: 'rejected' }).live, false);
});

test('the stack page shows its ads before the settings, and its breadcrumb ends at the stack', async () => {
  await open('app/(workspace)/campaigns/[id]/stacks/[stackId]/page.tsx', 'default');
  assert.equal(document.querySelector('[aria-current="page"]').textContent, 'Header');
  const order = document.querySelector('table').compareDocumentPosition(document.querySelector('[data-settings]'));
  assert.ok(order & dom.window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(button('Replace Creative'));
});

test('ad details explain a rejection, and a missing ad links back to its stack', async () => {
  await ad();
  assert.match(document.querySelector('.cf-alert--destructive').textContent, /Too much text\./);
  assert.ok(document.querySelector('.cf-badge--destructive'));
  await React.act(async () => root.render(null));
  adId = 'gone';
  await ad();
  assert.match(document.querySelector('.cf-alert--destructive').textContent, /Ad not found/);
  assert.equal(all('.cf-alert--destructive a')[0].getAttribute('href').startsWith('/campaigns/c1/stacks/s1'), true);
});

test('a refused stack is explained on the campaign page', async () => {
  await open('components/console/CampaignPage.tsx', 'CampaignPage');
  await React.act(async () => button('Add ad group').form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
  assert.equal(calls.at(-1)[0], 'stack');
  assert.match(document.querySelector('.cf-alert--destructive').textContent, /Stack refused/);
});

test('campaign tables and preferences use the shared controls and readable text', () => {
  const read = file => readFileSync(join(__dirname, '../src', file), 'utf8');
  const stack = 'app/(workspace)/campaigns/[id]/stacks/[stackId]/';
  const files = ['components/console/advertiser/CampaignsManager.tsx', 'components/console/TablePreferencesModal.tsx', 'components/console/CampaignPage.tsx', stack + 'page.tsx', stack + 'ads/[adId]/page.tsx'];
  for (const file of files) {
    assert.doesNotMatch(read(file), /<(select|textarea|input|label|button)\b|<(p|div|span)[^>]*role="alert"|fontSize: ?'?(8|9|10|11)(px)?\b/, file);
  }
  for (const file of [files[0], files[2], files[3]]) assert.match(read(file), /<ShadTable[^>]*pinLast/, file);
  assert.doesNotMatch(read('components/ui/table.tsx'), /0\.625rem/);
});

test('a new account sees one button and nothing to filter, but an empty filter keeps its controls', async () => {
  listed = { items: [], total: 0, counts: { all: 0, active: 0, trash: 0 } };
  await list();
  assert.match(page(), /No campaigns yet/);
  assert.deepEqual(all('button').map(element => element.textContent.trim()), ['Create Campaign']);
  assert.equal(document.querySelector('[aria-label="Search campaigns"]'), null);
  await click(button('Create Campaign'));
  assert.deepEqual(pushed, ['/campaigns/new']);
});

test('campaigns that are all in Trash can still be found', async () => {
  listed = { items: [], total: 0, counts: { all: 0, trash: 2 } };
  await list();
  assert.ok(button('Trash'));
});
