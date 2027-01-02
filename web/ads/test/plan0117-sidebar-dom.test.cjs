const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');

test('Ads phone menu, switcher, page tabs and staff link work, and the menu closes after navigation and resize', async () => {
  const dom = new JSDOM('<main id="root"></main>', { url: 'https://staging-ads.crimfig.com/dashboard' });
  const { window } = dom;
  const globals = ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement', 'Element', 'Node', 'NodeFilter', 'MutationObserver', 'CustomEvent', 'Event', 'MouseEvent', 'FocusEvent', 'HTMLIFrameElement', 'localStorage', 'sessionStorage', 'getComputedStyle', 'IS_REACT_ACT_ENVIRONMENT'];
  const previous = new Map(globals.map(key => [key, Object.getOwnPropertyDescriptor(global, key)]));
  for (const key of globals) {
    const value = key === 'window' ? window : key === 'IS_REACT_ACT_ENVIRONMENT' ? true :
      key === 'getComputedStyle' ? window.getComputedStyle.bind(window) : window[key];
    Object.defineProperty(global, key, { value, configurable: true, writable: true });
  }

  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const load = Module._load;
  const previousTs = require.extensions['.ts'];
  const previousTsx = require.extensions['.tsx'];
  const compile = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename);
  require.extensions['.ts'] = require.extensions['.tsx'] = compile;

  let pathname = '/dashboard';
  let isStaff = false;
  let search = '';
  window.Element.prototype.getClientRects = () => [{}];
  const viewport = new window.EventTarget();
  viewport.matches = false;
  window.matchMedia = () => viewport;
  Module._load = function (name, parent, isMain) {
    if (name.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => key === '__esModule' ? false : key });
    if (name === 'next/navigation') return { usePathname: () => pathname, useSearchParams: () => new URLSearchParams(search) };
    if (name === 'next/link') return React.forwardRef(({ children, ...props }, ref) => React.createElement('a', { ...props, ref }, children));
    if (name === '../ThemeSwitcher') return { ThemeSwitcher: () => null };
    if (name.endsWith('/LanguagePicker')) return { LanguagePicker: () => null };
    if (name.endsWith('/account-menu')) return { AccountMenu: () => null };
    if (name.endsWith('/ConfirmEmailNotice')) return { ConfirmEmailNotice: () => null };
    if (name === '../CrimFigLogo') return { CrimFigLogo: () => null };
    if (name.endsWith('/admin-access')) return { useAdminAccess: () => ({ access: { open: isStaff ? ['admin_overview', 'moderation', 'admin_support', 'admin_websites', 'admin_slots', 'admin_adstation'] : [] } }) };
    if (name === '../../lib/start-place') return { placeOf: () => null };
    if (name === '../../lib/session') return { dashboardSession: () => ({ getProfile: async () => { throw new Error('offline'); } }), sessionFetch: async () => ({ ok: true, json: async () => ({ data: { count: 3 } }) }) };
    if (name === '@/lib/utils') return load.call(this, path.resolve(__dirname, '../src/lib/utils.ts'), parent, isMain);
    return load.call(this, name, parent, isMain);
  };

  const root = createRoot(window.document.getElementById('root'));
  const dialog = () => window.document.querySelector('[role="dialog"]');
  const click = element => React.act(async () => {
    assert.ok(element);
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  const settle = () => React.act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });

  try {
    const { AdsConsoleShell } = require('../src/components/console/AdsConsoleShell.tsx');
    const render = (props = {}) => React.act(async () => root.render(React.createElement(AdsConsoleShell, {
      role: 'advertiser', activeNavId: 'dashboard', pendingSession: true, ...props,
    })));
    const $ = selector => window.document.querySelector(selector);
    const hrefs = selector => [...window.document.querySelectorAll(`${selector} a`)].map(link => link.getAttribute('href'));
    const bar = 'nav[aria-label="Main pages"]';
    const menuButton = () => $(`${bar} button`);

    await render();
    assert.deepEqual(hrefs(bar), ['/dashboard', '/campaigns', '/reports', '/billing']);
    assert.equal($(`${bar} a[aria-current="page"]`).getAttribute('href'), '/dashboard');
    menuButton().focus();
    await click(menuButton());
    assert.ok(dialog().querySelector('a[href="/publisher"]'));
    assert.equal(dialog().querySelector('a[href="/admin/overview"]'), null, 'no Admin before the server confirms it');
    await React.act(async () => window.document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await settle();
    assert.equal(dialog(), null);
    assert.equal(window.document.activeElement, menuButton());
    assert.equal(window.document.body.style.overflow, '');

    await click(menuButton());
    pathname = '/campaigns';
    await render({ activeNavId: 'campaigns' });
    assert.equal(dialog(), null, 'closes when the page changes');

    await click(menuButton());
    await React.act(async () => { viewport.matches = true; viewport.dispatchEvent(new window.Event('change')); });
    assert.equal(dialog(), null, 'closes when the screen becomes wide');
    viewport.matches = false;

    // A step form hides the bar, so the sheet must hold every page.
    pathname = '/campaigns/new';
    await render({ activeNavId: 'campaigns' });
    assert.equal($(bar), null);
    await click($('header button[aria-label^="Change app"]'));
    for (const href of ['/dashboard', '/campaigns', '/reports', '/billing', '/support']) assert.ok(dialog().querySelector(`a[href="${href}"]`), href);
    await click(dialog().querySelector('[aria-label="Close menu"]'));

    isStaff = true;
    pathname = '/campaigns';
    await render({ activeNavId: 'campaigns', pendingSession: false });
    await settle();
    await click(menuButton());
    assert.match(dialog().querySelector('a[href="/admin/overview"]').textContent, /^Admin/);
    await click(dialog().querySelector('[aria-label="Close menu"]'));

    // Admin: tabs keep the chosen dates, and the switcher goes back to Campaigns.
    pathname = '/admin/websites';
    search = 'range=30d&websiteId=secret';
    await render({ role: 'admin', activeNavId: 'admin_websites', pendingSession: false });
    await settle();
    const tabs = 'nav[aria-label="Websites and slots pages"]';
    assert.deepEqual(hrefs(tabs), ['/admin/websites?range=30d', '/admin/ad-slots?range=30d', '/admin/adstation']);
    assert.equal($(`${tabs} [aria-current="page"]`).textContent, 'Websites');
    assert.deepEqual(hrefs(bar), ['/admin/overview', '/admin/moderation', '/admin/support', '/admin/websites']);
    assert.match($(`${bar} a[href="/admin/support"]`).textContent, /3 unread messages/);
    assert.ok(hrefs('nav[aria-label="Change app"]').includes('/campaigns'));
  } finally {
    await React.act(async () => root.unmount());
    Module._load = load;
    require.extensions['.ts'] = previousTs;
    require.extensions['.tsx'] = previousTsx;
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(global, key, descriptor);
      else delete global[key];
    }
  }
});
