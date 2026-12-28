const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');

test('explicit rewards refresh reports failure, partial success, and unchanged success', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test' });
  const old = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const native = tag => ({ children, variant, ...props }) => React.createElement(tag, props, children);
  const values = {
    '/api/v1/promoter/rewards/cfig': { earningEnabled: true },
    '/api/v1/ads/billing/rewards/me': { availablePoints: 5, pendingPoints: 0 },
    '/api/v1/promoter/rewards/cfig/badges': {},
    '/api/v1/promoter/rewards/cfig/transactions?page=1': { items: [] },
  };
  let result = 'success';
  const dependencies = {
    '@/components/ui/action-feedback': require('./fixtures/action-feedback.cjs'),
    'next/link': { __esModule: true, default: native('a') },
    '@/lib/session': { sessionFetch: async path => ({
      ok: result !== 'failure' && (result !== 'partial' || path !== '/api/v1/ads/billing/rewards/me'),
      json: async () => path.includes('/billing/') ? values[path] : { data: values[path] },
    }) },
    '@/lib/campaigns-api': { loadWebsites: async () => {
      if (result === 'failure') throw new Error('Unavailable');
      return [];
    } },
    '@/lib/cfig-format': { formatCfig: () => 'Unavailable' },
    '../../../../../shared/ui/origins': { ecosystemOrigin: () => 'https://billing.example.test' },
    '../ui': { Button: native('button'), Card: native('section'), CardContent: native('div'),
      CardHeader: native('header'), CardTitle: native('h2') },
    './CfigFundedControls': { CfigFundedControls: () => null },
    './PromoterRewards.module.css': { __esModule: true, default: {} },
  };
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(join(__dirname, '../src/components/console/PromoterRewards.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  runInNewContext(outputText, { exports, process: { env: {} }, URL, require: name => dependencies[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name) });
  const root = createRoot(document.getElementById('root'));
  try {
    await React.act(async () => root.render(React.createElement(exports.PromoterRewards)));
    assert.equal(document.querySelector('.cf-action-feedback'), null);
    for (const [state, title, variant] of [
      ['failure', 'Rewards could not be refreshed', 'destructive'],
      ['partial', 'Some rewards could not be refreshed', 'warning'],
      ['success', 'Rewards updated', 'success'],
      ['success', 'Rewards updated', 'success'],
    ]) {
      result = state;
      await React.act(async () => document.querySelector('button').click());
      const feedback = document.querySelector('.cf-action-feedback');
      assert.equal(feedback.textContent.trim(), title);
      assert.ok(feedback.classList.contains('cf-alert--' + variant));
    }
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    Object.assign(global, old);
  }
});
