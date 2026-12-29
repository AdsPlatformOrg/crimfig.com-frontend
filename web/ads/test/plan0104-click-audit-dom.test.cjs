const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');
const ts = require('typescript');

test('Click Audit exposes missing evidence and preserves campaign scope when filtering', async () => {
  const dom = new JSDOM('<div id="root"></div>');
  const prior = { window: global.window, document: global.document, act: global.IS_REACT_ACT_ENVIRONMENT };
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.getElementById('root');
  const root = createRoot(container);
  const navigation = [];
  const campaign = '5837d2c4-eb9d-4295-ad8d-a50341b47824';
  const website = '10b93b92-d6a3-48dd-93ae-4d3e953ecaaa';
  const slot = '3d69daf9-e7f5-4e73-8f0f-42ec87bd67c4';
  const tags = entries => Object.fromEntries(Object.entries(entries).map(([name, tag]) =>
    [name, ({ variant, size, asChild, scrollLabel, ...props }) => asChild ? props.children : React.createElement(tag, props)]));
  const found = { '/api/v1/campaigns/admin/list': { items: [{ id: campaign, title: 'Campaign 42', advertiserEmail: 'owner@example.test' }] },
    '/api/v1/admin/ads/websites': { items: [{ id: website, domain: 'publisher.example', promoterEmail: null }] },
    '/api/v1/admin/ads/click-audit/slots': [{ id: slot, name: 'Article header', domain: 'publisher.example' }] };
  const searches = [];
  const { SearchSelect } = require('./fixtures/ui-components.cjs').loadSource('components/ui/search-select.tsx');
  const { Field } = require('./fixtures/ui-components.cjs');
  const settle = (ms = 0) => React.act(async () => new Promise(done => setTimeout(done, ms)));
  const deps = {
    '@/components/ui/search-select': { SearchSelect }, '@/components/ui/field': { Field },
    'next/link': { default: props => React.createElement('a', props) },
    'next/navigation': { useRouter: () => ({ push: url => navigation.push(url) }),
      useSearchParams: () => new URLSearchParams('campaign=' + campaign + '&page=2') },
    '@/components/ui/button': tags({ Button: 'button' }),
    '@/components/ui/input': tags({ Input: 'input' }),
    '@/components/ui/badge': tags({ Badge: 'span' }),
    '@/components/ui/table': tags({ Table: 'table', TableBody: 'tbody', TableCell: 'td', TableHead: 'th', TableHeader: 'thead', TableRow: 'tr' }),
    '@/components/SessionGate': { useSessionSnapshot: () => ({ identityVersion: 1 }) },
    '@/lib/api-data': { apiData: async url => { const { pathname, searchParams } = new URL(url, 'https://example.test');
      if (found[pathname]) { searches.push([pathname, Object.fromEntries(searchParams)]); return found[pathname]; }
      return ({
      counts: { all: 4, redirects: 4, valid: 0, rejected: 2, missing: 2, billed: 0 },
      total: 4, page: 1, pageSize: 25, from: '2026-11-11', to: '2026-11-11',
      items: [{ id: 'receipt-id', receipt_id: 'receipt-id', event_id: null, valid: null, billed: false,
        at: '2026-11-11T09:28:02Z', campaign_id: campaign, website_id: website, slot_id: slot,
        campaign: 'Campaign 42', domain: 'publisher.example', slot: 'Article header', reason: null }],
    }); } },
    './click-audit.module.css': { default: {} },
  };
  try {
    const source = readFileSync(resolve(__dirname, '../src/app/(workspace)/admin/click-audit/page.tsx'), 'utf8');
    const { outputText } = ts.transpileModule(source, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020,
    } });
    const exports = {};
    vm.runInNewContext(outputText, { exports, URLSearchParams, AbortController, FormData: dom.window.FormData,
      require: name => deps[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name) });
    await React.act(async () => root.render(React.createElement(exports.default)));
    assert.match(container.textContent, /Campaign 42.*Click event missing/);
    const details = [...container.querySelectorAll('button')].find(button => button.textContent === 'View details');
    await React.act(async () => details.click());
    assert.equal(details.getAttribute('aria-expanded'), 'true');
    assert.match(container.textContent, /Validity undetermined.*Reason: Unknown/);
    const missing = [...container.querySelectorAll('button')].find(button => button.textContent.includes('Missing click events'));
    await React.act(async () => missing.click());
    const next = new URL(navigation[0], 'https://example.test');
    assert.equal(next.searchParams.get('campaign'), campaign);
    assert.equal(next.searchParams.get('outcome'), 'missing');
    assert.equal(next.searchParams.has('page'), false);
    const form = container.querySelector('form');
    await settle();
    const picker = label => document.getElementById([...form.querySelectorAll('label')].find(item => item.textContent === label).htmlFor);
    assert.equal(picker('Campaign').value, 'Campaign 42', 'the campaign in the link shows its name');
    assert.doesNotMatch(form.textContent, /UUID/);
    await React.act(async () => picker('Slot').click());
    await settle(20);
    const option = form.querySelector('[role="option"]');
    assert.equal(option.textContent, 'Article headerpublisher.example');
    assert.equal(searches.at(-1)[0], '/api/v1/admin/ads/click-audit/slots');
    await React.act(async () => option.click());
    await React.act(async () => {
      form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    });
    const selected = new URL(navigation[1], 'https://example.test');
    assert.equal(selected.searchParams.get('campaign'), campaign);
    assert.equal(selected.searchParams.get('slot'), slot);
    assert.equal(selected.searchParams.has('page'), false);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    global.window = prior.window;
    global.document = prior.document;
    global.IS_REACT_ACT_ENVIRONMENT = prior.act;
  }
});
