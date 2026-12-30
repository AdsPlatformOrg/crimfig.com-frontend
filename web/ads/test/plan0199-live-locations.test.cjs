// Live campaign and stack settings follow whether country targeting is available.
const assert = require('node:assert/strict');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const h = React.createElement;
const nigeria = { id: 'country:NG', scope: 'country', name: 'Nigeria', parentId: null, countryCode: 'NG', subdivisionCode: null };
const spain = { ...nigeria, id: 'country:ES', name: 'Spain', countryCode: 'ES' };
const mexico = { ...nigeria, id: 'country:MX', name: 'Mexico', countryCode: 'MX' };
const places = [nigeria, spain, mexico];
const base = {
  id: 'c1', title: 'Spring', status: 'active', moderationStatus: 'approved', contentRevision: 3, updatedAt: '2026-12-01T00:00:00Z', budgetUsdCents: 5000,
  pricingModel: 'cpc', costPerClickUsdCents: 20, targetDevices: [], channels: [], geoMode: 'global', geoLocations: [], creatives: [],
  adStacks: [{ id: 's1', name: 'Header', settings: { geoMode: 'inherit', locations: [] } }],
};
const targetedCampaign = { ...base, geoMode: 'targeted', geoLocations: [nigeria] };
const targetedStack = { ...base, adStacks: [{ id: 's1', name: 'Header', settings: { geoMode: 'targeted', locations: [nigeria] } }] };
let dom, root, previous, sent;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns/c1', pretendToBeVisual: true });
  const { window } = dom;
  const values = {
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  sent = [];
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

const screens = {
  campaign: { file: 'CampaignLiveSettings', props: {}, saved: targetedCampaign, plain: 'global' },
  stack: { file: 'StackLiveSettings', props: { stackId: 's1', onSaving() {} }, saved: targetedStack, plain: 'inherit' },
};
async function open(screen, campaign, capabilities) {
  const save = async (...args) => { sent.push(JSON.parse(JSON.stringify(args.at(-1)))); };
  const loaded = require('./fixtures/ui-components.cjs').loadSource(`components/console/${screen.file}.tsx`, {
    'ads-api-client': { adsApi: () => ({ liveSettings: save, liveStackSettings: save }) },
    'lib/campaigns-api': { loadCreationCapabilities: capabilities },
    'lib/locations-api': { getLocation: async id => places.find(place => place.id === id), loadCountries: async () => places, loadHierarchy: async () => places },
    ScheduleEditor: { ScheduleEditor: () => null },
  });
  await React.act(async () => root.render(h(loaded[screen.file], { campaign, onSaved: async () => {}, ...screen.props })));
}
const on = async () => ({ geoTargetingEnabled: true });
const off = async () => ({ geoTargetingEnabled: false });
const field = label => [...document.querySelectorAll('label')].find(item => item.textContent.startsWith(label))?.control;
const option = value => [...field('Locations').options].find(item => item.value === value);
const button = name => [...document.querySelectorAll('button')].find(item => (item.getAttribute('aria-label') ?? item.textContent).trim().startsWith(name));
const hint = () => document.getElementById(field('Locations').getAttribute('aria-describedby'))?.textContent;
const choose = value => React.act(async () => {
  field('Locations').value = value;
  field('Locations').dispatchEvent(new window.Event('change', { bubbles: true }));
});
const submit = () => React.act(async () => document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));

for (const [name, screen] of Object.entries(screens)) {
  test(`${name}: targeting off refuses a new country choice and says why`, async () => {
    await open(screen, base, off);
    assert.equal(option('targeted').disabled, true);
    assert.match(option('targeted').textContent, /not available yet/);
    assert.equal(hint(), 'Choosing countries is not available yet.');
    assert.equal(field('Search countries'), undefined);
    await submit();
    assert.equal(sent[0].geoMode, screen.plain);
    assert.deepEqual(sent[0].locations, []);
  });

  test(`${name}: targeting off keeps saved countries on screen and still saves other settings`, async () => {
    await open(screen, screen.saved, off);
    assert.equal(field('Locations').value, 'targeted');
    assert.equal(option('targeted').disabled, false);
    assert.match(document.querySelector('[aria-label="Selected locations"]').textContent, /Nigeria/);
    assert.equal(button('Remove Nigeria').disabled, true);
    assert.match(hint(), /keep the saved countries or switch to all countries/);
    await submit();
    assert.equal(sent.length, 1);
    assert.equal('geoMode' in sent[0], false);
    assert.equal('locations' in sent[0], false);
  });

  test(`${name}: targeting off still allows a switch to all countries, and back before saving`, async () => {
    await open(screen, screen.saved, off);
    await choose('global');
    await choose('targeted');
    assert.match(document.body.textContent, /Nigeria/);
    await choose('global');
    await submit();
    assert.equal(sent[0].geoMode, 'global');
    assert.deepEqual(sent[0].locations, []);
  });

  test(`${name}: targeting on lets someone choose and change countries`, async () => {
    await open(screen, base, on);
    assert.equal(hint(), undefined);
    await choose('targeted');
    assert.equal(field('Search countries').disabled, false);
    await React.act(async () => root.render(null));
    await open(screen, screen.saved, on);
    assert.equal(button('Remove Nigeria').disabled, false);
    await submit();
    assert.equal(sent[0].geoMode, 'targeted');
    assert.deepEqual(sent[0].locations, ['country:NG']);
  });

  test(`${name}: several countries can be added and are saved together`, async () => {
    await open(screen, screen.saved, on);
    for (const country of ['Spain', 'Mexico']) {
      const search = field('Search countries');
      await React.act(async () => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(search, country);
        search.dispatchEvent(new window.Event('input', { bubbles: true }));
      });
      await React.act(async () => document.querySelector('[aria-label="Matching countries"] button').click());
    }
    assert.match(document.querySelector('[aria-label="Selected locations"]').textContent, /Nigeria.*Spain.*Mexico/);
    await submit();
    assert.equal(sent[0].geoMode, 'targeted');
    assert.deepEqual(sent[0].locations, ['country:NG', 'country:ES', 'country:MX']);
  });

  test(`${name}: while checking, or when the check fails, countries cannot be chosen`, async () => {
    await open(screen, base, () => new Promise(() => {}));
    assert.equal(option('targeted').disabled, true);
    assert.match(hint(), /Checking/);
    await React.act(async () => root.render(null));
    await open(screen, base, async () => { throw new Error('offline'); });
    assert.equal(option('targeted').disabled, true);
    assert.match(hint(), /could not check.*Reload the page/);
  });
}
