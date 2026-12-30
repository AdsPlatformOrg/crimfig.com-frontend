const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');
const { createRoot } = require('react-dom/client');

function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, AbortController, URLSearchParams, navigator: {}, require: name => imports[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name) });
  return exports;
}
const native = tag => ({ asChild, variant, size, children, ...props }) => asChild ? children : React.createElement(tag, props, children);
const rules = load('lib/sponsor-ads.ts');
const rectangle = { id: 'medium_rectangle', width: 300, height: 250 }, banner = { id: 'mobile_banner', width: 320, height: 50 };
const slot = { id: 'slot-1', name: 'Header', allowedPresetIds: null, width: null, height: null, adstationReadiness: { displayStatus: 'Live', networkMode: 'low' } };
const ad = patch => ({ id: 'ad-1', campaignTitle: 'Coffee', clientName: 'Lagos Coffee', status: 'active', slotId: null, targetImpressions: 0, deliveredImpressions: 0, deliveredClicks: 0, destinationUrl: 'https://sponsor.example.test', eligibleSizes: [rectangle], ...patch });

async function fixture(run) {
  const dom = new JSDOM('<main id="root"></main>', { url: 'https://ads.example.test' });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.getElementById('root'));
  const requests = [];
  const sessionFetch = (url, init) => new Promise(resolve => requests.push({ url, init, resolve }));
  const respond = (request, data, ok = true) => React.act(async () => request.resolve({ ok, status: ok ? 200 : 500, json: async () => ({ data }) }));
  const imports = {
    'next/link': { __esModule: true, default: native('a') }, '../../../lib/session': { sessionFetch }, '../../../lib/sponsor-ads': rules,
    '../../ui/button': { Button: native('button') }, '../../ui/action-feedback': require('./fixtures/action-feedback.cjs'), './AdStationWorkspace.module.css': { default: {} },
  };
  try { await run({ requests, respond, imports, render: element => React.act(async () => root.render(element)), text: () => document.body.textContent }); }
  finally { await React.act(async () => root.unmount()); dom.window.close(); Object.assign(global, prior); }
}

test('PLAN0183 image fit follows the slot sizes and limits', () => {
  const fits = (sizes, patch) => rules.imageFitsSlot(sizes, { ...slot, ...patch });
  assert.equal(fits([rectangle], {}), true);
  assert.equal(fits([], {}), false);
  assert.equal(fits([rectangle], { allowedPresetIds: '["mobile_banner"]' }), false);
  assert.equal(fits([rectangle, banner], { allowedPresetIds: '["mobile_banner"]' }), true);
  assert.equal(fits([rectangle], { width: 299 }), false);
  assert.equal(fits([rectangle], { height: 100 }), false);
  for (const allowedPresetIds of ['[]', 'broken', '{}']) assert.equal(fits([rectangle], { allowedPresetIds }), false);
});

test('PLAN0218 the deal list names finished, scheduled and paused deals', () => {
  const now = Date.parse('2026-12-30T12:00:00Z');
  const label = patch => rules.dealStatusLabel(ad(patch), now);
  assert.equal(label({}), 'Active');
  assert.equal(label({ endsAt: '2026-12-30T12:00:00Z' }), 'Ended');
  assert.equal(label({ status: 'paused', endsAt: '2026-12-29T12:00:00Z' }), 'Ended');
  assert.equal(label({ targetImpressions: 5, deliveredImpressions: 5 }), 'Target reached');
  assert.equal(label({ startsAt: '2026-12-31T12:00:00Z' }), 'Scheduled');
  assert.equal(label({ status: 'paused' }), 'Paused');
  assert.equal(label({ status: 'archived', endsAt: '2026-12-29T12:00:00Z' }), 'Archived');
});

test('PLAN0183 a slot lists its own and shared sponsor ads and explains the ones that are not showing', async () => {
  await fixture(async ({ requests, respond, imports, render, text }) => {
    const { AdStationSlotAds } = load('components/console/adstation/AdStationSlotAds.tsx', imports);
    await render(React.createElement(AdStationSlotAds, { websiteId: 'site-1', slot }));
    await respond(requests[0], null, false);
    assert.match(document.querySelector('[role=alert]').textContent, /could not be loaded/);
    assert.doesNotMatch(text(), /No sponsor ads/);
    await React.act(async () => document.querySelector('button').click());
    await respond(requests[1], [
      ad({}), ad({ id: 'ad-2', campaignTitle: 'Bank', slotId: 'slot-1' }), ad({ id: 'ad-3', campaignTitle: 'Elsewhere', slotId: 'slot-2' }),
      ad({ id: 'ad-10', campaignTitle: 'Two places', slotId: 'slot-2', slotIds: ['slot-2', 'slot-1'] }), ad({ id: 'ad-11', campaignTitle: 'Elsewhere too', slotId: 'slot-2', slotIds: ['slot-2', 'slot-3'] }),
      ad({ id: 'ad-4', campaignTitle: 'Archived one', status: 'archived' }), ad({ id: 'ad-5', campaignTitle: 'Tiny', eligibleSizes: [] }),
      ad({ id: 'ad-6', campaignTitle: 'Over', endsAt: '2020-01-01T00:00:00Z' }), ad({ id: 'ad-7', campaignTitle: 'Next year', startsAt: '2999-01-01T00:00:00Z' }),
      ad({ id: 'ad-8', campaignTitle: 'Full target', targetImpressions: 5, deliveredImpressions: 5 }), ad({ id: 'ad-9', campaignTitle: 'Resting', status: 'paused' }),
    ]);
    const rows = Array.from(document.querySelectorAll('li'), item => item.textContent);
    assert.equal(rows.length, 8);
    assert.doesNotMatch(text(), /Elsewhere|Archived one/);
    for (const expected of [/Coffee.*Active · In all AdStation slots/, /Bank.*Active(?! ·)/, /Two places.*Active(?! ·)/, /Tiny.*Image does not fit this slot/, /Over.*Ended/, /Next year.*Scheduled/, /Full target.*Target reached/, /Resting.*Paused/]) {
      assert.ok(rows.some(row => expected.test(row)), String(expected));
    }
    assert.match(text(), /take turns/);
    assert.equal(document.querySelectorAll('a')[1].getAttribute('href'), '/publisher/adstation?websiteId=site-1&dealId=ad-2');
    await render(React.createElement(AdStationSlotAds, { websiteId: 'site-1', slot: { ...slot, adstationReadiness: { displayStatus: 'Live', networkMode: 'full' } } }));
    assert.match(text(), /only Network ads/);
    assert.doesNotMatch(text(), /take turns/);
    await render(React.createElement(AdStationSlotAds, { websiteId: 'site-1', slot: { ...slot, adstationReadiness: { displayStatus: 'Rejected' } } }));
    assert.match(text(), /cannot show until this slot is live/);
  });
});

test('PLAN0183 the deal form keeps the real slot visible and says why it cannot be saved or will not show', async () => {
  await fixture(async ({ requests, respond, imports, render, text }) => {
    const passthrough = ({ children }) => React.createElement('div', null, children);
    let tab;
    const { AdStationWorkspace } = load('components/console/adstation/AdStationWorkspace.tsx', {
      ...imports, '@/components/ui/action-feedback': require('./fixtures/action-feedback.cjs'), './direct-terms': { directTermsVersion: '1.0.0' },
      '../ImagePreparation': { ImagePreparation: ({ onUploaded }) => React.createElement('button', { id: 'upload', type: 'button', onClick: () => onUploaded({ assetId: 'new', eligibleSizes: [banner] }) }) },
      '../../ui/input': { Input: native('input') }, '../../ui/field': require('./fixtures/ui-components.cjs'), '../../ui/select': require('./fixtures/ui-components.cjs'), '../../ui/checkbox': require('./fixtures/ui-components.cjs'), '../../ui/radio-group': require('./fixtures/ui-components.cjs'), '../../ui/badge': { Badge: native('span') },
      '../../ui/table': Object.fromEntries(['Table', 'TableHeader', 'TableBody', 'TableRow', 'TableHead', 'TableCell'].map(name => [name, passthrough])),
      '../../ui/tabs': { Tabs: ({ defaultValue, children }) => { tab = defaultValue; return React.createElement('div', null, children); }, TabsList: passthrough, TabsTrigger: passthrough, TabsContent: passthrough },
    });
    await render(React.createElement(AdStationWorkspace, { websiteId: 'site-1', websiteDomain: 'one.example.test', initialDealId: 'ad-1' }));
    assert.equal(tab, 'deals');
    const find = part => requests.find(item => item.url.includes(part));
    const live = { ...slot, slotType: 'hybrid', format: 'general', slotTagId: 'tag', adstationReadiness: { displayStatus: 'Live', blockerReasons: [], networkMode: 'low' } };
    await respond(find('/publisher/websites/'), [
      { ...live, id: 'slot-9', name: 'Paused slot', adstationReadiness: { displayStatus: 'Paused', blockerReasons: [] } },
      live, { ...live, id: 'slot-2', name: 'Sidebar', allowedPresetIds: '["mobile_banner"]' },
    ]);
    await respond(find('/direct-campaigns'), [ad({ slotId: 'slot-9', mediaAssetId: 'asset' })]);
    await respond(find('/direct-terms'), { version: '1.0.0', acceptedAt: '2026-12-28T00:00:00Z' });
    const save = () => Array.from(document.querySelectorAll('button')).find(item => item.textContent === 'Save deal');
    const box = name => Array.from(document.querySelectorAll('form input[type=checkbox]')).find(item => item.closest('label').textContent === name);
    const click = element => React.act(async () => element.click());
    const [all, chosen] = document.querySelectorAll('form input[type=radio]');
    assert.equal(chosen.checked, true);
    assert.equal(box('Paused slot').checked, true);
    assert.match(text(), /Not live\. The ad will not show here/);
    assert.match(text(), /None of the chosen slots is live, so this deal cannot be saved/);
    assert.equal(save().disabled, true);
    await click(box('Header'));
    assert.equal(save().disabled, false, 'one live slot that fits is enough');
    await click(box('Paused slot')); await click(box('Header'));
    assert.match(text(), /Choose at least one slot/);
    assert.equal(save().disabled, true);
    await click(box('Sidebar'));
    assert.match(text(), /does not fit any chosen slot, so this deal cannot be saved/);
    assert.equal(save().disabled, true);
    await click(all);
    assert.match(text(), /This image does not fit Sidebar, so the ad will not show there/);
    assert.equal(save().disabled, false);
    await click(document.querySelector('#upload'));
    assert.match(text(), /This image fits every live AdStation slot/);
    await click(chosen); await click(box('Header'));
    await React.act(async () => document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
    const sent = requests.find(item => item.init?.method === 'PATCH');
    assert.deepEqual(JSON.parse(sent.init.body).slotIds, ['slot-1', 'slot-2']);
  });
});
