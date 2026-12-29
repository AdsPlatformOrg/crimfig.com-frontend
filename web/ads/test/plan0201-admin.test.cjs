// PLAN-0201 and PLAN-0202 phase 1: website approval, reasons, removed pages and the House ad form.
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');
const { loadSource } = require('./fixtures/ui-components.cjs');

const siteId = '22222222-2222-4222-8222-222222222222';
const adsPage = 'app/(workspace)/';
let ui, sent, reply, saves;
beforeEach(() => { ui = dom.page('https://ads.example.test/admin'); sent = []; saves = 0; reply = body => ({ status: 200, data: { id: siteId, policyStatus: body.decision } }); });
afterEach(() => ui.close());

const sessionFetch = async (path, init = {}) => {
  const body = init.body && JSON.parse(init.body);
  sent.push({ path, method: init.method ?? 'GET', body });
  const { status, data, meta } = reply(body, path);
  return { ok: status < 400, status, headers: { get: () => 'request-1' }, json: async () => ({ status: 'success', data, meta }) };
};
const stubs = { 'lib/session': { sessionFetch, dashboardSession: () => ({ getProfile: async () => ({ userId: 'staff' }) }) }, 'next/link': dom.link, 'next/navigation': { useRouter: () => ({ push() {}, back() {} }) } };
const review = props => ui.open('components/console/WebsitePolicyReview.tsx', 'WebsitePolicyReview',
  { websiteId: siteId, currentPolicy: 'pending_approval', policyRevision: 3, ownershipVerified: true, onSaved: () => saves++, ...props }, stubs);

test('approving takes one click and no reason', async () => {
  await review();
  await ui.click(ui.button('Approve website'));
  assert.deepEqual(sent.map(item => item.body), [{ decision: 'approved', expectedRevision: 3 }]);
  assert.equal(saves, 1);
  assert.match(ui.text(), /Website approved/);
});

test('approval is unavailable, with the reason shown, until ownership is verified', async () => {
  await review({ ownershipVerified: false });
  const approve = ui.button('Approve website');
  assert.equal(approve.disabled, true);
  assert.match(ui.window.document.getElementById(approve.getAttribute('aria-describedby')).textContent, /after its ownership is verified/);
  await ui.click(approve);
  assert.deepEqual(sent, []);
});

test('rejecting and suspending need a reason and a second click', async () => {
  await review({ currentPolicy: 'approved' });
  assert.equal(ui.button('Approve website'), undefined);
  await ui.click(ui.button('Suspend'));
  assert.equal(ui.button('Confirm: suspend').disabled, true);
  await ui.set(ui.named('Reason'), 'Another reason');
  assert.equal(ui.button('Confirm: suspend').disabled, true);
  await ui.set(ui.named('Write the reason'), '  Copied pages ');
  await ui.click(ui.button('Confirm: suspend'));
  assert.deepEqual(sent[0].body, { decision: 'suspended', reason: 'Copied pages', expectedRevision: 3 });

  await ui.click(ui.button('Reject'));
  await ui.set(ui.named('Reason'), 'The website breaks our ad policies');
  await ui.set(ui.named('Note'), 'Page /casino');
  await ui.click(ui.button('Confirm: reject'));
  assert.equal(sent[1].body.reason, 'The website breaks our ad policies: Page /casino');
});

test('a refused or unconfirmed decision is never shown as saved', async () => {
  await review();
  for (const [answer, message] of [[{ status: 409 }, /changed\. Reload/], [{ status: 403 }, /HTTP 403.*request-1/], [{ status: 200, data: { id: 'other', policyStatus: 'approved' } }, /did not confirm/]]) {
    reply = () => answer;
    await ui.click(ui.button('Approve website'));
    assert.match(ui.text(), message);
  }
  assert.equal(saves, 0);
  assert.doesNotMatch(ui.text(), /Website approved/);
});

test('slots: activating needs no reason, stopping one does', async () => {
  reply = () => ({ status: 200, data: { message: 'Done' } });
  const slot = { id: 'slot-1', slotTagId: 'cf-slot-1', slotType: 'network', installationStatus: 'verified', lifecycleStatus: 'paused' };
  const website = { id: siteId, verificationStatus: 'verified', verificationExpiresAt: '2027-12-01T00:00:00.000Z', policyStatus: 'approved' };
  const file = 'components/console/SlotLifecycleManagement.tsx';
  await ui.open(file, 'SlotLifecycleManagement', { slot, website }, stubs);
  await ui.click(ui.button('Activate slot'));
  assert.deepEqual(sent[0].body, { targetLifecycle: 'active' });
  await ui.click(ui.button('Suspend'));
  const confirm = ui.button('Confirm: suspend');
  assert.equal(confirm.disabled, true);
  await ui.set(ui.named('Reason'), 'The owner asked for this');
  await ui.click(confirm);
  assert.deepEqual(sent[1].body, { targetLifecycle: 'suspended', reason: 'The owner asked for this' });
});

test('Website Approvals opens on waiting websites, oldest first', async () => {
  reply = () => ({ status: 200, data: { items: [], total: 0 } });
  await ui.open('components/console/StaffWebsitesDataTable.tsx', 'StaffWebsitesDataTable', {}, stubs);
  const query = new URL(sent[0].path, 'https://ads.example.test').searchParams;
  assert.deepEqual(['policyStatus', 'sortBy', 'sortDirection'].map(name => query.get(name)), ['pending_approval', 'createdAt', 'asc']);
  assert.match(ui.text(), /No websites are waiting for approval/);
});

test('Auction Logs reads the campaign from the link before its first request', async () => {
  reply = () => ({ status: 200, data: { items: [], total: 0 } });
  ui.window.history.replaceState(null, '', '/admin/auction-logs?search=' + siteId);
  await ui.open(adsPage + 'admin/auction-logs/page.tsx', 'default', {}, stubs);
  assert.equal(sent.length, 1);
  assert.match(sent[0].path, new RegExp('search=' + siteId));
});

test('the House ad form asks for one size and an upload, and offers samples only when empty', async () => {
  const video = { id: 'v1', title: 'Old video', adType: 'video', videoUrl: 'https://cdn.example.test/a.mp4', format: 'video', width: 640, height: 360, destinationUrl: 'https://example.test', isActive: true };
  let items = [];
  reply = body => ({ status: 200, data: body ? {} : items, meta: { hasNext: false } });
  await ui.open('components/console/AdminHouseAdsView.tsx', 'AdminHouseAdsView', {}, stubs);
  assert.match(ui.text(), /Import the 27 prepared House samples/);
  await ui.click(ui.button('Add House Ad'));
  assert.doesNotMatch(ui.text(), /Image URL|Coming soon|Width \(px\)|Format|Custom/i);
  await ui.set(ui.named('Internal title'), 'New');
  await ui.set(ui.named('Size'), 'square');
  await ui.click(ui.button('Save creative'));
  assert.match(ui.text(), /Upload an image first/);
  assert.equal(sent.some(item => item.method === 'POST'), false);

  items = [video];
  await ui.reopen(); sent = [];
  await ui.open('components/console/AdminHouseAdsView.tsx', 'AdminHouseAdsView', {}, stubs);
  assert.doesNotMatch(ui.text(), /Import the 27/);
  await ui.click(ui.button('Edit / Preview'));
  assert.match(ui.text(), /Current size \(640 × 360 px\)/);
  await ui.click(ui.button('Save creative'));
  const saved = sent.find(item => item.method === 'PATCH').body;
  assert.deepEqual([saved.adType, saved.videoUrl, saved.width, saved.height, saved.format], ['video', video.videoUrl, 640, 360, 'video']);
});

test('removed pages are gone from the menu and old addresses lead somewhere useful', () => {
  const { workspaceNavigation } = loadSource('lib/workspace-navigation.ts', { 'lucide-react': new Proxy({}, { get: () => () => null }) });
  assert.doesNotMatch(JSON.stringify(workspaceNavigation('admin', ['super_admin', 'ads_admin', 'ads_finance'])), /disputes|Traffic Adjustments/);
  for (const [page, target] of [['admin/disputes', '/admin/traffic-quality'], ['marketplace', '/dashboard'], ['publisher/marketplace', '/publisher']]) {
    let to;
    loadSource(adsPage + page + '/page.tsx', { 'next/navigation': { redirect: value => { to = value; } } }).default();
    assert.equal(to, target);
    assert.ok(existsSync(join(__dirname, '../src/app/(workspace)', target.slice(1), 'page.tsx')), target);
  }
  const auth = readFileSync(join(__dirname, '../../auth/src/app/admin/page.tsx'), 'utf8');
  assert.doesNotMatch(auth, /Directory Service: Healthy|Audit Stream: Online/);
});

test('a rejected website shows the reason and can ask again; a suspended one cannot', async () => {
  const site = { id: siteId, domain: 'one.example.test', url: 'https://one.example.test', verificationToken: 't', verificationMethod: 'dns_txt', isVerified: true, verificationStatus: 'verified', policyStatus: 'rejected', reviewNote: 'The website is not finished' };
  const show = async current => {
    await ui.reopen(); sent = [];
    reply = () => ({ status: 200, data: [] });
    await ui.open(adsPage + 'publisher/websites/[websiteId]/page.tsx', 'default', { params: Promise.resolve({ websiteId: siteId }) }, {
      ...stubs, 'lib/campaigns-api': { loadWebsites: async () => [current] },
      'lib/api-data': { apiData: async (path, init) => { sent.push({ path, method: init?.method }); return []; } },
      CrimFigAdSlot: { generateCrimFigVerifyMetaTag: token => token }, WordPressConnection: { WordPressConnection: () => null },
    });
    await ui.settle();
  };
  await show(site);
  assert.match(ui.text(), /Reason: The website is not finished/);
  await ui.click(ui.button('Request approval again'));
  assert.ok(sent.some(item => item.path.endsWith('/submit-review') && item.method === 'POST'));
  for (const blocked of [{ policyStatus: 'suspended', isSuspended: true }, { isSuspended: true }, { policyStatus: 'approved' }, { policyStatus: 'pending_approval' }]) {
    await show({ ...site, ...blocked });
    assert.equal(ui.button('Request approval again'), undefined);
    assert.equal(ui.button('Request paid ad approval'), undefined);
  }
});
