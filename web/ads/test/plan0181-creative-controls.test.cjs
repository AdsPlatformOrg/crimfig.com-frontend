// Pins what image preparation and creative replacement send. The first five tests also pass on the controls they replaced.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { beforeEach, afterEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { modalBrowser, modalClosed } = require('./fixtures/modal-browser.cjs');

const h = React.createElement;
const preset = require('../src/data/house-samples.json').assets[0];
const uploaded = { assetId: 'asset-2', cdnUrl: '/new.webp', width: 640, height: 533, bytes: 41200, mimeType: 'image/webp', preparation: { quality: 0.97 } };
const creative = {
  id: 'cr-1', campaignId: 'campaign-1', expectedRevision: 4, expectedUpdatedAt: '2026-12-01T00:00:00Z', headline: 'Old', bodyText: 'Body', ctaText: 'Go',
  destinationUrl: 'https://old.example.test/', imageUrl: '/old.webp', adType: 'image', adFormat: 'card', mediaAssetId: 'asset-1',
  sizePolicy: 'selected', allowedPresetIds: JSON.stringify([preset.preset]), imageSpecs: { width: 300, height: 250, bytes: 9000 }, rejectionReason: 'Too much text.',
};
let dom, root, previous, sent, failing, busy;

beforeEach(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/campaigns', pretendToBeVisual: true });
  const { window } = dom;
  const context = { translate() {}, rotate() {}, drawImage() {} };
  window.HTMLCanvasElement.prototype.getContext = () => context;
  const values = {
    ...modalBrowser(window),
    window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node,
    MutationObserver: window.MutationObserver, getComputedStyle: window.getComputedStyle.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
    createImageBitmap: async () => ({ width: 1200, height: 900, close() {} }),
  };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  sent = []; busy = []; failing = false;
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  await modalClosed();
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
});

async function open(name, props, stubs = {}) {
  const record = action => async (...args) => {
    sent.push([action, ...JSON.parse(JSON.stringify(args))]);
    if (failing) throw new Error('Request refused');
    return { id: 'cr-1' };
  };
  const loaded = require('./fixtures/ui-components.cjs').loadSource(`components/console/${name}.tsx`, {
    'lib/ads-api-client': { adsApi: () => ({
      replaceCreative: record('replace'), liveCreativeReplacement: record('live'), liveCreativeAddition: record('add'),
      uploadPrepared: async body => { sent.push(body); if (failing) throw new Error('Upload refused'); return uploaded; },
    }) },
    'lib/image-preparation': {
      IMAGE_QUALITY: 0.97, PREVIEW_EDGE: 1200, inspectSource: async () => ({ width: 1200, height: 900 }),
      encodeWithinBudget: async () => ({ blob: new Blob(['x'], { type: 'image/webp' }), width: 640, height: 533 }),
    },
    'react-image-crop': { __esModule: true, default: ({ children }) => h('div', null, children) },
    'react-image-crop/dist/ReactCrop.css': {},
    MediaPreview: { MediaPreview: ({ source }) => h('i', { 'data-preview': source }) },
    HouseSizeSamples: { HouseSizeSamples: () => null },
    ...stubs,
  });
  await React.act(async () => root.render(h(loaded[name], props)));
}
const uploader = { ImagePreparation: { ImagePreparation: ({ onUploaded }) => h('button', { type: 'button', onClick: () => onUploaded({ ...uploaded, adFormat: 'banner' }) }, 'Upload image') } };
const openModal = extra => open('ReplaceCreativeModal', { isOpen: true, onClose: () => busy.push('closed'), onReplaceSuccess: () => busy.push('saved'), creative: { ...creative, ...extra } }, uploader);
const text = item => item.textContent.trim();
const named = name => [...document.querySelectorAll('input, select')].find(item => [...item.labels ?? []].some(label => text(label).startsWith(name)));
const button = name => [...document.querySelectorAll('button')].find(item => text(item).startsWith(name));
const click = element => React.act(async () => element.click());
const set = (element, value) => React.act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
  element.dispatchEvent(new dom.window.Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const submit = () => React.act(async () => document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })));
const alerts = () => [...document.querySelectorAll('[role="alert"]')].map(text).join(' ');
async function pick() {
  const input = document.querySelector('input[type="file"]');
  Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'photo.png', { type: 'image/png' })] });
  await React.act(async () => input.dispatchEvent(new dom.window.Event('change', { bubbles: true })));
}

test('a replacement sends the edited text, sizes and image', async () => {
  await openModal();
  assert.equal(named('Headline').maxLength, 100);
  assert.deepEqual([named('Click Destination URL').type, named('Click Destination URL').required, named('Headline').required], ['url', true, false]);
  await set(named('Headline'), ' New ');
  await set(named('Click Destination URL'), 'https://new.example.test/');
  await set(named('Call-to-Action'), '');
  await click(button('Upload image'));
  await submit();
  const [[action, id, { requestId, ...body }]] = sent;
  assert.ok(requestId);
  assert.deepEqual([action, id, body], ['replace', 'cr-1', {
    expectedRevision: 4, expectedUpdatedAt: creative.expectedUpdatedAt, headline: 'New', bodyText: 'Body', destinationUrl: 'https://new.example.test/',
    adType: 'image', adFormat: 'banner', mediaAssetId: 'asset-2', sizePolicy: 'selected', allowedPresetIds: [preset.preset],
  }]);
  assert.deepEqual(busy, ['saved', 'closed']);
});

test('live replacements and additions use their own requests', async () => {
  await openModal({ live: true });
  await submit();
  assert.deepEqual(sent[0].slice(0, 3), ['live', 'campaign-1', 'cr-1']);
  await React.act(async () => root.render(null));
  await openModal({ createInStack: 'stack-1' });
  assert.equal(document.querySelector('[role=dialog] h2').textContent, 'Add creative');
  await submit();
  assert.deepEqual([sent[1][0], sent[1][1], sent[1][2].adStackId], ['add', 'campaign-1', 'stack-1']);
});

test('a missing image or refused request keeps the window and the entries', async () => {
  await openModal({ mediaAssetId: undefined });
  await submit();
  assert.match(alerts(), /Upload a prepared replacement image/);
  assert.deepEqual(sent, []);
  await click(button('Upload image'));
  await set(named('Headline'), 'Kept');
  failing = true;
  await submit();
  assert.match(alerts(), /Request refused/);
  assert.equal(named('Headline').value, 'Kept');
  assert.deepEqual(busy, []);
});

test('a prepared image sends the chosen ratio, rotation and crop', async () => {
  const assets = [];
  await open('ImagePreparation', { onUploaded: asset => assets.push(asset), onBusyChange: value => busy.push(value) });
  await pick();
  await set(named('Crop ratio'), '-1');
  await set(named('Custom width'), '4');
  await set(named('Custom height'), '1');
  await click(button('Rotate'));
  await click(button('Use image'));
  assert.equal(sent[0].getAll('files').length, 1);
  const manifest = JSON.parse(sent[0].get('manifest'));
  assert.deepEqual([manifest.layout, manifest.profile, manifest.descriptor.preset, manifest.descriptor.customRatio, manifest.descriptor.rotation],
    ['banner', 'compact', 'Custom W:H', { width: 4, height: 1 }, 90]);
  assert.ok(Math.abs(manifest.ratio - 4) < 0.05);
  assert.deepEqual([assets[0].assetId, assets[0].adFormat], ['asset-2', 'banner']);
  assert.equal(busy.at(-1), false);
  assert.equal(document.querySelector('[role=dialog]'), null);
  assert.match(document.body.textContent, /Image ready/);
});

test('a bad ratio blocks the crop, and a failed upload can be retried', async () => {
  await open('ImagePreparation', { onUploaded() {}, approvedSizesOnly: true });
  await pick();
  assert.equal([...named('Crop ratio').options].some(option => option.textContent.startsWith('Portrait')), false);
  await set(named('Crop ratio'), '-1');
  await set(named('Custom height'), '0');
  assert.equal(button('Use image').disabled, true);
  assert.match(alerts(), /Choose a ratio matching an approved display size/);
  await set(named('Crop ratio'), '1.2');
  await set(named('Crop ratio'), '-1');
  await set(named('Custom width'), '1'); await set(named('Custom height'), '1');
  failing = true;
  await click(button('Use image'));
  assert.match(alerts(), /Upload refused/);
  failing = false;
  await click(button('Use image'));
  assert.equal(sent.length, 2);
  assert.equal(document.querySelector('[role=dialog]'), null);
});

test('both screens use the shared controls and messages', async () => {
  for (const file of ['ImagePreparation', 'ReplaceCreativeModal']) {
    const source = readFileSync(join(__dirname, `../src/components/console/${file}.tsx`), 'utf8');
    const found = [...source.matchAll(/<(select|textarea|input|label|button)\b[\s\S]{0,260}|<(?:p|div|span)[^>]*role="alert"/g)].map(match => match[0]).filter(match => !/type="(?:file|range)"/.test(match));
    assert.deepEqual(found.map(match => match.slice(0, 60)), [], file);
  }
  await openModal({ mediaAssetId: undefined });
  assert.match(document.querySelector('.cf-alert--warning').textContent, /Moderation Feedback.*Too much text\./);
  await submit();
  assert.ok(document.querySelector('.cf-alert--destructive'));
});

test('only Close or Cancel dismisses the cropper, and zoom never changes the crop', async () => {
  await open('ImagePreparation', { onUploaded() {} });
  await pick();
  const dialog = () => document.querySelector('[role=dialog]');
  const canvas = () => document.querySelector('canvas').style.getPropertyValue('--crop-zoom');
  await click(document.querySelector('.backdrop'));
  await React.act(async () => document.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  assert.ok(dialog());
  assert.equal(canvas(), '1');
  await click(document.querySelector('[aria-label="Zoom out"]'));
  await click(document.querySelector('[aria-label="Zoom out"]'));
  assert.equal(canvas(), '0.5');
  assert.equal(document.querySelector('[aria-label="Zoom out"]').disabled, true);
  await set(document.querySelector('[aria-label="Zoom"]'), '300');
  assert.equal(canvas(), '3');
  assert.equal(document.querySelector('[aria-label="Zoom in"]').disabled, true);
  await click(button('Use image'));
  const { crop, descriptor } = JSON.parse(sent[0].get('manifest'));
  assert.deepEqual(descriptor.coordinateSpace.width, 1200);
  assert.ok(Math.abs(crop.width - 972) < 0.01, String(crop.width));
  await click(button('Edit crop'));
  await click(button('Cancel'));
  assert.equal(dialog(), null);
});
