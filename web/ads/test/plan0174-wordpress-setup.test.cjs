const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { JSDOM } = require('jsdom');

test('WordPress setup exposes actions for the current state and reports failures', async () => {
  const dom = new JSDOM('<main id="root"></main>', { url: 'https://ads.crimfig.com/' });
  const { window } = dom;
  const globals = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement',
    'Element', 'Node', 'NodeFilter', 'MutationObserver', 'CustomEvent', 'Event', 'MouseEvent',
    'FocusEvent', 'getComputedStyle', 'IS_REACT_ACT_ENVIRONMENT'];
  const previous = new Map(globals.map(key => [key, Object.getOwnPropertyDescriptor(global, key)]));
  for (const key of globals) {
    const value = key === 'window' ? window : key === 'IS_REACT_ACT_ENVIRONMENT' ? true :
      key === 'getComputedStyle' ? window.getComputedStyle.bind(window) : window[key];
    Object.defineProperty(global, key, { value, configurable: true, writable: true });
  }

  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const requests = [];
  const apiData = (url, init) => new Promise((resolve, reject) => requests.push({ url, init, resolve, reject }));
  const Button = React.forwardRef(({ loading, variant, size, disabled, ...props }, ref) =>
    React.createElement('button', { ...props, ref, disabled: loading || disabled }));
  const dependencies = {
    '@/lib/api-data': { apiData },
    '@/components/ui/button': { Button },
    '@/components/ui/alert': { Alert: ({ children }) => React.createElement('div', { role: 'alert' }, children) },
    '@/components/ui/action-feedback': require('./fixtures/action-feedback.cjs'),
    '@/components/ui/badge': { Badge: ({ children }) => React.createElement('span', null, children) },
    './WordPressConnection.module.css': { default: {} },
  };
  const file = path.resolve(__dirname, '../src/components/console/WordPressConnection.tsx');
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, window, Error, navigator: window.navigator, require: name => /^@\/components\/ui\/(checkbox|field|input|select|textarea)$/.test(name) ? require('./fixtures/ui-components.cjs') : dependencies[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name) });
  const root = createRoot(document.getElementById('root'));
  const button = name => [...document.querySelectorAll('button')].find(node => node.textContent === name);
  const reply = value => React.act(async () => requests.at(-1).resolve(value));
  const fail = message => React.act(async () => requests.at(-1).reject(new Error(message)));
  const click = name => React.act(async () => {
    assert.ok(button(name), name);
    button(name).click();
  });

  try {
    await React.act(async () => root.render(React.createElement(exports.WordPressConnection, { websiteId: 'site/1' })));
    assert.equal(requests.length, 0);
    assert.equal(button('Revoke access'), undefined);
    await React.act(async () => {
      document.querySelector('summary').click();
      await new Promise(resolve => setTimeout(resolve, 20));
    });
    assert.equal(requests.at(-1).url, '/api/v1/promoters/wordpress/websites/site%2F1');
    await fail('The service is unavailable.');
    assert.match(document.querySelector('[role="alert"]').textContent, /check the WordPress connection/);
    assert.equal(button('Generate pairing code'), undefined);
    await click('Retry connection check');
    await reply({ connectedAt: null });
    assert.equal(button('Revoke access'), undefined);
    assert.equal(button('Check connection'), undefined);
    const download = document.querySelector('a[download]');
    assert.equal(download.getAttribute('href'), '/downloads/crimfig-ads-0.1.4.zip');
    const archive = fs.readFileSync(path.join(__dirname, '../public', download.getAttribute('href')));
    assert.equal(archive.subarray(0, 4).toString('hex'), '504b0304');

    await click('Generate pairing code');
    assert.equal(button('Generating code…').disabled, true);
    await fail('You do not have permission for this action.');
    assert.match(document.querySelector('[role="alert"]').textContent, /generate a pairing code.*permission/);
    await click('Generate pairing code');
    await reply({ code: 'pilot-code', expiresAt: new Date(Date.now() + 60_000).toISOString() });
    assert.equal(button('Generate pairing code'), undefined);
    assert.equal(button('Revoke access'), undefined);
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText: async () => { throw new Error('Blocked'); } } });
    await click('Copy code');
    assert.match(document.querySelector('[role="alert"]').textContent, /copy it manually/);
    assert.equal(document.querySelector('input').selectionEnd, 'pilot-code'.length);

    await click('Check connection');
    await reply({ connectedAt: new Date().toISOString() });
    assert.equal(document.querySelector('input'), null);
    assert.equal(button('Generate pairing code'), undefined);
    await click('Revoke access');
    assert.ok(document.querySelector('[role="alertdialog"]'));
    assert.equal(requests.at(-1).init, undefined);
    await click('Cancel');
    assert.equal(document.querySelector('[role="alertdialog"]'), null);
    await click('Revoke access');
    await click('Revoke WordPress access');
    assert.equal(requests.at(-1).init.method, 'DELETE');
    await fail('The service is unavailable.');
    assert.match(document.querySelector('[role="alertdialog"] [role="alert"]').textContent, /revoke WordPress access/);
    await click('Revoke WordPress access');
    await reply(null);
    assert.equal(document.querySelector('[role="alertdialog"]'), null);
    assert.ok(button('Generate pairing code'));
    await require('./fixtures/modal-browser.cjs').modalClosed();
    assert.equal(document.activeElement.tagName, 'SUMMARY');
    assert.match(document.body.textContent, /WordPress access revoked/);
  } finally {
    await React.act(async () => root.unmount());
    await require('./fixtures/modal-browser.cjs').modalClosed();
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(global, key, descriptor);
      else delete global[key];
    }
  }
});
