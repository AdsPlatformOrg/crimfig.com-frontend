const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const React = require('react');
const { createRoot } = require('react-dom/client');
const ts = require('typescript');

const web = path.resolve(__dirname, '../..');
function compile(file, dependencies, window) {
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  vm.runInNewContext(outputText, {
    exports, window, URL,
    require: (name) => {
      if (name in dependencies) return dependencies[name];
      throw new Error(`Unexpected import ${name}`);
    },
  });
  return exports;
}
const react = { react: React, 'react/jsx-runtime': require('react/jsx-runtime') };

async function open(app, first, check) {
  const page = `https://${app}.crimfig.com/admin?tab=1`;
  const login = `https://auth.crimfig.com/login?return_to=${encodeURIComponent(page)}`;
  const dom = new JSDOM('<div id="root"></div>', { url: page });
  const listeners = new Set();
  const redirects = [];
  let snapshot = first;
  let retries = 0;
  const client = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    bootstrap: async () => { retries += 1; },
  };
  const { SessionGate } = compile(path.join(web, app, 'src/components/SessionGate.tsx'), {
    ...react,
    '@crimfig/session': {},
    '../lib/session': { dashboardSession: () => client, loginUrl: () => login },
    '../lib/consent': { consentSession: () => client },
    '../lib/login-return': { safeExplicitLoginReturnUrl: (value) => value },
    '../../../../shared/ui/origins': { returnAddress: (href) => href },
    './ui/button': { Button: ({ asChild, ...props }) => (asChild ? props.children : React.createElement('button', props)) },
    './CrimFigLogo': { CrimFigLogo: () => React.createElement('img', { alt: 'CrimFig' }) },
    '../../../../shared/ui/session-notice': compile(path.resolve(web, '../shared/ui/session-notice.tsx'), react),
  }, {
    location: { origin: new URL(page).origin, href: page, replace: (url) => redirects.push(url) },
    setTimeout: () => 0, clearTimeout: () => {},
  });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const container = document.getElementById('root');
  const root = createRoot(container);
  try {
    await React.act(async () => root.render(React.createElement(SessionGate, {}, React.createElement('input', { 'aria-label': 'Amount' }))));
    await check({
      container, login, page, redirects,
      retries: () => retries,
      publish: (next) => React.act(async () => { snapshot = next; for (const listener of [...listeners]) listener(); }),
    });
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const key of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) delete global[key];
  }
}
const at = (status, signOut = null) => ({ status, signOut, expiresAt: null, identityVersion: 0 });

for (const app of ['billing', 'auth']) {
  test(`${app}: a signed-out person goes straight to sign-in, once, and comes back to the same page`, async () => {
    await open(app, at('loading'), async ({ container, page, publish, redirects }) => {
      assert.deepEqual(redirects, []);
      await publish(at('anonymous'));
      await publish({ ...at('anonymous') });
      assert.equal(redirects.length, 1);
      const target = new URL(redirects[0]);
      assert.equal(target.pathname, '/login');
      assert.equal(target.searchParams.get('return_to'), page);
      assert.equal(container.querySelector('h1'), null);
      assert.equal(container.querySelector('input'), null);
    });
  });

  test(`${app}: a lost connection keeps what was typed, hidden, and never sends the person away`, async () => {
    await open(app, at('authenticated'), async ({ container, publish, redirects, retries }) => {
      const field = container.querySelector('input');
      field.value = '25';
      await publish(at('loading'));
      assert.equal(container.querySelector('input'), field);
      await publish(at('temporary-error'));
      assert.equal(container.querySelector('input'), field);
      assert.ok(field.closest('[hidden]'));
      assert.equal(container.querySelector('h1').textContent, 'We could not connect');
      assert.match(container.textContent, /Anything you typed is still here/);
      assert.ok(container.querySelector('section img'));
      const before = retries();
      await React.act(async () => container.querySelector('button').click());
      assert.equal(retries(), before + 1);
      await publish(at('authenticated'));
      assert.equal(container.querySelector('input'), field);
      assert.equal(field.value, '25');
      assert.equal(field.closest('[hidden]'), null);
      assert.deepEqual(redirects, []);
    });
  });
}

test('auth: a page that could not connect on opening does not claim anything was typed', async () => {
  await open('auth', at('temporary-error'), async ({ container }) => {
    assert.equal(container.querySelector('h1').textContent, 'We could not connect');
    assert.doesNotMatch(container.textContent, /typed/);
  });
});

for (const app of ['ads', 'billing', 'auth']) {
  test(`${app}: a sign-out that was not confirmed says so and offers sign-in without a return address`, async () => {
    await open(app, at('anonymous', 'failed'), async ({ container, redirects }) => {
      assert.equal(container.querySelector('h1').textContent, 'We could not confirm you signed out');
      const link = container.querySelector('section a');
      assert.equal(new URL(link.getAttribute('href'), 'https://auth.crimfig.com').href, 'https://auth.crimfig.com/login');
      assert.ok(container.querySelector('section img'));
      assert.deepEqual(redirects, []);
    });
  });
}

test('the sign-in page cannot send people back by itself, so it cannot loop with the pages above', () => {
  const read = (file) => fs.readFileSync(path.join(web, 'auth/src', file), 'utf8');
  assert.doesNotMatch(read('app/login/page.tsx') + read('app/layout.tsx'), /SessionGate|ProtectedWorkspace/);
  const form = read('components/AuthEntryForm.tsx');
  assert.doesNotMatch(form, /SessionGate|\.bootstrap\(|location\.replace/);
  for (const [effect] of form.matchAll(/useEffect\([\s\S]*?\},\[[^\]]*\]\)/g)) assert.doesNotMatch(effect, /location\.assign/);
});
