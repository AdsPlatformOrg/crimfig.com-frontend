const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const adsRoot = path.resolve(__dirname, '../../../web/ads');
const sharedUi = path.resolve(__dirname, '../../ui');
const { JSDOM } = Module.createRequire(path.join(adsRoot, 'package.json'))('jsdom');

function open(url) {
  // Scripts run, but nothing is fetched from Google.
  const dom = new JSDOM('<!doctype html><html><head><title>x</title></head><body><a id="out" href="/dashboard"><b>Go</b></a><a id="hash" href="/#partners">Down</a><a id="tab" href="/docs" target="_blank">Docs</a></body></html>', { url, runScripts: 'dangerously' });
  const code = ts.transpileModule(fs.readFileSync(path.join(sharedUi, 'google-tag.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const tag = dom.window.eval(`(function(){const exports={};${code};return exports;})()`);
  const googleScripts = () => [...dom.window.document.querySelectorAll('script[src*="googletagmanager"]')];
  return { dom, tag, googleScripts };
}

test('the Google tag stays off staging, local and lookalike addresses', () => {
  for (const url of ['https://staging-ads.crimfig.com/', 'http://localhost:3005/', 'https://ads.crimfig.com/dashboard', 'https://auth.crimfig.com/', 'https://auth.crimfig.com/signup', 'https://auth.crimfig.com/login', 'https://staging-auth.crimfig.com/signup/success', 'https://ads.crimfig.com.example.test/']) {
    const { dom, tag, googleScripts } = open(url);
    tag.loadGoogleTag();
    assert.equal(googleScripts().length, 0, url);
    assert.equal(dom.window.dataLayer, undefined, url);
    assert.equal(tag.googleTagLoaded(), false, url);
    dom.window.close();
  }
});

test('the live landing page gets one Google tag, first in the head, however often it is asked for', () => {
  const { dom, tag, googleScripts } = open('https://ads.crimfig.com/');
  tag.loadGoogleTag();
  tag.loadGoogleTag();
  assert.deepEqual(googleScripts().map((s) => s.src), ['https://www.googletagmanager.com/gtm.js?id=GTM-NHZKGPKB']);
  assert.equal(dom.window.document.head.firstElementChild, googleScripts()[0]);
  assert.equal(googleScripts()[0].async, true);
  const sent = [...dom.window.dataLayer].map((entry) => [...entry]);
  assert.deepEqual(sent.map((entry) => entry[0]), ['consent', 'js']);
  assert.equal(sent[0][2].ad_storage, 'granted');
  assert.equal(sent[0][2].analytics_storage, 'denied');
  dom.window.close();
});

test('only plain links to another page are turned into full page loads, and only once the tag is present', () => {
  const { dom, tag } = open('https://ads.crimfig.com/');
  const { document, MouseEvent } = dom.window;
  const click = (selector, init = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
    let taken;
    const last = (e) => { taken = e.defaultPrevented; e.preventDefault(); };
    document.addEventListener('click', last, { once: true });
    document.querySelector(selector).dispatchEvent(event);
    return taken;
  };
  const stop = tag.dropGoogleTagOnLeave();
  assert.equal(click('#out b'), false);
  tag.loadGoogleTag();
  assert.equal(click('#hash'), false);
  assert.equal(click('#tab'), false);
  assert.equal(click('#out', { ctrlKey: true }), false);
  assert.equal(click('#out b'), true);
  stop();
  assert.equal(click('#out b'), false);
  dom.window.close();
});

// The real popup and its real helpers, rendered in a throwaway page.
async function popup(url, saved) {
  const load = Module.createRequire(path.join(adsRoot, 'package.json'));
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', { url, runScripts: 'dangerously' });
  const win = dom.window;
  if (saved) win.localStorage.setItem('crimfig-cookie-choice', typeof saved === 'string' ? saved : JSON.stringify(saved));
  const names = ['window', 'document', 'localStorage', 'Element', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'navigator', 'IS_REACT_ACT_ENVIRONMENT'];
  const before = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(global, name)]));
  for (const name of names) Object.defineProperty(global, name, { configurable: true, writable: true, value: name === 'window' ? win : win[name] });
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const React = load('react');
  const { createRoot } = load('react-dom/client');
  const compile = (file, deps) => {
    const code = ts.transpileModule(fs.readFileSync(path.join(adsRoot, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    const exports = {};
    new Function('exports', 'require', code)(exports, (name) => deps[name] ?? load(name));
    return exports;
  };
  const { CookieConsent } = compile('src/components/landing/CookieConsent.tsx', {
    '../../../../../shared/ui/cookie-choice': compile('../../shared/ui/cookie-choice.ts', {}),
    '../../../../../shared/ui/google-tag': compile('../../shared/ui/google-tag.ts', {}),
    '../ui/button': { Button: ({ variant, ...props }) => React.createElement('button', props) },
    './usePreviewCopy': { usePreviewCopy: () => (text) => text },
  });
  const root = createRoot(win.document.getElementById('root'));
  await React.act(async () => root.render(React.createElement(CookieConsent)));
  return {
    win,
    shown: () => win.document.querySelector('.cf-cookie-popup') !== null,
    tags: () => win.document.querySelectorAll('script[src*="googletagmanager"]').length,
    choice: () => JSON.parse(win.localStorage.getItem('crimfig-cookie-choice') ?? 'null')?.choice ?? null,
    press: (label) => React.act(async () => [...win.document.querySelectorAll('button')].find((b) => b.textContent === label).click()),
    goTo: (hash) => React.act(async () => { win.location.hash = hash; await new Promise((done) => setTimeout(done, 20)); }),
    close: async () => {
      await React.act(async () => root.unmount());
      dom.window.close();
      for (const [name, descriptor] of before) if (descriptor) Object.defineProperty(global, name, descriptor); else delete global[name];
    },
  };
}
const LIVE = 'https://ads.crimfig.com/';
const DAY = 24 * 60 * 60 * 1000;

test('nothing loads from Google before an answer, after Reject, or when a saved answer is damaged or old', async () => {
  for (const saved of [undefined, 'not json', { choice: 'yes', savedAt: Date.now() }, { choice: 'accepted' }, { choice: 'accepted', savedAt: Date.now() - 200 * DAY }, { choice: 'accepted', savedAt: Date.now() + DAY }]) {
    const page = await popup(LIVE, saved);
    try {
      assert.equal(page.shown(), true, JSON.stringify(saved));
      assert.equal(page.tags(), 0, JSON.stringify(saved));
    } finally { await page.close(); }
  }
  const page = await popup(LIVE);
  try {
    page.win.document.cookie = '_gcl_au=1; path=/; domain=crimfig.com';
    page.win.document.cookie = 'keep=1; path=/';
    page.win.localStorage.setItem('_gcl_ls', '1');
    await page.press('Reject');
    assert.equal(page.win.localStorage.getItem('_gcl_ls'), null);
    assert.equal(page.shown(), false);
    assert.equal(page.tags(), 0);
    assert.equal(page.choice(), 'rejected');
    assert.equal(page.win.document.cookie, 'keep=1; crimfig-cookie-choice=rejected');
  } finally { await page.close(); }
});

test('a saved Reject keeps the popup closed and the tag off, and an old console link shows nothing', async () => {
  for (const [url, saved] of [[LIVE, { choice: 'rejected', savedAt: Date.now() }], [`${LIVE}?view=console`, undefined]]) {
    const page = await popup(url, saved);
    try {
      assert.equal(page.shown(), false, url);
      assert.equal(page.tags(), 0, url);
    } finally { await page.close(); }
  }
});

test('Accept loads the tag once, is remembered, and Cookie settings reopens the popup each time', async () => {
  const first = await popup(LIVE);
  try {
    await first.press('Accept');
    assert.equal(first.shown(), false);
    assert.equal(first.tags(), 1);
    for (let i = 0; i < 2; i += 1) {
      await first.goTo('cookie-settings');
      assert.equal(first.shown(), true);
      assert.equal(first.win.document.activeElement.textContent, 'Can we use advertising cookies?');
      await first.press('Accept');
      assert.equal(first.win.location.hash, '');
      assert.equal(first.tags(), 1);
    }
  } finally { await first.close(); }
  const next = await popup(LIVE, { choice: 'accepted', savedAt: Date.now() - DAY });
  try {
    assert.equal(next.shown(), false);
    assert.equal(next.tags(), 1);
  } finally { await next.close(); }
});

test('only the landing page popup loads the tag', () => {
  const users = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(entry.name) && /loadGoogleTag\(|googletagmanager/.test(fs.readFileSync(file, 'utf8'))) users.push(path.relative(adsRoot, file).replaceAll('\\', '/'));
    }
  };
  walk(path.join(adsRoot, 'src'));
  assert.deepEqual(users.sort(), ['src/components/landing/CookieConsent.tsx']);
});
