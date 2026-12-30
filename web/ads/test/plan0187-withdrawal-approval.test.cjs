const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash, createPublicKey, verify, webcrypto } = require('node:crypto');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./fixtures/load-source.cjs');

const id = '12345678-1234-4234-8234-123456789099', reference = 'wd_' + 'a'.repeat(40), lib = '../../billing/src/lib/';
const row = { reference, status: 'pending', amountUsdCents: 500, amountNgnKobo: 49000, amountIsEstimate: true, canCancel: true, refused: false, confirmAgain: false, createdAt: '2026-01-01T00:00:00Z', bankAccount: { id: 'bank', bankName: 'Bank', accountNumber: '******1234' } };
const openNow = { available: true, reason: null, availableUsdCents: 2000, readyAt: null, minimumUsdCents: 500, maximumUsdCents: 50000 };
const quoteFor = (over = {}) => ({ requestId: id, bankAccountId: 'bank', quoteId: id, reference, amountUsdCents: 500, grossKobo: 50000, netKobo: 49000,
  transferFeeKobo: 1000, stampDutyKobo: 0, totalFeeKobo: 1000, rate: 100, expiresAt: new Date(Date.now() + 200000).toISOString(), ...over });
const proofFor = purpose => ({ version: 2, keyId: 'auth-1', purpose, method: purpose === 'owner_authorization' ? 'email' : 'totp', audience: 'financial-executor', environment: 'test', digest: 'd'.repeat(64), actorId: 'actor', personId: 'person',
  nonce: 'auth-nonce', issuedAt: Date.now(), expiresAt: Date.now() + 200000, signature: 'auth-signature' });
const memory = () => { let saved = null; return { read: async () => saved, write: async value => { if (saved) throw Error('exists'); saved = value; }, replace: async value => { saved = value; } }; };

async function browser(run, url = 'https://billing.example.test/?view=console') {
  const dom = new JSDOM('<div id="root"></div>', { url });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.defineProperty(dom.window, 'crypto', { value: webcrypto, configurable: true });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.getElementById('root'));
  const page = {
    dom, text: () => document.body.textContent,
    settle: () => React.act(async () => { for (let i = 0; i < 6; i++) await new Promise(done => setTimeout(done, 10)); }),
    button: name => [...document.querySelectorAll('button')].find(b => b.textContent === name || b.getAttribute('aria-label') === name),
    async render(element) { await React.act(async () => root.render(element)); await page.settle(); },
    async click(name) { const b = page.button(name); assert.ok(b, `button "${name}" in: ${page.text()}`); assert.equal(b.disabled, false, name); await React.act(async () => b.click()); await page.settle(); },
    async type(selector, value) { const el = document.querySelector(selector); await React.act(async () => el[Object.keys(el).find(k => k.startsWith('__reactProps'))].onChange({ target: { value } })); },
    async submit(selector) { await React.act(async () => document.querySelector(selector).closest('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))); await page.settle(); },
  };
  try { await run(page); } finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}
/** A stand-in Billing/Auth server. Handlers are matched by the end of the path. */
function server(handlers) {
  const calls = [];
  const sessionFetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(init.body) : undefined });
    const key = Object.keys(handlers).find(name => String(url).endsWith(name)); assert.ok(key, 'unexpected request ' + url);
    const data = await handlers[key](calls.at(-1));
    return data instanceof Response ? data : Response.json({ status: 'success', data });
  };
  return { calls, sessionFetch, posts: end => calls.filter(c => c.method === 'POST' && c.url.endsWith(end)) };
}
const refused = (status, message) => Response.json({ status: 'error', message }, { status });

test('the reviewer key stays in the browser and signs exactly what the gateway checks', async () => {
  const device = loadSource(lib + 'reviewer-device.ts', { 'withdrawal-api': {} }), store = memory();
  const made = await device.createReviewerDevice(store);
  const spki = Buffer.from(made.publicKey, 'base64'), key = createPublicKey({ key: spki, format: 'der', type: 'spki' });
  assert.equal(made.keyId, 'device-' + createHash('sha256').update(spki).digest('hex').slice(0, 32));
  assert.equal(key.asymmetricKeyType, 'ed25519'); assert.equal(made.privateKey.extractable, false);
  await assert.rejects(webcrypto.subtle.exportKey('pkcs8', made.privateKey));
  assert.equal((await device.createReviewerDevice(store)).keyId, made.keyId, 'an existing key is never replaced');

  const stepUp = proofFor('independent_review'), p = await device.signReview(made, stepUp, 'c'.repeat(64));
  const message = v => Buffer.from(JSON.stringify(['financial-proof-v2', v.version, v.keyId, v.purpose, v.method, v.audience, v.environment, v.digest, v.actorId, v.personId, v.nonce, v.issuedAt, v.expiresAt]));
  assert.match(p.signature, /^[A-Za-z0-9_-]{86}$/); assert.ok(verify(null, message(p), key, Buffer.from(p.signature, 'base64url')));
  assert.equal(verify(null, message({ ...p, digest: 'e'.repeat(64) }), key, Buffer.from(p.signature, 'base64url')), false);
  assert.notEqual(p.nonce, stepUp.nonce); assert.equal(p.keyId, made.keyId); assert.equal(p.method, 'device'); assert.equal(p.digest, 'c'.repeat(64));
  for (const field of ['actorId', 'personId', 'environment', 'expiresAt']) assert.equal(p[field], stepUp[field]);
  await assert.rejects(device.signReview(made, proofFor('owner_authorization'), 'c'.repeat(64)));

  const now = Date.now(), a = await device.signAdminAction(made, { actorId: 'actor', personId: 'person', action: 'freeze', resource: 'global' }, now);
  assert.ok(verify(null, Buffer.from(JSON.stringify(['financial-admin-action-v1', a.keyId, a.actorId, a.personId, a.action, a.resource, a.requestId, a.issuedAt, a.expiresAt])), key, Buffer.from(a.signature, 'base64url')));
  assert.ok(a.issuedAt <= now && a.expiresAt > now && a.expiresAt - a.issuedAt <= 300000);
});

const formProps = { banks: [{ id: 'bank', bankName: 'Bank', accountNumber: '******1234', accountName: 'Owner' }], availableUsd: 50, onRefresh: async () => {} };
const lang = { LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) } };
async function promoter(handlers, run, url) {
  const api = server(handlers);
  await browser(async page => {
    const { WithdrawalForm } = loadSource('../../billing/src/components/console/WithdrawalForm.tsx', { session: { sessionFetch: api.sessionFetch }, ...lang });
    await page.render(React.createElement(WithdrawalForm, formProps)); await run(page, api);
  }, url);
}
const asking = (over = {}) => ({
  '/withdrawals/availability': () => openNow, '/withdrawals/quote': c => ({ ...quoteFor(), requestId: c.body.requestId, amountUsdCents: c.body.amountUsd * 100 }),
  '/withdrawals/authorizations': () => ({ reference, digest: 'd'.repeat(64), state: 'awaiting_authorization' }),
  [`/withdrawals/${reference}/challenges`]: () => ({ challengeId: id, sentTo: 'o***@example.test', resendAt: Date.now() + 60000 }),
  [`/challenges/${id}/confirm`]: () => proofFor('owner_authorization'), '/api/v1/withdrawals': c => c.method === 'GET' ? [] : { reference, status: 'pending', confirmation: 'waiting_for_approval' }, ...over });
const ask = async page => { await page.type('#billing-withdraw-amount', '5'); await page.submit('#billing-withdraw-amount'); await page.click('Email me a code'); await page.type('#withdrawal-code', '012345'); await page.submit('#withdrawal-code'); };

test('a publisher asks with one emailed code and then waits for approval', async () => {
  await promoter(asking({ '/api/v1/withdrawals': c => { if (c.method === 'GET') return []; assert.match(window.location.search, /withdrawal_request=/, 'saved before money is set aside'); return { reference, status: 'pending', confirmation: 'waiting_for_approval' }; } }), async (page, api) => {
    assert.match(page.text(), /You can withdraw: \$20\.00/); assert.match(page.text(), /Your wallet has \$50\.00/);
    await page.type('#billing-withdraw-amount', '4'); await page.submit('#billing-withdraw-amount'); assert.match(page.text(), /at least \$5/); assert.equal(api.posts('/quote').length, 0);
    await page.type('#billing-withdraw-amount', '5'); await page.submit('#billing-withdraw-amount'); assert.match(page.text(), /You receive about/);
    await page.click('Email me a code'); assert.match(page.text(), /o\*\*\*@example\.test/); assert.doesNotMatch(page.text(), /authenticator|reference/i);
    const again = [...document.querySelectorAll('button')].find(b => /^Send a new code in \d+s$/.test(b.textContent)); assert.ok(again?.disabled, 'a new code waits a minute');
    assert.equal(api.posts('/api/v1/withdrawals').length, 0);
    await page.type('#withdrawal-code', '012345'); await page.submit('#withdrawal-code');
    assert.equal(api.posts('/confirm')[0].body.code, '012345'); assert.equal(api.posts('/api/v1/withdrawals').length, 1); assert.equal(api.posts('/api/v1/withdrawals')[0].body.ownerProof.signature, 'auth-signature');
    assert.match(page.text(), /We received your request for \$5\.00/); assert.doesNotMatch(window.location.search, /withdrawal_request/); assert.equal(window.sessionStorage.length, 0);
  });
});
test('a wrong code moves no money; a lost reply is checked, never sent again', async () => {
  await promoter(asking({ [`/challenges/${id}/confirm`]: () => refused(403, 'raw text') }), async (page, api) => {
    await ask(page); assert.match(page.text(), /wrong or has expired/); assert.ok(document.querySelector('#withdrawal-code')); assert.equal(api.posts('/api/v1/withdrawals').length, 0);
  });
  let found = true;
  await promoter(asking({ '/api/v1/withdrawals': c => { if (c.method === 'GET') return []; throw Error('reply lost'); },  }), async (page, api) => {
    await ask(page); assert.equal(api.posts('/api/v1/withdrawals').length, 1); assert.match(page.text(), /check your last request/); assert.match(window.location.search, /withdrawal_request=/); assert.equal(document.querySelector('#billing-withdraw-amount'), null);
  });
  const handlers = asking({ [`/withdrawals/requests/${id}`]: () => found ? { reference, status: 'pending' } : refused(404, 'x') }), url = 'https://billing.example.test/?withdrawal_request=' + id;
  await promoter(handlers, async (page, api) => { await page.click('Check my request'); assert.match(page.text(), /Waiting for approval/); assert.equal(api.calls.filter(c => c.method === 'POST').length, 0); await page.click('Back to withdrawals'); assert.ok(document.querySelector('#billing-withdraw-amount')); }, url);
  found = false; await promoter(handlers, async page => { await page.click('Check my request'); assert.match(page.text(), /no money was set aside/); assert.ok(document.querySelector('#billing-withdraw-amount')); assert.equal(window.location.search, ''); }, url);
});
test('publishers see why they cannot ask, and never a staff reason', async () => {
  for (const [state, shown] of [[{ reason: 'below_minimum', availableUsdCents: 100 }, /enough money.*minimum is \$5\.00/], [{ reason: 'waiting_period', readyAt: '2026-01-03T00:00:00Z' }, /You can withdraw from/], [{ reason: 'contact_support' }, /Contact support/], [{ reason: 'not_open' }, /not open yet/], [{ reason: 'made_up' }, /not available right now/]])
    await promoter(asking({ '/withdrawals/availability': () => ({ ...openNow, available: false, ...state }) }), async page => { assert.match(page.text(), shown); assert.equal(document.querySelector('#billing-withdraw-amount').disabled, true); assert.equal(page.button('Continue').disabled, true); });
  await promoter(asking({ '/api/v1/withdrawals': () => [{ ...row, status: 'cancelled', refused: true, canCancel: false, reason: 'risk_denied', refusalReason: 'suspected fraud' }] }), async page => { assert.match(page.text(), /Not approved\. The money is back/); assert.doesNotMatch(page.text(), /risk|fraud/i); });
});
test('a waiting request can be cancelled, or confirmed again at the new rate', async () => {
  let current = row;
  const handlers = asking({ '/api/v1/withdrawals': () => [current], [`/withdrawals/${reference}/cancel`]: () => { current = { ...row, status: 'cancelled', canCancel: false }; return { withdrawalId: 'w', reference, status: 'cancelled' }; } });
  await promoter(handlers, async (page, api) => { assert.match(page.text(), /Waiting for approval/); assert.match(page.text(), /about/); await page.click('Cancel withdrawal of $5.00'); assert.equal(api.posts('/cancel').length, 1); assert.match(page.text(), /\$5\.00 is back in your wallet/); });
  current = row; await promoter({ ...handlers, [`/withdrawals/${reference}/cancel`]: () => refused(409, 'raw') }, async page => { await page.click('Cancel withdrawal of $5.00'); assert.match(page.text(), /no longer be cancelled/); assert.doesNotMatch(page.text(), /back in your wallet/); });
  current = { ...row, confirmAgain: true };
  await promoter(handlers, async (page, api) => {
    assert.match(page.text(), /exchange rate changed/); await page.click('See the new amount');
    assert.deepEqual(api.calls.filter(c => c.method === 'POST').map(c => c.url.split('/').pop()), ['cancel', 'quote'], 'the old request ends first'); assert.equal(api.posts('/quote')[0].body.amountUsd, 5); assert.match(page.text(), /You receive about/);
  });
});

const other = 'wd_' + 'b'.repeat(40), third = 'wd_' + 'e'.repeat(40);
const waiting = (over = {}) => ({ reference, digest: 'd'.repeat(64), environment: 'live', requestedAt: '2026-01-01T00:00:00Z', amountUsdCents: 500, minimumKobo: 48000, reviews: 0, reviewersRequired: 1, reviewedByYou: false, approved: false, reason: null, recentChange: false, blocked: null,
  details: { ownerEmail: 'owner@example.test', ownerName: 'Owner', bankName: 'Test Bank', accountEnding: '1234', accountName: 'Owner Name', availableUsdCents: 900 }, ...over });
const queue = items => ({ actorId: 'actor', personId: 'person', total: items.length, items });
async function admin(handlers, run) {
  const store = memory();
  // By default this computer counts as registered as soon as it is set up.
  const computers = async () => ({ keyIds: [(await store.read())?.keyId].filter(Boolean), canReview: true });
  // PLAN-0194: Auth keeps the request for this computer.
  const asked = [], overview = () => ({ actorId: 'actor', canRequest: true, registrationRunning: true, otherApprovers: 1, authenticator: 'ready', authenticatorReadyFrom: null, own: asked, waiting: [], registered: [] });
  const approvalComputers = async c => { if (c.method === 'GET') return overview(); asked.unshift({ id: c.body.requestId, keyId: (await store.read()).keyId, state: 'waiting', requestedAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-04T00:00:00Z', usableFrom: null }); return { id: c.body.requestId, state: 'waiting' }; };
  const api = server({ '/admin/withdrawals/computers': computers, '/platform-access/approval-computers': approvalComputers, ...handlers }), real = loadSource(lib + 'reviewer-device.ts', { 'withdrawal-api': {} });
  await browser(async page => {
    const { WithdrawalRequests } = loadSource('../../billing/src/components/console/WithdrawalRequests.tsx', { session: { sessionFetch: api.sessionFetch }, ...lang,
      'reviewer-device': { ...real, reviewerDevice: () => real.reviewerDevice(store), createReviewerDevice: () => real.createReviewerDevice(store), replaceReviewerDevice: () => real.replaceReviewerDevice(store) } });
    page.pick = async n => { await React.act(async () => document.querySelectorAll('input[type=checkbox]')[n].click()); };
    await page.render(React.createElement(WithdrawalRequests)); await run(page, api, store);
  });
}
test('an admin sees who and where, and approves several with one code', async () => {
  let items = [waiting(), waiting({ reference: other, digest: 'b'.repeat(64), amountUsdCents: 700, recentChange: true, details: { ...waiting().details, ownerEmail: 'second@example.test' } }), waiting({ reference: third, digest: 'e'.repeat(64), blocked: 'own_request' })];
  await admin({ '/admin/withdrawals': () => queue(items), '/withdrawal-reviews': c => ({ challengeId: id, items: c.body.items.slice(0, 1).map(i => ({ ...i, amountUsdCents: 500 })), leftOut: [{ reference: other, reason: 'shared_bank_account' }] }),
    [`/challenges/${id}/confirm`]: () => proofFor('independent_review'), '/withdrawals/approvals': () => { items = []; return { approved: [reference], leftOut: [] }; } }, async (page, api, store) => {
    for (const shown of ['owner@example.test', 'Owner Name, Test Bank, account ending 1234', '$5.00', 'Available: $9.00', 'Real money', 'Account changed recently', 'Another admin must decide']) assert.ok(page.text().includes(shown), shown);
    assert.equal(document.querySelectorAll('input[type=checkbox]')[2].disabled, true);
    await page.pick(0); await page.pick(1); assert.equal(document.querySelector('#approval-code'), null, 'this computer must be set up first');
    await page.click('Set up this computer'); assert.ok(page.text().includes((await store.read()).keyId.slice(-8)));
    assert.match(page.text(), /must be registered before you can approve/); assert.equal(page.button('Approve 2 withdrawals, $12.00'), undefined, 'a new key is not registered yet');
    await page.click('Refresh'); assert.match(page.text(), /Ready to approve/);
    await page.click('Approve 2 withdrawals, $12.00');
    assert.match(page.text(), /Not included:.*\$7\.00 for second@example\.test/); assert.match(page.text(), /approving 1 withdrawal, \$5\.00 in total/, 'left out before the code is entered'); assert.equal(api.posts('/approvals').length, 0);
    await page.type('#approval-code', '123456'); await page.submit('#approval-code');
    const [sent] = api.posts('/approvals'); assert.deepEqual(sent.body.covered, ['d'.repeat(64)]); assert.equal(sent.body.stepUp.signature, 'auth-signature'); assert.equal(sent.body.items.length, 1);
    assert.equal(sent.body.items[0].proof.keyId, (await store.read()).keyId); assert.equal(sent.body.items[0].proof.digest, 'd'.repeat(64)); assert.match(page.text(), /Approved 1 withdrawal, \$5\.00 in total/); assert.match(page.text(), /No withdrawals are waiting/);
  });
});
test('nothing is approved when the list changed, the code is wrong or details are missing', async () => {
  let items = [waiting()], start = c => ({ challengeId: id, items: [{ ...c.body.items[0], amountUsdCents: 50000 }], leftOut: [] });
  await admin({ '/admin/withdrawals': () => queue(items), '/withdrawal-reviews': c => start(c), [`/challenges/${id}/confirm`]: () => refused(403, 'x') }, async (page, api) => {
    const changed = start; start = () => refused(403, 'raw'); await page.click('Set up this computer'); await page.click('Refresh'); await page.pick(0); await page.click('Approve 1 withdrawal, $5.00'); assert.match(page.text(), /Set up your authenticator app/);
    start = changed; await page.click('Approve 1 withdrawal, $5.00'); assert.match(page.text(), /list changed/); assert.equal(document.querySelector('#approval-code'), null);
    start = c => ({ challengeId: id, items: [{ ...c.body.items[0], amountUsdCents: 500 }], leftOut: [] }); await page.click('Approve 1 withdrawal, $5.00');
    await page.type('#approval-code', '000000'); await page.submit('#approval-code'); assert.match(page.text(), /wrong or has expired/); assert.equal(api.posts('/approvals').length, 0); assert.doesNotMatch(page.text(), /Approved 1/);
    items = [waiting({ details: null })]; await page.click('Refresh'); assert.match(page.text(), /could not be loaded/);
    items = [waiting({ approved: true })]; await page.click('Refresh'); assert.equal(document.querySelector('input[type=checkbox]').disabled, true); assert.match(page.text(), /waiting to be sent/);
  });
});
test('someone who cannot approve yet still sees how to set up and register this computer', async () => {
  let status = { keyIds: [], canReview: false };
  await admin({ '/admin/withdrawals/computers': () => status, '/admin/withdrawals': () => assert.fail('the list is closed to them') }, async (page, api, store) => {
    assert.match(page.text(), /Not set up/); assert.match(page.text(), /appear here when your account can approve/);
    await page.click('Set up this computer'); const { keyId } = await store.read(); assert.match(page.text(), /Waiting for approval/);
    status = { keyIds: [keyId], canReview: false }; await page.click('Refresh'); assert.match(page.text(), /your account cannot approve yet/i);
    status = { keyIds: ['device-other'], canReview: false }; await page.click('Refresh'); assert.match(page.text(), /Waiting for approval/);
  });
});
test('refusing needs a reason and says the money went back', async () => {
  let items = [waiting({ reason: 'funds_not_cleared' })];
  await admin({ '/admin/withdrawals': () => queue(items), [`/withdrawals/${reference}/refuse`]: () => { items = []; return { reference, status: 'cancelled' }; } }, async (page, api) => {
    assert.match(page.text(), /money is not proven yet/); await page.click('Refuse $5.00 for owner@example.test'); assert.equal(page.button('Refuse withdrawal').disabled, true); assert.match(page.text(), /Only admins see this reason/);
    await page.type('#refuse-reason', '  Wrong name  '); await page.submit('#refuse-reason'); assert.deepEqual(api.posts('/refuse')[0].body, { reason: 'Wrong name' }); assert.match(page.text(), /Refused \$5\.00/);
  });
});

test('safety actions ask first, join an open request, and never claim success early', async () => {
  let overview = { actorId: 'actor', personId: 'person', holds: [{ scope: 'global', created_at: '2026-01-01T00:00:00Z' }], incidents: [{ id: 'incident-1', severity: 'RED', state: 'open', kind: 'unmatched_outflow', created_at: '2026-01-01T00:00:00Z' }],
    pending: [{ request_id: id, action: 'unfreeze', resource: 'global', expires_at: '2026-01-01T00:04:00Z', signatures: 1 }] }, reply = () => ({ state: 'recorded' });
  const api = server({ '/admin/security/incidents': () => overview, '/incidents/actions': () => reply() }), store = memory(), real = loadSource(lib + 'reviewer-device.ts', { 'withdrawal-api': {} });
  await browser(async page => {
    const { WithdrawalIncidents } = loadSource('../../billing/src/components/console/WithdrawalIncidents.tsx', { session: { sessionFetch: api.sessionFetch }, 'reviewer-device': { ...real, reviewerDevice: () => real.reviewerDevice(store) }, LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) } });
    await page.render(React.createElement(WithdrawalIncidents)); assert.match(page.text(), /Money left Paystack without an approved withdrawal/); assert.equal(page.button('Stop all withdrawals'), undefined);
    await page.click('Allow again'); assert.equal(api.posts('/actions').length, 0); await page.click('Confirm');
    assert.match(page.text(), /register this computer first/); assert.equal(api.posts('/actions').length, 0);
    await real.createReviewerDevice(store); await page.click('Confirm');
    assert.equal(api.posts('/actions')[0].body.proof.requestId, id); assert.match(page.text(), /second person must approve/);
    reply = () => refused(403, 'Not allowed'); await page.click('I have seen this'); await page.click('Confirm'); assert.doesNotMatch(page.text(), /Done\.|recorded/);
    overview = { nope: true }; await page.click('Refresh'); assert.match(page.text(), /not available/); assert.doesNotMatch(page.text(), /No stops/);
  });
});
