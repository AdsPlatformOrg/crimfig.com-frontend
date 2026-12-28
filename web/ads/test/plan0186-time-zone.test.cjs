// The account time zone: saved on the Auth profile page, used by every shared date.
const assert = require('node:assert/strict');
const { afterEach, beforeEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./fixtures/load-source.cjs');

const h = React.createElement;
const zone = process.env.TZ;
let dom, root, previous, saved, failing, profile, listeners, snapshot, session;

beforeEach(() => {
  process.env.TZ = 'America/New_York';
  dom = new JSDOM('<div id="root"></div>', { url: 'https://auth.example.test/profile', pretendToBeVisual: true });
  const { window } = dom;
  const values = { window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, location: window.location, IS_REACT_ACT_ENVIRONMENT: true };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  saved = []; failing = false; listeners = new Set(); profile = { timeZone: null };
  snapshot = { status: 'authenticated', signOut: null, identityVersion: 1 };
  session = {
    getSnapshot: () => snapshot, bootstrap: async () => snapshot,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    getProfile: async () => { if (failing) throw new Error('down'); return profile; },
    updatePreferredLocale: async () => {},
    updateTimeZone: async value => {
      if (failing) throw new Error('down');
      saved.push(value); profile = { timeZone: value };
      window.dispatchEvent(new window.Event('crimfig-profile-updated'));
    },
  };
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
  if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
});

async function open() {
  const next = require.resolve('next-intl', { paths: [require('node:path').join(__dirname, '../../../shared/ui')] });
  const page = loadSource('../../../web/ads/test/fixtures/time-zone-page.tsx', {
    'next-intl': require(next), 'lib/consent': { consentSession: () => session },
    'ui/button': require('./fixtures/load-source.cjs'),
  });
  await React.act(async () => root.render(h(page.default, { getSession: () => session })));
}
const select = () => document.querySelector('select');
const date = () => document.querySelector('time').textContent;
const save = () => [...document.querySelectorAll('button')].find(button => /Save time zone/.test(button.textContent));
const choose = value => React.act(async () => {
  Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(select(), value);
  select().dispatchEvent(new window.Event('change', { bubbles: true }));
});

test('a failed load or save says so and keeps the dates and the choice', async () => {
  failing = true;
  await open();
  assert.match(document.querySelector('[role="alert"]').textContent, /could not be loaded/);
  assert.equal(select(), null);
  assert.equal(date(), '28 Dec 2026, 18:30');
  failing = false;
  await React.act(async () => [...document.querySelectorAll('button')].find(button => /Try again/.test(button.textContent)).click());
  await choose('Asia/Tokyo');
  failing = true;
  await React.act(async () => save().click());
  assert.match(document.querySelector('[role="alert"]').textContent, /could not be saved/);
  assert.equal(select().value, 'Asia/Tokyo');
  assert.equal(date(), '28 Dec 2026, 18:30');
});

test('a zone this browser does not know falls back to the device', async () => {
  profile = { timeZone: 'Mars/Base' };
  await open();
  assert.equal(date(), '28 Dec 2026, 18:30');
});

test('automatic uses the device, a saved choice wins over it at once, and automatic brings it back', async () => {
  await open();
  assert.equal(select().value, '');
  assert.match(select().selectedOptions[0].textContent, /Automatic.*New York/);
  assert.equal(save().disabled, true);
  await choose('Africa/Lagos');
  await React.act(async () => save().click());
  assert.deepEqual(saved, ['Africa/Lagos']);
  assert.match(document.querySelector('[role="status"]').textContent, /saved/);
  assert.equal(date(), '29 Dec 2026, 00:30');
  await choose('');
  await React.act(async () => save().click());
  assert.deepEqual(saved, ['Africa/Lagos', null]);
  assert.equal(date(), '28 Dec 2026, 18:30');
});

test('signing out stops using the account\'s zone', async () => {
  profile = { timeZone: 'Africa/Lagos' };
  await open();
  assert.equal(date(), '29 Dec 2026, 00:30');
  snapshot = { status: 'anonymous', signOut: 'complete', identityVersion: 2 };
  await React.act(async () => listeners.forEach(listener => listener()));
  assert.equal(date(), '28 Dec 2026, 18:30');
});
