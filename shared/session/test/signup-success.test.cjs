const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = path.resolve(__dirname, '../../..');
const load = Module.createRequire(path.join(root, 'web/ads/package.json'));
const { JSDOM } = load('jsdom');
const PAGE = 'https://auth.crimfig.com/signup/success';
const KEY = 'crimfig-signup-success';
const SEARCH = '?return_to=https%3A%2F%2Fads.crimfig.com%2Fadvertiser&client_id=app&state=abc&email=person%40example.test&token=secret&lang=fr';

// The real page and helpers in a throwaway browser tab. Nothing is fetched from Google.
async function tab(url, { cookie, storage = {}, blocked = false } = {}, run) {
  const dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', { url, runScripts: 'dangerously' });
  const win = dom.window;
  if (cookie) win.document.cookie = `crimfig-cookie-choice=${cookie}; path=/; domain=crimfig.com; secure`;
  for (const [key, value] of Object.entries(storage)) win.sessionStorage.setItem(key, value);
  const moves = [];
  const fakeWindow = new Proxy(win, { get: (target, key) => {
    if (key === 'location') return { hostname: win.location.hostname, pathname: win.location.pathname, origin: win.location.origin, search: win.location.search, replace: (to) => moves.push(['replace', to]), assign: (to) => moves.push(['assign', to]), reload: () => moves.push(['reload']) };
    const value = target[key];
    return typeof value === 'function' && !value.prototype ? value.bind(target) : value;
  } });
  const sessionStorage = blocked ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } } : win.sessionStorage;
  const values = { window: fakeWindow, document: win.document, localStorage: win.localStorage, sessionStorage, Element: win.Element, HTMLElement: win.HTMLElement, Node: win.Node, navigator: win.navigator, IS_REACT_ACT_ENVIRONMENT: true };
  const before = new Map(Object.keys(values).map((name) => [name, Object.getOwnPropertyDescriptor(global, name)]));
  for (const [name, value] of Object.entries(values)) Object.defineProperty(global, name, { configurable: true, writable: true, value });
  const React = load('react');
  const stubs = {
    '@crimfig/session': require('../dist/index.js'),
    '../../../../shared/ui/localization/LocalizationProvider': { useLanguage: () => ({ locale: 'en' }) },
    './AuthBrandHeader': { AuthBrandHeader: ({ title }) => React.createElement('h1', null, title) },
    './AuthHelpLink': { AuthHelpLink: () => null },
    './ui/alert': { Alert: ({ variant, ...props }) => React.createElement('div', props) },
    './ui/button': { Button: ({ children }) => children },
    './ui/card': { Card: ({ children }) => React.createElement('div', null, children) },
  };
  const cache = {};
  const compile = (file) => {
    if (cache[file]) return cache[file];
    const exports = (cache[file] = {});
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    new Function('exports', 'require', code)(exports, (name) => {
      if (name in stubs) return stubs[name];
      if (!name.startsWith('.')) return load(name);
      const found = path.resolve(path.dirname(file), name);
      return compile(fs.existsSync(`${found}.ts`) ? `${found}.ts` : `${found}.tsx`);
    });
    return exports;
  };
  const source = (file) => compile(path.join(root, file));
  const roots = [];
  try {
    await run({
      win, moves, source,
      show: async (strict = false) => {
        const { SignupSuccess } = source('web/auth/src/components/SignupSuccess.tsx');
        const view = load('react-dom/client').createRoot(win.document.getElementById('root'));
        roots.push(view);
        const page = React.createElement(SignupSuccess);
        await React.act(async () => view.render(strict ? React.createElement(React.StrictMode, null, page) : page));
      },
      tags: () => win.document.querySelectorAll('script[src*="googletagmanager"]').length,
      text: () => win.document.getElementById('root').textContent,
      saved: () => ({ [KEY]: win.sessionStorage.getItem(KEY) }),
    });
  } finally {
    await React.act(async () => roots.forEach((view) => view.unmount()));
    dom.window.close();
    for (const [name, descriptor] of before) if (descriptor) Object.defineProperty(global, name, descriptor); else delete global[name];
  }
}

// What the form leaves behind after the service confirmed a new account.
async function signedUp() {
  let storage;
  await tab(`https://auth.crimfig.com/signup${SEARCH}`, {}, async ({ win, source, saved }) => {
    const opened = [];
    win.document.addEventListener('click', (event) => { opened.push([event.target.href, event.target.rel]); event.preventDefault(); });
    assert.equal(source('web/auth/src/lib/signup-success.ts').openSignupSuccess(SEARCH, 'fr'), true);
    // Clean address, no referrer, and nothing left in the form page.
    assert.deepEqual(opened, [[PAGE, 'noreferrer']]);
    assert.equal(win.document.querySelectorAll('a').length, 0);
    storage = saved();
  });
  assert.doesNotMatch(storage[KEY], /person|secret|email|token/);
  return storage;
}

test('a real sign-up with cookies accepted counts once; refresh, Back and a copied tab do not', async () => {
  let storage = await signedUp();
  await tab(PAGE, { cookie: 'accepted', storage }, async ({ win, show, tags, text, saved, moves }) => {
    await show(true); // Strict mode runs effects twice.
    assert.equal(tags(), 1);
    assert.match(text(), /Compte créé/);
    assert.deepEqual(moves, []);
    // Google's tag can read the page, so the return address must not be in it.
    assert.doesNotMatch(win.document.documentElement.outerHTML, /return_to|client_id|advertiser|person@|person%40/);
    const back = new win.Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    win.dispatchEvent(back);
    assert.deepEqual(moves, [['reload']]);
    storage = saved();
  });
  for (let visit = 0; visit < 2; visit += 1) {
    await tab(PAGE, { cookie: 'accepted', storage }, async ({ show, tags, text, saved }) => {
      await show();
      assert.equal(tags(), 0);
      assert.match(text(), /Compte créé/);
      storage = saved();
    });
  }
});

test('the return address and sign-in values survive, through a full page load', async () => {
  await tab(PAGE, { storage: await signedUp() }, async ({ win, show, moves }) => {
    await show();
    win.document.querySelector('a').click();
    assert.equal(moves[0][0], 'assign');
    const target = new URL(moves[0][1], PAGE);
    assert.equal(target.pathname, '/login');
    assert.deepEqual(Object.fromEntries(target.searchParams), { client_id: 'app', state: 'abc', lang: 'fr', return_to: 'https://ads.crimfig.com/advertiser' });
  });
});

test('no answer, a refusal or a damaged answer loads nothing from Google, and removes what it saved', async () => {
  for (const cookie of [undefined, 'rejected', 'yes']) {
    await tab(PAGE, { cookie, storage: await signedUp() }, async ({ win, show, tags, text }) => {
      win.localStorage.setItem('_gcl_ls', '1');
      await show();
      assert.equal(tags(), 0, String(cookie));
      assert.equal(win.dataLayer, undefined);
      assert.equal(win.localStorage.getItem('_gcl_ls'), null);
      assert.match(text(), /Compte créé/);
    });
  }
});

test('a direct visit, damaged storage or blocked storage goes to sign-in and counts nothing', async () => {
  for (const options of [{}, { storage: { [KEY]: 'not json' } }, { storage: { [KEY]: '{"counted":false,"signInLink":"https://evil.test"}' } }, { blocked: true }]) {
    await tab(PAGE, { cookie: 'accepted', ...options }, async ({ show, tags, text, moves }) => {
      await show();
      assert.equal(tags(), 0);
      assert.equal(text(), '');
      assert.deepEqual(moves, [['replace', '/login']]);
    });
  }
  await tab('https://auth.crimfig.com/signup', { blocked: true }, async ({ source }) => {
    assert.equal(source('web/auth/src/lib/signup-success.ts').openSignupSuccess('', 'en'), false);
  });
});

test('staging shows the page but never loads the tag', async () => {
  await tab('https://staging-auth.crimfig.com/signup/success', { cookie: 'accepted', storage: await signedUp() }, async ({ show, tags, text }) => {
    await show();
    assert.match(text(), /Compte créé/);
    assert.equal(tags(), 0);
  });
});

test('the answer on the live Ads site is shared, follows a change of mind, and expires; staging shares nothing', async () => {
  const at = (host, run) => tab(`https://${host}/`, {}, async ({ win, source }) => run(win, source('shared/ui/cookie-choice.ts')));
  await at('ads.crimfig.com', (win, choice) => {
    assert.equal(choice.readSharedCookieChoice(), null);
    choice.saveCookieChoice('accepted');
    assert.equal(choice.readSharedCookieChoice(), 'accepted');
    choice.saveCookieChoice('rejected');
    assert.equal(choice.readSharedCookieChoice(), 'rejected');
    // An answer from before this release is copied; an expired one removes the copy.
    win.localStorage.setItem('crimfig-cookie-choice', JSON.stringify({ choice: 'accepted', savedAt: Date.now() - 1000 }));
    choice.syncSharedCookieChoice();
    assert.equal(choice.readSharedCookieChoice(), 'accepted');
    win.localStorage.setItem('crimfig-cookie-choice', JSON.stringify({ choice: 'accepted', savedAt: 1 }));
    choice.syncSharedCookieChoice();
    assert.equal(choice.readSharedCookieChoice(), null);
  });
  await at('staging-ads.crimfig.com', (win, choice) => {
    choice.saveCookieChoice('accepted');
    assert.equal(win.document.cookie, '');
  });
});

test('on the sign-in site only the success page loads the tag', () => {
  const users = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(entry.name) && /loadGoogleTag\(|googletagmanager/.test(fs.readFileSync(file, 'utf8'))) users.push(entry.name);
    }
  };
  walk(path.join(root, 'web/auth/src'));
  assert.deepEqual(users, ['SignupSuccess.tsx']);
});
