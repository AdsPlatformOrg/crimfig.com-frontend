const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const adsRoot = path.resolve(__dirname, '../../../web/ads');
const adsRequire = Module.createRequire(path.join(adsRoot, 'package.json'));
const { JSDOM } = adsRequire('jsdom');
const React = adsRequire('react');

// GitHub runs Node 20, which has no navigator. React needs one when it loads.
if (typeof navigator === 'undefined') global.navigator = { userAgent: 'node' };

function compile(file, stubs = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => (name in stubs ? stubs[name] : adsRequire(name)), module, module.exports);
  return module.exports;
}

async function entryLinks({ signedIn, locale = 'en' }) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.crimfig.com/' });
  const saved = { window: global.window, document: global.document, localStorage: global.localStorage };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(global, 'localStorage', { value: dom.window.localStorage, configurable: true, writable: true });
  try {
    const hint = compile(path.join(adsRoot, 'src/lib/signed-in-hint.ts'));
    hint.saveSignedInHint(signedIn);
    const { useEntryLinks } = compile(path.join(adsRoot, 'src/components/landing/useEntryLinks.ts'), {
      '../../lib/signed-in-hint': hint,
      '../../../../../shared/ui/origins': compile(path.resolve(__dirname, '../../ui/origins.ts')),
      '../../../../../shared/ui/localization/LocalizationProvider': { useLanguage: () => ({ locale }) },
    });
    let links;
    const root = adsRequire('react-dom/client').createRoot(dom.window.document.getElementById('root'));
    await React.act(async () => root.render(React.createElement(() => { links = useEntryLinks(); return null; })));
    await React.act(async () => root.unmount());
    return links;
  } finally {
    dom.window.close();
    for (const key of ['window', 'document']) if (saved[key] === undefined) delete global[key]; else global[key] = saved[key];
    delete global.localStorage;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
}

test('new people create an account, then land on the side they chose', async () => {
  const links = await entryLinks({ signedIn: false });
  assert.equal(links.signedIn, false);
  assert.equal(links.signIn, '/start');
  assert.equal(links.signUp, 'https://auth.crimfig.com/signup?return_to=https%3A%2F%2Fads.crimfig.com%2Fstart');
  assert.equal(links.advertise, 'https://auth.crimfig.com/signup?return_to=https%3A%2F%2Fads.crimfig.com%2Fdashboard');
  assert.equal(links.earn, 'https://auth.crimfig.com/signup?return_to=https%3A%2F%2Fads.crimfig.com%2Fpublisher');
  assert.match((await entryLinks({ signedIn: false, locale: 'fr' })).earn, /&lang=fr$/);
});

test('signed-in people go straight to their dashboards', async () => {
  const links = await entryLinks({ signedIn: true });
  assert.equal(links.signedIn, true);
  assert.deepEqual([links.advertise, links.earn], ['/dashboard', '/publisher']);
});

test('the public pages never start a session, because the home page can carry the Google tag', () => {
  const folder = path.join(adsRoot, 'src/components/landing');
  for (const name of fs.readdirSync(folder)) {
    assert.doesNotMatch(fs.readFileSync(path.join(folder, name), 'utf8'), /lib\/session|SessionGate|@crimfig\/session/, name);
  }
});

test('public pages do not promise share links, app setup or sites that do not open', () => {
  const files = ['src/components/landing/LandingPage.tsx', 'src/components/landing/LandingFooter.tsx', 'src/components/landing/landing-preview-messages.json',
    'src/app/about/AboutContent.tsx', 'src/app/about/about-messages.json', '../../shared/ui/help/answers.ts', 'src/app/how-to-use/HowToUseGuide.tsx'];
  for (const file of files) {
    assert.doesNotMatch(fs.readFileSync(path.join(adsRoot, file), 'utf8'),
      /tracked link|share link|liens de suivi|enlaces de seguimiento|SDK Setup|website or app|Acquisitions|(?:shop|reels|stream)\.crimfig\.com/i, file);
  }
});

test('page titles have no garbled characters', () => {
  for (const app of ['ads', 'auth', 'billing']) for (const page of ['terms', 'privacy', 'cookies', 'ad-policy', 'refund-policy', 'data-deletion']) {
    assert.doesNotMatch(fs.readFileSync(path.resolve(adsRoot, `../${app}/src/app/${page}/page.tsx`), 'utf8'), /â€/, `${app}/${page}`);
  }
});

test('the dashboard menu waits for the session, unless this browser signed in before', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.crimfig.com/dashboard' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(global, 'localStorage', { value: dom.window.localStorage, configurable: true, writable: true });
  try {
    const hint = compile(path.join(adsRoot, 'src/lib/signed-in-hint.ts'));
    const { ProtectedWorkspace } = compile(path.join(adsRoot, 'src/components/ProtectedWorkspace.tsx'), {
      'next/navigation': { usePathname: () => '/dashboard', useSearchParams: () => new URLSearchParams() },
      './AdminPage': { AdminPage: ({ children }) => children },
      '../../../../shared/ui/admin-access': { AdminAccessProvider: ({ children }) => children },
      '../lib/session': { sessionFetch: async () => { throw new Error('offline'); } },
      './SessionGate': { SessionGate: ({ loadingShell }) => loadingShell },
      './console/AdsConsoleShell': { AdsConsoleShell: ({ children }) => React.createElement('div', {}, React.createElement('nav', {}, 'Menu'), children) },
      './WorkspaceLoading.module.css': { __esModule: true, default: {} },
      '../lib/signed-in-hint': hint,
      '../lib/workspace-navigation': { resolveWorkspaceContext: () => ['advertiser', 'dashboard'] },
    });
    const box = dom.window.document.getElementById('root');
    const root = adsRequire('react-dom/client').createRoot(box);
    await React.act(async () => root.render(React.createElement(ProtectedWorkspace)));
    assert.equal(box.textContent, 'Checking your sign-in…');
    await React.act(async () => hint.saveSignedInHint(true));
    assert.match(box.textContent, /Menu/);
    // The session turned out to be over: the menu goes at once, before the sign-in page opens.
    await React.act(async () => hint.saveSignedInHint(false));
    assert.doesNotMatch(box.textContent, /Menu/);
    await React.act(async () => root.unmount());
  } finally {
    dom.window.close();
    for (const key of ['window', 'document', 'localStorage', 'IS_REACT_ACT_ENVIRONMENT']) delete global[key];
  }
});
