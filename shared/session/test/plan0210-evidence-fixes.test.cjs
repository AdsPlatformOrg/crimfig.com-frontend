const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '../../..', file), 'utf8');

test('sign-in cards stay readable in dark mode', () => {
  const css = read('web/auth/src/app/globals.css');
  assert.match(css, /\.auth-entry\[data-theme="light"\] \{[^}]*--text-link:#d4143a/);
  // The same strength as the dark rules, so they must come later in the file.
  for (const kind of ['info', 'warning', 'success', 'destructive'])
    assert.ok(css.indexOf(`.auth-entry .cf-alert--${kind} {`) > css.indexOf(`[data-theme="dark"] .cf-alert--${kind} {`), kind);
});

test('phone cards are shared by Ads and Billing, and the two lists use them', () => {
  for (const app of ['ads', 'billing'])
    assert.match(read(`web/${app}/src/app/globals.css`), /shared\/ui\/styles\/table-cards\.css/);
  const billing = read('web/billing/src/components/console/TransactionHistory.tsx');
  assert.match(billing, /<Table phoneCards aria-label="All transactions">/);
  for (const label of ['Reference', 'Amount (NGN)', 'Naira for $1']) assert.ok(billing.includes(`data-label="${label}"`), label);
  // These three always show on a phone, so they need no caption.
  for (const cell of ['amount', 'date', 'status']) assert.ok(billing.includes(`data-phone="${cell}"`), cell);
  const websites = read('web/ads/src/components/console/promoter/PromoterWebsitesView.tsx');
  assert.match(websites, /scrollLabel="Registered websites" density="compact" phoneCards/);
  assert.doesNotMatch(websites, />Verification<\/TableHead>/);
});

test('old addresses go to the one right page', () => {
  assert.match(read('web/ads/next.config.ts'), /source: '\/quality', destination: '\/publisher\/quality'/);
  assert.match(read('web/billing/next.config.ts'), /source: '\/rewards\/leaderboard', destination: '\/rewards'/);
});

test('Billing shows payment help only where it is needed, and one button per empty page', () => {
  const billing = read('web/billing/src/components/console/BillingConsole.tsx');
  assert.match(billing, /activeTab === 'transactions' \|\| fundingCheck\.phase !== 'idle' \|\| requestRecovery\.phase !== 'none' \|\| fundAttemptUncertain\) && <details/);
  assert.doesNotMatch(billing, /Fund Wallet & Save Card|Link Bank Account/);
  assert.match(read('web/billing/src/lib/transaction-history.ts'), /transactionLabel\(row\.type\)/);
});

test('the ad slots page asks for a website first, and says so when websites did not load', () => {
  const slots = read('web/ads/src/app/(workspace)/publisher/slots/page.tsx');
  assert.match(slots, /websitesFailed \?[\s\S]*could not be loaded[\s\S]*Add a website first[\s\S]*action=new/);
});
