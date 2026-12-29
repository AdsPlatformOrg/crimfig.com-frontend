// Pins what the AdStation controls send.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
const sites = [
  { id: 'site-1', domain: 'one.example.test', verificationStatus: 'verified', policyStatus: 'approved', deliveryPreference: 'medium' },
  { id: 'site-2', domain: 'two.example.test', verificationStatus: 'verified', policyStatus: 'approved', deliveryPreference: 'low' },
];
const slot = {
  id: 'slot-1', name: 'Header', slotType: 'direct', format: 'general', slotTagId: 'tag-1', slotDeliveryPreference: 'low',
  adstationReadiness: { networkActiveOnWebsite: true, manualReviewApprovedOnCurrentRevision: true, liveEligible: true, displayStatus: 'Live', blockerReasons: [] },
};
const deal = {
  id: 'deal-1', clientName: 'Sponsor', campaignTitle: 'Spring', destinationUrl: 'https://sponsor.example.test/', targetImpressions: 500,
  deliveredImpressions: 1, deliveredClicks: 0, status: 'paused', slotId: 'slot-1', mediaAssetId: 'asset-1',
  startsAt: '2026-12-31T23:30:00.000Z', endsAt: '2027-01-01T00:15:00.000Z',
};
const rows = [
  { source: 'direct', slotId: 'slot-1', dealId: 'deal-1', day: '2026-12-01', views: 11, clicks: 2 },
  { source: 'direct', slotId: 'slot-1', dealId: 'deal-2', day: '2026-12-01', views: 30, clicks: 3 },
];
let dom, root, previous, requests, routes, failing;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/publisher/adstation?websiteId=site-1', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  requests = []; routes = []; failing = () => false;
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const responses = path => {
  if (path === '/api/v1/promoters/websites') return sites;
  if (path.endsWith('/slots')) return [slot];
  if (path.includes('/analytics')) return { rows, earnings: [] };
  if (path.endsWith('/direct-terms')) return { version: '1.0.0', acceptedAt: '2026-12-01T00:00:00Z' };
  if (path.endsWith('/slots/managed')) return { id: 'slot-9', websiteId: 'site-2', slotType: 'direct' };
  return path.endsWith('/direct-campaigns') ? [deal, { ...deal, id: 'deal-2', campaignTitle: 'Summer', status: 'active' }] : {};
};
async function open(page) {
  const sessionFetch = async (path, init = {}) => {
    requests.push({ path, method: init.method ?? 'GET', body: init.body && JSON.parse(init.body) });
    const ok = !failing(path);
    return { ok, json: async () => ({ status: ok ? 'success' : 'error', data: responses(path) }) };
  };
  const { default: Page } = require('./fixtures/ui-components.cjs').loadSource(page, {
    LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) },
    'next/link': { __esModule: true, default: ({ children, ...props }) => h('a', props, children) },
    'next/navigation': { useRouter: () => ({ push: route => routes.push(route) }), useSearchParams: () => new URLSearchParams('websiteId=site-1') },
    'lib/session': { sessionFetch },
    'lib/api-data': { apiData: async () => sites },
    ImagePreparation: { ImagePreparation: ({ onUploaded }) => h('button', { type: 'button', onClick: () => onUploaded({ assetId: 'asset-new' }) }, 'Upload image') },
    AdSizePolicy: { AdSizePolicy: () => null },
  });
  await React.act(async () => root.render(h(Page)));
}
const control = name => [...document.querySelectorAll('label')].find(label => label.textContent.startsWith(name))?.control;
const button = name => [...document.querySelectorAll('button')].find(item => item.textContent === name);
const click = element => React.act(async () => element.click());
const submit = form => React.act(async () => form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
const set = (element, value) => React.act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
  element.dispatchEvent(new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const tab = name => React.act(async () => [...document.querySelectorAll('[role=tab]')].find(item => item.textContent === name)
  .dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 })));
const page = 'app/(workspace)/publisher/adstation/page.tsx';
const setup = 'app/(workspace)/publisher/adstation/setup/page.tsx';

test('period and website filters drive the summary and Performance tab from one request', async () => {
  await open(page);
  const summary = () => [...document.querySelectorAll('[aria-labelledby="direct-performance"] dd')].map(item => item.textContent);
  const analytics = () => requests.filter(request => request.path.includes('/analytics'));
  const days = path => {
    const query = new URLSearchParams(path.split('?')[1]);
    return Math.round((new Date(query.get('to')) - new Date(query.get('from'))) / 86400000);
  };
  assert.deepEqual(summary(), ['Not tracked', '41', '5']);
  await set(control('Reporting period'), '90');
  assert.deepEqual(analytics().map(request => days(request.path)), [30, 90]);
  await tab('Performance');
  assert.equal(analytics().length, 2);
  await set(control('Direct deal details'), 'deal-1');
  assert.match(document.querySelector('[role=tabpanel][data-state=active]').textContent, /Viewable impressions11Valid clicks2/);
  assert.deepEqual(summary(), ['Not tracked', '41', '5'], 'the deal filter only narrows the tab');
  await set(control('Website'), 'site-2');
  assert.match(analytics().at(-1).path, /site-2\/analytics/);
});

test('editing a deal sends the same values and does not shift UTC times', async () => {
  await open(page);
  await tab('Direct Deals');
  await click(button('Edit'));
  assert.equal(control('Start time (UTC)').value, '2026-12-31T23:30');
  await set(control('Client or sponsor'), '  New sponsor ');
  await submit(control('Client or sponsor').form);
  assert.deepEqual(requests.find(request => request.method === 'PATCH'), {
    path: '/api/v1/adstation/direct-campaigns/deal-1', method: 'PATCH',
    body: {
      websiteId: 'site-1', clientName: 'New sponsor', campaignTitle: 'Spring', destinationUrl: 'https://sponsor.example.test/',
      targetImpressions: 500, slotIds: ['slot-1'], mediaAssetId: 'asset-1', startsAt: '2026-12-31T23:30Z', endsAt: '2027-01-01T00:15Z', status: 'paused',
    },
  });
});

test('creating a deal keeps validation, omits empty choices and rejects an end before the start', async () => {
  await open(page);
  await tab('Direct Deals');
  await click(button('New Direct Deal'));
  const limits = ['Client or sponsor', 'Campaign title', 'Destination URL', 'Target impressions'].map(control);
  assert.ok(limits.every(input => input.required));
  assert.deepEqual([limits[0].maxLength, limits[1].maxLength, limits[2].type, limits[3].min, limits[3].step], [255, 255, 'url', '0', '1']);
  assert.equal(control('Start time (UTC)').required, false);
  await set(limits[0], 'Sponsor');
  await set(limits[1], 'Autumn');
  await set(limits[2], 'https://sponsor.example.test/a');
  await click(button('Upload image'));
  await set(control('Start time (UTC)'), '2027-01-02T10:00');
  await set(control('End time (UTC)'), '2027-01-02T09:00');
  await submit(limits[0].form);
  assert.equal(requests.some(request => request.method === 'POST'), false);
  assert.match(document.body.textContent, /The end time must be after the start time/);
  await set(control('Start time (UTC)'), '');
  await set(control('End time (UTC)'), '');
  await submit(limits[0].form);
  assert.deepEqual(requests.find(request => request.method === 'POST').body, {
    websiteId: 'site-1', clientName: 'Sponsor', campaignTitle: 'Autumn', destinationUrl: 'https://sponsor.example.test/a',
    targetImpressions: 10000, mediaAssetId: 'asset-new',
  });
});

test('slot shares send the selected value, and Choose a slot loads the selected website', async () => {
  await open(page);
  await tab('Delivery Ratio');
  const mode = control('Header');
  assert.equal(mode.name, 'mode');
  assert.deepEqual([...mode.options].map(option => option.value), ['', 'off', 'low', 'medium', 'high', 'full']);
  await set(mode, 'full');
  await submit(mode.form);
  assert.deepEqual(requests.find(request => request.method === 'PATCH').body, { slotDeliveryPreference: 'full' });

  await open(setup);
  await set(control('Website'), 'site-2');
  assert.ok(requests.some(request => request.path === '/api/v1/publisher/websites/site-2/slots'));
  assert.ok(document.querySelector('a[href="/publisher/websites/site-2/slots/new"]'));
});

test('AdStation uses the shared controls and shared failure messages', async () => {
  const shared = () => {
    for (const select of document.querySelectorAll('select')) assert.ok(select.classList.contains('cf-select'), select.outerHTML.slice(0, 80));
    for (const input of document.querySelectorAll('input:not([type=checkbox])')) {
      assert.ok(input.closest('.cf-field'), input.outerHTML.slice(0, 80));
      assert.equal(input.labels.length, 1);
    }
  };
  const failures = () => [...document.querySelectorAll('[role=alert]')].map(alert => {
    assert.ok(alert.classList.contains('cf-action-feedback'), alert.outerHTML.slice(0, 80));
    return alert.querySelector('.cf-alert-title').textContent;
  });
  await open(page);
  shared();
  for (const name of ['Direct Deals', 'Performance', 'Delivery Ratio']) {
    await tab(name);
    if (name === 'Direct Deals') await click(button('Edit'));
    shared();
  }
  failing = path => /slots$|direct-campaigns$|analytics/.test(path);
  await set(control('Website'), 'site-2');
  assert.deepEqual(failures(), ['Slots could not be loaded.']);
  await tab('Direct Deals');
  assert.deepEqual(failures(), ['Direct deals could not be loaded.']);
  await tab('Performance');
  assert.deepEqual(failures(), ['Performance data could not be loaded.']);
  await tab('Delivery Ratio');
  assert.deepEqual(failures(), ['Slot settings could not be loaded.']);

  failing = path => path.endsWith('/slots');
  await open(setup);
  shared();
  assert.deepEqual(failures(), ['Your websites or ad slots could not be loaded.']);
  failing = () => false;
  await click(button('Try again'));
  assert.deepEqual(failures(), []);
});

test('a failed website list offers a retry in the shared message', async () => {
  failing = () => true;
  await open(page);
  assert.equal(document.querySelector('.cf-action-feedback .cf-alert-title')?.textContent, 'Your websites could not be loaded.');
  failing = () => false;
  await click(button('Try again'));
  assert.equal(document.querySelector('.cf-action-feedback'), null);
  assert.equal(control('Website').value, 'site-1');
});
