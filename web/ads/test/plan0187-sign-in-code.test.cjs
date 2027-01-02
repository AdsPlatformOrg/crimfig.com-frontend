const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('./fixtures/load-source.cjs');

const h = React.createElement, tag = name => ({ children, loading, variant, size, ...props }) => h(name, props, children);
const ui = { '@/components/ui/alert': { Alert: tag('div') }, '@/components/ui/button': { Button: tag('button') }, '@/components/ui/card': { Card: tag('div') }, '@/components/ui/input': { Input: tag('input') } };
const language = { useLanguage: () => ({ locale: 'en' }) };

async function browser(run) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://auth.example.test/mfa-challenge?return_to=x' });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.getElementById('root'));
  const page = {
    dom, text: () => document.body.textContent,
    settle: () => React.act(async () => { for (let i = 0; i < 10; i++) await new Promise(done => setImmediate(done)); }),
    async render(element) { await React.act(async () => root.render(element)); await page.settle(); },
    async click(name) { const b = [...document.querySelectorAll('button')].find(x => x.textContent === name); assert.ok(b, `button "${name}" in: ${page.text()}`); assert.equal(b.disabled, false, name); await React.act(async () => b.click()); await page.settle(); },
    async type(selector, value) { const el = document.querySelector(selector); await React.act(async () => el[Object.keys(el).find(k => k.startsWith('__reactProps'))].onChange({ target: { value } })); },
    async submit(selector) { await React.act(async () => document.querySelector(selector).closest('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))); await page.settle(); },
  };
  try { await run(page); } finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}
const mfa = (session = {}) => loadSource('../../auth/src/lib/mfa.ts', { consent: { consentSession: () => session } });

test('the sign-in token is sent only in a header, and is removed after success', async () => browser(async () => {
  const api = mfa(), calls = []; let reply = () => Response.json({ accessToken: 'token' });
  const fetcher = async (url, init) => { calls.push({ url, init }); return reply(); };
  await assert.rejects(api.verifySignInCode('123456', fetcher), e => e.problem === 'expired'); assert.equal(calls.length, 0);
  assert.throws(() => api.saveMfaChallenge('')); assert.throws(() => api.saveMfaChallenge('x'.repeat(4097)));
  api.saveMfaChallenge('challenge');
  for (const bad of ['', '12345', '1234567', 'GHIJKLMN']) await assert.rejects(api.verifySignInCode(bad, fetcher)); assert.equal(calls.length, 0);
  for (const [status, problem] of [[401, 'expired'], [403, 'code'], [429, 'limited'], [500, 'unavailable']]) { reply = () => Response.json({ message: 'SECRET' }, { status }); await assert.rejects(api.verifySignInCode('012345', fetcher), e => e.problem === problem && !e.message.includes('SECRET')); }
  reply = () => Response.json({}); await assert.rejects(api.verifySignInCode('012345', fetcher)); assert.equal(api.readMfaChallenge(), 'challenge');
  reply = () => Response.json({ accessToken: 'token' }); await api.verifySignInCode('012345', fetcher);
  const last = calls.at(-1); assert.equal(last.url.includes('challenge'), false); assert.equal(last.init.headers.Authorization, 'Bearer challenge'); assert.deepEqual(JSON.parse(last.init.body), { code: '012345' });
  assert.equal(api.readMfaChallenge(), null); assert.equal(api.normaliseSignInCode(' 012 345 '), '012345'); assert.equal(api.normaliseSignInCode('ab12-cd34'), 'AB12CD34');
}));

test('the code page handles a wrong code, an expired sign-in, and a reset request', async () => {
  const Mfa = class extends Error { constructor(problem) { super(problem); this.problem = problem; } };
  const mount = (page, api) => page.render(h(loadSource('../../auth/src/app/mfa-challenge/page.tsx', { ...ui, 'next/link': { __esModule: true, default: tag('a') }, LocalizationProvider: language, LanguagePicker: { LanguagePicker: () => null }, 'components/AuthBrandHeader': { AuthBrandHeader: ({ title }) => h('h1', null, title) },
    '@/lib/auth-copy': loadSource('../../auth/src/lib/auth-copy.ts'),
    '@/lib/auth-entry': { authEntryLink: path => path }, '@/lib/login-return': { loginDestination: () => '#done' }, '@/lib/mfa': { MfaError: Mfa, clearMfaChallenge() { api.cleared = true; }, normaliseSignInCode: v => v, validSignInCode: v => v.length === 6, readSignInMethods: () => ({ app: true, email: false }), readSentEmailCode: () => null, readMfaChallenge: () => api.token, verifySignInCode: async c => api.verify(c), requestMfaReset: async () => { api.resets = (api.resets ?? 0) + 1; } } }).default));
  await browser(async page => { await mount(page, { token: null }); assert.match(page.text(), /sign-in expired/i); assert.equal(document.querySelector('form'), null); });
  await browser(async page => {
    const seen = [], api = { token: 't', verify: code => { seen.push(code); throw new Mfa(code === '000000' ? 'expired' : 'code'); } }; await mount(page, api);
    const input = document.querySelector('#mfa-code'); assert.equal(input.getAttribute('autocomplete'), 'one-time-code'); assert.ok(document.querySelector('label[for="mfa-code"]'));
    await page.type('#mfa-code', '12'); await page.submit('#mfa-code'); assert.deepEqual(seen, []);
    await page.type('#mfa-code', '012345'); await page.settle(); assert.deepEqual(seen, ['012345'], 'sent once, after the last digit'); assert.match(page.text(), /not accepted/); assert.equal(input.value, '');
    await page.type('#mfa-code', '000000'); await page.settle(); assert.match(page.text(), /sign-in expired/i); assert.equal(api.cleared, true);
  });
  await browser(async page => { const api = { token: 't' }; await mount(page, api); await page.click('Ask for a reset'); assert.equal(api.resets, 1); assert.match(page.text(), /request was sent/); assert.equal(document.querySelector('form'), null); });
  await browser(async page => { await mount(page, { token: 't', verify: async () => {} }); await page.type('#mfa-code', '123456'); await page.settle(); assert.equal(window.location.hash, '#done'); });
});

test('setup needs the password, a working code and saved backup codes', async () => {
  const codes = Array.from({ length: 8 }, (_, i) => 'ABCDEF0' + i), calls = []; let status = { mfaEnabled: false, backupCodesRemaining: 0, enrollmentAvailable: false, approvalsFrom: null };
  const session = { bootstrap: async () => {}, request: async (url, init) => {
    const path = new URL(url).pathname; calls.push({ path, body: init?.body && JSON.parse(init.body) });
    if (path.endsWith('/status')) return Response.json(status);
    if (path.endsWith('/enroll')) return calls.at(-1).body.password === 'right' ? Response.json({ secret: 'ABCDEFGHIJKLMNOP', qrCodeDataUrl: 'data:image/png;base64,AA==' }) : Response.json({ code: 'PASSWORD_REJECTED' }, { status: 403 });
    if (path.endsWith('/confirm')) { if (calls.at(-1).body.code !== '012345') return Response.json({ code: 'CODE_REJECTED' }, { status: 403 }); status = { ...status, mfaEnabled: true, backupCodesRemaining: 8 }; return Response.json({ backupCodes: codes }); }
    status = { ...status, mfaEnabled: false }; return Response.json({ success: true });
  } };
  const mount = page => page.render(h(loadSource('../../auth/src/components/MfaSettings.tsx', { consent: { consentSession: () => session }, LocalizationProvider: language, 'ui/alert': { Alert: tag('div') }, 'ui/button': { Button: tag('button') }, 'ui/input': { Input: tag('input') } }).MfaSettings));
  await browser(async page => { await mount(page); assert.match(page.text(), /Only CRIMFIG administrators use one/); assert.equal(document.querySelector('button'), null); });
  status.enrollmentAvailable = true;
  await browser(async page => {
    await mount(page); await page.click('Set up');
    await page.type('#mfa-password', 'wrong'); await page.submit('#mfa-password'); assert.match(page.text(), /password was not accepted/); assert.equal(document.querySelector('img'), null);
    await page.type('#mfa-password', 'right'); await page.submit('#mfa-password'); assert.ok(document.querySelector('img')); assert.match(page.text(), /ABCDEFGHIJKLMNOP/); assert.equal(document.querySelector('#mfa-password'), null);
    await page.type('#mfa-setup-code', '999999'); await page.settle(); assert.match(page.text(), /code was not accepted/); assert.doesNotMatch(page.text(), /sign-in is on/);
    await page.type('#mfa-setup-code', '012345'); await page.settle(); assert.equal(calls.filter(c => c.path.endsWith('/confirm')).length, 2, 'each code is sent once'); for (const code of codes) assert.ok(page.text().includes(code)); assert.doesNotMatch(page.text(), /ABCDEFGHIJKLMNOP/);
    assert.equal([...document.querySelectorAll('button')].find(b => b.textContent === 'Done').disabled, true);
    await React.act(async () => document.querySelector('input[type=checkbox]').click()); await page.click('Done'); assert.match(page.text(), /sign-in is on/); assert.match(page.text(), /codes left: 8/); assert.equal(page.text().includes(codes[0]), false);
    await page.click('Turn off'); await page.type('#mfa-setup-code', '012345'); await page.settle(); assert.equal(calls.some(c => c.path.endsWith('/disable')), false, 'the password is needed first');
    await page.click('Use a backup code'); assert.equal(document.querySelector('#mfa-setup-code').value, ''); await page.click('Use my authenticator app instead');
    await page.type('#mfa-password', 'right'); await page.type('#mfa-setup-code', '012345'); await page.settle();
    assert.deepEqual(calls.filter(c => c.path.endsWith('/disable')).map(c => c.body), [{ password: 'right', code: '012345' }]); assert.match(page.text(), /sign-in is off/);
  });
});

test('an administrator cannot decide their own reset, and needs a check and a code to reset, but no reason to reject', async () => {
  const calls = [], row = (id, user_id) => ({ id, user_id, email: id + '@example.test', requested_at: '2026-01-01T00:00:00Z', expires_at: '2026-01-02T00:00:00Z' });
  const sessionFetch = async (url, init) => { calls.push({ url, init }); return Response.json({ status: 'success', data: init?.method === 'POST' ? {} : [row('own', 'me'), row('other', 'them')] }); };
  await browser(async page => {
    await page.render(h(loadSource('components/console/MfaResetRequests.tsx', { 'lib/session': { sessionFetch }, LocalizationProvider: language, '../ui': { Button: tag('button'), Card: tag('div'), CardContent: tag('div'), Input: tag('input') }, 'components/ui/action-feedback': { ActionFeedback: ({ title }) => h('p', null, title) } }).MfaResetRequests, { actorId: 'me' }));
    const approve = [...document.querySelectorAll('button')].filter(b => b.textContent === 'Reset two-step sign-in'); assert.equal(approve.length, 1); assert.equal(approve[0].disabled, true); assert.match(page.text(), /different Platform Admin must decide/);
    await page.type('input[inputmode=numeric]', '123456'); assert.equal(approve[0].disabled, true); await page.type('input[maxlength="500"]', 'Video call'); await page.type('input[inputmode=numeric]', '12345'); await page.type('input[inputmode=numeric]', '123456'); assert.equal(calls.some(c => c.init?.method === 'POST'), false, 'approving waits for the button'); await page.click('Reset two-step sign-in');
    const sent = calls.find(c => c.init?.method === 'POST'); assert.match(sent.url, /mfa-resets\/other\/decision$/); assert.deepEqual(JSON.parse(sent.init.body), { decision: 'approve', code: '123456', reason: 'Video call' });
    calls.length = 0; await page.type('input[maxlength="500"]', ''); await page.type('input[inputmode=numeric]', '654321'); assert.equal([...document.querySelectorAll('button')].find(b => b.textContent === 'Reset two-step sign-in').disabled, true);
    await page.click('Reject'); assert.deepEqual(JSON.parse(calls.find(c => c.init?.method === 'POST').init.body), { decision: 'reject', code: '654321', reason: 'No reason given' });
  });
});
