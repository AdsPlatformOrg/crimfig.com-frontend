const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');
const { createRoot } = require('react-dom/client');

function load(file, imports, globals) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, AbortController, setTimeout, crypto: global.crypto, ...globals, require: name => imports[name] ?? require(name) });
  return exports;
}
const native = tag => ({ asChild, variant, size, loading, children, ...props }) => asChild ? children : React.createElement(tag, props, children);
const Dialog = ({ title, description, consequenceSummary, confirmLabel, isPending, onConfirm, onOpenChange }) => React.createElement('div', { role: 'dialog' },
  title, description, consequenceSummary, React.createElement('button', { disabled: isPending, onClick: onConfirm }, confirmLabel),
  React.createElement('button', { onClick: () => onOpenChange(false) }, 'Cancel'));

const controls = require('./fixtures/ui-components.cjs');
const feedback = require('./fixtures/action-feedback.cjs');

async function fixture(run) {
  const dom = new JSDOM('<main id="root"></main>', { url: 'https://ads.example.test' });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.getElementById('root'));
  const requests = [];
  const sessionFetch = (url, init) => new Promise(resolve => requests.push({ url, init, resolve }));
  const respond = (request, data, status = 200, message) => React.act(async () => request.resolve({ ok: status < 400, status, json: async () => ({ data, message }) }));
  const button = name => Array.from(document.querySelectorAll('button')).find(item => item.textContent === name);
  const click = name => React.act(async () => button(name).click());
  const switcher = load('components/console/adstation/AdStationSlotSwitch.tsx', {
    '../../../lib/session': { sessionFetch }, '../../../lib/sponsor-ads': load('lib/sponsor-ads.ts', {}), '../../ui/button': { Button: native('button') }, '../../ui/action-feedback': feedback, '../ConsequentialConfirmDialog': { ConsequentialConfirmDialog: Dialog },
  });
  const render = element => React.act(async () => root.render(element));
  try { await run({ requests, respond, button, click, render, switcher, sessionFetch }); }
  finally { await React.act(async () => root.unmount()); dom.window.close(); Object.assign(global, prior); }
}
const slot = { id: 'slot-1', websiteId: 'site-1', name: 'Article banner', slotType: 'network', updatedAt: '2026-12-28T00:00:00.000Z', lifecycleStatus: 'active' };

test('PLAN0182 the switch reports refusals and unconfirmed saves, and retries with the same request', async () => {
  await fixture(async ({ requests, respond, button, click, render, switcher }) => {
    const saved = [];
    await render(React.createElement(switcher.AdStationSlotSwitch, { slot, onSaved: value => saved.push(value) }));
    await click('Turn on AdStation');
    await respond(requests[0], null, 500);
    assert.ok(document.querySelector('[role=alert]'));
    assert.equal(document.querySelector('[role=dialog]'), null, 'unknown sponsor ads must not be hidden from the owner');

    await click('Turn on AdStation');
    await respond(requests[1], [
      { status: 'active', slotId: null, campaignTitle: 'Everywhere' }, { status: 'paused', slotId: null, campaignTitle: 'Paused deal' }, { status: 'active', slotId: null, campaignTitle: 'Ended deal', endsAt: '2026-01-01T00:00:00.000Z' },
      { status: 'active', slotId: 'slot-2', campaignTitle: 'Other slot' },
    ]);
    assert.match(document.querySelector('[role=dialog]').textContent, /can also show here: Everywhere\./);
    assert.equal(requests.length, 2, 'nothing is saved before confirmation');
    await click('Turn on');
    assert.equal(requests[2].url, '/api/v1/publisher/slots/slot-1/managed');
    assert.equal(requests[2].init.method, 'PATCH');
    const { requestId, ...body } = JSON.parse(requests[2].init.body);
    assert.deepEqual(body, { adstationEnabled: true, expectedUpdatedAt: slot.updatedAt });
    // An older API ignores the new field and answers with an unchanged slot.
    await respond(requests[2], { ...slot });
    assert.match(document.querySelector('[role=alert]').textContent, /could not be confirmed/);
    assert.deepEqual(saved, []);

    await click('Turn on AdStation');
    await respond(requests[3], []);
    await click('Turn on');
    assert.equal(JSON.parse(requests[4].init.body).requestId, requestId);
    await respond(requests[4], { ...slot, slotType: 'hybrid' });
    assert.deepEqual(saved, [true]);
    assert.equal(document.querySelector('[role=dialog]'), null);

    await render(React.createElement(switcher.AdStationSlotSwitch, { slot: { ...slot, slotType: 'hybrid' }, onSaved: value => saved.push(value) }));
    await click('Turn off AdStation');
    await click('Turn off');
    await respond(requests[5], null, 409, 'Pause or move the active sponsor deals in this slot first.');
    assert.match(document.querySelector('[role=alert]').textContent, /Pause or move/);
    assert.deepEqual(saved, [true]);
    for (const slotType of ['direct', 'consideration']) {
      await render(React.createElement(switcher.AdStationSlotSwitch, { key: slotType, slot: { ...slot, slotType }, onSaved() {} }));
      assert.equal(document.querySelectorAll('button').length, 0);
    }
  });
});

test('PLAN0182 Choose a slot offers existing slots and ignores another website\'s late response', async () => {
  await fixture(async ({ requests, respond, click, render, switcher, sessionFetch }) => {
    const { default: Page } = load('app/(workspace)/publisher/adstation/setup/page.tsx', {
      'next/link': { __esModule: true, default: native('a') }, 'next/navigation': { useSearchParams: () => new URLSearchParams('websiteId=site-1') },
      '../../../../../lib/session': { sessionFetch }, '../../../../../components/ui/button': { Button: native('button') },
      '../../../../../components/ui/field': controls, '../../../../../components/ui/select': controls, '../../../../../components/ui/action-feedback': feedback,
      '../../../../../components/console/adstation/AdStationSlotSwitch': switcher,
      '../../../../../components/console/adstation/AdStationWorkspace.module.css': { default: {} },
    });
    const site = { id: 'site-1', domain: 'one.example.test', verificationStatus: 'verified', policyStatus: 'approved' };
    await render(React.createElement(Page));
    await respond(requests[0], null, 500);
    assert.ok(document.querySelector('[role=alert]'));
    await click('Try again');
    await respond(requests[1], [{ ...site, id: 'site-2', domain: 'two.example.test' }, site, { ...site, id: 'site-3', verificationStatus: 'pending' }]);
    assert.equal(document.querySelectorAll('option').length, 2);
    assert.equal(requests[2].url, '/api/v1/publisher/websites/site-1/slots');
    const select = document.querySelector('select');
    await React.act(async () => { select.value = 'site-2'; select.dispatchEvent(new window.Event('change', { bubbles: true })); });
    await respond(requests[2], [{ ...slot, name: 'Wrong website' }]);
    assert.doesNotMatch(document.body.textContent, /Wrong website/);
    await respond(requests[3], [slot, { ...slot, id: 'old', name: 'Retired', retiredAt: '2026-01-01' }, { ...slot, id: 'reserved', name: 'Reserved', slotType: 'consideration' }]);
    assert.match(document.body.textContent, /Article banner/);
    assert.doesNotMatch(document.body.textContent, /Retired|Reserved/);
    assert.ok(document.querySelector('a[href="/publisher/websites/site-2/slots/new"]'));
    await click('Turn on AdStation');
    await respond(requests[4], []);
    await click('Turn on');
    await respond(requests[5], { ...slot, slotType: 'hybrid' });
    assert.match(document.querySelector('[role=status]').textContent, /AdStation is on for Article banner/);
    await respond(requests[6], [{ ...slot, slotType: 'hybrid', updatedAt: '2026-12-28T00:00:01.000Z' }]);
    assert.match(document.body.textContent, /AdStation is on\./);
  });
});
