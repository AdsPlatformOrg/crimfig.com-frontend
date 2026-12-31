const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createPublicKey, verify, webcrypto } = require('node:crypto');
const { JSDOM } = require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document }); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('./fixtures/load-source.cjs');

const id = '12345678-1234-4234-8234-123456789099', base = '/platform-access/approval-computers', soon = new Date(Date.now() + 40 * 3_600_000).toISOString(), later = new Date(Date.now() + 90 * 3_600_000).toISOString(), past = '2026-01-01T00:00:00Z';
const refused = (status, message) => Response.json({ status: 'error', message }, { status });
const other = (over = {}) => ({ id, name: 'Ada Obi', email: 'ada@example.test', requestedAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-04T00:00:00Z', samePerson: false, ...over });
const registered = (over = {}) => ({ id, name: null, email: 'ada@example.test', own: false, state: 'registered', usableFrom: null, ...over });

async function screen(run, change = {}, handlers = {}, status = { keyIds: [], waiting: [], canReview: false }, props = {}) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://billing.example.test/?view=console' }), prior = { window: global.window, document: global.document, HTMLElement: global.HTMLElement, getComputedStyle: global.getComputedStyle, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.defineProperty(dom.window, 'crypto', { value: webcrypto, configurable: true });
  Object.assign(global, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, getComputedStyle: dom.window.getComputedStyle, IS_REACT_ACT_ENVIRONMENT: true });
  let saved = null; const store = { read: async () => saved, write: async v => { saved = v; }, replace: async v => { saved = v; } }, calls = [];
  const view = { overview: { actorId: 'actor', canRequest: true, registrationRunning: true, otherApprovers: 1, authenticator: 'ready', authenticatorReadyFrom: null, own: [], waiting: [], registered: [], withdrawalAccess: { given: true, readyFrom: past }, ...change }, status };
  const all = { '/admin/withdrawals/computers': () => view.status, ...handlers,
    [base]: handlers[base] ?? (c => { if (c.method === 'GET') return view.overview; view.overview.own = [{ id: c.body.requestId, keyId: saved.keyId, state: 'waiting', requestedAt: soon, expiresAt: soon, usableFrom: null }]; return { id: c.body.requestId, state: 'waiting' }; }) };
  const sessionFetch = async (url, init) => { const call = { url: String(url), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(init.body) : undefined }; calls.push(call); const key = Object.keys(all).find(end => call.url.endsWith(end)); assert.ok(key, 'unexpected request ' + url);
    const data = await all[key](call); return data instanceof Response ? data : Response.json({ status: 'success', data }); };
  const lib = '../../billing/src/lib/', real = loadSource(lib + 'reviewer-device.ts', { 'withdrawal-api': {} });
  const { ComputerRegistration } = loadSource('../../billing/src/components/console/ComputerRegistration.tsx', { session: { sessionFetch }, LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) },
    'reviewer-device': { ...real, reviewerDevice: () => real.reviewerDevice(store), createReviewerDevice: () => real.createReviewerDevice(store), replaceReviewerDevice: () => real.replaceReviewerDevice(store) } });
  const root = createRoot(document.getElementById('root')), settle = () => React.act(async () => { for (let i = 0; i < 6; i++) await new Promise(done => setTimeout(done, 10)); });
  const page = { view, store, calls, text: () => document.body.textContent, posts: () => calls.filter(c => c.method === 'POST'),
    button: name => [...document.querySelectorAll('button')].find(b => b.textContent === name || b.getAttribute('aria-label') === name),
    async click(name) { const b = page.button(name); assert.ok(b, `button "${name}" in: ${page.text()}`); assert.equal(b.disabled, false, name); await React.act(async () => b.click()); await settle(); },
    async type(selector, value) { const el = document.querySelector(selector); await React.act(async () => el[Object.keys(el).find(k => k.startsWith('__reactProps'))].onChange({ target: { value } })); },
    async submit() { await React.act(async () => document.querySelector('[role=dialog] form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))); await settle(); } };
  try { await React.act(async () => root.render(React.createElement(ComputerRegistration, props))); await settle(); await run(page); } finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}

test('setting up this computer sends a signed request and shows only what to read out', () => screen(async page => {
  await page.click('Set up this computer'); const made = await page.store.read(), [sent] = page.posts();
  assert.deepEqual(Object.keys(sent.body).sort(), ['publicKey', 'requestId', 'signature']); const key = createPublicKey({ key: Buffer.from(made.publicKey, 'base64'), format: 'der', type: 'spki' });
  assert.ok(verify(null, Buffer.from(JSON.stringify(['approval-computer-request-v1', sent.body.requestId, 'actor', made.keyId])), key, Buffer.from(sent.body.signature, 'base64url')));
  assert.match(page.text(), /Waiting for approval/); assert.ok(page.text().includes(made.keyId.slice(-8))); assert.ok(!page.text().includes(made.keyId)); assert.ok(!page.text().includes(made.publicKey)); assert.equal(page.button('Copy both'), undefined);
}));
test('each state says what happens next', () => screen(async page => {
  await page.click('Set up this computer'); const { keyId } = await page.store.read(), own = page.view.overview.own[0], show = async (state, status = { keyIds: [], waiting: [], canReview: false }) => { page.view.overview.own = [{ ...own, state }]; page.view.status = status; await page.click('Refresh'); };
  await show('approved'); assert.match(page.text(), /registering it now/);
  for (const [state, text] of [['refused', /did not approve/], ['expired', /within 3 days/], ['failed', /could not be registered/], ['cancelled', /You cancelled/]]) { await show(state); assert.match(page.text(), text); assert.ok(page.button('Ask again')); }
  await show('registered', { keyIds: [], waiting: [{ keyId, usableFrom: soon }], canReview: false }); assert.match(page.text(), /You can approve withdrawals from/); assert.equal(page.button('Ask again'), undefined);
  await show('registered', { keyIds: [keyId], waiting: [], canReview: true }); assert.match(page.text(), /Ready to approve/);
  await show('removed'); await page.click('Set up a new key'); assert.notEqual((await page.store.read()).keyId, keyId); assert.match(page.text(), /Waiting for approval/);
}));
test('nothing is sent when it could not work', async () => {
  await screen(async page => { assert.match(page.text(), /cannot be registered right now/); assert.equal(page.button('Set up this computer').disabled, true); }, { registrationRunning: false });
  await screen(async page => assert.match(page.text(), /Nobody can approve your computer yet/), { otherApprovers: 0 });
  await screen(async page => { assert.match(page.text(), /Withdrawal approvals/); assert.equal(page.button('Set up this computer'), undefined); }, { canRequest: false });
  await screen(async page => { assert.match(page.text(), /could not check this computer/); assert.equal(page.button('Set up this computer'), undefined); }, {}, { [base]: () => refused(500, 'raw') });
});
test('another admin approves with the key ID ending and a code, and a wrong try keeps the form', async () => {
  let answer = () => refused(403, 'The key ID does not match. Ask them to read it again.');
  await screen(async page => {
    assert.match(page.text(), /Ada Obi, ada@example\.test/); await page.click('Approve the computer for ada@example.test'); const dialog = document.querySelector('[role=dialog]'); assert.equal(dialog.getAttribute('aria-modal'), 'true');
    assert.equal(dialog.querySelector('button[type=submit]').disabled, true); await page.type('#computer-ending', 'AB12 CD34'); await page.type('#computer-code', '123456'); assert.equal(page.posts().length, 0, 'a full code waits for the button'); await page.submit();
    assert.deepEqual(page.posts()[0].body, { decision: 'approve', code: '123456', keyIdEnding: 'ab12cd3' + '4' }); assert.match(page.text(), /does not match/); assert.equal(document.activeElement.id, 'computer-ending', 'focus goes to what was wrong'); assert.equal(document.querySelector('#computer-ending').value, 'ab12cd34'); assert.equal(document.querySelector('#computer-code').value, '123456', 'the code was not used up'); assert.doesNotMatch(page.text(), /Approved the computer/);
    answer = () => ({ id, state: 'approved' }); page.view.overview.waiting = []; await page.type('#computer-code', '654321'); await page.submit(); assert.equal(document.querySelector('[role=dialog]'), null); assert.match(page.text(), /Approved the computer for ada@example\.test/);
  }, { waiting: [other()] }, { [`/${id}/decision`]: () => answer() });
});
test('refusing and removing your own need no code, and an unexpected answer is never called success', async () => {
  await screen(async page => { await page.click('Refuse the computer for ada@example.test'); assert.equal(document.querySelector('[role=dialog] input'), null); await page.submit(); assert.deepEqual(page.posts()[0].body, { decision: 'refuse' }); assert.match(page.text(), /Refused the computer/); }, { waiting: [other()] }, { [`/${id}/decision`]: () => ({ id, state: 'refused' }) });
  await screen(async page => { await page.click('Remove the computer for ada@example.test'); await page.type('#computer-code', '123456'); await page.submit(); assert.match(page.text(), /could not be confirmed/); assert.doesNotMatch(page.text(), /Removing the computer/); }, { registered: [registered()] }, { [`/${id}/removal`]: () => ({ id, state: 'registered' }) });
  await screen(async page => { await page.click('Remove the computer for ada@example.test'); assert.equal(document.querySelector('#computer-code'), null); await page.submit(); assert.deepEqual(page.posts()[0].body, {}); assert.match(page.text(), /Removing the computer/); }, { registered: [registered({ own: true })], authenticator: 'missing' }, { [`/${id}/removal`]: () => ({ id, state: 'removing' }) });
  await screen(async page => assert.ok(page.button('Remove again the computer for ada@example.test')), { registered: [registered({ state: 'removing' })] });
});
test('an admin who cannot decide is told why', async () => {
  await screen(async page => { assert.match(page.text(), /your own other account/); assert.equal(page.button('Approve the computer for ada@example.test'), undefined); }, { waiting: [other({ samePerson: true })] });
  await screen(async page => { assert.match(page.text(), /too new/); assert.equal(page.button('Approve the computer for ada@example.test').disabled, true); assert.equal(page.button('Refuse the computer for ada@example.test').disabled, false); }, { waiting: [other()], authenticator: 'waiting', authenticatorReadyFrom: soon });
});
test('PLAN-0220: an admin without Withdrawal approvals access can register, and is told what is missing', () => screen(async page => {
  assert.match(page.text(), /You can register this computer now\. To approve withdrawals you also need Withdrawal approvals access\./); await page.click('Set up this computer'); assert.equal(page.posts().length, 1); assert.match(page.text(), /Waiting for approval/);
  const own = page.view.overview.own[0]; page.view.overview.own = [{ ...own, state: 'registered', usableFrom: past }]; await page.click('Refresh');
  assert.match(page.text(), /You can approve 48 hours after you get it\./); assert.doesNotMatch(page.text(), /Ready to approve|not before/);
  await page.click('Remove this computer'); assert.equal(page.posts().length, 1, 'asks first'); await page.click('Keep it'); await page.click('Remove this computer'); await page.click('Remove it'); assert.ok(page.posts()[1].url.endsWith(`${own.id}/removal`)); assert.deepEqual(page.posts()[1].body, {});
}, { withdrawalAccess: { given: false, readyFrom: null } }, { '/removal': c => ({ id: c.url.split('/').at(-2), state: 'removing' }) }));
test('PLAN-0220: the later of the two waits is shown', () => screen(async page => {
  await page.click('Set up this computer'); const { keyId } = await page.store.read(), own = page.view.overview.own[0], when = () => [...document.querySelectorAll('time')].map(t => t.getAttribute('datetime'));
  const show = async (usableFrom, readyFrom) => { page.view.overview.own = [{ ...own, state: 'registered', usableFrom }]; page.view.overview.withdrawalAccess = { given: true, readyFrom }; page.view.status = { keyIds: Date.parse(usableFrom) > Date.now() ? [] : [keyId], waiting: Date.parse(usableFrom) > Date.now() ? [{ keyId, usableFrom }] : [], canReview: false }; await page.click('Refresh'); };
  await show(past, later); assert.deepEqual(when(), [later]); assert.match(page.text(), /You can approve withdrawals from/); await show(soon, later); assert.deepEqual(when(), [later]); await show(later, soon); assert.deepEqual(when(), [later]);
  await show(past, null); assert.deepEqual(when(), []); assert.match(page.text(), /cannot approve yet\. Check that/);
}));
test('PLAN-0220: an admin without Billing access sees only their own computer', () => screen(async page => {
  assert.ok(page.button('Set up this computer')); assert.doesNotMatch(page.text(), /ada@example|Approval computers/); assert.ok(page.calls.every(c => c.url.endsWith(base)), 'no Billing request');
}, { waiting: [other()], registered: [registered()] }, {}, undefined, { ownOnly: true }));
test('PLAN-0220: an older server still lets an approver register, and other staff see nothing', async () => {
  await screen(async page => { await page.click('Set up this computer'); assert.match(page.text(), /Waiting for approval/); assert.doesNotMatch(page.text(), /also need Withdrawal approvals/); }, { withdrawalAccess: undefined });
  await screen(async page => assert.equal(document.getElementById('root').textContent, ''), {}, { [base]: () => refused(403, 'x') }, undefined, { optional: true });
});
