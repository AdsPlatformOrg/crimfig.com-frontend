// Ads and Billing pages use the shared dates: server times in the viewer's zone, calendar days never shifted.
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { join, relative, sep } = require('node:path');
const { test } = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { loadSource } = require('./fixtures/load-source.cjs');

const web = join(__dirname, '../..');
const files = ['ads', 'billing'].flatMap(app => readdirSync(join(web, app, 'src'), { recursive: true })
  .filter(name => /\.tsx?$/.test(name)).map(name => join(web, app, 'src', name)));
const find = pattern => files.flatMap(file => readFileSync(file, 'utf8').split('\n')
  .flatMap((line, index) => pattern.test(line) ? [relative(web, file).split(sep).join('/') + ':' + (index + 1) + ' ' + line.trim().slice(0, 90)] : []));

test('no page formats a date itself', () => {
  const own = find(/toLocale(Date|Time)String\(|new Date\([^)]*\)+\.to(LocaleString|ISOString|String)\(|Intl\.DateTimeFormat\(|dateTime\.format/)
    // Not displayed: the Lagos "today" for report presets, query ranges and form values.
    .filter(line => !/^ads\/src\/lib\/daily-reports\.ts|DisputesTab\.tsx:\d+ const \[period|AdminPerformanceView\.tsx:\d+ e\.target\.value|endsAt:new Date\(endsAt\)/.test(line));
  assert.deepEqual(own, []);
});

test('no page prints a raw server time or cuts one into a date', () => {
  assert.deepEqual(find(/(?<!value=\{[\w.]*)[sS]erverTime\}|expiresAt\} UTC|asOf\} ·|slice\(0, 16\)\.replace\('T'/), []);
});

const ui = require('./fixtures/load-source.cjs');
const zone = process.env.TZ;
function render(file, name, props, account = 'America/New_York') {
  process.env.TZ = 'Asia/Tokyo';
  try {
    const plain = tag => ({ children }) => React.createElement(tag, null, children);
    const module = loadSource(file, {
      LocalizationProvider: { useLanguage: () => ({ locale: 'en', timeZone: account }) },
      '../ui': { ...ui, Card: plain('section') }, 'lib/session': {}, 'lib/ads-api-client': {},
    });
    return renderToStaticMarkup(React.createElement(module[name], props));
  } finally {
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  }
}

test('a readiness check shows its server time in the account zone, with Lagos time hidden', () => {
  const html = render('components/console/DeliveryReadinessPanel.tsx', 'DeliveryReadinessPanel', {
    report: { version: 1, evaluatedAt: '2026-12-28T23:30:05Z', gates: [] },
  });
  assert.match(html, /28 Dec 2026, 18:30/);
  assert.match(html, /data-ref-date="2026-12-29T00:30:05\+01:00"/);
  assert.doesNotMatch(html.replace(/data-ref-date="[^"]*"/g, ''), /29 Dec|WAT/);
});

test('billing transactions keep the server time, and reject one that is not a time', async () => {
  const row = { id: '1', type: 'wallet_fund', status: 'completed', description: 'Wallet deposit', reference: null, amountUsdCents: 500, amountNgnKobo: null };
  const load = createdAt => loadSource('../../billing/src/lib/funding-api.ts', {
    'lib/session': {}, './session': {},
    './billing-api': { billingData: async () => ({ items: [{ ...row, createdAt }], total: 1 }) },
  }).loadTransactions();
  await assert.rejects(load('soon'), /invalid entry/);
  assert.equal((await load('2026-12-28T23:30:05.123Z'))[0].createdAt, '2026-12-28T23:30:05.123Z');
});
