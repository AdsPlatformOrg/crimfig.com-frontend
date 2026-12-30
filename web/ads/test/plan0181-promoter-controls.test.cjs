// Pins what the Promoter Hub controls send. All but the last two tests also pass on the controls they replaced.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { modalBrowser, modalClosed } = require('./fixtures/modal-browser.cjs');

const h = React.createElement;
const siteId = '00000000-0000-4000-8000-000000000001';
const slotId = '00000000-0000-4000-8000-000000000011';
const site = (id, domain, extra) => ({
  id, domain, url: 'https://' + domain, verificationToken: 'token', verificationMethod: 'dns_txt',
  isVerified: true, verificationStatus: 'verified', policyStatus: 'testing', ...extra,
});
const sites = [
  site(siteId, 'one.example.test'),
  site('site-2', 'two.example.test', { isVerified: false, verificationStatus: 'pending', policyStatus: 'unverified' }),
];
const slot = {
  id: slotId, websiteId: siteId, name: 'Header', slotType: 'direct', format: 'general', slotTagId: 'cf-slot-header',
  lifecycleStatus: 'testing', installationStatus: 'unchecked', allowedPresetIds: '["300x250"]', updatedAt: '2026-12-01T00:00:00Z',
  slotDeliveryPreference: 'low',
};
const confirmed = Object.fromEntries(['script_present', 'sdk_executed', 'slot_request_received', 'creative_rendered', 'measurement_received', 'setup_complete']
  .map(key => [key, { status: 'confirmed' }]));
let dom, root, previous, requests, registered, opened, failing, checkResult;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/publisher', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    ...modalBrowser(window),
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  requests = []; registered = []; opened = []; failing = () => false;
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  await modalClosed();
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const responses = path => {
  if (path === '/api/v1/promoters/websites') return sites;
  if (path.endsWith('/slots')) return [slot];
  if (path.endsWith('/setup-checks')) return { id: 'check-1', challenge: 'abc', sdkUrl: 'https://ads.example.test/sdk.js', expiresAt: '2027-01-01T00:00:00Z' };
  if (path.includes('/setup-checks/')) return { id: 'check-1', slotCodeUnlocked: true, expired: false, states: confirmed, instances: [], coverage: '' };
  if (path.endsWith('/embed')) return { htmlSnippet: '<div data-slot="header"></div>\n<script src="sdk.js"></script>' };
  if (path.endsWith('/check-installation')) return checkResult;
  if (path.endsWith('/managed')) return { id: slotId };
  if (path.endsWith('/placements')) return [{ id: 'link-1', shareLink: 'https://ads.example.test/r/1', campaign: { title: 'Spring' } }];
  return [];
};
async function open(file, name, props) {
  const sessionFetch = async (path, init = {}) => {
    requests.push({ path, method: init.method ?? 'GET', body: init.body && JSON.parse(init.body) });
    const ok = !failing(path);
    return { ok, status: ok ? 200 : 400, json: async () => ({ message: ok ? undefined : 'Request refused', data: responses(path) }) };
  };
  const apiData = async (path, init) => {
    const response = await sessionFetch(path, init);
    if (!response.ok) throw new Error('Request refused');
    return (await response.json()).data;
  };
  const Page = require('./fixtures/ui-components.cjs').loadSource(file, {
    'next/link': { __esModule: true, default: ({ children, ...rest }) => h('a', rest, children) },
    'next/navigation': { useRouter: () => ({ push: path => opened.push(path) }) },
    'lib/session': { sessionFetch, dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner' }) }) },
    'lib/api-data': { apiData },
    'lib/campaigns-api': {
      loadWebsites: () => apiData('/api/v1/promoters/websites'),
      registerWebsite: async (...args) => { registered.push(args); if (failing('register')) throw new Error('Domain refused'); return { id: siteId }; },
    },
    CrimfigAdSlot: { generateCrimfigVerifyMetaTag: token => token },
    WordPressConnection: { WordPressConnection: () => null },
    HouseSizeSamples: { HouseSizeSamples: () => null },
    'lib/house-samples': { houseSampleCatalog: require('../src/data/house-samples.json') },
  })[name];
  // Suspense lets the detail page read its params promise.
  await React.act(async () => root.render(h(React.Suspense, null, h(Page, props))));
}
const named = name => [...document.querySelectorAll('input, select, textarea')]
  .find(item => [item.getAttribute('aria-label'), ...[...item.labels ?? []].map(label => label.textContent)].some(text => text?.trim().startsWith(name)));
const button = name => [...document.querySelectorAll('button')].find(item => item.textContent.trim() === name);
const click = element => React.act(async () => element.click());
/** A choice shown either as a button or as a radio or checkbox. */
const choose = name => click([...document.querySelectorAll('button, label')].find(item => item.textContent.trim().startsWith(name)));
const submit = form => React.act(async () => form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
const set = (element, value) => React.act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
  element.dispatchEvent(new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const alertText = () => [...document.querySelectorAll('[role="alert"]')].map(item => item.textContent).join(' ');
const has = text => document.body.textContent.includes(text);

const files = {
  websites: 'components/console/promoter/PromoterWebsitesView.tsx',
  links: 'components/console/promoter/PromoterIndividualsView.tsx',
  apps: 'components/console/promoter/PromoterMobileAppsView.tsx',
  slots: 'app/(workspace)/publisher/slots/page.tsx',
  detail: 'app/(workspace)/publisher/websites/[websiteId]/page.tsx',
  adSlots: 'components/console/WebsiteAdSlots.tsx',
  guide: 'components/console/SetupGuide.tsx',
  wordpress: 'components/console/WordPressConnection.tsx',
};

test('website search and status filters narrow the same list', async () => {
  await open(files.websites, 'PromoterWebsitesView');
  await choose('Unverified');
  assert.deepEqual([has('one.example.test'), has('two.example.test')], [false, true]);
  await choose('All');
  await set(named('Search registered websites'), 'one');
  assert.deepEqual([has('one.example.test'), has('two.example.test')], [true, false]);
});

test('adding a website asks only for the domain and opens its page, and a refusal keeps the entry', async () => {
  await open(files.websites, 'PromoterWebsitesView');
  await choose('Add Website');
  assert.equal(button('Add website').disabled, true);
  await set(named('Website Domain or Root URL'), 'new.example.test');
  failing = path => path === 'register';
  await submit(named('Website Domain or Root URL').form);
  assert.match(alertText(), /refused|could not be confirmed/);
  assert.equal(named('Website Domain or Root URL').value, 'new.example.test');
  failing = () => false;
  await submit(named('Website Domain or Root URL').form);
  assert.deepEqual(registered, [['new.example.test'], ['new.example.test']]);
  assert.deepEqual(opened, [`/publisher/websites/${siteId}#ownership-verification`]);
  assert.equal(document.querySelector('[role="dialog"]'), null);
});

test('the slots page loads the chosen website, checks the entered path and shows slot-only code', async () => {
  await open(files.slots, 'default');
  await set(named('Page path to verify'), '/news');
  await click(button('Start verification'));
  assert.equal(requests.find(request => request.method === 'POST').body.pagePath, '/news');
  await set(named('Slot'), slotId);
  assert.equal([...document.querySelectorAll('pre')].at(-1).textContent, '<div data-slot="header"></div>');
  const picker = [...document.querySelectorAll('select')].find(item => item.textContent.includes('two.example.test'));
  await set(picker, 'site-2');
  assert.ok(requests.some(request => request.path.endsWith('/websites/site-2/slots')));
});

test('a new slot asks only for a name and sizes, and sends one shared slot type', async () => {
  await open(files.adSlots, 'WebsiteAdSlots', { websiteId: siteId, mode: 'new' });
  await set(named('Slot name'), ' Sidebar ');
  assert.equal(named('Share for Network ads'), undefined);
  assert.equal(has('AdStation Direct'), false);
  await choose('Choose sizes myself');
  assert.equal(button('Create ad slot').disabled, true, 'a selected-size slot needs a size');
  const boxes = [...document.querySelectorAll('input[type="checkbox"]')];
  await click(boxes[0]); await click(boxes[1]); await click(boxes[0]);
  await submit(named('Slot name').form);
  const { requestId, ...body } = requests.find(request => request.method === 'POST').body;
  assert.ok(requestId);
  const presets = require('../src/data/house-samples.json').assets;
  assert.deepEqual(body, {
    name: 'Sidebar', slotType: 'network', format: 'general', allowedAdTypes: ['image'], responsive: true,
    allowedPresetIds: [presets[1].preset], websiteId: siteId,
  });
});

test('saving a slot sends only what changed, and clearing delivery sends null', async () => {
  await open(files.adSlots, 'WebsiteAdSlots', { websiteId: siteId, slotId, mode: 'detail' });
  assert.equal(named('Share for Network ads').value, 'low');
  await set(named('Share for Network ads'), '');
  await submit(named('Slot name').form);
  const { requestId, ...body } = requests.find(request => request.method === 'PATCH').body;
  assert.deepEqual(body, { name: 'Header', slotDeliveryPreference: null, expectedUpdatedAt: slot.updatedAt });
});

test('an installation check says whether anything changed', async () => {
  for (const [result, shown] of [
    [{ isInstalled: false, changed: false, serveCount: 0 }, 'No ad views in the last 24 hours.'],
    [{ isInstalled: false, changed: false, serveCount: 2 }, 'Your website asked for an ad, but no ad view was recorded.'],
    [{ isInstalled: false, changed: true, serveCount: 0 }, 'We haven’t detected an ad request yet.'],
  ]) {
    checkResult = result;
    await open(files.adSlots, 'WebsiteAdSlots', { websiteId: siteId, slotId, mode: 'detail' });
    await click(button('Check installation'));
    assert.ok(has(shown), shown);
    assert.equal(has('Nothing was changed.'), !result.changed);
  }
});

test('failed links and apps can be retried', async () => {
  for (const [file, name, path, loaded] of [
    [files.links, 'PromoterIndividualsView', '/api/v1/placements', 'Spring'],
    [files.apps, 'PromoterMobileAppsView', '/api/v1/promoters/apps', 'No Mobile Apps Registered'],
  ]) {
    failing = item => item === path;
    await open(file, name);
    assert.match(alertText(), /could not be loaded/);
    failing = () => false;
    await click(button('Retry'));
    assert.equal(alertText(), '');
    assert.ok(has(loaded));
  }
});

test('failures use the shared message, and choices expose their state', async () => {
  const shared = () => [...document.querySelectorAll('[role="alert"]')].every(item => item.classList.contains('cf-alert'));
  failing = path => path.endsWith('/placements');
  await open(files.links, 'PromoterIndividualsView');
  assert.ok(document.querySelector('.cf-alert') && shared());
  failing = path => path.endsWith('/slots');
  await open(files.detail, 'default', { params: Promise.resolve({ websiteId: siteId }) });
  assert.match(document.querySelector('.cf-alert').textContent, /Ad slots could not be loaded/);
  assert.ok(shared());
  failing = () => false;
  await open(files.websites, 'PromoterWebsitesView');
  await choose('Unverified');
  assert.deepEqual([...document.querySelectorAll('[aria-label="Status"] [aria-pressed="true"]')].map(item => item.textContent), ['Unverified (1)']);
});

test('these screens have no hand-built form controls', () => {
  for (const file of Object.values(files)) {
    const source = readFileSync(join(__dirname, '../src', file), 'utf8');
    assert.equal(source.match(/<(select|textarea|input|label)\b|<(div|p|span)[^>]*role="alert"/)?.[0], undefined, file);
  }
});
