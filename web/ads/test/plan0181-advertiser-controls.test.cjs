// Pins what the campaign and rewards controls send. All but the last three tests also pass on the controls they replaced.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
const lagos = { id: 'geo-1', scope: 'country', name: 'Nigeria', parentId: null, countryCode: 'NG', subdivisionCode: null };
const accra = { ...lagos, id: 'geo-2', name: 'Ghana', countryCode: 'GH' };
const westAfrica = { ...lagos, id: 'geo-4', scope: 'region', name: 'Western Africa', countryCode: null };
const allDay = { version: 1, mode: 'round_the_clock', timezone: 'Africa/Lagos', ranges: [] };
const campaign = {
  id: 'campaign-1', title: 'Spring', description: 'Old', category: 'Retail', status: 'active', moderationStatus: 'approved', contentRevision: 3,
  updatedAt: '2026-12-01T00:00:00Z', pricingModel: 'cpc', costPerClickUsdCents: 12, costPerImpressionUsdCents: 60, budgetUsdCents: 5000,
  dailyBudgetUsdCents: 500, frequencyCapPerDay: 4, targetDevices: ['desktop'], channels: ['websites'], geoMode: 'global', geoLocations: [], schedule: allDay,
  adStacks: [{ id: 'stack-1', name: 'Header', settings: {} }], creatives: [],
};
const files = {
  wizard: 'components/console/CampaignCreationWizard.tsx',
  stack: 'components/console/AdStackEditor.tsx',
  schedule: 'components/console/ScheduleEditor.tsx',
  locations: 'components/console/LocationTargeting.tsx',
  sizes: 'components/console/AdSizePolicy.tsx',
  live: 'components/console/CampaignLiveSettings.tsx',
  liveStack: 'components/console/StackLiveSettings.tsx',
  advert: 'app/(workspace)/campaigns/[id]/stacks/[stackId]/adverts/new/page.tsx',
  rewards: 'components/console/PromoterRewards.tsx',
  funding: 'components/console/CfigFundedControls.tsx',
};
let dom, root, previous, sent, failing;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns', pretendToBeVisual: true });
  const { window } = dom;
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  sent = []; failing = () => false;
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

async function open(file, name, props, wrap = loaded => loaded[name]) {
  // Values made inside the loaded source come from another realm, so compare plain copies.
  const record = action => async (...args) => {
    sent.push([action, ...JSON.parse(JSON.stringify(args.filter(item => typeof item !== 'function' && item !== undefined)))]);
    if (failing(action)) throw new Error('Request refused');
    return { id: 'campaign-1', contentRevision: 4 };
  };
  const api = {
    liveSettings: record('live'), liveStackSettings: record('stack'), liveCreativeAddition: record('advert'), submit: record('submit'),
    details: async () => campaign, creation: async () => null, capabilities: async () => ({ supportedAdTypes: ['image'], textAds: null }),
  };
  const loaded = require('./fixtures/ui-components.cjs').loadSource(file, {
    'next/link': { __esModule: true, default: ({ children, ...rest }) => h('a', rest, children) },
    'next/navigation': {
      useRouter: () => ({ push() {}, replace() {} }), useParams: () => ({ id: 'campaign-1', stackId: 'stack-1' }), useSearchParams: () => new URLSearchParams(),
    },
    '@crimfig/api-client': { ApiError: class extends Error {} },
    'lib/session': {
      dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner' }), getSnapshot: () => ({ status: 'authenticated', identityVersion: 1 }) }),
      sessionFetch: async (path, init) => {
        const data = path.endsWith('/conversions/options')
          ? { conversionEnabled: true, notice: 'Notice', minimumPoints: 1, monthlyMaximumPoints: 9, cohorts: [{ allocationId: 'al-1', policyId: 'pol-1', availableMicroCfig: '5000000', termsVersion: 'v1', cfigPerPoint: '10' }] }
          : { id: 'receipt' };
        if (init?.method === 'POST') sent.push([path, JSON.parse(init.body)]);
        const ok = !failing(path);
        return { ok, json: async () => ({ data, message: ok ? undefined : 'Request refused' }) };
      },
    },
    'ads-api-client': { adsApi: () => api },
    'lib/campaigns-api': {
      CampaignWorkflowError: class extends Error {}, saveCampaignEditor: record('save'), loadWebsites: async () => [],
      loadCreationCapabilities: async () => ({ geoTargetingEnabled: true }),
    },
    'lib/billing-api': { fetchBillingOverview: async () => ({ wallet: { availableUsd: 500 }, escrows: [] }) },
    'lib/locations-api': {
      getLocation: async id => [accra, westAfrica].find(place => place.id === id) ?? lagos, loadHierarchy: async parent => (parent ? [lagos, accra, { ...lagos, id: 'geo-3', scope: 'state', name: 'Lagos State' }] : [westAfrica]),
      loadCountries: async () => [accra, lagos],
    },
    ImagePreparation: {
      ImagePreparation: ({ onUploaded }) => h('button', {
        type: 'button', onClick: () => onUploaded({ assetId: 'asset-1', cdnUrl: '/image.webp', adFormat: 'card', width: 300, height: 250, bytes: 9000, mimeType: 'image/webp' }),
      }, 'Upload image'),
    },
    HouseSizeSamples: { HouseSizeSamples: () => h('p', null, 'Size samples') },
    MediaPreview: { MediaPreview: () => null },
    'shared/ui/origins': { ecosystemOrigin: () => 'https://billing.example.test' },
  });
  await React.act(async () => root.render(h(wrap(loaded), props)));
}
const text = item => item.textContent.trim();
const named = name => [...document.querySelectorAll('input, select, textarea')]
  .find(item => [item.getAttribute('aria-label'), ...[...item.labels ?? []].map(text)].some(label => label?.startsWith(name)));
const button = name => [...document.querySelectorAll('button')].find(item => text(item).startsWith(name));
const click = element => React.act(async () => element.click());
const submit = form => React.act(async () => form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
const set = (element, value) => React.act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
  element.dispatchEvent(new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const alertText = () => [...document.querySelectorAll('[role="alert"]')].map(text).join(' ');
const preset = require('../src/data/house-samples.json').assets[0];

test('creating a campaign submits every choice made in the wizard', async () => {
  await open(files.wizard, 'CampaignCreationWizard', { onCancel() {}, onSuccess() {} });
  await set(named('Campaign title'), 'Launch');
  await set(named('Description'), 'About it');
  await set(named('Category'), 'Travel');
  await click(button('Continue'));
  await set(named('Ad group 1 name'), 'Top');
  await click(named('Selected Sizes'));
  await click(named(`${preset.width} × ${preset.height}`));
  await click(button('Upload image'));
  await set(named('Destination URL'), 'https://shop.example.test/');
  await click(button('Advanced creative settings'));
  await set(named('Headline'), 'Go');
  await set(named('Supporting copy'), 'More');
  await set(named('Call to action'), 'Buy');
  await click(button('Advanced settings'));
  await set(named('Geography'), 'global');
  await click(named('Mobile'));
  await click(button('Continue'));
  await click(button('Choose countries'));
  await set(named('Search countries'), 'nig');
  assert.equal(button('Ghana'), undefined);
  await click(button('Nigeria'));
  await click(named('Desktop'));
  await click(named('Custom time ranges'));
  await set(named('Start time'), '08:30');
  await set(named('Daily frequency cap'), '7');
  await click(button('Continue'));
  await click(button('CPC'));
  await set(named('Total budget'), '40');
  await set(named('Daily budget limit'), '8');
  await set(named('CPC bid'), '15');
  await click(button('Continue'));
  await click(button('Submit for review'));
  const [action, values, [stack]] = sent[0];
  assert.equal(action, 'save');
  const pick = keys => Object.fromEntries(keys.map(key => [key, values[key]]));
  assert.deepEqual(pick(['title', 'description', 'category', 'budgetUsd', 'dailyBudgetUsd', 'costPerClickCents', 'pricingModel', 'geoMode', 'locations', 'targetDevices', 'frequencyCapPerDay']), {
    title: 'Launch', description: 'About it', category: 'Travel', budgetUsd: 40, dailyBudgetUsd: 8, costPerClickCents: 15, pricingModel: 'cpc',
    geoMode: 'targeted', locations: ['geo-1'], targetDevices: ['mobile'], frequencyCapPerDay: 7,
  });
  assert.deepEqual(values.schedule, { version: 1, mode: 'custom', timezone: 'Africa/Lagos', ranges: [{ startMinute: 510, endMinute: 1020 }] });
  assert.deepEqual(stack, {
    name: 'Top', geoMode: 'global', locations: [], targetDevices: ['mobile'], targetHours: [], schedule: { version: 1, mode: 'inherit' },
    ads: [{ adType: 'image', headline: 'Go', bodyText: 'More', ctaText: 'Buy', destinationUrl: 'https://shop.example.test/', adFormat: 'card', mediaAssetId: 'asset-1', sizePolicy: 'selected', allowedPresetIds: [preset.preset] }],
  });
  assert.equal(sent[1][0], 'submit');
});

test('a missing title and a bad link stop the wizard at that field', async () => {
  await open(files.wizard, 'CampaignCreationWizard', { onCancel() {}, onSuccess() {} });
  await click(button('Continue'));
  assert.match(alertText(), /Enter a campaign title/);
  assert.equal(document.activeElement, named('Campaign title'));
  assert.match(document.getElementById('campaign-field-error').textContent, /Enter a campaign title/);
  await set(named('Campaign title'), 'Launch');
  await click(button('Continue'));
  assert.equal(document.getElementById('campaign-field-error'), null);
  await set(named('Destination URL'), 'nope');
  await click(button('Continue'));
  assert.equal(document.activeElement, named('Destination URL'));
  assert.deepEqual(sent, []);
});

test('campaign live settings send the edited values once', async () => {
  await open(files.live, 'CampaignLiveSettings', { campaign, onSaved: async () => {} });
  await set(named('Campaign name'), 'Summer');
  await set(named('Internal description'), 'New');
  await set(named('Daily budget'), '');
  await set(named('Bid (USD cents per click)'), '20');
  await set(named('Views per visitor'), '6');
  await click(named('mobile'));
  // The placement choice never limited where ads ran, so it is neither shown nor sent. Leaving it out keeps the stored value.
  assert.equal(named('websites'), undefined);
  assert.doesNotMatch(document.body.textContent, /Where your ads can appear/);
  await set(named('Locations'), 'targeted');
  await click(button('Browse by continent')); await click(button('Western Africa'));
  assert.equal(button('Lagos State'), undefined);
  await click(button('Ghana'));
  await submit(named('Campaign name').form);
  const [[action, id, { requestId, ...body }]] = sent;
  assert.ok(requestId);
  assert.deepEqual([action, id, body], ['live', 'campaign-1', {
    expectedRevision: 3, expectedUpdatedAt: campaign.updatedAt, title: 'Summer', description: 'New', dailyBudgetUsd: null, frequencyCapPerDay: 6,
    costPerClickCents: 20, schedule: allDay, targetDevices: ['desktop', 'mobile'], geoMode: 'targeted', locations: ['geo-2'],
  }]);
});

test('tapping a country adds it and tapping again removes it', async () => {
  let ids = [];
  const Picker = loaded => function Host() {
    const [value, setValue] = React.useState([]);
    ids = value;
    return h(loaded.LocationTargeting, { value, onChange: setValue });
  };
  await open(files.locations, 'LocationTargeting', {}, Picker);
  const pressed = name => button(name).getAttribute('aria-pressed');
  await click(button('Browse by continent'));
  await click(button('Western Africa'));
  assert.equal(pressed('Nigeria'), 'false');
  await click(button('Nigeria'));
  assert.deepEqual([...ids], ['geo-1']);
  assert.equal(pressed('Nigeria'), 'true');
  assert.ok(button('Ghana'), 'the other countries stay on screen');
  assert.doesNotMatch(document.body.textContent, /nothing more to choose/);
  await click(button('Nigeria'));
  assert.deepEqual([...ids], []);
  assert.equal(pressed('Nigeria'), 'false');

  await click(button('Add all of Western Africa'));
  assert.deepEqual([...ids], ['geo-4']);
  assert.equal(button('Add all of'), undefined);
  assert.equal(button('Added').disabled, false);
  await click(button('Added'));
  assert.deepEqual([...ids], []);

  await set(named('Search countries'), 'gha');
  await click(document.querySelector('[aria-label="Matching countries"] button'));
  assert.deepEqual([...ids], ['geo-2']);
  await set(named('Search countries'), 'gha');
  await click(document.querySelector('[aria-label="Matching countries"] button'));
  assert.deepEqual([...ids], []);
});

test('stack live settings send the edited values, and a failure keeps them', async () => {
  failing = action => action === 'stack';
  await open(files.liveStack, 'StackLiveSettings', { campaign, stackId: 'stack-1', onSaving() {}, onSaved: async () => {} });
  await set(named('Ad group name'), 'Footer');
  await click(named('tablet'));
  await set(named('Locations'), 'global');
  await click(named('Round the Clock'));
  await submit(named('Ad group name').form);
  const { requestId, ...body } = sent[0][3];
  assert.deepEqual(body, {
    expectedRevision: 3, expectedUpdatedAt: campaign.updatedAt, name: 'Footer', schedule: allDay, targetDevices: ['tablet'], geoMode: 'global', locations: [],
  });
  assert.match(alertText(), /could not be saved/);
  assert.equal(named('Ad group name').value, 'Footer');
});

test('a new advert sends its image, sizes and link', async () => {
  await open(files.advert, 'default');
  await click(button('Upload image'));
  await click(named('Selected Sizes'));
  assert.equal(button('Submit new Advert').disabled, true);
  await click(named(`${preset.width} × ${preset.height}`));
  await set(named('Destination URL'), 'https://shop.example.test/');
  await submit(named('Destination URL').form);
  const { requestId, ...body } = sent[0][2];
  assert.deepEqual(body, {
    expectedRevision: 3, expectedUpdatedAt: campaign.updatedAt, adStackId: 'stack-1', destinationUrl: 'https://shop.example.test/',
    adType: 'image', adFormat: 'card', sizePolicy: 'selected', allowedPresetIds: [preset.preset], mediaAssetId: 'asset-1',
  });
});

test('converting $cfig keeps one request identity after a failure', async () => {
  await open(files.funding, 'CfigFundedControls', { mode: 'promoter' });
  assert.equal(button('Convert cleared $cfig').disabled, true);
  await click([...document.querySelectorAll('button')].find(item => item.textContent.includes('per funded point')));
  await set(named('$cfig to convert'), '2');
  failing = path => path.endsWith('/conversions');
  await click(button('Convert cleared $cfig'));
  assert.match(alertText(), /Request refused/);
  assert.equal(named('$cfig to convert').disabled, true);
  failing = () => false;
  await click(button('Convert cleared $cfig'));
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0], sent[1]);
  const { requestId, ...body } = sent[0][1];
  assert.deepEqual(body, { allocationId: 'al-1', policyId: 'pol-1', microCfig: '2000000' });
});

test('Dynamic hides the size options and clears earlier picks', async () => {
  await open(files.advert, 'default');
  assert.equal(named('Dynamic Ad').checked, true);
  assert.equal(named(`${preset.width} × ${preset.height}`), undefined);
  assert.doesNotMatch(document.body.textContent, /Size samples/);
  await click(named('Selected Sizes'));
  await click(named(`${preset.width} × ${preset.height}`));
  assert.match(document.body.textContent, /Size samples/);
  await click(named('Dynamic Ad'));
  assert.equal(named(`${preset.width} × ${preset.height}`), undefined);
  await click(button('Upload image'));
  await set(named('Destination URL'), 'https://shop.example.test/');
  await submit(named('Destination URL').form);
  assert.equal(sent[0][2].sizePolicy, 'dynamic');
  assert.deepEqual(sent[0][2].allowedPresetIds, []);
});

test('a field error is added to the field hint and removed again', async () => {
  await open(files.wizard, 'CampaignCreationWizard', { onCancel() {}, onSuccess() {} });
  await set(named('Campaign title'), 'Launch');
  await click(button('Continue'));
  const link = () => named('Destination URL');
  assert.equal(link().getAttribute('aria-required'), 'true');
  link().setAttribute('aria-describedby', 'some-hint');
  await click(button('Continue'));
  assert.equal(link().getAttribute('aria-describedby'), 'some-hint campaign-field-error');
  assert.ok(document.querySelector('.cf-alert--destructive'));
  await set(link(), 'https://shop.example.test/');
  await click(button('Back'));
  assert.equal(document.getElementById('campaign-field-error'), null);
});

test('these screens have no hand-built form controls', () => {
  for (const file of Object.values(files)) {
    let source = readFileSync(join(__dirname, '../src', file), 'utf8');
    // The admin half of this shared file belongs to PLAN-0181 Phase 5.
    if (file === files.funding) source = source.replace(/\{admin && data && \([\s\S]*/, '');
    // File and range inputs have no shared component yet. Only the schedule keeps an inline field alert.
    const found = [...source.matchAll(/<(select|textarea|input|label|button)\b[\s\S]{0,260}|<(?:div|span)[^>]*role="alert"/g)]
      .map(match => match[0]).filter(match => !/type="(file|range)"/.test(match));
    assert.deepEqual(found.map(match => match.slice(0, 60)), [], file);
  }
});
