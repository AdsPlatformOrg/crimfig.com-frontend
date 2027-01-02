const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { link, page: open, source } = require('./fixtures/dom.cjs');

const id = '12345678-1234-4234-8234-123456789099', other = '22345678-1234-4234-8234-123456789099', lib = '../../billing/src/lib/', console_ = '../../billing/src/components/console/';
const dates = { 'next/link': link, DateTime: { DateTime: ({ value }) => value }, LocalizationProvider: { useLanguage: () => ({ locale: 'en' }) } };
const refused = (status, message, code) => Response.json({ status: 'error', message, code }, { status });
/** A stand-in Billing server. Handlers are matched by the end of the path. */
function server(handlers) {
  const calls = [];
  const sessionFetch = async (url, init) => {
    calls.push({ url: String(url), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(init.body) : undefined });
    const key = Object.keys(handlers).find(name => String(url).endsWith(name)); assert.ok(key, 'unexpected request ' + url);
    const data = await handlers[key](calls.at(-1)); return data instanceof Response ? data : Response.json({ status: 'success', data });
  };
  return { calls, posts: end => calls.filter(c => c.method === 'POST' && c.url.endsWith(end)), stubs: { session: { sessionFetch }, ...dates } };
}
async function show(name, props, handlers, run) {
  const api = server(handlers), view = open('https://billing.example.test/');
  Object.defineProperty(view.window, 'crypto', { value: require('node:crypto').webcrypto, configurable: true });
  const press = async label => { const b = [...view.window.document.querySelectorAll('button')].find(item => item.textContent.trim() === label || item.getAttribute('aria-label') === label); assert.ok(b, `button "${label}" in: ${view.text()}`); assert.equal(b.disabled, false, label); await view.click(b); await view.settle(); };
  const write = async value => view.set(view.window.document.querySelector('textarea'), value);
  try { await view.open(console_ + name + '.tsx', name, props, api.stubs); await view.settle(); await run({ ...view, press, write }, api); } finally { await view.close(); }
}
const wallet = { usd: { availableCents: 5000, lockedCents: 0, totalCents: 5000 }, ngnEquivalent: { exchangeRate: 1462.37, rateSource: 'CRIMFIG rate' }, buyRate: 1506.91, withdrawalsPaused: false, updatedAt: '2026-12-31T00:00:00Z' };

test('the wallet opens in dollars during a pause and keeps the rate for payments', () => {
  const { walletView } = source(lib + 'wallet-view.ts');
  assert.deepEqual([walletView(wallet).rate, walletView(wallet).payRate], [1462.37, 1506.91]);
  const paused = walletView({ ...wallet, ngnEquivalent: null, withdrawalsPaused: true }); assert.equal(paused.availableUsd, 50); assert.deepEqual([paused.rate, paused.payRate], [null, 1506.91]);
  assert.equal(walletView({ ...wallet, ngnEquivalent: null, buyRate: null }).payRate, null);
  const { buyRate: _, ...older } = wallet; assert.equal(walletView(older).payRate, 1462.37, 'an older Billing API sends one rate');
  for (const bad of [{ buyRate: 0 }, { buyRate: '1500' }, { ngnEquivalent: {} }]) assert.throws(() => walletView({ ...wallet, ...bad }));
});
test('the Ads wallet also opens without a naira rate', async () => {
  const of = data => source('lib/billing-api.ts', { 'api-data': { apiData: async () => data, arrayData: v => v ?? [] } }).fetchBillingOverview();
  const usd = { availableUsdCents: 100, lockedUsdCents: 0, totalUsdCents: 100 };
  assert.equal((await of({ wallet: { ...usd, exchangeRate: null, estimatedNgn: null } })).wallet.availableUsd, 1);
  for (const bad of [{ exchangeRate: 0, estimatedNgn: 0 }, { estimatedNgn: 1 }]) await assert.rejects(of({ wallet: { ...usd, ...bad } }));
});
test('a deposit sends the terms that were shown, keeps the exact price, and explains a limit', async () => {
  const saved = { status: 'pending', requestId: id, reference: 'ref', transactionId: 't', amountUsd: 5, amountNgn: 7534.55, rate: 1506.91, quoteExpiresAt: '2026-12-31T12:30:00.000Z', expired: false, checkoutReady: true, authorizationUrl: 'https://checkout.paystack.com/x' };
  let answer = saved; const api = server({ '/wallet/fund': () => answer, ['/funding-requests/' + id]: () => answer }), funding = source(lib + 'funding-api.ts', api.stubs, { AbortSignal });
  const made = await funding.startFunding(5, false, id); assert.equal(api.posts('/fund')[0].body.cardReturnTerms, '2026-12-31'); assert.deepEqual({ ...made.price }, { amountNgn: 7534.55, rate: 1506.91, endsAt: saved.quoteExpiresAt });
  const { authorizationUrl: _, ...ended } = saved; answer = { ...ended, expired: true, checkoutReady: false }; assert.equal((await funding.recoverFundingRequest(id)).kind, 'expired');
  answer = { ...saved, rate: 0 }; await assert.rejects(funding.recoverFundingRequest(id));
  answer = refused(400, 'You can add up to $2000 in 24 hours. Try again tomorrow.', 'FUNDING_LIMIT'); await assert.rejects(funding.startFunding(5, false, id), e => e.uncertain === false && /24 hours/.test(e.message));
  answer = refused(400, 'raw text', 'OTHER'); await assert.rejects(funding.startFunding(5, false, id), e => !/raw text/.test(e.message));
});

const access = { available: true, reason: null, availableUsdCents: 2000, readyAt: null, minimumUsdCents: 500, maximumUsdCents: 50000, waiting: [], cardDeposits: [] };
const form = { banks: [{ id: 'bank', bankName: 'Bank', accountNumber: '******1234', accountName: 'Owner' }], availableUsd: 50, onRefresh: async () => {} };
const quote = split => c => ({ requestId: c.body.requestId, bankAccountId: 'bank', quoteId: id, reference: 'wd_' + 'a'.repeat(40), amountUsdCents: 1000, grossKobo: 1429530, netKobo: 1427030, transferFeeKobo: 2500, stampDutyKobo: 0, totalFeeKobo: 2500, rate: 1462.37, expiresAt: new Date(Date.now() + 200000).toISOString(), split });
const withdraw = (over, run) => show('WithdrawalForm', form, { '/availability': () => access, '/api/v1/withdrawals': () => [], '/card-returns': () => [], ...over }, run);
test('the withdrawal form says when each deposit is ready and shows every rate that is used', async () => {
  await withdraw({ '/availability': () => ({ ...access, waiting: [{ amountUsdCents: 3000, readyAt: '2027-01-05T00:00:00.000Z' }] }), '/quote': quote([{ depositId: null, amountUsdCents: 500, rate: '1462.37' }, { depositId: id, amountUsdCents: 500, rate: '1396.69' }]) }, async page => {
    assert.match(page.text(), /\$30\.00 can be withdrawn from 2027-01-05/); assert.doesNotMatch(page.text(), /cards outside Nigeria/);
    await page.set(page.window.document.querySelector('#billing-withdraw-amount'), '10'); await page.press('Continue');
    assert.match(page.text(), /\$5\.00 at today’s rate₦1,462\.37/); assert.match(page.text(), /\$5\.00 at the rate when you added it₦1,396\.69/); assert.match(page.text(), /lower than today’s rate of ₦1,462\.37/); assert.doesNotMatch(page.text(), /monierate/i);
  });
  await withdraw({ '/quote': quote([{ depositId: null, amountUsdCents: 1000, rate: '1462.37' }]) }, async page => {
    await page.set(page.window.document.querySelector('#billing-withdraw-amount'), '10'); await page.press('Continue'); assert.match(page.text(), /CRIMFIG rate for \$1₦1,462\.37/); assert.doesNotMatch(page.text(), /lower than today/);
  });
  await withdraw({ '/quote': quote([{ depositId: null, amountUsdCents: 900, rate: '1462.37' }]) }, async page => { await page.set(page.window.document.querySelector('#billing-withdraw-amount'), '10'); await page.press('Continue'); assert.match(page.text(), /could not be confirmed/); });
  const { waiting: _, cardDeposits: __, ...older } = access; await withdraw({ '/availability': () => older }, async page => assert.match(page.text(), /You can withdraw: \$20\.00/));
});
const row = (over = {}) => ({ id, depositId: other, status: 'waiting', amountUsdCents: 1000, amountNgnKobo: 1448201, feeNgnKobo: 58709, canCancel: true, createdAt: '2026-12-31T00:00:00.000Z', ...over });
test('card money goes back once: a lost reply repeats the same request', async () => {
  let lost = true, list = [], changed = 0;
  await show('CardReturns', { deposits: [{ depositId: other, amountUsdCents: 1000, canReturn: true }, { depositId: id, amountUsdCents: 200, canReturn: false }], onChanged: async () => { changed++; } }, {
    ['/quotes/' + other]: () => ({ depositId: other, amountUsdCents: 1000, returnKobo: 1448201, feeKobo: 58709 }),
    '/cancel': () => { list = [row({ status: 'cancelled', canCancel: false })]; return list[0]; },
    '/card-returns': c => { if (c.method === 'GET') return list; if (lost) { lost = false; return refused(503, 'raw'); } list = [row({ id: c.body.requestId })]; return list[0]; },
  }, async (page, api) => {
    assert.match(page.text(), /Ask us to return this money/); await page.press('Return $10.00 to card'); assert.match(page.text(), /₦14,482\.01.*Card fee: ₦587\.09/); assert.equal(api.posts('/card-returns').length, 0);
    await page.press('Return to my card'); assert.doesNotMatch(page.text(), /raw|We received/); await page.press('Return to my card'); assert.match(page.text(), /We received your request/); assert.equal(changed, 1);
    const [first, second] = api.posts('/card-returns').map(c => c.body); assert.deepEqual(first, second); assert.equal(first.returnKobo, 1448201); assert.match(page.text(), /Waiting for approval/);
    list = [row()];
  });
  await show('CardReturns', { deposits: [], onChanged: async () => {} }, { '/cancel': () => { list = [row({ status: 'cancelled', canCancel: false })]; return list[0]; }, '/card-returns': () => list }, async page => { await page.press('Cancel card return of $10.00'); assert.match(page.text(), /back in your wallet/); });
  await show('CardReturns', { deposits: [], onChanged: async () => {} }, { '/card-returns': () => [] }, async page => assert.equal(page.text().trim(), ''));
});
test('an admin approves or refuses card returns, never their own', async () => {
  const item = over => ({ ...row(over), ownerEmail: 'owner@example.test', depositReference: 'dep-1', own: false, ...over }); let list = [item()], answer = { status: 'sending' };
  const decide = () => { list = []; return { ...row(), ...answer }; };
  await show('CardReturnRequests', { onCount: () => {} }, { '/approve': decide, '/refuse': decide, '/admin/card-returns': () => list }, async (page, api) => {
    await page.press('Approve'); assert.equal(api.posts('/approve').length, 0); assert.match(page.text(), /cannot be undone/); await page.press('Send to card'); assert.match(page.text(), /waiting for Paystack/); assert.match(page.text(), /No card returns/);
    list = [item()]; answer = { status: 'refused' }; await page.press('Refresh'); await page.press('Refuse'); await page.write('Stolen card'); await page.press('Refuse return'); assert.deepEqual(api.posts('/refuse')[0].body, { reason: 'Stolen card' }); assert.match(page.text(), /Refused\. The money is back/);
    list = [item({ own: true })]; await page.press('Refresh'); assert.equal(page.button('Approve'), undefined); assert.match(page.text(), /Another admin/); list = [item({ status: 'sending' })]; await page.press('Refresh'); assert.equal(page.button('Approve'), undefined);
  });
});
const rate = { problem: null, buyRate: 1506.91, sellRate: 1462.37, providerUpdatedAt: '2026-12-31T00:00:00Z', lastCheckedAt: null, waiting: null };
const jump = { ...rate, problem: 'sudden_change', waiting: { rateId: id, buyRate: 1700, sellRate: 1650, officialRate: 1600, lastBuyRate: 1506.91, lastSellRate: 1462.37 } };
const hold = { id: other, ownerEmail: 'owner@example.test', reference: 'dep-1', disputeId: '77', disputeStatus: 'awaiting-merchant-feedback', resolution: null, placedAt: '2026-12-31T00:00:00Z', own: false };
test('an admin checks the rate by hand, confirms a sudden change simply, and allows an account again', async () => {
  let now = rate, next = { before: { buyRate: 1490, sellRate: 1446 }, status: rate }, holds = [hold];
  const handlers = { '/admin/exchange-rate/check': () => { now = next.status; return next; }, '/admin/exchange-rate': () => now, '/admin/withdrawal-holds': () => holds, ['/exchange-rate/' + id + '/accept']: () => { now = rate; return { rateId: id, buyRate: 1700, sellRate: 1650 }; }, '/lift': () => { holds = []; return { id: other, lifted: true, stillHeld: false }; } };
  await show('WithdrawalPauses', { canDecide: true }, handlers, async (page, api) => {
    await page.press('Check rate now'); assert.equal(api.posts('/check').length, 1); assert.match(page.text(), /Payments: ₦1,490\.00 to ₦1,506\.91\. Withdrawals: ₦1,446\.00 to ₦1,462\.37/);
    next = { before: null, status: jump }; await page.press('Check rate now'); assert.match(page.text(), /₦1,506\.91 to ₦1,700\.00 \(up 12\.8%\)/); assert.match(page.text(), /Use this new rate now\?/); assert.equal(api.posts('/accept').length, 0);
    await page.press('Cancel'); await page.press('Use new rate'); await page.press('Confirm'); assert.equal(api.posts('/accept').length, 1); assert.match(page.text(), /The new rate is in use/); assert.doesNotMatch(page.text(), /paused/);
    await page.press('Allow withdrawals'); assert.match(page.text(), /withdraw again\? \(optional\)/); await page.press('Allow withdrawals'); assert.equal(api.posts('/lift')[0].body.reason, 'No reason given'); assert.match(page.text(), /No accounts are stopped/);
  });
  now = jump; holds = [{ ...hold, own: true }];
  await show('WithdrawalPauses', { canDecide: false }, handlers, async page => { assert.equal(page.button('Use new rate'), undefined); assert.equal(page.button('Check rate now'), undefined); assert.equal(page.button('Allow withdrawals'), undefined); });
  await show('WithdrawalPauses', { canDecide: true }, { ...handlers, '/admin/exchange-rate': () => refused(503, 'x') }, async page => { assert.match(page.text(), /rate could not be loaded/); assert.match(page.text(), /owner@example\.test/); });
});
test('one Platform Admin enters a rate and another approves it, each with a code', async () => {
  const last = { rateId: id, rate: 1450, buyRate: 1471.75, sellRate: 1428.25, at: '2026-12-26T00:00:00Z', manual: false, enteredBy: null, approvedBy: null };
  const paused = { ...rate, problem: 'last_rate_too_old', buyRate: null, sellRate: null, paused: true, canSet: true, officialRate: 1400, last, proposal: null };
  const proposal = { id: other, rate: 1600, buyRate: 1624, sellRate: 1576, lastRate: 1450, officialRate: 1400, largeChange: true, enteredBy: 'ada@example.test', enteredAt: '2027-01-01T08:00:00Z', expiresAt: '2027-01-02T08:00:00Z', own: false, canApprove: true };
  let now = paused, lost = true, authenticator = { authenticator: 'ready', readyFrom: null }, wrong = false;
  const handlers = { '/admin/exchange-rate/manual': c => { if (lost) { lost = false; return refused(503, 'server text'); } now = { ...paused, canSet: false, proposal: { ...proposal, own: true, canApprove: false } }; return { id: c.body.requestId, status: 'waiting' }; },
    ['/manual/' + other + '/approve']: () => { if (lost) { lost = false; return refused(503, 'server text'); } now = { ...rate, paused: false, canSet: true, proposal: null, last: { ...last, rate: 1600, manual: true, enteredBy: 'ada@example.test', approvedBy: 'ben@example.test' } }; return { rateId: id, buyRate: 1624, sellRate: 1576 }; },
    ['/manual/' + other + '/cancel']: () => { now = paused; return { id: other, status: 'cancelled' }; },
    '/action-confirmations/status': () => authenticator, '/action-confirmations': c => wrong ? refused(403, 'That code was not accepted', 'CODE_REJECTED') : { requestId: c.body.requestId, expiresAt: '2027-01-01T00:00:00Z' }, '/admin/exchange-rate': () => now, '/admin/withdrawal-holds': () => [] };
  const field = (page, name) => page.window.document.querySelector(`input[id$="${name}"]`);
  await show('WithdrawalPauses', { canDecide: false }, handlers, async (page, api) => {
    const submit = () => page.button('Ask for approval');
    assert.match(page.text(), /are paused\. The last good rate is more than 5 days old/); assert.match(page.text(), /two Platform Admins set one/); assert.equal(page.button('Check rate now'), undefined);
    await page.press('Enter rate by hand'); await page.set(field(page, '-rate'), '1,470'); assert.match(page.text(), /Payments: ₦1,492\.05\. Withdrawals: ₦1,447\.95\. Up 1\.4%/); assert.equal(page.window.document.querySelector('input[type=checkbox]'), null);
    await page.set(field(page, '-code'), '123456'); assert.equal(submit().disabled, false); await page.set(field(page, '-rate'), '1600'); assert.match(page.text(), /more than 5% away/); assert.equal(submit().disabled, true);
    await page.click(page.window.document.querySelector('input[type=checkbox]')); wrong = true; await page.press('Ask for approval'); assert.match(page.text(), /code was not accepted/); assert.equal(api.posts('/manual').length, 0);
    wrong = false; await page.set(field(page, '-code'), '654321'); await page.press('Ask for approval'); assert.match(page.text(), /could not see if this was saved/); await page.press('Try again');
    const [first, second] = api.posts('/manual').map(c => c.body); assert.deepEqual(first, second); assert.deepEqual({ ...first, requestId: 0 }, { requestId: 0, rate: '1600', replaces: id, largeChange: true });
    assert.deepEqual(api.posts('/action-confirmations').at(-1).body, { requestId: first.requestId, kind: 'rate_set', details: { rate: '1600', replaces: id, largeChange: true }, code: '654321' });
    assert.match(page.text(), /Sent for approval/); assert.match(page.text(), /are paused/); assert.match(page.text(), /Entered by you/); assert.match(page.text(), /Another Platform Admin must approve it/); assert.equal(page.button('Approve'), undefined); assert.equal(page.button('Enter rate by hand'), undefined);
    await page.press('Cancel this rate'); assert.match(page.text(), /waiting rate was cancelled/); assert.ok(page.button('Enter rate by hand'));
  });
  now = { ...paused, canSet: false, proposal }; lost = true;
  await show('WithdrawalPauses', { canDecide: false }, handlers, async (page, api) => {
    assert.match(page.text(), /₦1,600\.00\. Last good rate: ₦1,450\.00 \(up 10\.3%\)/); assert.match(page.text(), /Entered by ada@example\.test/); assert.match(page.text(), /Check every digit/); await page.press('Approve'); assert.equal(api.posts('/approve').length, 0);
    await page.set(field(page, '-code'), '123456'); await page.press('Approve and use'); assert.match(page.text(), /could not see if this was saved/); await page.press('Try again'); const [one, two] = api.posts('/approve').map(c => c.body); assert.deepEqual(one, two);
    assert.deepEqual(api.posts('/action-confirmations').map(c => c.body), [{ requestId: one.requestId, kind: 'rate_approve', details: { proposalId: other, rate: '1600.00' }, code: '123456' }]);
    assert.match(page.text(), /Approved\. The new rate is in use\. Payments: ₦1,624\.00/); assert.match(page.text(), /Entered by ada@example\.test, approved by ben@example\.test/); assert.doesNotMatch(page.text(), /are paused/);
  });
  now = paused; authenticator = { authenticator: 'missing', readyFrom: null };
  await show('WithdrawalPauses', { canDecide: true }, handlers, async page => { await page.press('Enter rate by hand'); assert.match(page.text(), /Set up your authenticator app/); assert.equal(page.button('Ask for approval').disabled, true); });
  now = { ...rate, paused: false, canSet: false, last }; await show('WithdrawalPauses', { canDecide: true }, handlers, async page => assert.equal(page.button('Enter rate by hand'), undefined));
});
test('the security log explains the new events in plain words', () => {
  const { noticeCopy, noticeLink } = source(lib + 'admin-security.ts', { session: { sessionFetch: async () => {} } }), text = (kind, detail) => noticeCopy({ kind, detail, actor: null }).join(' ');
  assert.match(text('rate_problem', { reason: 'rate_too_old' }), /24 hours old\. New ones wait for a good rate/); assert.match(text('rate_check_failed', { reason: 'check_failed' }), /rate check failed No usable answer came back\. The last good rate stays/); assert.match(text('rate_set_by_hand', { rate: 1470.5, previousRate: 1450 }), /₦1470\.5\. Before: ₦1450/); assert.match(text('rate_approval_needed', { rate: 1470.5 }), /waiting for your approval/); assert.equal(noticeLink('rate_approval_needed'), '/admin/security#rate'); assert.match(text('dispute_opened', { reference: 'r1', held: 1 }), /r1 are stopped/); assert.match(text('dispute_opened', { reference: 'r1', held: 0 }), /does not match/);
  assert.match(text('dispute_closed', { reference: 'r1', resolution: 'declined' }), /stay stopped/); assert.equal(noticeLink('card_return_needed'), '/admin/review');
});
