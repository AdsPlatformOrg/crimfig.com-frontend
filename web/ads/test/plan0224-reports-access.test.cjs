const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React looks for a page when it loads.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document });
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('./fixtures/ui-components.cjs');

const shared = loadSource('../../../shared/ui/admin-access.tsx');

const contact = { id: '00000000-0000-4000-8000-000000000001', email: 'p***@example.test', phone: '***78', has_email: true, has_phone: true };
const entry = { position: '1', actor_id: null, actor_roles: [], action: 'report.admin', outcome: 'denied', created_at: '2027-01-01T00:00:00Z', correlation_id: 'c1', reason_code: 'ACCESS_DENIED' };
const snapshot = { identityVersion: 1 };

/** The server's answer for a few kinds of admin. */
const all = ['admin_reports', 'report_delivery', 'report_finance', 'report_contacts', 'report_access'];
const needs = { report_access: 'Platform Admin or Report Auditor', report_contacts: 'Platform Admin, Ads Administrator, Ads Support or Report Auditor' };
const PLATFORM = { open: all }, ADS = { open: all.filter(id => !['report_finance', 'report_access'].includes(id)) }, FINANCE = { open: ['admin_reports', 'report_finance'] };

async function open(view, { open: pages }, status = 200) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/admin/reports' });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const tags = names => Object.fromEntries(Object.entries(names).map(([name, tag]) => [name, ({ variant, size, ...props }) => React.createElement(tag, props)]));
  let access = { staff: true, open: pages, needs, givers: ['Ada', 'Ben'] };
  const calls = [], query = new URLSearchParams({ view }), router = { push() {} };
  const { default: Page } = loadSource('app/(workspace)/admin/reports/page.tsx', {
    'next/link': { __esModule: true, default: props => React.createElement('a', props) },
    'next/navigation': { useRouter: () => router, useSearchParams: () => query },
    'components/SessionGate': { useSessionSnapshot: () => snapshot },
    'lib/session': { sessionFetch: async url => {
      calls.push(url);
      return { ok: status === 200, status, json: async () => ({ status: 'success', data: url.includes('/contacts') ? [contact] : [entry] }) };
    } },
    'ui/admin-access': { useAdminAccess: () => { const [value, set] = React.useState(access); return { access: value, refresh: () => set(access = { ...access, open: [] }) }; }, missingAccess: shared.missingAccess },
    'components/ui/button': tags({ Button: 'button' }), 'components/ui/input': tags({ Input: 'input' }),
    'components/ui/action-feedback': { ActionFeedback: () => null },
    'components/ui/table': tags({ Table: 'table', TableHeader: 'thead', TableBody: 'tbody', TableRow: 'tr', TableHead: 'th', TableCell: 'td' }),
    'datetime/DateTime': { DateTime: () => null }, 'datetime/dates': { formatDayRange: () => '' },
    'localization/LocalizationProvider': { useLanguage: () => ({ locale: 'en' }) },
  });
  const root = createRoot(document.getElementById('root'));
  try {
    await React.act(async () => root.render(React.createElement(Page)));
    await React.act(async () => new Promise(done => setTimeout(done)));
    const all = selector => [...document.querySelectorAll(selector)].map(item => item.textContent);
    return { text: document.body.textContent, links: all('nav a'), closed: all('nav [aria-disabled]'), buttons: all('button'), calls };
  } finally { await React.act(async () => root.unmount()); Object.assign(global, prior); dom.window.close(); }
}

test('a Platform Admin opens every report; contacts stay hidden', async () => {
  const contacts = await open('contacts', PLATFORM);
  assert.deepEqual(contacts.closed, []);
  assert.match(contacts.text, /p\*\*\*@example\.test/);
  assert.equal(contacts.buttons.some(label => /^Show /.test(label)), false, 'showing a full contact keeps its own role');
  const access = await open('access', PLATFORM);
  assert.match(access.text, /report\.admin/);
});

test('a refused report names the missing access and who can give it', async () => {
  const access = await open('access', ADS);
  assert.match(access.text, /You need Platform Admin or Report Auditor\. Ada or Ben can give it to you\./);
  assert.ok(access.closed.includes('Report Access Audit'));
  assert.equal(access.calls.some(url => url.includes('/admin/reports/')), false);
  const contacts = await open('contacts', FINANCE);
  assert.match(contacts.text, /You need Platform Admin, Ads Administrator, Ads Support or Report Auditor/);
});

test('a refusal from the server says the same; another failure does not', async () => {
  assert.match((await open('access', PLATFORM, 403)).text, /You need Platform Admin or Report Auditor/);
  const failed = await open('access', PLATFORM, 503);
  assert.match(failed.text, /could not be loaded/); assert.doesNotMatch(failed.text, /You need/);
});
