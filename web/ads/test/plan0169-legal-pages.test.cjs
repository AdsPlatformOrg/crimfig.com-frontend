const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const ROOT = path.resolve(__dirname, '../../..');

function loadLegalModule() {
  const full = path.join(ROOT, 'shared/ui/legal/LegalPages.tsx');
  const code = ts.transpileModule(fs.readFileSync(full, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const exports = {};
  const iconStub = new Proxy({}, { get: (_t, k) => (props) => React.createElement('span', { 'data-icon': String(k), ...props }) });
  const deps = {
    react: React,
    '../origins': { helpUrl: () => 'https://ads.crimfig.com/help' },
    'lucide-react': iconStub,
    'next/link': { __esModule: true, default: ({ href, children, ...rest }) => React.createElement('a', { href, ...rest }, children) },
  };
  vm.runInNewContext(code, { exports, module: { exports }, require: (n) => deps[n] ?? require(n) });
  return exports;
}

test('Negative-first: PLAN-0169 legal pages omit unregistered street address, country/venue, and keep strictly essential cookies', () => {
  const { LegalDocumentPage } = loadLegalModule();
  for (const kind of ['terms', 'privacy', 'cookies', 'ad-policy', 'refund-policy', 'data-deletion']) {
    const html = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind, appName: 'CRIMFIG Ads' }));
    assert.doesNotMatch(html, /CrimFig Technologies|CrimFig\.com Inc\.|CrimFig Ecosystem Ltd|October 31, 2026|privacy@crimfig\.com|legal@crimfig\.com/i);
    assert.doesNotMatch(html, /Federal Republic of Nigeria|Delaware|cookie consent banner required/i);
    assert.match(html, /CRIMFIG/);
    // Each page carries the day its wording last changed.
    assert.match(html, kind === 'ad-policy' ? /December 30, 2026/ : kind === 'privacy' ? /January 2, 2027/ : /January 1, 2027/);
  }
  const cookiesHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'cookies', appName: 'CRIMFIG Ads' }));
  assert.match(cookiesHtml, /Strictly essential cookies/i);
  // The policies must not promise what the landing page tag no longer keeps.
  const privacyHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'privacy', appName: 'CRIMFIG Ads' }));
  assert.doesNotMatch(cookiesHtml + privacyHtml, /relies solely on strictly essential|no intrusive consent|plant third-party behavioral/);
  assert.match(cookiesHtml, /_gcl_au/);
  assert.match(privacyHtml, /only if you accept/);
  assert.match(privacyHtml, /If you choose to get CRIMFIG news, we share your email address and name with Mailchimp/);
});

test('Positive: PLAN-0169 legal docs contain exact owner policy rules and all 3 apps expose matching routes and footer links', () => {
  const { LegalDocumentPage, LEGAL_FOOTER_LINKS } = loadLegalModule();

  const termsHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'terms', appName: 'CRIMFIG Auth' }));
  assert.match(termsHtml, /18 years old/);
  assert.match(termsHtml, /Publishers were previously called Promoters\./);
  assert.match(termsHtml, /guardian permission and active supervision/);
  assert.match(termsHtml, /30 days/);
  assert.match(termsHtml, /support@crimfig\.com/);

  const adPolicyHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'ad-policy', appName: 'CRIMFIG Ads' }));
  assert.match(adPolicyHtml, /Adult or X-Rated content/);
  assert.match(adPolicyHtml, /HTTPS/);
  assert.match(adPolicyHtml, /malware/);
  assert.match(adPolicyHtml, /Help &amp; Support/);

  const refundHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'refund-policy', appName: 'CRIMFIG Billing' }));
  assert.match(refundHtml, /up to 30 days/);
  assert.match(refundHtml, /withdrawn 7 days after the payment/); assert.match(refundHtml, /back to that card, in naira, less the card processing fee/); assert.doesNotMatch(refundHtml.replace(/<[^>]*>/g, " "), /immediately|monierate|parallel|1\.5/i);
  assert.match(refundHtml, /you still owe the amount spent/);

  const privacyHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'privacy', appName: 'CRIMFIG Auth' }));
  assert.match(privacyHtml, /within 30 days/);
  assert.match(privacyHtml, /up to 6 years/);
  assert.match(privacyHtml, /UK GDPR/);

  const deletionHtml = renderToStaticMarkup(React.createElement(LegalDocumentPage, { kind: 'data-deletion', appName: 'CRIMFIG Ads' }));
  assert.match(deletionHtml, /30 days/);
  assert.match(deletionHtml, /up to 6 years/);

  for (const appDir of ['web/ads', 'web/auth', 'web/billing']) {
    for (const item of [...LEGAL_FOOTER_LINKS, { href: '/terms-of-use' }]) {
      const routeFile = path.join(ROOT, appDir, 'src/app', item.href.replace(/^\//, ''), 'page.tsx');
      assert.equal(fs.existsSync(routeFile), true, `Missing ${routeFile}`);
    }
    const footerSrc = fs.readFileSync(path.join(ROOT, appDir, 'src/components/landing/LandingFooter.tsx'), 'utf8');
    assert.match(footerSrc, /LegalFooterLinks/);
    assert.match(footerSrc, /(?:©|&copy;) .*CRIMFIG/);
    assert.doesNotMatch(footerSrc, /CrimFig Technologies|CrimFig\.com Inc\.|CrimFig Ecosystem Ltd\./i);
  }
});
