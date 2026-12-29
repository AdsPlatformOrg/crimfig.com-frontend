const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Module = require('node:module');
const ts = require('typescript');

const adsRoot = path.resolve(__dirname, '../../../web/ads'), load = Module.createRequire(path.join(adsRoot, 'package.json'));

test('PLAN0080 website approval handles failure, sends once and ignores a late answer for another website', async () => {
  const { JSDOM } = load('jsdom'), win = new JSDOM('<main id="root"></main>').window, previous = new Map();
  for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node']) {
    previous.set(key, Object.getOwnPropertyDescriptor(global, key));
    Object.defineProperty(global, key, { value: key === 'window' ? win : win[key], configurable: true, writable: true });
  }
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const React = load('react'), exports = {}, calls = [];
  let answer, saves = 0;
  const source = fs.readFileSync(path.join(adsRoot, 'src/components/console/WebsitePolicyReview.tsx'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } }).outputText, { exports, require: name =>
    name === 'react' ? React
      : name === '../ui/action-feedback' ? require('../../../web/ads/test/fixtures/action-feedback.cjs')
      : name === '../ui' ? { Button: ({ variant, ...props }) => React.createElement('button', props) }
      : name.endsWith('lib/website-approval') ? require('../../../web/ads/test/fixtures/ui-components.cjs').loadSource('lib/website-approval.ts')
      : name === './ReasonFields' ? { ReasonFields: () => null, emptyReason: {}, reasonText: () => '' }
      : { sessionFetch: (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Promise(done => { answer = done; }); } } });
  const root = load('react-dom/client').createRoot(win.document.getElementById('root')), act = React.act;
  const reply = (status, id = 'site-a') => ({ ok: status < 400, status, headers: { get: () => 'fixture-request' }, json: async () => ({ data: { id, policyStatus: 'approved' } }) });
  const render = id => act(async () => root.render(React.createElement(exports.WebsitePolicyReview, { key: id, websiteId: id, currentPolicy: 'testing', ownershipVerified: true, onSaved: () => saves++ })));
  const approve = () => win.document.querySelector('button');
  try {
    await render('site-a');
    await act(async () => { approve().click(); approve().click(); });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/v1/admin/ads/websites/site-a/policy');
    assert.equal(calls[0].body.decision, 'approved');
    assert.equal(approve().disabled, true);
    await act(async () => answer(reply(403)));
    assert.equal(saves, 0);
    assert.match(win.document.querySelector('[role=alert]').textContent, /HTTP 403/);
    await act(async () => approve().click());
    await act(async () => answer(reply(201)));
    assert.equal(saves, 1);
    assert.match(win.document.body.textContent, /Website approved/);
    await act(async () => approve().click());
    await act(async () => answer(reply(201, 'different-site')));
    assert.equal(saves, 1);
    assert.match(win.document.querySelector('[role=alert]').textContent, /did not confirm/);
    await act(async () => approve().click());
    const late = answer;
    await render('site-b');
    await act(async () => late(reply(201)));
    assert.equal(saves, 1);
    assert.doesNotMatch(win.document.body.textContent, /Website approved/);
  } finally {
    await act(async () => root.unmount());
    win.close();
    for (const [key, descriptor] of previous) if (descriptor) Object.defineProperty(global, key, descriptor); else delete global[key];
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
});
