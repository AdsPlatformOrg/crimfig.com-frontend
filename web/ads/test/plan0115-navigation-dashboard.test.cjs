const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadWorkspaceNavigation() {
  const sourcePath = path.resolve(__dirname, '../src/lib/workspace-navigation.ts');
  const source = fs.readFileSync(sourcePath, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;

  const iconProxy = new Proxy(
    {},
    {
      get: (_target, prop) => () => String(prop),
    },
  );
  const moduleExports = {};
  vm.runInNewContext(compiled, {
    exports: moduleExports,
    require: (id) => {
      if (id === 'lucide-react') return iconProxy;
      return {};
    },
  });
  return moduleExports;
}

const labels = items => Array.from(items, item => item.label);
const pages = items => Array.from(items).flatMap(item => Array.from(item.tabs ?? [item]));
const origins = { auth: 'https://auth.example.test', billing: 'https://billing.example.test' };

test('Advertiser Studio has seven menu items, and none is an action or a coming soon page', () => {
  const { workspaceNavigation, resolveWorkspaceContext } = loadWorkspaceNavigation();
  const items = workspaceNavigation('advertiser');
  assert.deepEqual(labels(items), ['Home', 'Campaigns', 'Reports', 'Wallet', 'Rewards', 'Support', 'Help']);
  for (const href of ['/campaigns/new', '/conversions', '/notifications', '/publisher/rewards']) assert.equal(pages(items).some(page => page.href === href), false, href);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/dashboard')), ['advertiser', 'dashboard']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/campaigns/123/edit')), ['advertiser', 'campaigns']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/advertiser/rewards', 'promoter')), ['advertiser', 'advertiser_rewards']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/settings')), ['advertiser', ''], 'a page outside the menu marks nothing');
});

test('Publisher Hub has eight menu items and keeps its other pages under the right one', () => {
  const { workspaceNavigation, resolveWorkspaceContext } = loadWorkspaceNavigation();
  const items = workspaceNavigation('promoter', undefined, origins);
  assert.deepEqual(labels(items), ['Home', 'Websites', 'Reports', 'Payouts', 'AdStation', 'Rewards', 'Support', 'Help']);
  assert.equal(items.find(item => item.id === 'payouts').href, 'https://billing.example.test/payouts');
  for (const [path, page] of [['/publisher', 'promoter_dashboard'], ['/publisher/quality', 'quality'], ['/publisher/ad-network/get-started', 'promoter_dashboard'],
    ['/publisher/websites/1/slots/new', 'websites'], ['/publisher/adstation/setup', 'adstation']]) {
    assert.deepEqual(Array.from(resolveWorkspaceContext(path)), ['promoter', page], path);
  }
});

test('Admin keeps every page it had, with the same roles', () => {
  const { workspaceNavigation, resolveWorkspaceContext } = loadWorkspaceNavigation();
  const all = workspaceNavigation('admin', ['super_admin'], origins);
  assert.deepEqual(labels(all), ['Home', 'Reviews', 'Support', 'Websites and slots', 'House ads', 'Ad checks', 'Reports', 'Rewards', 'Access', 'Billing admin', 'Security', 'System']);
  // Copied from the menu this one replaced.
  const ads = ['super_admin', 'ads_admin'], review = [...ads, 'ads_reviewer'], campaigns = [...review, 'ads_manager', 'ads_support'], finance = ['super_admin', 'ads_finance'];
  const reports = [...ads, 'ads_finance', 'ads_support', 'report_auditor', 'report_contact_reveal'];
  const before = {
    '/admin/overview': [...reports, 'ads_reviewer', 'ads_manager'], '/admin/access': ['super_admin'], '/admin/env-keys': ['super_admin'],
    'https://billing.example.test/admin': ['super_admin'], 'https://billing.example.test/admin/security': ['super_admin'], '/admin/reports': reports, '/admin/rewards/controls': finance, '/admin/rewards/cfig': finance,
    '/admin/rewards/cfig/policies': finance, '/admin/rewards/cfig/reserve': finance, '/admin/moderation': campaigns, '/admin/campaigns/readiness': campaigns,
    '/admin/websites/review': review, '/admin/auction-logs': review, '/admin/adstation': ads, '/admin/house-ads': ads, '/admin/house-ads/performance': ads,
    '/admin/ad-feedback': ads, '/admin/click-audit': ads, '/admin/websites': ads, '/admin/ad-slots': ads, '/admin/traffic-quality': [...ads, 'ads_finance'],
    '/admin/support': ['super_admin', 'ads_support'], '/admin/tests': ads,
  };
  for (const role of ['super_admin', 'ads_admin', 'ads_reviewer', 'ads_manager', 'ads_support', 'ads_finance', 'report_auditor', 'report_contact_reveal', 'billing_admin']) {
    const shown = pages(workspaceNavigation('admin', [role], origins)).map(page => page.href).filter(href => !href.startsWith(origins.auth)).sort();
    assert.deepEqual(shown, Object.keys(before).filter(href => before[href].includes(role)).sort(), role);
  }
  assert.equal(workspaceNavigation('admin', [], origins).length, 0);
  // An item opens the first tab this person may see.
  assert.equal(workspaceNavigation('admin', ['ads_finance'], origins).find(item => item.id === 'ad_checks').href, '/admin/traffic-quality');
  for (const page of pages(all).filter(page => page.href.startsWith('/'))) assert.deepEqual(Array.from(resolveWorkspaceContext(page.href)), ['admin', page.id], page.href);
});

test('Ads Fund Wallet opens a separate Billing tab with an explicit Ads entry marker', () => {
  const ledger = fs.readFileSync(path.resolve(__dirname, '../src/components/console/billing/BillingLedger.tsx'), 'utf8');
  assert.match(ledger, /<a href=\{new URL\('\/dashboard\?funding_source=ads', billingBase\)\.href\} target="_blank" rel="noopener noreferrer">[^]*?<span>Fund Wallet<\/span>/);
});

test('Advertiser ConsoleDashboard renders 3 headline KPI cards with validClicks and Additional Details', () => {
  const dashSource = fs.readFileSync(
    path.resolve(__dirname, '../src/components/console/ConsoleDashboard.tsx'),
    'utf8',
  );
  for (const key of ['adSpend', 'impressions', 'clicks', 'additionalDetails', 'billedCtr']) assert.ok(dashSource.includes(`copy.${key}`), key);
  assert.match(dashSource, /validClicks/);
  assert.doesNotMatch(dashSource, /AdvertiserMilestonesCard|Hovers, Touches|Observed &amp; Billed Clicks/);
  assert.equal(/Observed clicks<\/span>/.test(dashSource), false);
});

test('ProtectedWorkspace uses 3 skeleton cards for /dashboard and 4 for /publisher', () => {
  const source = fs.readFileSync(
    path.resolve(__dirname, '../src/components/ProtectedWorkspace.tsx'),
    'utf8',
  );
  assert.match(source, /pathname === ["']\/dashboard["'] \? 3 : pathname === ["']\/publisher["'] \? 4 : 0/);
});

test('PromoterDashboard and AdStation gating UI enforce honest states', () => {
  const promoterDash = fs.readFileSync(
    path.resolve(__dirname, '../src/components/console/promoter/PromoterDashboard.tsx'),
    'utf8',
  );
  assert.match(promoterDash, /Earnings/);
  assert.match(promoterDash, /Impressions/);
  assert.match(promoterDash, /Clicks/);
  assert.match(promoterDash, /Acquisitions/);
  assert.match(promoterDash, /Unavailable/);

  const adstation = fs.readFileSync(
    path.resolve(__dirname, '../src/components/console/adstation/AdStationWorkspace.tsx'),
    'utf8',
  );
  assert.match(adstation, /Website approval/);
  assert.doesNotMatch(adstation, /Submit for Review|submit-review/);
  assert.match(adstation, /Go Live/);
});

test('one support request keeps the Support menu item and the chosen workspace', () => {
  const { resolveWorkspaceContext } = loadWorkspaceNavigation();
  assert.deepEqual(Array.from(resolveWorkspaceContext('/support/1', 'promoter')), ['promoter', 'support']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/support/1')), ['advertiser', 'support']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/admin/support/1')), ['admin', 'admin_support']);
});
