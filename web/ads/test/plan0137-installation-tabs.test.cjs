const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');
const { createRoot } = require('react-dom/client');

function loadComponent(file, imports) {
  const source = fs.readFileSync(path.join(__dirname, '../src/components', file), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    AbortController,
    setTimeout,
    navigator: global.window.navigator,
    require: name => name === '@/components/ui/action-feedback' ? require('./fixtures/action-feedback.cjs') : /^@\/components\/ui\/(checkbox|field|input|select|textarea)$/.test(name) ? require('./fixtures/ui-components.cjs') : imports[name] ?? require('./fixtures/dates.cjs')(name) ?? require(name),
  });
  return exports;
}

test('slot installation shows and copies only the current format and isolates embed responses', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test', pretendToBeVisual: true });
  const globals = {
    window: dom.window,
    document: dom.window.document,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.fromEntries(Object.keys(globals).map(name => [name, global[name]]));
  Object.assign(global, globals);
  const requests = [];
  const copied = [];
  let clipboardBlocked = false;
  Object.defineProperty(dom.window.navigator, 'clipboard', {
    value: { writeText: async text => {
      if (clipboardBlocked) throw new Error('Clipboard denied');
      copied.push(text);
    } },
  });

  const Button = ({ variant, ...props }) => React.createElement('button', props);
  const imports = {
    'next/link': { __esModule: true, default: props => React.createElement('a', props) },
    'next/navigation': { useRouter: () => ({}) },
    '../../lib/session': { sessionFetch: (url, init) => new Promise(resolve => requests.push({ url, init, resolve })) },
    '../ui/button': { Button },
    '../ui/input': { Input: props => React.createElement('input', props) },
    '../ui/table': {},
    '../ui/badge': loadComponent('ui/badge.tsx', { '@/lib/utils': { cn: (...values) => values.filter(Boolean).join(' ') } }),
    '../ui/card': loadComponent('ui/card.tsx', { '@/lib/utils': { cn: (...values) => values.filter(Boolean).join(' ') } }),
    '../ui/tabs': loadComponent('ui/tabs.tsx', { '@/lib/utils': { cn: (...values) => values.filter(Boolean).join(' ') } }),
    './adstation/AdStationSlotAds': { AdStationSlotAds: () => null },
    './adstation/AdStationSlotSwitch': { AdStationSlotSwitch: () => null },
    './AdSizePolicy': require('./fixtures/ui-components.cjs').loadSource('components/console/AdSizePolicy.tsx', { HouseSizeSamples: { HouseSizeSamples: () => React.createElement('p', { 'data-size-explorer': true }, 'Explore ad sizes with samples') } }),
    './ConsequentialConfirmDialog': { ConsequentialConfirmDialog: ({title,description,onOpenChange}) => React.createElement('div',{role:'dialog'},title,description,React.createElement('button',{onClick:()=>onOpenChange(false)},'Cancel')) },
    '../../lib/house-samples': { houseSampleCatalog: require('../src/data/house-samples.json') },
    './WebsiteAdSlots.module.css': {},
    './SlotInstallation.module.css': {},
  };
  imports['./SlotInstallation'] = loadComponent('console/SlotInstallation.tsx', imports);
  const { WebsiteAdSlots } = loadComponent('console/WebsiteAdSlots.tsx', imports);
  const root = createRoot(document.getElementById('root'));
  const site = '00000000-0000-4000-8000-000000000001';
  const ids = [2, 3, 4, 5, 6, 7].map(value => `00000000-0000-4000-8000-00000000000${value}`);
  const slots = ids.map((id, index) => ({
    id, websiteId: site, name: `Slot ${index}`, slotTagId: `cf-slot-network-tag-${index}`,
    slotType: 'network', lifecycleStatus: 'testing', installationStatus: 'unchecked',
    updatedAt: '2026-11-21T00:00:00.000Z', ...(index === 4 && { retiredAt: '2026-11-21T00:00:00.000Z' }),
  })).slice(0, 5);
  const render = slotId => React.act(async () => root.render(React.createElement(WebsiteAdSlots, { websiteId: site, mode: 'detail', slotId })));
  const reply = (index, data, ok = true, websiteStatus) => React.act(async () => requests[index].resolve({
    ok, json: async () => ({ data, websiteStatus, message: ok ? undefined : 'Embed denied' }),
  }));
  const tab = name => [...document.querySelectorAll('[role="tab"]')].find(element => element.textContent === name);
  const select = element => React.act(async () => element.dispatchEvent(new dom.window.MouseEvent('mousedown', { bubbles: true, button: 0 })));
  const action = text => [...document.querySelectorAll('button')].find(button => button.textContent === text);
  const toggleInstallation = () => React.act(async () => action('Installation instructions').click());
  const codes = () => [...document.querySelectorAll('pre code')].map(element => element.textContent);

  try {
    await render(ids[0]);
    await reply(0, slots);
    assert.equal(requests.length, 2, 'the code is open while the slot still needs it');
    assert.equal(action('Installation instructions').getAttribute('aria-expanded'), 'true');
    assert.notEqual(document.activeElement.textContent, 'Installation instructions', 'opening the page does not move focus');
    assert.match(document.body.textContent, /at least 250 pixels wide/);
    await React.act(async () => action('Stop ads permanently').click());
    assert.match(document.querySelector('[role="dialog"]').textContent, /Slot 0 will stop showing ads permanently/);
    await React.act(async () => action('Cancel').click());
    assert.equal(requests.length, 2);
    assert.match(requests[1].url, new RegExp(`${ids[0]}/embed$`));
    await render(ids[1]);
    await reply(2, slots);
    assert.equal(requests[1].init.signal.aborted, true);
    await reply(1, { htmlSnippet: 'Other slot code' });
    assert.deepEqual(codes(), []);

    await reply(3, null, false);
    assert.equal(document.querySelector('[role="alert"] .cf-alert-title').textContent, 'Embed denied');
    await React.act(async () => [...document.querySelectorAll('button')].find(button => button.textContent === 'Retry installation instructions').click());
    assert.match(requests[4].url, new RegExp(`${ids[1]}/embed$`));
    const sdk = '<script async crossorigin="anonymous" src="https://api.example.test/embed.js"></script>';
    const markup = '<ins class="crimfig-pub-slot"\n  data-cf-consent="unknown"\n  data-ad-slot="tag-1">\n</ins>';
    const full = markup + '\n' + sdk;
    await reply(4, { sdkSnippet: sdk, slotSnippet: markup, htmlSnippet: full, nextJsSnippet: '<CrimFigAdSlot />' });
    assert.equal(document.querySelectorAll('[data-size-explorer]').length, 0, 'Dynamic hides the size explorer');
    await React.act(async () => [...document.querySelectorAll('input[type="radio"]')].find(input => input.closest('label').textContent === 'Choose sizes myself').click());
    const sampleExplorers = document.querySelectorAll('[data-size-explorer]');
    assert.equal(sampleExplorers.length, 1);
    assert.ok(sampleExplorers[0].closest('form'));
    const tabList = document.querySelector('[role="tablist"]');
    assert.ok(tabList.className.includes('cf-tabs-list'));
    assert.ok(tab('HTML').className.includes('cf-tabs-trigger'));
    assert.doesNotMatch(tabList.className, /\bbg-muted\b|\btext-muted-foreground\b/);
    assert.doesNotMatch(tab('HTML').className, /\bbg-background\b|\btext-foreground\b/);
    const globalsCss = fs.readFileSync(path.join(__dirname, '../src/app/globals.css'), 'utf8');
    assert.match(globalsCss, /\.cf-tabs-list\s*\{/);
    assert.match(globalsCss, /\.cf-tabs-trigger\[data-state="active"\]\s*\{/);
    assert.equal(tab('HTML').getAttribute('aria-selected'), 'true');
    assert.deepEqual(codes(), [full, sdk, markup]);
    assert.equal(document.querySelector('details').open, false, 'one box shows first');
    await React.act(async () => document.querySelector('[aria-label="Copy Website code"]').click());
    assert.deepEqual(copied, [full]);
    assert.equal(tab('WordPress').disabled, false);
    await select(tab('WordPress'));
    assert.equal(tab('WordPress').getAttribute('aria-selected'), 'true');
    assert.deepEqual(codes(), ['[crimfig_ad slot="cf-slot-network-tag-1"]']);
    assert.equal(document.querySelector('[href$="#wordpress-setup"]').getAttribute('href'), '/publisher/websites/' + site + '#wordpress-setup');
    await React.act(async () => document.querySelector('[aria-label="Copy WordPress shortcode"]').click());
    assert.deepEqual(copied, [full, '[crimfig_ad slot="cf-slot-network-tag-1"]']);
    await select(tab('React / Next.js'));
    assert.equal(requests.length, 5);
    const [jsx] = codes();
    // Complete on its own: it loads the normal script and needs no CrimFig component.
    for (const part of ['export default function CrimFigAd', "const SCRIPT = 'https://api.example.test/embed.js'", "crossOrigin = 'anonymous'", 'data-ad-slot="tag-1"', 'data-cf-consent="unknown"']) assert.ok(jsx.includes(part), part);
    assert.doesNotMatch(jsx, /CrimFigAdSlot/);
    assert.equal(ts.transpileModule(jsx, { reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.ReactJSX } }).diagnostics.length, 0);
    await React.act(async () => document.querySelector('[aria-label="Copy React code"]').click());
    assert.deepEqual(copied, [full, '[crimfig_ad slot="cf-slot-network-tag-1"]', jsx]);
    clipboardBlocked = true;
    await React.act(async () => document.querySelector('[aria-label="Copy React code"]').click());
    assert.match(document.body.textContent, /Select and copy the code manually/);
    assert.deepEqual(codes(), [jsx]);

    await render(ids[2]);
    await reply(5, slots);
    await reply(6, { sdkSnippet: sdk, htmlSnippet: markup + sdk });
    assert.equal(tab('HTML').getAttribute('aria-selected'), 'true');
    assert.deepEqual(codes(), [markup + sdk]);
    await select(tab('React / Next.js'));
    assert.deepEqual(codes(), []);
    assert.match(document.body.textContent, /React code is unavailable/);
    assert.equal(document.querySelector('[aria-label^="Copy"]'), null);

    await render(ids[3]);
    await reply(7, slots);
    await reply(8, { sdkSnippet: sdk });
    assert.deepEqual(codes(), []);
    assert.match(document.body.textContent, /The code is unavailable right now/);

    await render(ids[4]);
    await reply(9, slots);
    assert.equal(document.querySelector('[role="tablist"]'), null);
    assert.equal(requests.length, 10);

    await render(ids[5]);
    await reply(10, slots);
    assert.equal(document.querySelector('[role="tablist"]'), null);
    assert.equal(requests.length, 11);

    const website = { verificationStatus: 'verified', policyStatus: 'pending_approval' };
    const network = slots[0];
    await render(network.id);
    await reply(11, [network], true, website);
    assert.match(document.body.textContent, /Installation check needed/);
    assert.match(document.body.textContent, /Waiting for admin website review/);
    assert.doesNotMatch(document.body.textContent, /Direct slot review|Not submitted/);
    await React.act(async () => action('Check installation').click());
    assert.match(document.body.textContent, /We email you when your website is approved/);
    assert.equal(requests[13].url, '/api/v1/publisher/slots/' + network.id + '/check-installation');
    assert.equal(requests[13].init.method, 'POST');
    await reply(13, { isInstalled: false, serveCount: 1 });
    await reply(14, [{ ...network, installationStatus: 'missing' }], true, website);
    assert.match(document.body.textContent, /detected an ad request/);
    await React.act(async () => action('Check installation').click());
    await reply(15, { isInstalled: true, serveCount: 2 });
    await reply(16, [{ ...network, installationStatus: 'verified' }], true, website);
    assert.match(document.body.textContent, /Installation verified/);
    assert.match(document.body.textContent, /Waiting for admin website review/);

    const direct = { ...slots[1], slotType: 'direct', installationStatus: 'verified' };
    const approvedSite = { ...website, policyStatus: 'approved' };
    for (const [index, [slotType, manualReviewStatus, blocked, share]] of [
      ['direct', 'not_submitted', false, true],
      ['hybrid', 'approved', false, true],
      ['hybrid', 'rejected', true, true],
      ['network', 'rejected', false, false],
    ].entries()) {
      await render(ids[5]);
      await reply(17 + index * 2, []);
      await render(direct.id);
      await reply(18 + index * 2, [{ ...direct, slotType, manualReviewStatus, reviewReason: 'Unsafe sponsor' }], true, approvedSite);
      assert.doesNotMatch(document.body.textContent, /Ready to submit|Waiting for admin review/);
      assert.equal(/blocked sponsor ads in this slot\.\s*Unsafe sponsor/.test(document.body.textContent), blocked);
      assert.equal(/Share for Network ads/.test(document.body.textContent), share);
      assert.equal(!!document.querySelector('a[href="/publisher/adstation?websiteId=' + site + '"]'), share);
    }
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    Object.assign(global, previous);
  }
});
