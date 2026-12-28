// The shared date standard: server times in the viewer's zone, Lagos time hidden, calendar days never shifted.
const assert = require('node:assert/strict');
const { afterEach, beforeEach, test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./fixtures/load-source.cjs');

const h = React.createElement;
const dates = loadSource('../../../shared/ui/datetime/dates.ts');
const instant = '2026-12-28T23:30:05.000Z';
const zone = process.env.TZ, clock = Date.now;
let dom, root, previous, locale;

beforeEach(() => {
  locale = 'en';
  dom = new JSDOM('<div id="root"></div><button id="other">Other</button>', { pretendToBeVisual: true });
  const { window } = dom;
  const values = { window, document: window.document, HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, IS_REACT_ACT_ENVIRONMENT: true };
  previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  root = require('react-dom/client').createRoot(document.getElementById('root'));
});
afterEach(async () => {
  await React.act(async () => root.unmount());
  dom.window.close();
  for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
  if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  Date.now = clock;
});

const load = () => loadSource('../../../shared/ui/datetime/DateTime.tsx', { LocalizationProvider: { useLanguage: () => ({ locale }) } }).DateTime;
const show = (props, wrap = child => child) => React.act(async () => root.render(wrap(h(load(), props))));
const time = () => document.querySelector('time');
const trigger = () => time().querySelector('button');
const popup = () => document.querySelector('[role="tooltip"]');
const act = run => React.act(async () => run());
const pointer = (target, type, pointerType) => {
  const event = new window.MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  return act(() => target.dispatchEvent(event));
};
const escape = () => act(() => document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));

test('missing, invalid and zoneless times are not guessed', async () => {
  for (const value of [null, undefined, '', 'soon', '2026-12-28', '2026-12-28T10:00:00', '2026-02-30T10:00:00Z', '2026-12-28T25:00:00Z']) {
    assert.equal(dates.parseInstant(value), null, String(value));
  }
  await show({ value: '2026-12-28T10:00:00', time: true });
  assert.equal(document.getElementById('root').textContent, '—');
  assert.equal(time(), null);
});

test('the time formats the server sends all mean the same moment', () => {
  for (const value of [instant, '2026-12-28 23:30:05+00', '2026-12-28 23:30:05.000123+00', '2026-12-29T00:30:05+0100', '2026-12-28T18:30:05-05:00']) {
    assert.equal(dates.parseInstant(value)?.toISOString(), instant, value);
  }
});

test('invalid calendar days and reversed ranges show as missing', () => {
  assert.equal(dates.formatDay('2026-02-30', 'en'), '—');
  assert.equal(dates.formatDay('28/12/2026', 'en'), '—');
  assert.equal(dates.formatDayRange('2026-12-28', '2026-12-01', 'en'), '—');
});

test('each viewer sees local time, and the Lagos reference never changes', async () => {
  for (const [name, text] of [['America/New_York', '28 Dec 2026, 18:30'], ['Africa/Lagos', '29 Dec 2026, 00:30'], ['Asia/Kolkata', '29 Dec 2026, 05:00']]) {
    process.env.TZ = name;
    await show({ value: instant, time: true });
    assert.equal(trigger().textContent, text);
    assert.equal(time().getAttribute('datetime'), instant);
    assert.equal(time().dataset.refDate, '2026-12-29T00:30:05+01:00');
    assert.ok(!document.body.textContent.includes('Lagos'));
  }
});

test('a wrong viewer clock changes nothing', async () => {
  process.env.TZ = 'America/New_York';
  await show({ value: instant, time: true });
  const before = time().outerHTML;
  Date.now = () => 0;
  await show({ value: instant, time: true });
  assert.equal(trigger().textContent, '28 Dec 2026, 18:30');
  assert.equal(time().dataset.refDate, /data-ref-date="([^"]+)"/.exec(before)[1]);
});

test('the server renders Lagos time, because it cannot know the viewer\'s zone', () => {
  process.env.TZ = 'America/New_York';
  const html = require('react-dom/server').renderToString(h(load(), { value: instant, time: true }));
  assert.match(html, /29 Dec 2026, 00:30/);
});

test('calendar days stay on their day in every zone', () => {
  for (const name of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    process.env.TZ = name;
    assert.equal(dates.formatDay('2026-12-28', 'en'), '28 Dec 2026');
    assert.equal(dates.formatDay('2026-12-28', 'en', 'short'), '28 Dec');
    assert.match(dates.formatDayRange('2026-12-01', '2026-12-28', 'en'), /^1\s?–\s?28 Dec 2026$/);
  }
});

test('the popup text names the zone, and follows clock changes and the chosen language', () => {
  const full = (value, name, language = 'en') => dates.formatFullDateTime(new Date(value), language, name);
  assert.equal(full(instant, 'America/New_York'), 'Monday, 28 December 2026, 18:30:05 (New York)');
  assert.equal(full('2026-07-01T12:00:00Z', 'America/New_York'), 'Wednesday, 1 July 2026, 08:00:00 (New York)');
  assert.equal(full(instant, 'Etc/GMT+5'), 'Monday, 28 December 2026, 18:30:05 (UTC-5)');
  assert.match(full(instant, 'Africa/Lagos', 'fr'), /^mardi 29 décembre 2026, 00:30:05 \(Lagos\)$/);
});

test('hover opens the popup, and leaving or Escape closes it', async () => {
  process.env.TZ = 'America/New_York';
  await show({ value: instant });
  assert.equal(trigger().textContent, '28 Dec 2026');
  assert.equal(popup(), null);
  await pointer(trigger(), 'pointerover', 'mouse');
  assert.equal(popup().textContent, 'Monday, 28 December 2026, 18:30:05 (New York)');
  assert.equal(trigger().getAttribute('aria-describedby'), popup().id);
  await pointer(trigger(), 'pointerout', 'mouse');
  assert.equal(popup(), null);
  await pointer(trigger(), 'pointerover', 'mouse');
  let reached = false;
  document.addEventListener('keydown', () => { reached = true; }, true);
  await escape();
  assert.equal(popup(), null);
  assert.equal(reached, false, 'a dialog around the date stays open');
});

test('a tap opens the popup without opening the row, and a second tap or a tap elsewhere closes it', async () => {
  let rows = 0;
  await show({ value: instant }, child => h('div', { onClick: () => rows++ }, child));
  const tap = async () => { await pointer(trigger(), 'pointerover', 'touch'); await act(() => trigger().click()); };
  await tap();
  assert.ok(popup());
  await tap();
  assert.equal(popup(), null);
  await tap();
  await pointer(document.getElementById('other'), 'pointerdown', 'touch');
  assert.equal(popup(), null);
  assert.equal(rows, 0);
});

test('inside a link the date has no button of its own', async () => {
  await show({ value: instant, popup: false }, child => h('a', { href: '#' }, child));
  assert.equal(trigger(), null);
  assert.ok(time().dataset.refDate);
});
