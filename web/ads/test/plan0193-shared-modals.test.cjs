// The two shared modals, the confirm box built on them, and the rule against new one-off modals.
const assert = require('node:assert/strict');
const { existsSync, readdirSync, readFileSync } = require('node:fs');
const { join, relative } = require('node:path');
const { beforeEach, afterEach, test } = require('node:test');
const { JSDOM } = require('jsdom');
const React = require('react');

const h = React.createElement;
const repo = join(__dirname, '../../..');
let dom, root, phone;

beforeEach(() => {
  phone = false;
  dom = new JSDOM('<button id="opener">Open</button><div id="app"></div>', { url: 'https://ads.crimfig.test/', pretendToBeVisual: true });
  const { window } = dom;
  window.matchMedia = () => ({ matches: phone, addEventListener() {}, removeEventListener() {} });
  for (const name of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Element', 'Node', 'NodeFilter', 'MutationObserver', 'CustomEvent', 'Event', 'KeyboardEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
    Object.defineProperty(global, name, { configurable: true, writable: true, value: name === 'window' ? window : window[name] });
  }
  Object.defineProperty(global, 'navigator', { configurable: true, value: window.navigator });
  global.IS_REACT_ACT_ENVIRONMENT = true;
  root = require('react-dom/client').createRoot(document.getElementById('app'));
  document.getElementById('opener').focus();
});

afterEach(async () => {
  await React.act(async () => root.unmount());
  await wait();
  dom.window.close();
});

const wait = () => React.act(async () => { await new Promise(done => setTimeout(done, 5)); });
const load = path => require('./fixtures/ui-components.cjs').loadSource(path);
const modal = () => load('../../../shared/ui/modal/Modal.tsx').Modal;
const box = () => load('../../../shared/ui/modal/MessageBox.tsx').MessageBox;
const show = async element => { await React.act(async () => root.render(element)); await wait(); };
const panel = () => document.querySelector('[role="dialog"], [role="alertdialog"]');
const button = name => [...panel().querySelectorAll('button')].find(item => (item.getAttribute('aria-label') ?? item.textContent) === name);
const escape = (target = document.activeElement) => React.act(async () => {
  target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
});
const clickOutside = async () => {
  const target = document.querySelector('.backdrop');
  const Pointer = dom.window.PointerEvent ?? dom.window.MouseEvent;
  await React.act(async () => {
    target.dispatchEvent(new Pointer('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
    target.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  await wait();
};

/** Renders a modal and keeps its open state, as a screen would. */
async function open(Component, props) {
  const closed = [];
  const Screen = extra => {
    const [isOpen, setOpen] = React.useState(true);
    return h(Component, { title: 'Title', footer: [h('button', { key: 1, type: 'button' }, 'Cancel'), h('button', { key: 2, type: 'submit' }, 'Save')], ...props, ...extra, open: isOpen, onOpenChange: next => { closed.push(next); setOpen(next); } });
  };
  await show(h(Screen));
  return { closed, update: extra => show(h(Screen, extra)) };
}

test('a form modal starts on its first usable field and returns focus when closed', async () => {
  const { closed } = await open(modal(), { children: [h('input', { key: 1, disabled: true }), h('input', { key: 2, id: 'first' })] });
  assert.equal(document.activeElement.id, 'first');
  assert.equal(document.getElementById(panel().getAttribute('aria-labelledby')).textContent, 'Title');
  assert.equal(panel().getAttribute('aria-describedby'), null);
  await escape();
  await wait();
  assert.deepEqual(closed, [false]);
  assert.equal(panel(), null);
  assert.equal(document.activeElement.id, 'opener');
});

test('on a phone the panel takes focus, so the keyboard stays down', async () => {
  phone = true;
  await open(modal(), { children: h('input') });
  assert.equal(document.activeElement, panel());
});

test('closing returns to the menu button when a menu item opened the modal', async () => {
  const menu = document.createElement('div');
  menu.innerHTML = '<div role="menu" aria-labelledby="opener"><div role="menuitem" tabindex="-1">Archive</div></div>';
  document.body.append(menu);
  menu.querySelector('[role="menuitem"]').focus();
  await open(modal(), {});
  menu.remove();
  await escape();
  await wait();
  assert.equal(document.activeElement.id, 'opener');
});

test('Escape closes an open list before the modal', async () => {
  const { closed } = await open(modal(), { children: h('input', { role: 'combobox', 'aria-expanded': true }) });
  await escape();
  assert.deepEqual(closed, []);
  await React.act(async () => panel().querySelector('input').setAttribute('aria-expanded', 'false'));
  await escape();
  assert.deepEqual(closed, [false]);
});

test('nothing closes the modal while it saves, and its fields are locked', async () => {
  const { closed, update } = await open(modal(), { children: h('input') });
  await update({ busy: true });
  assert.ok(panel().querySelector('input').matches(':disabled'));
  assert.ok(button('Close').disabled);
  assert.ok(panel().contains(document.activeElement));
  await escape(panel());
  await clickOutside();
  assert.deepEqual(closed, []);
  await update({ busy: false });
  await React.act(async () => button('Close').click());
  assert.deepEqual(closed, [false]);
});

test('clicking outside closes a form only when nothing would be lost', async () => {
  const { closed, update } = await open(modal(), { unsaved: true });
  await clickOutside();
  assert.deepEqual(closed, []);
  await update({ unsaved: false });
  await clickOutside();
  assert.deepEqual(closed, [false]);
});

test('closing returns to the named button when the opener lost focus while it worked', async () => {
  document.activeElement.blur();
  await open(modal(), { returnTo: { current: document.getElementById('opener') } });
  await escape();
  await wait();
  assert.equal(document.activeElement.id, 'opener');
});

test('closing returns to the opener when it is still there, even with a fallback named', async () => {
  const other = document.body.appendChild(document.createElement('button'));
  document.getElementById('opener').focus();
  await open(modal(), { returnTo: { current: other } });
  await escape();
  await wait();
  assert.equal(document.activeElement.id, 'opener');
  other.remove();
});

test('a buttons-only modal ignores Escape and clicks outside', async () => {
  const { closed } = await open(modal(), { buttonsOnly: true });
  await escape();
  await clickOutside();
  assert.deepEqual(closed, []);
  await React.act(async () => button('Close').click());
  assert.deepEqual(closed, [false]);
});

test('header and footer stay outside the scrolling body, and the footer button submits', async () => {
  let sent = 0;
  await open(modal(), { children: h('input'), message: h('p', { role: 'alert' }, 'Not saved'), onSubmit: event => { event.preventDefault(); sent += 1; } });
  const body = panel().querySelector('.body');
  // Browsers do not scroll a fieldset laid out with flex, so the scrolling part must be the div around it.
  assert.equal(body.tagName, 'DIV');
  assert.equal(body.firstElementChild.tagName, 'FIELDSET');
  assert.equal(body.querySelector('fieldset').firstElementChild.textContent, 'Not saved');
  assert.equal(body.contains(button('Save')), false);
  assert.equal(body.contains(button('Close')), false);
  await React.act(async () => button('Save').click());
  assert.equal(sent, 1);
});

test('a question starts on Cancel, is announced as an alert and ignores clicks outside', async () => {
  const { closed } = await open(box(), { description: 'It stops showing.' });
  assert.equal(panel().getAttribute('role'), 'alertdialog');
  assert.equal(document.getElementById(panel().getAttribute('aria-describedby')).textContent, 'It stops showing.');
  assert.equal(document.activeElement, button('Cancel'));
  await clickOutside();
  assert.deepEqual(closed, []);
  await escape();
  assert.deepEqual(closed, [false]);
});

test('a result is an ordinary dialog that a click outside closes', async () => {
  const { closed } = await open(box(), { kind: 'result', tone: 'success', footer: h('button', null, 'Done') });
  assert.equal(panel().getAttribute('role'), 'dialog');
  assert.equal(document.activeElement, button('Done'));
  await clickOutside();
  assert.deepEqual(closed, [false]);
});

test('the confirm box cancels once, confirms once, and locks while it works', async () => {
  const { ConsequentialConfirmDialog } = load('components/console/ConsequentialConfirmDialog.tsx');
  const calls = [];
  const props = {
    open: true, title: 'Stop delivery and begin editing?', description: 'New ad delivery will stop immediately.', consequenceSummary: 'Existing escrow funding stays in place.',
    confirmLabel: 'Stop delivery', cancelLabel: 'Keep current submission', confirmVariant: 'destructive',
    onConfirm: () => { calls.push('confirm'); }, onCancel: () => { calls.push('cancel'); }, onOpenChange: next => { calls.push(next); },
  };
  await show(h(ConsequentialConfirmDialog, props));
  assert.match(panel().textContent, /Stop delivery and begin editing\?.*New ad delivery will stop immediately\..*Existing escrow funding stays in place\./);
  assert.equal(document.activeElement, button('Keep current submission'));
  assert.ok(button('Stop delivery').classList.contains('cf-button--destructive'));
  await React.act(async () => button('Stop delivery').click());
  assert.deepEqual(calls.splice(0), ['confirm']);
  for (const close of [() => button('Close').click(), () => button('Keep current submission').click()]) {
    await React.act(async () => close());
    assert.deepEqual(calls.splice(0), ['cancel', false]);
  }
  await show(h(ConsequentialConfirmDialog, { ...props, confirmDisabled: true }, h('select', { 'aria-label': 'Reason' })));
  assert.ok(button('Stop delivery').disabled && !button('Keep current submission').disabled);
  assert.ok(panel().querySelector('fieldset select'), 'fields sit in the body, which scrolls and locks');
  await show(h(ConsequentialConfirmDialog, { ...props, isPending: true }));
  assert.ok(button('Processing…').disabled && button('Keep current submission').disabled && button('Close').disabled);
  await React.act(async () => button('Processing…').click());
  await escape(panel());
  assert.deepEqual(calls, []);
});

// Modals written before the shared ones. PLAN-0193 moves them. Remove a line when its file moves; never add one.
const NOT_MOVED_YET = [
  'web/ads/src/app/(workspace)/admin/websites/review/[websiteId]/page.tsx',
  'web/ads/src/components/console/AdminHouseAdsView.tsx',
  'web/ads/src/components/console/AdminModerationQueue.tsx',
  'web/ads/src/components/console/ModerationReviewDialog.tsx',
  'web/ads/src/components/console/PlatformAccessView.tsx',
  'web/ads/src/components/console/admin/AdminApiTestConsole.tsx',
  'web/ads/src/components/ui/dialog.tsx',
  'web/auth/src/app/(workspace)/profile/page.tsx',
  'web/billing/src/components/console/BillingConsole.tsx',
  'web/billing/src/components/console/ComputerApprovals.tsx',
];

// Phone menus are navigation, not modals.
const DRAWERS = ['shared/ui/frame/AppFrame.tsx', 'web/ads/src/components/console/AdsConsoleShell.tsx', ...['ads', 'auth', 'billing'].map(app => `web/${app}/src/components/DashboardSidebar.tsx`)];
const ONE_OFF = /<Dialog(Panel|Content)\b|@radix-ui\/react-dialog|(\.|components)\/ui\/dialog['"]|\brole\s*[=:]\s*\{?\s*['"](alert)?dialog['"]/;

test('new modals use the shared ones', () => {
  assert.match('<div role="dialog">', ONE_OFF);
  assert.match('<DialogPanel className="box">', ONE_OFF);
  assert.match("import * as Dialog from '@radix-ui/react-dialog';", ONE_OFF);
  assert.doesNotMatch('<Modal open title="Give access">', ONE_OFF);

  const sources = folder => readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
  const found = [...readdirSync(join(repo, 'web')).map(app => join(repo, 'web', app, 'src')).filter(existsSync), join(repo, 'shared/ui')].flatMap(sources)
    .filter(path => ONE_OFF.test(readFileSync(path, 'utf8')))
    .map(path => relative(repo, path).replaceAll('\\', '/'))
    .filter(path => !path.startsWith('shared/ui/modal/') && !DRAWERS.includes(path));
  assert.deepEqual(found.filter(path => !NOT_MOVED_YET.includes(path)), [], 'Use shared/ui/modal instead of a new one-off modal');
  // A deleted screen needs no entry, so its removal can merge before or after this list changes.
  assert.deepEqual(NOT_MOVED_YET.filter(path => existsSync(join(repo, path)) && !found.includes(path)), [], 'Moved: remove these from NOT_MOVED_YET');
});
