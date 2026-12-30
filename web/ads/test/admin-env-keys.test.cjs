const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { JSDOM } = require('jsdom');
const { createRoot } = require('react-dom/client');
const { loadSource } = require('./fixtures/load-source.cjs');

const row = (key, values) => ({ key, service: 'Billing', purpose: 'Test purpose.', minimum: 2, available: true, admins: [], unknown: 0, ...values });
const admin = (email, active = true) => ({ email, active });
const ok = data => ({ ok: true, status: 200, json: async () => ({ status: 'success', data }) });

async function show(sessionFetch, check) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/admin/env-keys' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { AdminEnvKeysView } = loadSource('components/console/AdminEnvKeysView.tsx', { 'lib/session': { sessionFetch }, './session': { sessionFetch }, 'next/navigation': {} });
  const root = createRoot(document.getElementById('root'));
  try { await React.act(async () => root.render(React.createElement(AdminEnvKeysView))); await check(); }
  finally { await React.act(async () => root.unmount()); dom.window.close(); }
}
const rowText = name => [...document.querySelectorAll('tbody tr')].find(item => item.textContent.includes(name)).textContent;

test('each key shows its admins and says plainly what is wrong', async () => {
  await show(async () => ok([
    row('FULL', { admins: [admin('ada@example.test'), admin('ben@example.test')] }),
    row('EMPTY', {}),
    row('OPTIONAL', { minimum: 0 }),
    row('FEW', { admins: [admin('ada@example.test')], unknown: 1 }),
    row('LEFT', { admins: [admin('ada@example.test'), admin('ben@example.test'), admin('gone@example.test', false)] }),
    row('DOWN', { available: false }),
  ]), async () => {
    assert.match(rowText('FULL'), /ada@example\.test.*ben@example\.test.*Has enough admins/);
    assert.match(rowText('EMPTY'), /No admins.*Empty, needs 2 admins/);
    assert.match(rowText('OPTIONAL'), /Empty, optional/);
    assert.match(rowText('FEW'), /1 entry matches no account.*Needs 2 active admins, has 1/);
    assert.match(rowText('LEFT'), /gone@example\.test \(not an active admin for this key\).*Has an entry to fix/);
    assert.match(rowText('DOWN'), /Billing could not be reached.*Not known/);
    assert.doesNotMatch(rowText('DOWN'), /No admins|Empty/);
  });
});

test('a refusal shows no list, and a failed refresh keeps the old one and says so', async () => {
  await show(async () => ({ ok: false, status: 403 }), async () => {
    assert.match(document.body.textContent, /do not have permission/);
    assert.equal(document.querySelector('table'), null);
  });
  let calls = 0;
  await show(async () => calls++ ? { ok: false, status: 500 } : ok([row('FULL', { admins: [admin('ada@example.test')] })]), async () => {
    await React.act(async () => document.querySelector('button').click());
    assert.match(document.body.textContent, /could not be loaded.*last successful load/);
    assert.match(rowText('FULL'), /ada@example\.test/);
  });
});

test('a refresh that misses a service is a warning, not a success', async () => {
  for (const [available, expected] of [[true, /List refreshed$/], [false, /not every service could be reached/]]) {
    await show(async () => ok([row('KEY', { available })]), async () => {
      await React.act(async () => document.querySelector('button').click());
      assert.match(document.querySelector('.cf-alert-title').textContent, expected);
    });
  }
});

test('only Platform Admins see the link', () => {
  const { workspaceNavigation } = loadSource('lib/workspace-navigation.ts');
  const links = role => workspaceNavigation('admin', [role]).flatMap(item => item.tabs ?? [item]).map(page => page.href);
  assert.ok(links('super_admin').includes('/admin/env-keys'));
  for (const role of ['ads_admin', 'ads_finance', 'ads_support']) assert.ok(!links(role).includes('/admin/env-keys'));
});
