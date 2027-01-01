const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
// React looks for a page when it loads.
const blank = new JSDOM(''); Object.assign(global, { window: blank.window, document: blank.window.document });
const React = require('react');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('./fixtures/ui-components.cjs');

const contact = { id: '00000000-0000-4000-8000-000000000001', email: 'p***@example.test', phone: '***78', has_email: true, has_phone: true };
const entry = { position: '1', actor_id: null, actor_roles: [], action: 'report.admin', outcome: 'denied', created_at: '2027-01-01T00:00:00Z', correlation_id: 'c1', reason_code: 'ACCESS_DENIED' };
const snapshot = { identityVersion: 1 };

async function open(view, roles, status = 200) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/admin/reports' });
  const prior = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const tags = names => Object.fromEntries(Object.entries(names).map(([name, tag]) => [name, ({ variant, size, ...props }) => React.createElement(tag, props)]));
  const calls = [], query = new URLSearchParams({ view }), router = { push() {} };
  const { default: Page } = loadSource('app/(workspace)/admin/reports/page.tsx', {
    'next/link': { __esModule: true, default: props => React.createElement('a', props) },
    'next/navigation': { useRouter: () => router, useSearchParams: () => query },
    'components/SessionGate': { useSessionSnapshot: () => snapshot },
    'lib/session': { sessionFetch: async url => {
      calls.push(url);
      if (url.endsWith('/staff-status')) return { ok: true, status: 200, json: async () => ({ status: 'success', data: { isStaff: true, roles } }) };
      return { ok: status === 200, status, json: async () => ({ status: 'success', data: url.includes('/contacts') ? [contact] : [entry] }) };
    } },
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
  const contacts = await open('contacts', ['super_admin']);
  assert.deepEqual(contacts.closed, []);
  assert.match(contacts.text, /p\*\*\*@example\.test/);
  assert.equal(contacts.buttons.some(label => /^Show /.test(label)), false, 'showing a full contact keeps its own role');
  const access = await open('access', ['super_admin']);
  assert.match(access.text, /report\.admin/);
});

test('a refused report names the missing access and who can give it', async () => {
  const access = await open('access', ['ads_admin']);
  assert.match(access.text, /You need Platform Admin or Report Auditor to open this report\. An admin with Manage admin access can give it to you\./);
  assert.ok(access.closed.includes('Report Access Audit'));
  assert.equal(access.calls.some(url => url.includes('/admin/reports/')), false);
  const contacts = await open('contacts', ['ads_finance']);
  assert.match(contacts.text, /You need Platform Admin, Ads Administrator, Ads Support or Report Auditor/);
});

test('a refusal from the server says the same; another failure does not', async () => {
  assert.match((await open('access', ['super_admin'], 403)).text, /You need Platform Admin or Report Auditor/);
  const failed = await open('access', ['super_admin'], 503);
  assert.match(failed.text, /could not be loaded/); assert.doesNotMatch(failed.text, /You need/);
});
