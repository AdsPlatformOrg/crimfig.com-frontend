const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('./fixtures/load-source.cjs');

const h = React.createElement, tag = name => ({ children, loading, variant, size, ...props }) => h(name, props, children);
const Input = React.forwardRef((props, ref) => h('input', { ...props, ref }));
const json = (body, status = 200) => Response.json(body, { status });
const limited = code => json({ statusCode: 429, code, message: 'SECRET' }, 429);

/** The real page, copy and API module. Only the network, the shared look and the clock are replaced. */
async function open(methods, reply, run, { locale = 'en', keep } = {}) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://auth.example.test/mfa-challenge?return_to=x' }), calls = [];
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  let skipped = 0;
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const mfa = loadSource('../../auth/src/lib/mfa.ts', { consent: { consentSession: () => ({}) } });
  const fetcher = async (url, init) => { const path = new URL(url, 'https://api.example.test').pathname; calls.push({ path, url: String(url), init, body: JSON.parse(init.body) }); return reply(path, calls.at(-1).body); };
  const api = { ...mfa, // The page has its own clock, so waiting is done by moving the resend time closer.
    sendEmailCode: async () => { const saved = await mfa.sendEmailCode(fetcher); return { sentTo: saved.sentTo, get resendAt() { return saved.resendAt - skipped; } }; },
    verifyEmailCode: code => mfa.verifyEmailCode(code, fetcher), verifySignInCode: code => mfa.verifySignInCode(code, fetcher), requestMfaReset: () => mfa.requestMfaReset(fetcher) };
  mfa.saveMfaChallenge('challenge-token', methods); if (keep) for (const [key, value] of Object.entries(keep)) dom.window.sessionStorage.setItem(key, value);
  const Page = loadSource('../../auth/src/app/mfa-challenge/page.tsx', { '@/components/ui/alert': { Alert: tag('div') }, '@/components/ui/button': { Button: tag('button') }, '@/components/ui/card': { Card: tag('div') }, '@/components/ui/input': { Input },
    'next/link': { __esModule: true, default: tag('a') }, LocalizationProvider: { useLanguage: () => ({ locale }) }, LanguagePicker: { LanguagePicker: () => null }, 'components/AuthBrandHeader': { AuthBrandHeader: ({ title, subtitle }) => h('header', null, title, ' ', subtitle) },
    '@/lib/auth-copy': loadSource('../../auth/src/lib/auth-copy.ts'), '@/lib/auth-entry': { authEntryLink: path => path }, '@/lib/login-return': { loginDestination: () => '#done' }, '@/lib/mfa': api }).default;
  const root = createRoot(document.getElementById('root'));
  const settle = () => React.act(async () => { for (let i = 0; i < 20; i++) await new Promise(done => setImmediate(done)); });
  const button = name => [...document.querySelectorAll('button')].find(b => b.textContent === name || b.textContent.startsWith(name + ' ('));
  const page = { dom, calls, api, settle, button, text: () => document.body.textContent, field: () => document.querySelector('#mfa-code'), stored: () => ({ ...dom.window.sessionStorage }),
    async click(name) { const b = button(name); assert.ok(b, `button "${name}" in: ${page.text()}`); assert.equal(b.disabled, false, name); await React.act(async () => b.click()); await settle(); },
    async type(value) { await React.act(async () => { const el = page.field(); el[Object.keys(el).find(k => k.startsWith('__reactProps'))].onChange({ target: { value } }); }); },
    async submit() { await React.act(async () => page.field().closest('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))); await settle(); },
    async later(ms) { skipped += ms; await React.act(async () => { await new Promise(done => setTimeout(done, 1100)); }); } };
  try { await React.act(async () => root.render(h(React.StrictMode, null, h(Page)))); await settle(); await run(page); }
  finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}
const sentOk = () => json({ sentTo: 'j•••@example.test', resendInSeconds: 60 });

test('with no authenticator the code is sent once on opening, then signs in', async () => open(['email'], path => path.endsWith('/verify') ? json({ accessToken: 'token' }) : sentOk(), async page => {
  assert.deepEqual(page.calls.map(c => c.path), ['/api/v1/mfa/email-code']); assert.equal(page.calls[0].init.headers.Authorization, 'Bearer challenge-token'); assert.equal(page.calls[0].url.includes('challenge-token'), false);
  assert.match(page.text(), /We sent a code to j•••@example\.test/); assert.doesNotMatch(page.text(), /authenticator/i); assert.equal(page.button('Ask for a reset'), undefined);
  assert.equal(document.activeElement, page.field()); assert.equal(page.field().getAttribute('inputmode'), 'numeric'); assert.equal(page.field().getAttribute('autocomplete'), 'one-time-code');
  await page.type('12'); await page.submit(); assert.equal(page.calls.length, 1); assert.match(page.text(), /Enter the 6-digit code from the email/);
  await page.type(' 012 345 '); await page.settle(); assert.equal(page.calls.length, 2, 'the last digit sends it once, without the button'); assert.equal(page.button('Checking…').disabled, true, 'it cannot be sent again while the next page opens'); await page.submit(); assert.equal(page.calls.length, 2); assert.equal(page.calls.at(-1).path, '/api/v1/mfa/email-code/verify'); assert.deepEqual(page.calls.at(-1).body, { code: '012345' });
  assert.equal(window.location.hash, '#done'); assert.deepEqual(page.stored(), {});
}));

test('with an authenticator nothing is emailed until asked, and either way can be chosen', async () => open(['app', 'email'], path => path.endsWith('/verify') ? json({ accessToken: 'token' }) : sentOk(), async page => {
  assert.equal(page.calls.length, 0); assert.match(page.text(), /Open your authenticator app/); assert.ok(page.button('Ask for a reset'));
  await page.click('Email me a code instead'); assert.equal(page.calls.length, 1); assert.match(page.text(), /We sent a code/);
  await page.click('Use my authenticator app instead'); assert.match(page.text(), /Open your authenticator app/);
  await page.click('Email me a code instead'); assert.equal(page.calls.length, 1, 'going back does not send another email');
  await page.click('Use my authenticator app instead'); await page.type('ABCD1234'); assert.equal(page.field().value, '', 'a backup code is not turned into a wrong code');
  await page.click('Use a backup code'); await page.type('ABCD12'); await page.submit(); assert.match(page.text(), /all 8 characters/); await page.type('abcd-1234'); assert.equal(page.calls.length, 1, 'a backup code waits for the button'); await page.submit(); assert.equal(page.calls.at(-1).path, '/api/v1/mfa/verify'); assert.deepEqual(page.calls.at(-1).body, { code: 'ABCD1234' }); assert.equal(window.location.hash, '#done');
}));

test('an older sign-in reply or a non-staff account is offered the authenticator only', async () => {
  for (const methods of [undefined, ['app'], 'email']) await open(methods, sentOk, async page => { assert.equal(page.calls.length, 0); assert.equal(page.button('Email me a code instead'), undefined); assert.ok(page.field()); });
});

test('a wrong code can be retried, and a new code can be sent after the wait', async () => open(['email'], path => path.endsWith('/verify') ? json({ code: 'CODE_REJECTED', message: 'SECRET' }, 403) : sentOk(), async page => {
  await page.type('111111'); await page.settle(); assert.equal(page.calls.filter(c => c.path.endsWith('/verify')).length, 1, 'a refused code is not sent again'); assert.match(page.text(), /wrong or has expired/); assert.doesNotMatch(page.text(), /SECRET/); assert.equal(page.field().value, ''); assert.equal(page.field().getAttribute('aria-invalid'), 'true'); assert.equal(document.activeElement, page.field());
  assert.equal(page.button('Send a new code').disabled, true); assert.match(page.button('Send a new code').textContent, /\(\d+s\)/);
  await page.later(60_000); await page.click('Send a new code'); assert.equal(page.calls.filter(c => c.path.endsWith('/email-code')).length, 2); assert.doesNotMatch(page.text(), /wrong or has expired/);
}));

test('refreshing keeps the sent state instead of emailing again', async () => open(['email'], sentOk, async page => { assert.equal(page.calls.length, 0); assert.match(page.text(), /We sent a code to k•••/); assert.ok(page.field()); },
  { keep: { 'crimfig-mfa-email-sent': JSON.stringify({ sentTo: 'k•••@example.test', resendAt: Date.now() + 5000 }) } }));

test('each failure to send is explained, without a field that cannot work', async () => {
  for (const [reply, message] of [[() => limited('EMAIL_CODE_LIMIT'), /too many codes/], [() => limited('EMAIL_CODE_WAIT'), /Wait a minute before/], [() => limited(undefined), /Too many attempts/], [() => json({ code: 'EMAIL_CODE_NOT_SENT', message: 'SECRET' }, 503), /could not send your code/], [() => json({}), /could not be confirmed/], [() => { throw Error('SECRET'); }, /could not be confirmed/]])
    await open(['email'], reply, async page => { assert.match(page.text(), message); assert.doesNotMatch(page.text(), /SECRET/); assert.equal(page.field(), null); assert.equal(page.button('Send me a code').disabled, false); });
  await open(['email'], () => json({}, 401), async page => { assert.match(page.text(), /sign-in expired/i); assert.equal(document.querySelector('form'), null); assert.deepEqual(page.stored(), {}); });
});

test('French and Spanish are complete', () => {
  const copy = loadSource('../../auth/src/lib/auth-copy.ts');
  for (const read of [copy.getMfaChallengeCopy, copy.getMfaProblemCopy]) { const en = read('en'); for (const locale of ['fr', 'es']) { const other = read(locale); assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort()); for (const key of Object.keys(en).filter(k => k.startsWith('email') || k.startsWith('use') || k.startsWith('backup') || k === 'enterBackup')) assert.notEqual(other[key], en[key], `${locale} ${key}`); } }
  for (const locale of ['en', 'fr', 'es']) assert.ok(copy.getMfaChallengeCopy(locale).emailSent.includes('{email}'));
});
