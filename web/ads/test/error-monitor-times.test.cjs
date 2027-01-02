// The error monitor says when each error last happened, in the viewer's own zone.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');
const { loadSource } = require('./fixtures/load-source.cjs');

const h = React.createElement;
const group = (id, occurrenceCount) => ({
  id, fingerprint: id, environment: 'production', service: 'auth-api', source: 'api', httpMethod: 'GET', normalizedRoute: '/api/v1/' + id, statusCode: 401,
  severity: 'low', errorCategory: 'HTTP', safeSummary: 'Not signed in', isFinancialRoute: false, financialCategory: null, emailEligibility: 'excluded_by_policy',
  exclusionReason: null, notificationState: 'none', emailStatusLabel: 'Monitor only', occurrenceCount, sampledOccurrenceCount: 1, windowSuppressedCount: 0,
  firstSeenAt: '2027-01-01T08:05:00.000Z', lastSeenAt: '2027-01-02T09:10:20.358Z', lastRequestId: null, railwayLogUrl: null,
});
const plain = tag => ({ children, asChild: _a, variant: _v, size: _s, ...props }) => h(tag, props, children);

test('each error shows when it was last seen, and first seen only when it happened more than once', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://auth.example.test/admin/error-monitor', pretendToBeVisual: true });
  const values = { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Element: dom.window.Element, Node: dom.window.Node, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = Object.fromEntries(Object.keys(values).map(name => [name, global[name]]));
  Object.assign(global, values);
  const root = require('react-dom/client').createRoot(document.getElementById('root'));
  try {
    const request = async url => {
      const errors = String(url).includes('/errors');
      return { ok: true, status: 200, json: async () => ({ data: errors ? { groups: [group('once', 1), group('often', 141)], items: [group('once', 1), group('often', 141)] } : null }) };
    };
    const { ErrorMonitorView } = loadSource('../../auth/src/components/ErrorMonitorView.tsx', {
      LocalizationProvider: { useLanguage: () => ({ locale: 'en', timeZone: 'Africa/Lagos' }) },
      './ErrorRequestDiagnostics': { ErrorRequestDiagnostics: () => null },
      './AuthAdminGuard': { AuthAdminGuard: ({ children }) => children },
      './ThemeSwitcher': { ThemeSwitcher: () => null },
      '../lib/consent': { consentSession: () => ({ request }) },
      './ui': { Badge: plain('span'), Button: plain('button'), Card: plain('section'), Input: plain('input') },
      'next/link': { __esModule: true, default: plain('a') },
    });
    await React.act(async () => root.render(h(ErrorMonitorView)));
    await React.act(async () => new Promise(done => setTimeout(done, 20)));
    const card = route => [...document.querySelectorAll('section')].find(item => item.textContent.includes('/api/v1/' + route));
    assert.match(card('often').textContent, /Last seen 2 Jan 2027, 10:10/);
    assert.match(card('often').textContent, /First seen 1 Jan 2027, 09:05/);
    assert.match(card('once').textContent, /Last seen 2 Jan 2027, 10:10/);
    assert.doesNotMatch(card('once').textContent, /First seen/);
    if (process.env.SAVE_PREVIEW) require('node:fs').writeFileSync(process.env.SAVE_PREVIEW, document.getElementById('root').innerHTML);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, value] of Object.entries(previous)) if (value === undefined) delete global[name]; else global[name] = value;
  }
});
