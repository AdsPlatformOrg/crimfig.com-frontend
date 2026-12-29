const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');
const ts = require('typescript');

const checkedAt = '2026-12-29T10:00:00.000Z';
const off = { ready: false, reasons: [{ code: 'PAID_ADS_OFF', message: 'Paid ads are switched off.' }], checkedAt };
const ready = { ready: true, reasons: [], checkedAt };
const reply = (data, ok = true) => async () => ({ ok, json: async () => ({ status: 'success', data }) });

async function mount(...replies) {
  const dom = new JSDOM('<div id="root"></div>');
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const tag = type => ({ variant, size, ...props }) => React.createElement(type, props);
  const calls = [];
  const deps = {
    '@/lib/session': { sessionFetch: url => { calls.push(url); return replies.shift()(); } },
    '@/components/ui/badge': { Badge: tag('span') }, '@/components/ui/button': { Button: tag('button') }, '@/components/ui/card': { Card: tag('div') },
  };
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(join(__dirname, '../src/components/console/PaidAdsStatus.tsx'), 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  vm.runInNewContext(outputText, { exports, Error, require: name => deps[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name) });
  const container = document.getElementById('root');
  const root = createRoot(container);
  await React.act(async () => root.render(React.createElement(exports.PaidAdsStatus)));
  return {
    container, calls,
    again: () => React.act(async () => container.querySelector('button').click()),
    close: async () => { await React.act(async () => root.unmount()); dom.window.close(); },
  };
}

for (const [name, bad] of [
  ['a server error', reply(null, false)],
  ['a network failure', async () => { throw Error('offline'); }],
  ['an incomplete answer', reply({ ready: true })],
  ['an answer that contradicts itself', reply({ ...off, ready: true })],
]) test(`${name} never shows Yes`, async () => {
  const page = await mount(bad);
  try {
    assert.match(page.container.querySelector('[role="alert"]').textContent, /could not be checked/);
    assert.doesNotMatch(page.container.textContent, /Yes/);
  } finally { await page.close(); }
});

test('a failed recheck removes the earlier Yes', async () => {
  const page = await mount(reply(ready), reply(null, false));
  try {
    assert.match(page.container.textContent, /Yes/);
    await page.again();
    assert.doesNotMatch(page.container.textContent, /Yes/);
    assert.equal(page.calls.length, 2);
  } finally { await page.close(); }
});

test('No lists each reason in plain words, and waiting shows no answer', async () => {
  let release;
  const page = await mount(() => new Promise(resolve => { release = resolve; }));
  try {
    assert.match(page.container.textContent, /Checking Ads and Billing/);
    assert.doesNotMatch(page.container.textContent, /Yes|No/);
    await React.act(async () => release(await reply(off)()));
    assert.match(page.container.textContent, /No.*Paid ads are switched off\./);
    assert.doesNotMatch(page.container.textContent, /PAID_ADS_OFF/);
  } finally { await page.close(); }
});
