// PLAN-0210: people confirm their email before adding money, and can always get a new link.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const React = require('react');
const dom = require('./fixtures/dom.cjs');

let ui, profile, asked, answer;
const reply = (status, code) => ({ ok: status < 400, status, json: async () => ({ code }) });
const language = { useLanguage: () => ({ locale: 'en' }) };
const session = { getProfile: async () => profile(), request: async (url, init) => { asked.push([url.pathname, init.method]); return answer(); } };
beforeEach(() => { ui = dom.page('https://billing.example.test/dashboard'); asked = []; profile = () => ({ emailVerified: false }); answer = () => reply(200); });
afterEach(() => ui.close());

const notice = props => ui.open('../../../shared/ui/confirm-email/ConfirmEmailNotice.tsx', 'ConfirmEmailNotice', { session, ...props }, { 'localization/LocalizationProvider': language });
const form = React.createElement('button', null, 'Pay');

test('an unconfirmed email replaces the deposit form until the person confirms', async () => {
  await notice({ reason: 'deposit', children: form });
  assert.match(ui.text(), /Confirm your email.*before you can add money\. Nothing has been charged/);
  assert.equal(ui.button('Pay'), undefined);
  profile = () => ({ emailVerified: true });
  await React.act(async () => ui.window.dispatchEvent(new ui.window.Event('focus'))); await ui.settle();
  assert.ok(ui.button('Pay')); assert.doesNotMatch(ui.text(), /Confirm your email/);
});

test('nothing is said when the email is confirmed, or when that is not known', async () => {
  for (const known of [() => ({ emailVerified: true }), () => ({}), () => { throw new Error('down'); }]) {
    profile = known; await notice({ children: form });
    assert.equal(ui.text(), 'Pay'); await ui.reopen();
  }
});

test('sending a new link says what really happened', async () => {
  await notice({});
  for (const [status, code, words] of [[200, undefined, /on its way/], [429, 'CONFIRM_EMAIL_WAIT', /less than a minute ago/], [429, 'CONFIRM_EMAIL_LIMIT', /try again in an hour/], [401, undefined, /Sign in again/], [500, undefined, /could not send/]]) {
    answer = () => reply(status, code); await ui.click(ui.button('Send a new link')); assert.match(ui.text(), words);
  }
  answer = () => { throw new Error('offline'); }; await ui.click(ui.button('Send a new link')); assert.match(ui.text(), /could not send/);
  assert.deepEqual(asked[0], ['/api/v1/auth/resend-verification', 'POST']);
  profile = () => ({ emailVerified: true }); answer = () => reply(400, 'EMAIL_ALREADY_CONFIRMED');
  await ui.click(ui.button('Send a new link')); assert.equal(ui.text(), '');
});

class SessionError extends Error { constructor(kind) { super(kind); this.kind = kind; } }
async function confirmPage(token, calls) {
  // The page reads its server answers through fetch, so replace only the address helper and the signed-in session.
  await ui.open('../../auth/src/app/verify-email/page.tsx', 'default', {}, {
    'next/navigation': { useSearchParams: () => new URLSearchParams(token ? { token } : {}) }, 'next/link': dom.link, '@crimfig/session': { SessionError },
    '@/lib/consent': { consentSession: () => ({ request: async url => { asked.push(url.pathname); return calls.signedIn(); } }) },
    '@/lib/config': { getApiUrl: path => path }, '@/lib/auth-copy': dom.source('../../auth/src/lib/auth-copy.ts'),
    'localization/LocalizationProvider': language, 'localization/LanguagePicker': { LanguagePicker: () => null }, '@/components/AuthBrandHeader': { AuthBrandHeader: ({ title }) => React.createElement('h1', null, title) },
    '@/components/ui/alert': { Alert: 'div' }, '@/components/ui/button': { Button: ({ asChild, loading, variant, ...rest }) => React.createElement(asChild ? 'span' : 'button', rest) }, '@/components/ui/card': { Card: 'div' },
  }, { fetch: async path => { asked.push(path.split('?')[0]); return path.includes('resend') ? calls.link() : calls.verify(); } });
}
test('the link page confirms, and an old link can ask for a new one without signing in', async () => {
  await confirmPage('good', { verify: () => reply(200) });
  assert.match(ui.text(), /Your email is confirmed/); assert.equal(ui.button('Send a new link'), undefined); assert.ok(ui.link('Continue'));
  await ui.reopen(); asked = [];
  await confirmPage('old', { verify: () => reply(400), link: () => reply(200) });
  assert.match(ui.text(), /expired or does not work/);
  await ui.click(ui.button('Send a new link')); assert.match(ui.text(), /on its way/);
  assert.deepEqual(asked, ['/api/v1/auth/verify-email', '/api/v1/auth/resend-verification-link']);
});
test('a broken link falls back to the signed-in account, and a connection problem is not called an expired link', async () => {
  await confirmPage('broken', { verify: () => reply(400), link: () => reply(400), signedIn: () => { throw new SessionError('anonymous'); } });
  await ui.click(ui.button('Send a new link')); assert.match(ui.text(), /Sign in first/);
  await ui.reopen();
  let up = false; await confirmPage('good', { verify: () => { if (!up) throw new Error('offline'); return reply(200); } });
  assert.match(ui.text(), /Check your connection/); assert.equal(ui.button('Send a new link'), undefined);
  up = true; await ui.click(ui.button('Try again')); assert.match(ui.text(), /Your email is confirmed/);
});
