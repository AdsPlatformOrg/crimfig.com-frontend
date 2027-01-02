const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./fixtures/load-source.cjs');

const id = '12345678-1234-4234-8234-123456789099', soon = () => new Date(Date.now() + 1_500_000).toISOString(), refused = (status, message) => Response.json({ status: 'error', message }, { status });
const person = (name, you = false) => ({ name, you });
const stop = (over = {}) => ({ scope: 'environment:live', since: '2026-01-01T08:01:00.123456Z', cause: 'unmatched_outflow', causeOpen: false, incidentId: 'incident-1', seenBy: null, stoppedBy: null, lift: null, ...over });
const status = (over = {}) => ({ available: true, stops: [], problems: [], unconfirmedPayouts: 0, lowBalanceSince: null, checks: { ready: true, reasons: [] }, newCount: 0, you: { actorId: 'actor', personId: 'person', keyIds: [], canReview: true },
  setup: [{ you: true, name: 'Ada', permission: true, twoStep: false, onHold: false, computer: false, readyAt: null }], ...over });

async function browser(handlers, run) {
  const dom = new JSDOM('<title>CRIMFIG Billing</title><div id="root"></div>', { url: 'https://billing.example.test/admin/security' });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT }, calls = [];
  Object.defineProperty(dom.window, 'crypto', { value: webcrypto, configurable: true });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot(document.getElementById('root'));
  const sessionFetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(init.body) : undefined });
    const key = Object.keys(handlers).find(name => String(url).split('?')[0].endsWith(name)); assert.ok(key, 'unexpected request ' + url);
    const data = await handlers[key](calls.at(-1)); return data instanceof Response ? data : Response.json({ status: 'success', data });
  };
  let saved = null; const store = { read: async () => saved, write: async v => { saved = v; }, replace: async v => { saved = v; } };
  const device = loadSource('../../billing/src/lib/reviewer-device.ts', { 'withdrawal-api': {} });
  const stubs = { session: { sessionFetch }, 'reviewer-device': { ...device, reviewerDevice: () => device.reviewerDevice(store) }, 'next/link': { __esModule: true, default: props => React.createElement('a', props) },
    LocalizationProvider: { useLanguage: () => ({ locale: 'en', timeZone: 'Africa/Lagos' }) } };
  const load = (path, extra = {}) => loadSource('../../' + path, { ...stubs, ...extra });
  const page = { dom, calls, load, sessionFetch, text: () => document.body.textContent, register: () => device.createReviewerDevice(store), posts: end => calls.filter(c => c.method === 'POST' && c.url.endsWith(end)),
    settle: () => React.act(async () => { for (let i = 0; i < 8; i++) await new Promise(done => setTimeout(done, 10)); }),
    button: name => [...document.querySelectorAll('button')].find(b => b.textContent === name),
    async render(element) { await React.act(async () => root.render(element)); await page.settle(); },
    async click(name) { const b = page.button(name); assert.ok(b, `button "${name}" in: ${page.text()}`); assert.equal(b.disabled, false, name); await React.act(async () => b.click()); await page.settle(); },
    async type(selector, value) { const el = document.querySelector(selector); await React.act(async () => el[Object.keys(el).find(k => k.startsWith('__reactProps'))].onChange({ target: { value } })); await page.settle(); },
    async submit() { await React.act(async () => document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))); await page.settle(); } };
  try { await run(page); } finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}
const stops = async (page, next, onChanged = async () => {}) => { const { SecurityStops } = page.stops ??= page.load('billing/src/components/console/SecurityStops.tsx'); await page.render(React.createElement(SecurityStops, { status: next, onChanged })); };

test('the bar shows on admin screens, counts in the tab title, and says when the status is unknown', async () => {
  let reply = () => status({ stops: [stop({ lift: { requestId: id, expiresAt: soon(), people: [person('Ada')] } })], newCount: 3 });
  await browser({ '/security-status': () => reply() }, async page => {
    const { useSecurityWatch, SecurityAlertBar } = page.load('../shared/ui/security-alert.tsx');
    const Demo = () => React.createElement(SecurityAlertBar, { watch: useSecurityWatch(page.sessionFetch, '/api/v1/ads/billing/security-status', true), href: '/admin/security' });
    const again = async next => { reply = next; await React.act(async () => window.dispatchEvent(new window.Event('focus'))); await page.settle(); };
    await page.render(React.createElement(Demo)); assert.match(page.text(), /Withdrawals are stopped\. Ada asked to allow them again\.Open Security/); assert.equal(document.title, '(3) CRIMFIG Billing');
    document.title = 'Another page'; await page.settle(); assert.equal(document.title, '(3) Another page');
    for (const failure of [() => refused(500, 'x'), () => ({ available: false }), () => { throw Error('offline'); }, () => ({})]) { await again(failure); assert.match(page.text(), /could not be loaded\. Withdrawals may be stopped/); }
    await again(() => status()); assert.equal(document.getElementById('root').textContent, ''); assert.equal(document.title, 'Another page');
    await again(() => refused(403, 'no')); assert.equal(document.getElementById('root').textContent, '');
  });
});
test('a viewer sees the stop and its reason but cannot act; the setup list shows what is missing', async () => {
  await browser({}, async page => {
    const viewer = { actorId: 'actor', personId: null, keyIds: [], canReview: false };
    await stops(page, status({ stops: [stop({ lift: { requestId: id, expiresAt: soon(), people: [person('Ben')] } })], you: viewer, unconfirmedPayouts: 1, lowBalanceSince: '2026-01-01T00:00:00Z' }));
    assert.match(page.text(), /Money left Paystack without an approved withdrawal/); assert.match(page.text(), /Ben asked to allow withdrawals again\. 1 of 2 approvals/); assert.match(page.text(), /not confirmed/); assert.match(page.text(), /balance is too low/);
    for (const name of ['Approve', 'I have seen this', 'Stop all withdrawals']) assert.equal(page.button(name), undefined);
    const { SecuritySetup } = page.load('billing/src/components/console/SecuritySetup.tsx'); await page.render(React.createElement(SecuritySetup, { people: [...status().setup, { you: false, name: 'Ben', permission: true, twoStep: true, onHold: false, computer: true, readyAt: '2026-01-01T00:00:00Z' }] }));
    assert.match(page.text(), /1 approver is ready/); assert.equal(document.querySelectorAll('[aria-label="Missing"]').length, 2); assert.match(page.text(), /Ada \(you\)/);
  });
});
test('approvers ask first, join the open request, and never see success early', async () => {
  let reply = () => ({ state: 'recorded' }), changed = 0;
  await browser({ '/incidents/actions': () => reply() }, async page => {
    const next = over => status({ stops: [stop(over)] }), show = async over => stops(page, over, async () => { changed++; });
    await show(next()); await page.click('Ask to allow withdrawals again'); assert.equal(page.posts('/actions').length, 0); await page.click('Confirm'); assert.match(page.text(), /registered approval device/); assert.equal(page.posts('/actions').length, 0);
    const made = await page.register(), ready = { actorId: 'actor', personId: 'person', keyIds: [made.keyId], canReview: true };
    await show({ ...next(), you: ready }); await page.click('Confirm'); let { proof } = page.posts('/actions')[0].body;
    assert.deepEqual([proof.action, proof.resource, proof.personId], ['unfreeze', 'environment:live', 'person']); assert.ok(proof.expiresAt - proof.issuedAt === 1_800_000); assert.match(page.text(), /Another approver has 30 minutes/); assert.equal(changed, 1);
    await show({ ...next({ lift: { requestId: id, expiresAt: soon(), people: [person('Ben')] } }), you: ready }); await page.click('Approve'); reply = () => ({ state: 'applied' }); await page.click('Confirm');
    assert.equal(page.posts('/actions')[1].body.proof.requestId, id); assert.match(page.text(), /Done\./);
    await show({ ...next({ lift: { requestId: id, expiresAt: soon(), people: [person('Ada', true)] } }), you: ready }); assert.equal(page.button('Approve'), undefined); assert.match(page.text(), /Waiting for another approver/);
    await show({ ...next({ cause: 'protection_outage', causeOpen: true }), you: ready }); assert.match(page.text(), /still not running/); assert.equal(page.button('Ask to allow withdrawals again'), undefined);
    await show({ ...next(), you: ready });
    for (const [answer, text] of [[() => ({ state: 'refused', reason: 'cause_still_open' }), /cause is still there/], [() => refused(403, 'x'), /could not be confirmed/], [() => ({ state: 'odd' }), /could not be confirmed/]]) {
      reply = answer; if (!page.button('Confirm')) await page.click('I have seen this'); await page.click('Confirm'); assert.match(page.text(), text); assert.doesNotMatch(page.text(), /Done\.|recorded/);
    }
  });
});
test('the log marks only what it could show as read, and shows failed emails', async () => {
  const entry = (over = {}) => ({ id: 'a', kind: 'protection_outage', at: '2026-01-02T00:00:00.000001Z', severity: 'urgent', actor: null, detail: {}, open: true, emailed: [], securityAddresses: 2, sent: 26, failed: 0, waiting: 0, ...over });
  let log = { entries: [entry(), entry({ id: 'b', kind: 'approval_needed', at: '2026-01-01T00:00:00Z', emailed: ['You'], securityAddresses: 0, sent: 0, failed: 1, detail: { amountUsdCents: 500 } })], next: '2026-01-01T00:00:00Z', complete: true, readAt: '2026-01-01T12:00:00Z' };
  await browser({ '/notifications': () => log, '/notifications/read': () => ({}) }, async page => {
    const { SecurityLog } = page.load('billing/src/components/console/SecurityLog.tsx'); let read = 0; await page.render(React.createElement(SecurityLog, { onRead: () => { read++; } }));
    assert.match(page.text(), /Safety checks stoppedUrgentNeeds actionNew/); assert.match(page.text(), /Emails to 2 security addresses: 26 sent/); assert.match(page.text(), /Email to You: 1 failed/); assert.match(page.text(), /\$5\.00/); assert.equal(document.querySelector('li a').getAttribute('href'), '/admin/review');
    assert.deepEqual(page.posts('/read').map(c => c.body), [{ upTo: '2026-01-02T00:00:00.000001Z' }]); assert.equal(read, 1);
    log = { ...log, next: null, entries: [entry({ id: 'c', kind: 'admin_password_changed' })] }; await page.click('Show older'); assert.match(page.calls.at(-1).url, /before=2026-01-01T00%3A00%3A00Z/); assert.equal(document.querySelectorAll('li').length, 3);
    log = { entries: [], next: null, complete: false, readAt: null }; await page.click('Failed emails'); assert.match(page.calls.at(-1).url, /filter=failed/); assert.match(page.text(), /not complete/); assert.doesNotMatch(page.text(), /No emails failed/); await page.click('All'); assert.equal(page.posts('/read').length, 1);
  });
});
test('Money to review keeps every count, and two people decide on held earnings', async () => {
  const item = (over = {}) => ({ itemId: id, escrowId: 'escrow', promoterId: 'promoter', promoter: 'Pat', promoterEmail: 'pat@example.test', campaign: 'Shoes', earnedUsdCents: 500, billedUsdCents: 700, holdExpiresAt: '2026-01-01T00:00:00Z', reason: 'clicks_held', yours: false, rejection: null, ...over });
  let items = [item()];
  await browser({ '/ad-settlements/items': () => ({ items, more: false }), '/rejection': () => { items = [item({ rejection: { draftId: id, reason: 'Fake clicks', preparedByYou: true } })]; return { draftId: id }; }, '/rejection/dismiss': () => ({ status: 'dismissed' }), '/rejection/approve': () => { items = []; return { status: 'rejected' }; }, '/admin/card-returns': () => [] }, async page => {
    const { MoneyToReview } = page.load('billing/src/components/console/MoneyToReview.tsx', { WithdrawalRequests: { WithdrawalRequests: ({ onCount }) => { React.useEffect(() => onCount(2), [onCount]); return 'requests'; } } });
    await page.render(React.createElement(MoneyToReview)); assert.ok(page.button('Withdrawals (2)')); await page.click('Held earnings (1)'); assert.equal(document.getElementById('panel-withdrawals').hidden, true); assert.ok(page.button('Card returns (0)')); assert.match(page.text(), /held for traffic review/);
    await page.click('Reject'); assert.equal(page.button('Ask to reject').disabled, true); await page.type('#held-reason', ' Fake clicks '); await page.submit(); assert.deepEqual(page.posts('/rejection')[0].body, { evidenceId: 'Fake clicks' }); assert.match(page.text(), /Waiting for another approver/); assert.equal(page.button('Approve rejection'), undefined);
    items = [item({ yours: true })]; await page.click('Refresh'); assert.equal(page.button('Reject'), undefined); items = [item({ rejection: { draftId: id, reason: 'Fake clicks', preparedByYou: false } })]; await page.click('Refresh');
    await page.click('Keep earnings'); assert.match(page.text(), /\(optional\)/); assert.equal(page.button('Keep earnings').disabled, false); await page.submit(); assert.deepEqual(page.posts('/dismiss')[0].body, { draftId: id, evidenceId: 'No reason given' });
    await page.click('Approve rejection'); await page.submit(); assert.deepEqual(page.posts('/approve')[0].body, { draftId: id }); assert.ok(page.button('Held earnings (0)')); assert.match(page.text(), /went back to the advertiser/);
  });
});
test('PLAN-0220: on Security alone, an admin without Billing access can register a device and sees nothing else', async () => {
  const computers = { actorId: 'actor', canRequest: true, registrationRunning: true, otherApprovers: 1, authenticator: 'ready', authenticatorReadyFrom: null, own: [], waiting: [], registered: [], withdrawalAccess: { given: false, readyFrom: null } };
  const open = (path, answer, run) => browser({ '/platform-access/me': () => ({ staff: true, open: ['platform_access'], needs: { security: 'Platform Admin', billing_admin: 'Platform Admin' }, givers: ['Ada'] }), '/approval-computers': answer }, async page => {
    const { BillingAdminShell } = page.load('billing/src/components/console/BillingAdminShell.tsx', { 'next/navigation': { usePathname: () => path, useRouter: () => ({ push() {} }) }, SessionGate: { SessionGate: ({ children }) => children }, BillingShell: { BillingTools: () => null, BillingFooter: () => null } });
    await page.render(React.createElement(BillingAdminShell, null, 'private details')); assert.doesNotMatch(page.text(), /private details/); await run(page);
  });
  await open('/admin/security', () => computers, async page => {
    assert.match(page.text(), /You can register this device now/); assert.ok(page.button('Set up this device')); assert.doesNotMatch(page.text(), /You need|Money to review|Overview/);
    // Their own menu, with only the page the server opens (PLAN-0235).
    assert.deepEqual([...document.querySelectorAll('nav[aria-label="Admin"] a')].map(link => link.textContent), ['AccessAccess']);
    assert.ok(page.calls.every(c => /platform-access\/me|approval-computers/.test(c.url)), 'no security details are asked for');
  });
  await open('/admin/security', () => refused(403, 'x'), async page => { assert.match(page.text(), /You need Platform Admin\. Ada can give it to you/); assert.equal(page.button('Set up this device'), undefined); });
  await open('/admin/review', () => computers, async page => { assert.match(page.text(), /You need Platform Admin\. Ada can give it to you/); assert.equal(page.calls.length, 1); });
});
test('PLAN-0220: computer notices and the setup list point to this page', async () => {
  await browser({}, async page => {
    const { noticeLink } = page.load('billing/src/lib/admin-security.ts'); assert.equal(noticeLink('computer_waiting'), '/admin/security#computers'); assert.equal(noticeLink('approval_needed'), '/admin/review');
    const { SecuritySetup } = page.load('billing/src/components/console/SecuritySetup.tsx'); await page.render(React.createElement(SecuritySetup, { people: status().setup })); assert.ok([...document.querySelectorAll('a')].some(a => a.getAttribute('href') === '#computers'));
  });
});
