// The shared menu (PLAN-0209): what goes where, the phone sheet, the switcher and the remembered narrow menu.
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const ts = require('typescript');

for (const extension of ['.ts', '.tsx']) require.extensions[extension] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);

require.extensions['.css'] = module => { module.exports = {}; };

const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/dashboard', pretendToBeVisual: true });
const { window } = dom;
window.Element.prototype.getClientRects = () => [{}];
const media = new window.EventTarget(); media.matches = false;
window.matchMedia = () => media;
const viewport = new window.EventTarget(); viewport.scale = 1; viewport.height = window.innerHeight;
Object.defineProperty(window, 'visualViewport', { value: viewport });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLIFrameElement', 'Node', 'NodeFilter', 'MutationObserver', 'CustomEvent', 'localStorage']) Object.defineProperty(globalThis, key, { value: key === 'window' ? window : window[key], configurable: true, writable: true });
globalThis.getComputedStyle = window.getComputedStyle.bind(window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = require('react');
const { createRoot } = require('react-dom/client');
const { renderToString } = require('react-dom/server');
const { AppFrame } = require('./AppFrame.tsx');
const { splitForPhone } = require('./menu.ts');

const icon = () => null;
const items = [['home', 'Home'], ['campaigns', 'Campaigns'], ['reports', 'Reports'], ['wallet', 'Wallet'], ['rewards', 'Rewards'], ['support', 'Support', true], ['help', 'Help', true]]
  .map(([id, label, low]) => ({ id, label, low, href: `/${id}`, icon }));
const places = [['advertiser', 'Advertiser Studio'], ['billing', 'Billing']].map(([id, label]) => ({ id, label, description: 'About', href: `/${id}`, icon }));
const find = [['advertiser', 'Advertiser Studio', ['Reports', 'Wallet']], ['billing', 'Billing', ['Payouts', 'Rewards']]]
  .map(([id, label, pages]) => ({ id, label, pages: pages.map(name => ({ label: name, href: `/${id}/${name.toLowerCase()}`, words: name === 'Payouts' ? 'withdraw' : '' })) }));
const Link = React.forwardRef(({ children, onClick, ...props }, ref) => React.createElement('a', { ...props, ref, onClick: event => { event.preventDefault(); onClick?.(event); } }, children));
const element = props => React.createElement(AppFrame, { Link, logo: null, places, placeId: 'advertiser', items, activeId: 'home', find, ...props }, React.createElement('input', { id: 'field' }));

let root;
const $ = selector => document.querySelector(selector);
const act = work => React.act(async () => { await work(); });
const show = props => act(() => root.render(element(props)));
const click = target => act(() => target.click());
const press = key => act(() => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
const labels = selector => [...document.querySelectorAll(`${selector} a`)].map(link => link.getAttribute('href').slice(1));
beforeEach(() => { localStorage.clear(); media.matches = false; viewport.height = window.innerHeight; root = createRoot($('#root')); });
afterEach(() => act(() => root.unmount()));

test('the phone bar has four main pages, and the next allowed page replaces a hidden one', () => {
  assert.deepEqual(splitForPhone(items).bar.map(item => item.id), ['home', 'campaigns', 'reports', 'wallet']);
  const split = splitForPhone(items.filter(item => item.id !== 'reports'));
  assert.deepEqual(split.bar.map(item => item.id), ['home', 'campaigns', 'wallet', 'rewards']);
  assert.deepEqual(split.more.map(item => item.id), ['support', 'help']);
});

test('the server sends the whole menu with the current page marked', () => {
  const html = renderToString(element());
  for (const item of items) assert.ok(html.includes(`href="/${item.id}"`), item.id);
  assert.match(html, /aria-current="page"/);
});

test('the phone sheet holds the other pages and places, closes with Escape and returns focus', async () => {
  await show();
  const menu = [...document.querySelectorAll('nav[aria-label="Main pages"] button')][0];
  menu.focus(); await click(menu);
  assert.deepEqual(labels('[role=dialog]'), ['rewards', 'support', 'help', 'advertiser', 'billing']);
  assert.ok($('[role=dialog]').contains(document.activeElement));
  await press('Escape');
  assert.equal($('[role=dialog]'), null);
  assert.equal(document.activeElement, menu);
});

test('the phone sheet closes after choosing a page and when the screen becomes wide', async () => {
  await show();
  const menu = $('nav[aria-label="Main pages"] button');
  await click(menu); await click($('[role=dialog] a'));
  assert.equal($('[role=dialog]'), null);
  await click(menu);
  await act(() => { media.matches = true; media.dispatchEvent(new window.Event('change')); });
  assert.equal($('[role=dialog]'), null);
  assert.equal(document.body.style.overflow, '');
});

test('the app switcher marks the current app and closes with Escape', async () => {
  await show();
  const trigger = $('aside button[aria-expanded]');
  assert.match(trigger.getAttribute('aria-label'), /Advertiser Studio/);
  trigger.focus(); await click(trigger);
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.equal($('nav[aria-label="Change app"]').hidden, false);
  assert.equal($('nav[aria-label="Change app"] a[aria-current]').getAttribute('href'), '/advertiser');
  await press('Escape');
  assert.equal($('nav[aria-label="Change app"]').hidden, true);
  assert.equal(document.activeElement, trigger);
});

test('the narrow menu is remembered, and blocked storage does not break it', async () => {
  await show();
  await click($('button[aria-label="Make menu narrow"]'));
  await act(() => root.unmount()); root = createRoot($('#root')); await show();
  assert.ok($('button[aria-label="Show full menu"]'));
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  try { await click($('button[aria-label="Show full menu"]')); assert.ok($('button[aria-label="Make menu narrow"]')); }
  finally { Object.defineProperty(globalThis, 'localStorage', original); }
});

test('the phone bar hides for step-by-step forms and while the keyboard is open', async () => {
  await show({ hidePhoneBar: true });
  assert.equal($('nav[aria-label="Main pages"]'), null);
  await show();
  $('#field').focus();
  await act(() => { viewport.height = window.innerHeight - 300; viewport.dispatchEvent(new window.Event('resize')); });
  assert.equal($('nav[aria-label="Main pages"]'), null);
  await act(() => { viewport.height = window.innerHeight; viewport.dispatchEvent(new window.Event('resize')); });
  assert.ok($('nav[aria-label="Main pages"]'));
});

test('a badge says what it counts', async () => {
  await show({ items: items.map(item => item.id === 'support' ? { ...item, badge: 3, badgeLabel: '3 unread messages' } : item) });
  assert.match($('aside a[href="/support"]').textContent, /3 unread messages/);
  assert.match($('nav[aria-label="Main pages"] button').textContent, /has something new/);
});

const shortcut = (target = document.body, options = {}) => act(() => target.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true, ...options })));
const type = value => act(() => {
  const input = $('[role=dialog] input');
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
});

test('Ctrl K opens Find a page, Enter opens the best match, and Escape returns focus', async () => {
  let opened;
  const Go = React.forwardRef(({ children, onClick, ...props }, ref) => React.createElement('a', { ...props, ref, onClick: event => { event.preventDefault(); opened = props.href; onClick?.(event); } }, children));
  await show({ Link: Go });
  $('#field').focus();
  await shortcut($('#field'));
  assert.equal(document.activeElement, $('[role=dialog] input'));
  assert.deepEqual(labels('[role=dialog]'), ['advertiser/reports', 'advertiser/wallet', 'billing/payouts', 'billing/rewards']);
  await press('Enter');
  assert.equal(opened, undefined, 'Enter does nothing until something is typed');
  await type('withdraw');
  assert.deepEqual(labels('[role=dialog]'), ['billing/payouts']);
  assert.match($('[role=dialog] [role=status]').textContent, /1 page found/);
  await press('Enter');
  assert.equal(opened, '/billing/payouts');
  assert.equal($('[role=dialog]'), null);
  $('#field').focus();
  await shortcut($('#field'));
  assert.equal($('[role=dialog] input').value, '', 'the last search is cleared');
  await press('Escape');
  assert.equal($('[role=dialog]'), null);
  assert.equal(document.activeElement, $('#field'));
});

test('arrow keys move through the pages and back to the box', async () => {
  await show();
  await click($('button[aria-label="Find a page"]'));
  $('[role=dialog] input').focus();
  await press('ArrowDown'); await press('ArrowDown');
  assert.equal(document.activeElement.getAttribute('href'), '/advertiser/wallet');
  await press('ArrowUp'); await press('ArrowUp');
  assert.equal(document.activeElement, $('[role=dialog] input'));
  await type('zzz');
  assert.match($('[role=dialog]').textContent, /No page matches/);
  await press('ArrowDown');
  assert.equal(document.activeElement, $('[role=dialog] input'));
});

test('Ctrl K leaves an open window alone, and the phone sheet can open Find a page', async () => {
  await show();
  await click($('nav[aria-label="Main pages"] button'));
  await shortcut();
  assert.equal($('[role=dialog] input'), null);
  await click([...document.querySelectorAll('[role=dialog] button')].find(button => button.textContent === 'Find a page'));
  assert.ok($('[role=dialog] input'));
  assert.equal(document.querySelectorAll('[role=dialog]').length, 1);
});
