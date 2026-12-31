const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');

function compile(file, deps = {}) {
  const source = fs.readFileSync(file, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const moduleExports = {};
  vm.runInNewContext(compiled, {
    exports: moduleExports,
    process: { env: { NODE_ENV: 'production' } },
    require: (id) => deps[id] ?? require(id),
    window: global.window,
  });
  return moduleExports;
}

async function withDom(url, run) {
  const dom = new JSDOM('<div id="root"></div>', { url });
  const prior = {
    window: global.window,
    document: global.document,
    IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT,
  };
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  try {
    await run(root, document.getElementById('root'));
  } finally {
    await React.act(async () => root.unmount());
    global.window = prior.window;
    global.document = prior.document;
    global.IS_REACT_ACT_ENVIRONMENT = prior.IS_REACT_ACT_ENVIRONMENT;
    dom.window.close();
  }
}

test('Negative & Positive: HowToUseGuide rejects broken/missing local guide assets and renders both Advertiser & Publisher steps cleanly', async () => {
  const publicDir = path.resolve(__dirname, '../public');
  const guideSource = path.resolve(__dirname, '../src/app/how-to-use/HowToUseGuide.tsx');

  await withDom('https://ads.crimfig.com/how-to-use', async (root, el) => {
    const icons = new Proxy({}, { get: () => (p) => React.createElement('span', p) });
    const origins = compile(path.resolve(__dirname, '../../../shared/ui/origins.ts'));
    const {
      HowToUseGuide,
      ADVERTISER_GUIDE_STEPS,
      PROMOTER_GUIDE_STEPS,
    } = compile(guideSource, {
      'lucide-react': icons,
      'next/link': {
        __esModule: true,
        default: ({ href, children, ...p }) => React.createElement('a', { href, ...p }, children),
      },
      '../../components/ui/tabs': {
        Tabs: ({ children, value }) => React.createElement('div', { 'data-tabs-value': value }, children),
        TabsList: ({ children, ...p }) => React.createElement('div', { role: 'tablist', ...p }, children),
        TabsTrigger: ({ children, value, ...p }) =>
          React.createElement('button', { type: 'button', role: 'tab', 'data-value': value, ...p }, children),
        TabsContent: ({ children, value }) =>
          React.createElement('section', { 'data-tab-content': value }, children),
      },
      '../../components/ui/badge': {
        Badge: ({ children }) => React.createElement('span', {}, children),
      },
      '../../components/ui/button': {
        Button: ({ children, ...p }) => React.createElement('button', p, children),
      },
      '../../../../../shared/ui/modal/Modal': require('./fixtures/dates.cjs')('shared/ui/modal/Modal'),
      '../../../../../shared/ui/origins': origins,
    });

    assert.equal(ADVERTISER_GUIDE_STEPS.length, 4);
    assert.equal(PROMOTER_GUIDE_STEPS.length, 4);

    // Verify zero broken/empty screenshot or animated WebP clip references under public/guides/
    for (const step of [...ADVERTISER_GUIDE_STEPS, ...PROMOTER_GUIDE_STEPS]) {
      assert.ok(step.imageAlt.trim().length > 15, `Missing descriptive alt text on ${step.title}`);
      assert.ok(step.screenshotSrc.startsWith('/guides/'), `Unexpected screenshot path ${step.screenshotSrc}`);
      assert.ok(step.clipSrc.startsWith('/guides/'), `Unexpected clip path ${step.clipSrc}`);
      const pngFile = path.join(publicDir, step.screenshotSrc.replace(/^\//, ''));
      const webpFile = path.join(publicDir, step.clipSrc.replace(/^\//, ''));
      assert.ok(fs.existsSync(pngFile), `Missing PNG file ${pngFile}`);
      assert.ok(fs.existsSync(webpFile), `Missing WebP clip file ${webpFile}`);
      assert.ok(fs.statSync(pngFile).size > 30000, `PNG file too small: ${pngFile}`);
      assert.ok(fs.statSync(webpFile).size > 30000, `WebP file too small: ${webpFile}`);
    }

    await React.act(async () => root.render(React.createElement(HowToUseGuide)));

    assert.match(el.textContent, /How to Use CrimFig Ads/);
    assert.match(el.textContent, /Advertisers pay; Publishers earn/);
    assert.match(el.textContent, /Create Your Campaign.*Add Money & Submit for Review/);
    assert.match(el.textContent, /Fund Wallet/);
    assert.match(el.textContent, /Add an Advert/);
    assert.match(el.textContent, /Register & Verify Your Website/);
    assert.match(el.textContent, /\+ Add Website/);
    assert.match(el.textContent, /Create ad slot/);
    assert.match(el.textContent, /click Continue/);
    assert.match(el.textContent, /Email me a code/);
    assert.doesNotMatch(el.textContent, /Audience ratings|Love, Like, Dislike/i);
    assert.match(el.textContent, /You earn from valid views and clicks on the paid ads/);
    assert.doesNotMatch(el.textContent, /55%|30%|15%|55\/30\/15/);
    assert.match(el.textContent, /72-hour traffic-quality review window/);
    assert.equal(el.querySelectorAll('article').length, 8);
    assert.match(el.textContent, /Check installation/);
    assert.doesNotMatch(el.textContent, /Dynamic Ad Slot|Page SDK|Slot markup/);
    const tab = () => el.querySelector('[data-tabs-value]').getAttribute('data-tabs-value');
    assert.equal(tab(), 'advertiser');
    await React.act(async () => { window.location.hash = '#publishers'; window.dispatchEvent(new window.Event('hashchange')); });
    assert.equal(tab(), 'promoter');
  });
});

test('Ads workspace navigation links to /how-to-use in both Advertiser and Publisher hubs', () => {
  const nav = fs.readFileSync(path.resolve(__dirname, '../src/lib/workspace-navigation.ts'), 'utf8');
  const matches = nav.match(/id: "how_to_use", label: "Help", icon: CircleHelp, href: "\/how-to-use(?:#publishers)?"/g);
  assert.equal(matches?.length, 2);
  assert.match(matches[1], /#publishers/, 'publishers open their own steps');
});
