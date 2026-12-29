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

test('Negative: Advertiser Studio sidebar must not expose Create Campaign or AdStation', () => {
  const { workspaceNavigation } = loadWorkspaceNavigation();
  const advertiserGroups = workspaceNavigation('advertiser');
  const allItems = advertiserGroups.flatMap((g) => g.items.flatMap((i) => i.children || [i]));
  const labels = allItems.map((i) => i.label);
  const hrefs = allItems.map((i) => i.href);

  assert.equal(labels.includes('Create Campaign'), false);
  assert.equal(hrefs.includes('/campaigns/new'), false);
  assert.equal(
    advertiserGroups.some((g) => g.title === 'AdStation'),
    false,
  );
  assert.equal(
    allItems.some((i) => String(i.href).includes('/adstation')),
    false,
  );
});

test('Advertiser Studio uses Ads Console nomenclature with Dashboard and My Ad Campaigns', () => {
  const { workspaceNavigation, resolveWorkspaceContext } = loadWorkspaceNavigation();
  const advertiserGroups = workspaceNavigation('advertiser');
  const adsConsole = advertiserGroups.find((g) => g.title === 'Ads Console');
  assert.ok(adsConsole, 'Ads Console group should exist');
  assert.deepEqual(
    Array.from(adsConsole.items, (i) => i.label),
    ['Dashboard', 'My Ad Campaigns', 'Advertiser Rewards', 'Reports', 'Conversion Tracking',
      'Billing & Wallet', 'User Profile', 'Settings', 'Notifications', 'Help & Support', 'How to Use', 'FAQs'],
  );

  assert.deepEqual(Array.from(resolveWorkspaceContext('/dashboard')), ['advertiser', 'dashboard']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/campaigns')), ['advertiser', 'campaigns']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/advertiser/rewards', 'promoter')), ['advertiser', 'advertiser_rewards']);
  assert.equal(workspaceNavigation('promoter').flatMap((group) => group.items).some((item) => item.id === 'advertiser_rewards'), false);
});

test('Publisher Hub hierarchy contains Overview, CrimFig Ad Network, and AdStation Control Center', () => {
  const { workspaceNavigation, resolveWorkspaceContext } = loadWorkspaceNavigation();
  const promoterGroups = workspaceNavigation('promoter');
  const titles = promoterGroups.map((g) => g.title);

  assert.ok(titles.includes('Publisher Hub'));
  assert.ok(titles.includes('CrimFig Ad Network'));
  assert.ok(titles.includes('AdStation'));

  const promoterHub = promoterGroups.find((g) => g.title === 'Publisher Hub');
  assert.deepEqual(
    Array.from(promoterHub.items, (i) => i.label),
    ['Overview'],
  );

  const adNetwork = promoterGroups.find((g) => g.title === 'CrimFig Ad Network');
  assert.deepEqual(
    Array.from(adNetwork.items, (i) => i.label),
    ['Dashboard', 'Websites & Ad Slots', 'Mobile Apps', 'Affiliate Links', 'Setup Guide', 'Reports'],
  );

  const adstation = promoterGroups.find((g) => g.title === 'AdStation');
  assert.deepEqual(
    Array.from(adstation.items, (i) => i.label),
    ['Control Center', 'Choose a slot'],
  );

  assert.deepEqual(Array.from(resolveWorkspaceContext('/publisher')), ['promoter', 'promoter_dashboard']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/publisher/ad-network')), ['promoter', 'ad_network_dashboard']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/publisher/ad-network/get-started')), ['promoter', 'ad_network_overview_guide']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/publisher/adstation')), ['promoter', 'adstation']);
  assert.deepEqual(Array.from(resolveWorkspaceContext('/publisher/adstation/setup')), ['promoter', 'adstation_setup']);
});

test('Advertiser navigation uses one group with regular spacing and one Billing & Wallet entry', () => {
  const { workspaceNavigation } = loadWorkspaceNavigation();
  const groups = workspaceNavigation('advertiser');
  assert.deepEqual(Array.from(groups, group => group.title), ['Ads Console']);
  const billing = groups.flatMap(group => group.items).filter(item => item.href === '/billing');
  assert.equal(billing.length, 1);
  assert.equal(billing[0].label, 'Billing & Wallet');
});

test('Sidebar uses a separate mobile dialog and preserves compact desktop touch sizing', () => {
  const shell = fs.readFileSync(path.resolve(__dirname, '../src/components/console/AdsConsoleShell.tsx'), 'utf8');
  const sidebar = fs.readFileSync(path.resolve(__dirname, '../src/components/DashboardSidebar.tsx'), 'utf8');
  const styles = fs.readFileSync(path.resolve(__dirname, '../src/components/DashboardSidebar.module.css'), 'utf8');
  assert.doesNotMatch(sidebar, /document\.body\.style|>Collapse Sidebar</);
  assert.doesNotMatch(shell, /switchAppLink/);
  assert.match(shell, /<DialogTrigger asChild>/);
  assert.match(shell, /<DialogPanel/);
  assert.match(sidebar, /<DialogClose asChild>/);
  assert.match(styles, /min-height: 44px/);
  assert.match(styles, /min-height: 34px/);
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

test('PromoterDashboard, Affiliate gating, and AdStation gating UI enforce honest states', () => {
  const promoterDash = fs.readFileSync(
    path.resolve(__dirname, '../src/components/console/promoter/PromoterDashboard.tsx'),
    'utf8',
  );
  assert.match(promoterDash, /Earnings/);
  assert.match(promoterDash, /Impressions/);
  assert.match(promoterDash, /Clicks/);
  assert.match(promoterDash, /Acquisitions/);
  assert.match(promoterDash, /Unavailable/);

  const individuals = fs.readFileSync(
    path.resolve(__dirname, '../src/components/console/promoter/PromoterIndividualsView.tsx'),
    'utf8',
  );
  assert.doesNotMatch(individuals, /72-hour clearance hold/);
  assert.match(individuals, /Coming Soon/);

  const adstation = fs.readFileSync(
    path.resolve(__dirname, '../src/components/console/adstation/AdStationWorkspace.tsx'),
    'utf8',
  );
  assert.match(adstation, /Website approval/);
  assert.doesNotMatch(adstation, /Submit for Review|submit-review/);
  assert.match(adstation, /Go Live/);
});

test('Billing admin is in the Admin Console menu for Platform Admins only', () => {
  const { workspaceNavigation, resolveWorkspaceContext } = loadWorkspaceNavigation();
  const find = (role, grants) => workspaceNavigation(role, grants, 'https://billing.example.test')
    .flatMap((group) => group.items).find((item) => item.id === 'billing_admin');
  for (const [role, grants] of [['admin', []], ['admin', ['ads_admin', 'ads_finance', 'ads_support']], ['advertiser', ['super_admin']], ['promoter', ['super_admin']]]) {
    assert.equal(find(role, grants), undefined, role + ' ' + grants);
  }
  assert.equal(find('admin', ['super_admin']).href, 'https://billing.example.test/admin');
  assert.deepEqual(Array.from(resolveWorkspaceContext('/admin/access')), ['admin', 'platform_access']);
});
