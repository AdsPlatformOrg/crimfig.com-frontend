const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');

function loadTsx(relPath, mocks) {
  const filename = path.resolve(__dirname, relPath);
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    crypto: global.crypto,
    URL: global.URL,
    Error: global.Error,
    require: (id) => mocks[id] ?? require('./fixtures/dates.cjs')(id) ?? require(id),
  });
  return exports;
}

test('Negative-first & Valid: Add an Advert page enforces readiness, disables Coming Soon types, rejects bad URLs, omits headline, and reuses requestId', async () => {
  const dom = new JSDOM('<main id="root"></main>', { url: 'https://ads.example.test' });
  const prior = {
    window: global.window,
    document: global.document,
    IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT,
  };
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  const liveCalls = [];
  const replacedRoutes = [];
  let campaignReply = {
    id: 'camp-1',
    moderationStatus: 'pending',
    status: 'draft',
    contentRevision: 2,
    updatedAt: '2026-11-21T00:00:00.000Z',
    adStacks: [{ id: 'stack-1' }],
  };
  let nextAddShouldFail = false;

  const native = (tag) => ({ children, asChild, variant, ...props }) =>
    asChild ? children : React.createElement(tag, props, children);

  const AdSizePolicy = ({ value, selected, onChange }) =>
    React.createElement(
      'div',
      { 'data-testid': 'size-policy', 'data-policy': value },
      React.createElement('button', {
        type: 'button',
        onClick: () => onChange('single', ['medium_rectangle']),
      }, 'Choose Single'),
    );

  const ImagePreparation = ({ onUploaded }) =>
    React.createElement('button', {
      type: 'button',
      onClick: () =>
        onUploaded({
          assetId: 'asset-1',
          cdnUrl: 'https://media.example.test/ad.webp',
          adFormat: 'card',
          width: 300,
          height: 250,
          bytes: 42000,
        }),
    }, 'Mock Upload');

  const navHelpers = require('../src/lib/campaign-navigation.ts');
  let urlInputOnChange = null;

  const mocks = {
    'next/link': { __esModule: true, default: native('a') },
    'next/navigation': {
      useParams: () => ({ id: 'camp-1', stackId: 'stack-1' }),
      useRouter: () => ({ replace: (href) => replacedRoutes.push(href) }),
      useSearchParams: () => ({ get: () => null }),
    },
    '@/components/console/AdSizePolicy': { AdSizePolicy },
    '@/components/console/ImagePreparation': { ImagePreparation },
    '@/lib/campaign-editor': { REVIEW_TIME: 'We usually finish a review within 1 business day.' },
    '@/components/ui/action-feedback': require('./fixtures/action-feedback.cjs'),
    '@/components/ui/field': require('./fixtures/ui-components.cjs'),
    '@/components/ui': {
      Button: native('button'),
      Input: (props) => {
        if (props.type === 'url') urlInputOnChange = props.onChange;
        return React.createElement('input', props);
      },
    },
    '@/components/console/TextAdFields': {},
    '@/lib/text-ads': {},
    '@/lib/ads-api-client': {
      adsApi: () => ({
        details: async () => campaignReply,
        capabilities: async () => ({ supportedAdTypes: ['image'], textAds: null }),
        liveCreativeAddition: async (id, body) => {
          liveCalls.push({ id, body });
          if (nextAddShouldFail) {
            nextAddShouldFail = false;
            throw new Error('Transient error');
          }
          return { id: 'creative-new-1' };
        },
      }),
    },
    '@/lib/campaign-navigation': navHelpers,
  };

  const { default: NewAdvertPage } = loadTsx('../src/app/(workspace)/campaigns/[id]/stacks/[stackId]/adverts/new/page.tsx', mocks);
  const rootEl = document.getElementById('root');
  const root = createRoot(rootEl);

  try {
    // 1. Negative: Unapproved / draft campaign blocks form
    await React.act(async () => {
      root.render(React.createElement(NewAdvertPage));
    });
    assert.match(rootEl.textContent, /This ad group is unavailable for new adverts\./);
    assert.equal(rootEl.querySelector('form'), null);

    // Prepare approved live campaign
    campaignReply = {
      id: 'camp-1',
      moderationStatus: 'approved',
      status: 'active',
      contentRevision: 3,
      updatedAt: '2026-11-21T01:00:00.000Z',
      adStacks: [{ id: 'stack-1' }],
    };

    await React.act(async () => {
      root.render(React.createElement(NewAdvertPage, { key: 'ready' }));
    });

    // 2. Negative: Text Ads and Video Ads are disabled Coming Soon buttons
    const buttons = Array.from(rootEl.querySelectorAll('button'));
    const imageBtn = buttons.find((b) => /Image Ads — Available/.test(b.textContent));
    const textBtn = buttons.find((b) => /Text Ads — Coming Soon/.test(b.textContent));
    const videoBtn = buttons.find((b) => /Video Ads — Coming Soon/.test(b.textContent));
    assert.ok(imageBtn && textBtn && videoBtn);
    assert.equal(imageBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(textBtn.disabled, true);
    assert.equal(videoBtn.disabled, true);

    // 3. Default size policy is dynamic & CTA text matches
    assert.equal(rootEl.querySelector('[data-testid="size-policy"]').getAttribute('data-policy'), 'dynamic');
    const submitBtn = buttons.find((b) => /Submit new Advert for review/.test(b.textContent));
    assert.ok(submitBtn);
    assert.equal(submitBtn.disabled, true);

    // Upload image via mock control
    const uploadBtn = buttons.find((b) => b.textContent === 'Mock Upload');
    await React.act(async () => {
      uploadBtn.click();
    });

    // 4. Negative: Invalid URL (credentials / bad protocol) is rejected without calling API
    await React.act(async () => {
      urlInputOnChange({ target: { value: 'https://user:pass@example.test/landing' } });
    });
    await React.act(async () => {
      rootEl.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    });
    assert.equal(liveCalls.length, 0);
    assert.match(rootEl.querySelector('[role="alert"]').textContent, /Enter a valid website destination\./);

    // 5. Valid submission + idempotent retry on failure (omits headline)
    await React.act(async () => {
      urlInputOnChange({ target: { value: 'https://example.test/landing' } });
    });

    nextAddShouldFail = true;
    await React.act(async () => {
      rootEl.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    });
    assert.equal(liveCalls.length, 1);
    assert.equal('headline' in liveCalls[0].body, false);
    assert.equal(liveCalls[0].body.sizePolicy, 'dynamic');
    assert.match(rootEl.querySelector('[role="alert"]').textContent, /Transient error/);

    // Retry identical payload -> must reuse requestId
    await React.act(async () => {
      rootEl.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    });
    assert.equal(liveCalls.length, 2);
    assert.equal(liveCalls[1].body.requestId, liveCalls[0].body.requestId);
    assert.deepEqual(replacedRoutes, ['/campaigns/camp-1/stacks/stack-1']);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    Object.assign(global, prior);
  }
});

test('WebsiteAdSlots hides placement limits and omits dimensions when creating or editing slots', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test' });
  const prior = {
    window: global.window,
    document: global.document,
    IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT,
  };
  Object.assign(global, {
    window: dom.window,
    document: dom.window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });

  const requests = [];
  const native = (tag) => ({ children, asChild, variant, ...props }) =>
    asChild ? children : React.createElement(tag, props, children);
  const table = {};
  for (const [name, tag] of Object.entries({
    Table: 'table',
    TableBody: 'tbody',
    TableCell: 'td',
    TableHead: 'th',
    TableHeader: 'thead',
    TableRow: 'tr',
  })) {
    table[name] = native(tag);
  }

  let nameInputOnChange = null;
  const mocks = {
    'next/link': { __esModule: true, default: native('a') },
    'next/navigation': { useRouter: () => ({ push() {} }) },
    '../../lib/session': {
      dashboardSession: () => ({ getProfile: async () => ({ userId: 'owner-1' }) }),
      sessionFetch: (url, init) => new Promise((resolve) => requests.push({ url, init, resolve })),
    },
    '../ui/button': { Button: native('button') },
    '../ui/input': {
      Input: (props) => {
        if (props.type !== 'number') nameInputOnChange = props.onChange;
        return React.createElement('input', props);
      },
    },
    '../ui/table': table,
    '../ui/tabs': {},
    '../ui/badge': { Badge: 'span' },
    '../ui/card': { Card: 'div', CardContent: 'div' },
    './adstation/AdStationSlotAds': { AdStationSlotAds: () => null },
    './adstation/AdStationSlotSwitch': { AdStationSlotSwitch: () => null },
    './AdSizePolicy': require('./fixtures/ui-components.cjs').loadSource('components/console/AdSizePolicy.tsx', { HouseSizeSamples: { HouseSizeSamples: () => null } }),
    './ConsequentialConfirmDialog': { ConsequentialConfirmDialog: ({title,description,onOpenChange}) => React.createElement('div',{role:'dialog'},title,description,React.createElement('button',{onClick:()=>onOpenChange(false)},'Cancel')) },
    '../../lib/house-samples': { houseSampleCatalog: require('../src/data/house-samples.json') },
    '@/components/ui/action-feedback': require('./fixtures/action-feedback.cjs'),
    '@/components/ui/checkbox': require('./fixtures/ui-components.cjs'),
    '@/components/ui/field': require('./fixtures/ui-components.cjs'),
    '@/components/ui/select': require('./fixtures/ui-components.cjs'),
    './SlotInstallation': {},
    './WebsiteAdSlots.module.css': { default: {} },
  };

  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync(path.join(__dirname, '../src/components/console/WebsiteAdSlots.tsx'), 'utf8'),
      { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }
    ).outputText,
    { exports, AbortController, localStorage: dom.window.localStorage, crypto: global.crypto, require: (name) => name === '@/components/ui/action-feedback' ? require('./fixtures/action-feedback.cjs') : mocks[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name) }
  );

  const Component = exports.WebsiteAdSlots;
  const root = createRoot(document.getElementById('root'));
  const siteId = '00000000-0000-4000-8000-000000000011';
  const slotId = '00000000-0000-4000-8000-000000000022';
  const reply = (index, status, data) =>
    React.act(async () =>
      requests[index].resolve({
        ok: status === 200,
        json: async () => ({ data }),
      })
    );

  try {
    // Negative check on new-slot form: no Placement space limits, no number inputs, width/height omitted in POST body
    await React.act(async () => root.render(React.createElement(Component, { websiteId: siteId, mode: 'new' })));
    await reply(0, 200, []);

    assert.equal(document.body.textContent.includes('Placement space limits'), false);
    assert.equal(document.body.textContent.includes('Maximum width'), false);
    assert.equal(document.querySelectorAll('input[type="number"]').length, 0);

    await React.act(async () => nameInputOnChange({ target: { value: 'Responsive Sidebar' } }));
    await React.act(async () =>
      document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
    );

    const postBody = JSON.parse(requests[1].init.body);
    assert.equal('width' in postBody, false);
    assert.equal('height' in postBody, false);
    assert.equal(postBody.name, 'Responsive Sidebar');
    await reply(1, 200, { id: slotId });

    // Editing a legacy slot must leave its saved dimensions intact.
    await React.act(async () =>
      root.render(React.createElement(Component, { websiteId: siteId, slotId, mode: 'detail' }))
    );
    await reply(2, 200, [
      {
        id: slotId,
        websiteId: siteId,
        name: 'Legacy Box',
        slotTagId: 'tag-legacy',
        slotType: 'network',
        lifecycleStatus: 'active',
        installationStatus: 'verified',
        width: 300,
        height: 250,
        allowedPresetIds: '["medium_rectangle"]',
        updatedAt: '2026-11-21T00:00:00.000Z',
        format: 'general',
      },
    ]);
    assert.doesNotMatch(document.body.textContent, /Placement space limits|Placement sizing/);
    assert.equal(document.querySelectorAll('input[type="number"]').length, 0);
    await React.act(async () => nameInputOnChange({ target: { value: 'Renamed Legacy Box' } }));
    await React.act(async () =>
      document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
    );
    assert.equal(requests[3].init.method, 'PATCH');
    const patchBody = JSON.parse(requests[3].init.body);
    assert.equal(patchBody.name, 'Renamed Legacy Box');
    assert.equal('width' in patchBody, false);
    assert.equal('height' in patchBody, false);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    Object.assign(global, prior);
  }
});
