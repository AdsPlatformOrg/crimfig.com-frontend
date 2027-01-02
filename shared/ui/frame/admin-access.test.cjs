// What staff can open (PLAN-0224): one answer from the server for menus and pages, and one message when a page is refused.
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const ts = require('typescript');

for (const extension of ['.ts', '.tsx']) require.extensions[extension] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);
const { window } = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/admin' });
for (const key of ['window', 'document', 'navigator']) Object.defineProperty(globalThis, key, { value: key === 'window' ? window : window[key], configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { createRoot } = require('react-dom/client');
const { AdminAccessProvider, AdminGate, missingAccess, useAdminAccess } = require('../admin-access.tsx');
const { staffPages } = require('./pages.ts');

const answer = (over = {}) => ({ staff: true, open: ['admin_reports'], needs: { approve_withdrawals: 'Approve withdrawals' }, givers: ['Ada', 'Ben'], ...over });
const ok = data => async () => Response.json({ status: 'success', data });
const text = () => document.getElementById('root').textContent;
let root;
afterEach(async () => { await React.act(async () => root?.unmount()); root = undefined; });
async function show(request, props = {}) {
  root = createRoot(document.getElementById('root'));
  const Menu = () => React.createElement('nav', null, useAdminAccess().access.open.join());
  const gate = React.createElement(AdminGate, { back: React.createElement('a', { href: '/dashboard' }, 'Back'), retry: again => React.createElement('button', { onClick: again }, 'Try again'), ...props }, 'PRIVATE');
  await React.act(async () => root.render(React.createElement(AdminAccessProvider, { request }, React.createElement(Menu), gate)));
}
const focus = () => React.act(async () => { window.dispatchEvent(new window.Event('focus')); });

test('nothing shows before the server answers', async () => {
  let asked; await show(url => { asked = url; return new Promise(() => {}); }, { page: 'admin_reports' });
  assert.equal(asked, '/api/v1/auth/platform-access/me'); assert.equal(text(), 'Checking your access…');
});
test('a page opens only when the server lists it', async () => {
  await show(ok(answer()), { page: 'admin_reports' }); assert.match(text(), /PRIVATE/);
});
test('a refused page says what is missing and who can give it, and announces it', async () => {
  await show(ok(answer()), { page: 'approve_withdrawals' });
  assert.match(text(), /You need Approve withdrawals\. Ada or Ben can give it to you\./); assert.doesNotMatch(text(), /PRIVATE/);
  assert.equal(document.querySelector('h1').textContent, 'You cannot open this page'); assert.ok(document.querySelector('[aria-live="polite"] a[href="/dashboard"]'));
});
test('someone who is not staff sees no name and no access', async () => {
  // Even if an answer carried them.
  await show(ok(answer({ staff: false, open: [] })), { page: 'approve_withdrawals' });
  assert.match(text(), /This page is for CRIMFIG staff\./); assert.doesNotMatch(text(), /Ada|Ben|Approve|PRIVATE/);
});
test('any one of several pages is enough, and a page can replace the refusal', async () => {
  await show(ok(answer()), { page: ['error_monitor', 'admin_reports'] }); assert.match(text(), /PRIVATE/);
  await React.act(async () => root.unmount());
  await show(ok(answer()), { page: 'security', instead: () => 'OWN COMPUTER' }); assert.match(text(), /OWN COMPUTER/); assert.doesNotMatch(text(), /You need/);
});
test('a failed check opens nothing, and can be tried again', async () => {
  for (const broken of [async () => new Response(null, { status: 503 }), async () => { throw Error('offline'); }, ok({ staff: 'true', open: [], needs: {}, givers: [] }), ok({ staff: true, open: 'all', needs: {}, givers: [] }), ok(null)]) {
    let reply = broken; await show((...args) => reply(...args), { page: 'admin_reports' });
    assert.match(text(), /We could not check your access/); assert.doesNotMatch(text(), /PRIVATE|You need/);
    reply = ok(answer()); await React.act(async () => document.querySelector('button').click()); assert.match(text(), /PRIVATE/);
    await React.act(async () => root.unmount());
  }
});
test('coming back to the window checks again: a removal closes the page and menu, a lost connection does not', async () => {
  let reply = ok(answer()); await show((...args) => reply(...args), { page: 'admin_reports' });
  reply = async () => { throw Error('offline'); }; await focus(); assert.match(text(), /PRIVATE/);
  reply = ok(answer({ open: [], needs: { admin_reports: 'Platform Admin' }, givers: [] })); await focus();
  assert.equal(document.querySelector('nav').textContent, ''); assert.match(text(), /You need Platform Admin\. An admin with Manage admin access can give it to you\./);
});
test('an answer that arrives after the page closed changes nothing', async () => {
  let done, signal; await show((_url, init) => { signal = init.signal; return new Promise(resolve => { done = resolve; }); });
  await React.act(async () => root.unmount()); root = undefined; assert.equal(signal.aborted, true);
  done(Response.json({ data: answer() })); await new Promise(resolve => setTimeout(resolve)); assert.equal(text(), '');
});
test('names read naturally', () => {
  const say = givers => missingAccess(answer({ givers }), 'approve_withdrawals');
  assert.match(say(['Ada']), /\. Ada can give/); assert.match(say(['Ada', 'Ben', 'Cy']), /Ada, Ben or Cy can give/);
});
test('Find a page lists only the admin pages the server opens, in the right app', () => {
  const origins = { ads: '', billing: 'https://billing.test', account: 'https://auth.test' };
  assert.deepEqual(staffPages(origins, []), []); assert.deepEqual(staffPages(origins, ['report_finance']), []);
  assert.deepEqual(staffPages(origins, ['error_monitor', 'billing_admin', 'admin_support']).map(group => [group.label, group.pages.map(page => page.href)]),
    [['Admin', ['/admin/support']], ['Admin: Billing', ['https://billing.test/admin/review', 'https://billing.test/admin']], ['Admin: Account', ['https://auth.test/admin/error-monitor']]]);
});
