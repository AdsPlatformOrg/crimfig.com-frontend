const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');
const ts = require('typescript');

function load(filename, dependencies = {}) {
  const exports = {};
  const source = readFileSync(resolve(__dirname, filename), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } });
  vm.runInThisContext(`(function (exports, require) {${outputText}\n})`)(
    exports, name => dependencies[name] ?? require(name),
  );
  return exports;
}

for (const app of ['auth', 'billing']) {
  test(`${app} mobile drawer contains keyboard focus and restores it on Escape and backdrop dismissal`, async () => {
    const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
    const { window } = dom;
    const keys = ['window', 'document', 'HTMLElement', 'getComputedStyle', 'IS_REACT_ACT_ENVIRONMENT'];
    const prior = keys.map(key => Object.getOwnPropertyDescriptor(global, key));
    const values = [window, window.document, window.HTMLElement, window.getComputedStyle.bind(window), true];
    keys.forEach((key, i) => Object.defineProperty(global, key, { configurable: true, value: values[i] }));
    window.HTMLElement.prototype.getClientRects = () => [{ width: 24, height: 24 }];
    const { document } = window;
    const element = React.createElement;
    const root = createRoot(document.getElementById('root'));
    try {
      const shared = load('../../../shared/ui/dialog.ts');
      const { DashboardSidebar } = load(`../../${app}/src/components/DashboardSidebar.tsx`, {
        '../../../../shared/ui/dialog': shared,
        'next/link': ({ children, ...props }) => element('a', props, children),
        './ui/button': { Button: ({ variant, size, children, ...props }) => element('button', props, children) },
      });
      function Harness() {
        const [open, setOpen] = React.useState(false);
        return element(React.Fragment, null,
          element('button', { id: 'opener', onClick: event => { event.currentTarget.focus(); setOpen(true); } }, 'Open navigation'),
          element(DashboardSidebar, { app, groups: [], activeId: '', onSelect() {}, isMobileOpen: open, onCloseMobile: () => setOpen(false) }),
          element('main', { id: 'background' }, 'Workspace'),
        );
      }
      await React.act(async () => root.render(element(Harness)));
      const trigger = document.getElementById('opener');
      for (const dismiss of ['escape', 'backdrop']) {
        await React.act(async () => trigger.click());
        const dialog = document.querySelector('[role="dialog"]');
        assert.equal(dialog.getAttribute('aria-label'), `${app} navigation`);
        assert.ok(dialog.contains(document.activeElement));
        assert.equal(document.getElementById('background').inert, true);
        assert.equal(document.body.style.overflow, 'hidden');
        await React.act(async () => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })));
        assert.ok(dialog.contains(document.activeElement));
        await React.act(async () => {
          if (dismiss === 'backdrop') dialog.previousElementSibling.click();
          else document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        });
        assert.equal(document.querySelector('[role="dialog"]'), null);
        assert.equal(document.activeElement, trigger);
        assert.ok(!document.getElementById('background').inert);
        assert.equal(document.body.style.overflow, '');
      }
    } finally {
      await React.act(async () => root.unmount());
      dom.window.close();
      keys.forEach((key, i) => prior[i] ? Object.defineProperty(global, key, prior[i]) : delete global[key]);
    }
  });
}
