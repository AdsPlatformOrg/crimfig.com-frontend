const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');
const { createRoot } = require('react-dom/client');
const sharedUi = require('./fixtures/ui-components.cjs');

function component(file, imports) {
  const exports = {};
  const source = fs.readFileSync(path.join(__dirname, '../src/components', file), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    exports, AbortController, URLSearchParams,
    navigator: global.window.navigator,
    require: name => name === '@/components/ui/action-feedback' ? require('./fixtures/action-feedback.cjs') : imports[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name),
  });
  return exports;
}
test('AdStation scopes data and feedback to the selected website and confirms saves before changing preference', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test', pretendToBeVisual: true });
  const globals = {
    window: dom.window, document: dom.window.document,
    HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node,
    MutationObserver: dom.window.MutationObserver,
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.fromEntries(Object.keys(globals).map(name => [name, global[name]]));
  Object.assign(global, globals);
  const requests = [];
  const ui = tag => ({ children, ...props }) => React.createElement(tag, props, children);
  const Button = ({ variant, size, asChild, loading, children, ...props }) => asChild
    ? React.cloneElement(children, props) : React.createElement('button', props, children);
  const { AdStationWorkspace } = component('console/adstation/AdStationWorkspace.tsx', {
    'next/link': { __esModule: true, default: ui('a') },
    '../../../lib/session': { sessionFetch: (url, init) => new Promise(resolve => requests.push({ url, init, resolve })) },
    '../ImagePreparation': { ImagePreparation: ({ uploadPrepared, onUploaded }) => React.createElement('button', {
      type: 'button',
      onClick: () => {
        const body = new FormData();
        body.set('manifest', '{}');
        void uploadPrepared(body, new AbortController().signal).then(onUploaded);
      },
    }, 'Upload prepared image') },
    '../../../lib/sponsor-ads': component('../lib/sponsor-ads.ts', {}),
    './direct-terms': { directTermsVersion: '1.0.0' },
    '../../ui/button': { Button },
    '../../ui/input': { Input: ui('input') },
    '../../ui/field': { Field: sharedUi.Field },
    '../../ui/select': { Select: sharedUi.Select },
    '../../ui/checkbox': sharedUi, '../../ui/radio-group': sharedUi,
    '../../ui/badge': { Badge: ({ variant, ...props }) => React.createElement('span', props) },
    '../../ui/table': { Table: ui('table'), TableHeader: ui('thead'), TableBody: ui('tbody'), TableRow: ui('tr'), TableHead: ui('th'), TableCell: ui('td') },
    '../../ui/tabs': component('ui/tabs.tsx', { '@/lib/utils': { cn: (...values) => values.filter(Boolean).join(' ') } }),
    './AdStationWorkspace.module.css': { default: new Proxy({}, { get: (_, key) => key }) },
  });
  const root = createRoot(document.getElementById('root'));
  const render = id => React.act(async () => root.render(React.createElement(AdStationWorkspace, { websiteId: id, websiteDomain: id + '.test', initialPreference: 'medium' })));
  const respond = (request, data, ok = true) => React.act(async () => request.resolve({ ok, json: async () => ({ status: 'success', data }) }));
  const tab = async name => React.act(async () => {
    const trigger = Array.from(document.querySelectorAll('[role=tab]')).find(item => item.textContent === name);
    assert.ok(trigger);
    trigger.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 }));
  });
  try {
    await render('site-a');
    assert.equal(requests.length, 3);
    await render('site-b');
    assert.equal(requests.length, 6);
    await respond(requests[0], { rows: [{ source: 'direct', views: 999, clicks: 999 }] });
    assert.doesNotMatch(document.body.textContent, /999/);
    await respond(requests[1], [{ id: 'old', name: 'Old site slot', slotType: 'direct' }]);
    await respond(requests[2], [{ id: 'old-deal', campaignTitle: 'Old site deal' }]);
    assert.doesNotMatch(document.body.textContent, /Old site/);
    await respond(requests[4], [{
      id: 'slot-b', name: 'Current slot', slotType: 'direct', format: 'general', slotTagId: 'tag-b',
      adstationReadiness: { networkActiveOnWebsite: false, manualReviewApprovedOnCurrentRevision: true, liveEligible: false, displayStatus: 'Website Approval Needed', blockerReasons: ['Website ownership and approval are required before sponsor ads can show.'] },
    }]);
    await respond(requests[5], []);
    assert.match(document.body.textContent, /Current slot/);
    assert.match(document.body.textContent, /0 of 1 live/);
    assert.match(document.body.textContent, /Website ownership and approval are required/);
    assert.doesNotMatch(document.body.textContent, /Submit for Review|revision/);
    assert.equal(Array.from(document.querySelectorAll('button')).find(item => item.textContent === 'Go Live').disabled, true);
    assert.ok(document.querySelector('a[href*="setup?websiteId=site-b"]'));
    const button = name => Array.from(document.querySelectorAll('button')).find(item => item.textContent === name);
    await tab('Direct Deals');
    await React.act(async () => button('New Direct Deal').click());
    assert.equal(requests.at(-1).url, '/api/v1/adstation/direct-terms');
    await respond(requests.at(-1), { version: '1.0.0', acceptedAt: null });
    assert.equal(button('Upload prepared image'), undefined);
    assert.equal(button('Create deal').disabled, true);
    await React.act(async () => button('Agree to the terms').click());
    assert.equal(requests.at(-1).init.method, 'POST');
    assert.deepEqual(JSON.parse(requests.at(-1).init.body), { version: '1.0.0' });
    await respond(requests.at(-1), { version: '1.0.0', acceptedAt: '2026-11-29T08:00:00Z' });
    await React.act(async () => button('Upload prepared image').click());
    assert.equal(requests.at(-1).url, '/api/v1/adstation/direct-creatives/prepared');
    assert.equal(requests.at(-1).init.body.get('manifest'), '{}');
    await respond(requests.at(-1), { assetId: 'image-b', cdnUrl: 'https://cdn.example.test/creative.webp' });
    assert.equal(button('Create deal').disabled, true, 'an uploaded image still requires a live AdStation slot');
    await tab('Delivery Ratio');
    const high = button('High');
    await React.act(async () => high.click());
    const failedSave = requests.at(-1);
    assert.equal(failedSave.init.method, 'PUT');
    await respond(failedSave, {}, false);
    assert.match(document.body.textContent, /change could not be confirmed/);
    assert.equal(button('Medium').getAttribute('aria-pressed'), 'true');
    await React.act(async () => button('Off').click());
    await React.act(async () => requests.at(-1).resolve({ ok: false, status: 409, json: async () => ({ message: 'Choose Low instead.' }) }));
    assert.match(document.body.textContent, /Choose Low instead/);
    assert.equal(button('Medium').getAttribute('aria-pressed'), 'true');
    assert.ok(button('Off'));
    assert.ok(button('Full'));
    await React.act(async () => high.click());
    await respond(requests.at(-1), { deliveryPreference: 'high' });
    assert.equal(high.getAttribute('aria-pressed'), 'true');
    assert.match(document.body.textContent, /Inherit website default \(High\)/);
    const select = document.querySelector('#network-mode-slot-b');
    select.value = 'off';
    await React.act(async () => select.form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
    const override = requests.at(-1);
    assert.equal(override.url, '/api/v1/publisher/slots/slot-b');
    assert.equal(override.init.method, 'PATCH');
    assert.deepEqual(JSON.parse(override.init.body), { slotDeliveryPreference: 'off' });
    await respond(override, { slotDeliveryPreference: 'off' });
    assert.match(document.body.textContent, /Saved mode: Off/);
    select.value = '';
    await React.act(async () => select.form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
    assert.deepEqual(JSON.parse(requests.at(-1).init.body), { slotDeliveryPreference: null });
    await respond(requests.at(-1), { slotDeliveryPreference: null });
    assert.match(document.body.textContent, /Inherit website default \(High\)/);
    assert.match(requests[3].url, /site-b\/analytics\?/);
    await respond(requests[3], { rows: [
      { source: 'direct', slotId: 'slot-b', dealId: 'deal-b', day: '2026-11-29', views: 0, clicks: 2 },
      { source: 'network', slotId: 'slot-b', dealId: null, day: '2026-11-29', views: 10, clicks: 1 },
    ] });
    const summary = document.querySelector('[aria-labelledby="direct-performance"]');
    assert.deepEqual(Array.from(summary.querySelectorAll('dd'), value => value.textContent), ['Not tracked', '0', '2']);
    const requestCount = requests.length;
    await tab('Performance');
    assert.equal(requests.length, requestCount);
    assert.match(document.body.textContent, /Direct Deals · 0% CRIMFIG fee.*Unavailable/);
    assert.match(document.body.textContent, /CRIMFIG Network Ads.*10%/);
    await render('site-c');
    assert.doesNotMatch(document.body.textContent, /Delivery preference saved|Current slot/);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete global[key]; else global[key] = value;
    }
  }
});
