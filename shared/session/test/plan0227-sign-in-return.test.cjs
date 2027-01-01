const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const session = require('../dist/index.js');

const base = path.resolve(__dirname, '../../..');
/** Runs the real source files as the given site, following their own imports. */
function site(app, href = `https://${app}.crimfig.com/`) {
  const cache = {};
  const redirects = [];
  const page = new URL(href);
  const window = { location: { origin: page.origin, hostname: page.hostname, href, replace: (url) => redirects.push(url) } };
  const load = (file, custom = {}) => {
    const full = path.resolve(base, file);
    if (cache[full]) return cache[full];
    const exports = cache[full] = {};
    const code = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
    }).outputText;
    vm.runInNewContext(code, {
      exports, window, URL, URLSearchParams, React: custom.react, process: { env: { NODE_ENV: 'production' } },
      require: (name) => {
        if (name in custom) return custom[name];
        if (name === '@crimfig/session') return session;
        const target = path.resolve(path.dirname(full), name) + '.ts';
        return name.startsWith('.') && fs.existsSync(target) ? load(target, custom) : new Proxy({}, { get: (_t, key) => String(key) });
      },
    });
    return exports;
  };
  return { load, redirects };
}
const returnTo = (value) => site('auth').load('web/auth/src/lib/login-return.ts').safeExplicitLoginReturnUrl(value);

/** Opens an account page while signed out, and gives the sign-in address it moves to. */
function openSignedOut(href) {
  const effects = [];
  const react = {
    createElement: () => null, useCallback: (fn) => fn, useEffect: (fn) => effects.push(fn),
    useRef: (value) => ({ current: value }), useState: (value) => [value, () => {}],
    useSyncExternalStore: () => ({ status: 'anonymous', signOut: null }),
  };
  const client = { getSnapshot: () => ({ status: 'anonymous' }), subscribe: () => () => {}, bootstrap: async () => {} };
  const auth = site('auth', href);
  const gate = auth.load('web/auth/src/components/SessionGate.tsx', { react, '../lib/consent': { consentSession: () => client } });
  gate.SessionGate({ children: null });
  effects.forEach((run) => run());
  assert.equal(auth.redirects.length, 1);
  return new URL(auth.redirects[0]);
}

test('a signed-out account page comes back to the same page after sign-in', () => {
  const page = 'https://auth.crimfig.com/support?ticket=11111111-1111-4111-8111-111111111111';
  const login = openSignedOut(page);
  assert.equal(login.pathname, '/login');
  const { loginDestination } = site('auth').load('web/auth/src/lib/login-return.ts');
  assert.equal(loginDestination(login.searchParams), page);
  for (const area of ['dashboard', 'profile', 'security', 'sessions', 'apps', 'org', 'support', 'admin', 'admin/support?status=open'])
    assert.equal(returnTo(`https://auth.crimfig.com/${area}`), `https://auth.crimfig.com/${area}`);
});

test('a one-time link never leaves its token in the sign-in address', () => {
  const login = openSignedOut('https://auth.crimfig.com/org/accept-invite?token=secret');
  assert.equal(login.search, '');
});

test('sign-in, one-time and public account pages are refused, and so are look-alike sites', () => {
  for (const page of ['', 'login', 'login/', 'signup', 'signup/success', 'mfa-challenge', 'consent?client_id=app', 'forgot-password',
    'reset-password?token=secret', 'verify-email?token=secret', 'delete-account', 'org/accept-invite?token=secret', 'dashboard/../login',
    'dashboard/%2e%2e/login', 'dashboards', 'api/v1/auth/logout', '/evil.example/dashboard'])
    assert.equal(returnTo(`https://auth.crimfig.com/${page}`), null, page);
  for (const other of ['https://auth.crimfig.com.evil.example/dashboard', 'https://evil.example/dashboard', 'https://staging-auth.crimfig.com/dashboard',
    'https://user:secret@auth.crimfig.com/dashboard', 'https://auth.crimfig.com:444/dashboard', 'http://auth.crimfig.com/dashboard',
    'https://auth-crimfig.com/dashboard', 'javascript:alert(1)', '/dashboard', '//evil.example/dashboard'])
    assert.equal(returnTo(other), null, other);
});

test('Ads and Billing keep the page as it was, and ask for the signed-in area only from the home page', () => {
  for (const app of ['ads', 'billing']) {
    const back = (place) => {
      const { loginUrl } = site(app, `https://${app}.crimfig.com${place}`).load(`web/${app}/src/lib/session.ts`);
      return new URL(loginUrl()).searchParams.get('return_to').replace(`https://${app}.crimfig.com`, '');
    };
    assert.equal(back('/admin/security#computers'), '/admin/security#computers');
    assert.equal(back('/publisher/websites/1#ownership-verification'), '/publisher/websites/1#ownership-verification');
    assert.equal(back('/dashboard?tab=cards#access_token=secret'), '/dashboard?tab=cards');
    assert.equal(back('/performance?view=ads'), '/performance?view=ads');
    assert.equal(back('/?tab=cards'), '/?tab=cards&view=console');
  }
});

test('every section kept through sign-in exists on a page', () => {
  const list = /LINKED_SECTIONS = \[(.*?)\]/.exec(fs.readFileSync(path.join(base, 'shared/ui/origins.ts'), 'utf8'))[1].match(/[a-z-]{3,}/g);
  const sources = ['ads', 'billing'].flatMap((app) => fs.readdirSync(path.join(base, 'web', app, 'src'), { recursive: true })
    .filter((file) => String(file).endsWith('.tsx')).map((file) => fs.readFileSync(path.join(base, 'web', app, 'src', String(file)), 'utf8'))).join('\n');
  for (const section of list) assert.match(sources, new RegExp(`["'\`]${section}["'\`]`), section);
});

test('all three sites tell the next page only the site name, and leave API answers alone', async () => {
  const [rule] = await site('ads').load('shared/ui/referrer-policy.ts').referrerPolicyHeaders();
  assert.equal(JSON.stringify(rule.headers), '[{"key":"Referrer-Policy","value":"strict-origin"}]');
  const covers = new RegExp(`^${rule.source}$`);
  for (const page of ['/', '/dashboard', '/admin/support/1']) assert.ok(covers.test(page), page);
  assert.equal(covers.test('/api/v1/delivery/serve'), false);
  for (const app of ['ads', 'billing', 'auth'])
    assert.match(fs.readFileSync(path.join(base, `web/${app}/next.config.ts`), 'utf8'), /headers: referrerPolicyHeaders,/);
});
