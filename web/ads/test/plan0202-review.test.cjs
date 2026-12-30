// PLAN-0201 and PLAN-0202 phase 2: one screen for a whole campaign, and one path for a new website.
const assert = require('node:assert/strict');
const { test, beforeEach, afterEach } = require('node:test');
const dom = require('./fixtures/dom.cjs');

class ApiError extends Error { constructor(status, outcome = 'rejected') { super('Refused'); Object.assign(this, { status, outcome }); } }
const submissionId = '11111111-1111-4111-8111-111111111111', campaignId = '22222222-2222-4222-8222-222222222222', siteId = '33333333-3333-4333-8333-333333333333';
const ad = (id, more = {}) => ({ id, adStackId: 'group', adType: 'text', headline: `Ad ${id}`, bodyText: 'Words', ctaText: 'Shop', destinationUrl: `https://${id}.example.test/`, imageUrl: null, videoUrl: null, replaces: null, ...more });
const base = {
  campaign: { id: campaignId, title: 'Spring', description: null, category: null, budgetUsdCents: 5000, dailyBudgetUsdCents: null, pricingModel: 'cpc', schedule: null, targetHours: null, targetDevices: null, geoMode: 'targeted', startsAt: null, endsAt: null },
  submissionId, contentRevision: 3, submittedAt: null, kind: 'campaign', stage: 'reviewer', finishes: true, canReview: true, blocker: null,
  adGroups: [{ id: 'group', name: 'Main', geoMode: null, targetDevices: null, schedule: null }], ads: [ad('one'), ad('two')],
  locations: [{ adGroupId: null, name: 'Nigeria' }], reasons: [{ code: 'BROKEN_URL', label: 'Broken link' }, { code: 'LOW_QUALITY', label: 'Creative quality or completeness' }],
};
let ui, sent, went, answer, detail;
beforeEach(() => {
  ui = dom.page('https://ads.example.test/admin/moderation'); sent = []; went = []; detail = base;
  answer = body => ({ requestId: body.requestId, submissionId, outcome: 'finished' });
});
afterEach(() => ui.close());
const stubs = api => ({
  '@crimfig/api-client': { ApiError }, 'next/link': dom.link, 'next/navigation': { useRouter: () => ({ push: path => went.push(path) }) }, MediaPreview: { MediaPreview: () => 'picture' },
  'datetime/DateTime': { DateTime: ({ value }) => value },
  'lib/ads-api-client': { adsApi: () => ({ submissionReview: async () => detail, reviewSubmission: async (id, body) => { sent.push({ id, body: JSON.parse(JSON.stringify(body)) }); return answer(body); }, ...api }) },
});
const review = api => ui.open('components/console/SubmissionReview.tsx', 'SubmissionReview', { submissionId }, stubs(api));

test('every ad and its link is shown, and one press approves them all', async () => {
  await review();
  assert.match(ui.text(), /Nigeria/);
  assert.equal(ui.link('https://one.example.test/').getAttribute('rel'), 'noopener noreferrer');
  assert.ok(ui.link('https://two.example.test/'));
  await ui.click(ui.button('Approve campaign'));
  assert.equal(sent.length, 1);
  const { requestId, ...body } = sent[0].body;
  assert.ok(requestId);
  assert.deepEqual({ id: sent[0].id, body }, { id: campaignId, body: { expectedRevision: 3, submissionId, approvedAdIds: ['one', 'two'], rejectedAds: [] } });
  assert.deepEqual(went, ['/admin/moderation?done=finished']);
});

test('a rejected ad needs a reason, and the button says what will happen', async () => {
  await review();
  await ui.click(ui.button('Reject this ad'));
  assert.equal(ui.button('Approve 1 ad and reject 1').disabled, true);
  await ui.set(ui.named('Reason'), 'Broken link');
  await ui.set(ui.named('Note'), ' The page is empty ');
  await ui.click(ui.button('Approve 1 ad and reject 1'));
  assert.deepEqual(sent[0].body.approvedAdIds, ['two']);
  assert.deepEqual(sent[0].body.rejectedAds, [{ id: 'one', reasonCode: 'BROKEN_URL', advertiserNote: 'The page is empty' }]);
});

test('changing your mind clears the rejection', async () => {
  await review();
  await ui.click(ui.button('Reject this ad'));
  await ui.click(ui.button('Approve instead'));
  await ui.click(ui.button('Approve campaign'));
  assert.deepEqual(sent[0].body.rejectedAds, []);
});

test('the whole campaign can be rejected with a written reason', async () => {
  await review();
  await ui.click(ui.button('Reject the whole campaign'));
  await ui.set(ui.named('Reason'), 'Another reason');
  assert.equal(ui.button('Reject the whole campaign').disabled, true);
  await ui.set(ui.named('Write the reason'), 'Wrong country');
  await ui.click(ui.button('Reject the whole campaign'));
  const { requestId, ...body } = sent[0].body;
  assert.deepEqual(body, { expectedRevision: 3, submissionId, approvedAdIds: [], rejectedAds: [], rejectCampaign: { advertiserNote: 'Wrong country' } });
});

test('an unknown result is never shown as saved, and checking again sends the same request', async () => {
  let failed = false;
  answer = body => { if (!failed) { failed = true; throw new Error('offline'); } return { requestId: body.requestId, submissionId, outcome: 'finished' }; };
  await review();
  await ui.click(ui.button('Approve campaign'));
  assert.match(ui.text(), /could not confirm/);
  assert.deepEqual(went, []);
  assert.equal(ui.button('Approve campaign').disabled, true);
  await ui.click(ui.button('Check again'));
  assert.deepEqual(sent[1], sent[0]);
  assert.equal(went.length, 1);
});

test('a changed campaign saves nothing and can be loaded again', async () => {
  answer = () => { throw new ApiError(409); };
  await review();
  await ui.click(ui.button('Approve campaign'));
  assert.match(ui.text(), /nothing was saved/);
  await ui.click(ui.button('Load it again'));
  assert.doesNotMatch(ui.text(), /nothing was saved/);
  assert.equal(ui.button('Approve campaign').disabled, false);
});

test('someone who cannot decide sees the ads and why, but no buttons', async () => {
  detail = { ...base, canReview: false, blocker: 'Owners cannot review their own campaigns.' };
  await review();
  assert.match(ui.text(), /Owners cannot review their own campaigns/);
  assert.ok(ui.link('https://one.example.test/'));
  for (const name of ['Approve campaign', 'Reject this ad', 'Reject the whole campaign']) assert.equal(ui.button(name), undefined);
});

test('a link that is not a web address cannot be opened, and new ads cannot reject the running campaign', async () => {
  detail = { ...base, kind: 'new_ads', finishes: false, ads: [ad('one', { destinationUrl: 'javascript:alert(1)', replaces: ad('old') })] };
  await review();
  assert.equal(ui.link('javascript:'), undefined);
  assert.match(ui.text(), /cannot be opened/);
  assert.ok(ui.link('https://old.example.test/'));
  assert.equal(ui.button('Reject the whole campaign'), undefined);
  assert.match(ui.text(), /different manager does the second review/);
  assert.ok(ui.button('Approve 1 ad'));
});

test('the waiting list shows one row for each campaign and reports a failed load', async () => {
  const row = { campaignId, title: 'Spring', budgetUsdCents: 5000, submissionId, contentRevision: 3, submittedAt: null, kind: 'campaign', adCount: 2, stage: 'reviewer', canReview: true };
  let fail = false;
  const list = { submissions: async () => { if (fail) throw new Error('offline'); return { items: [row, { ...row, title: 'Summer', submissionId: siteId, canReview: false }], total: 2, page: 1, pageSize: 25, asOf: '' }; } };
  await ui.open('components/console/SubmissionQueue.tsx', 'SubmissionQueue', { reviewed: 'waiting_for_second_review' }, stubs(list));
  assert.match(ui.text(), /First review saved/);
  assert.match(ui.text(), /2 waiting/);
  assert.equal(ui.link('Review').getAttribute('href'), `/admin/moderation?submission=${submissionId}`);
  assert.equal(ui.link('View').getAttribute('href'), `/admin/moderation?submission=${siteId}`);
  fail = true;
  await ui.click(ui.button('Refresh'));
  assert.match(ui.text(), /could not be loaded/);
  assert.doesNotMatch(ui.text(), /No campaigns are waiting/);
});

test('confirming ownership says the website is waiting and that the ad code can be added now', async () => {
  let site = { id: siteId, domain: 'one.example.test', url: 'https://one.example.test', verificationToken: 't', verificationMethod: 'html_file_and_meta_tag', isVerified: false, policyStatus: 'unverified' };
  const scrolled = [];
  window.location.hash = 'ownership-verification';
  window.HTMLElement.prototype.scrollIntoView = function () { scrolled.push(this.id); };
  await ui.open('app/(workspace)/publisher/websites/[websiteId]/page.tsx', 'default', { params: Promise.resolve({ websiteId: siteId }) }, {
    ...stubs(), 'lib/session': { sessionFetch: async () => ({ ok: true, json: async () => ({ data: [] }) }) }, 'lib/api-data': { apiData: async () => [] },
    'lib/campaigns-api': { loadWebsites: async () => [site], verifyWebsite: async () => { site = { ...site, isVerified: true, verificationStatus: 'verified', policyStatus: 'pending_approval' }; return { site, isVerified: true, error: null }; } },
    CrimFigAdSlot: { generateCrimFigVerifyMetaTag: token => token }, WordPressConnection: { WordPressConnection: () => null },
  });
  await ui.settle();
  assert.deepEqual(scrolled, ['ownership-verification']);
  assert.match(ui.text(), /Not sent for approval/);
  await ui.click(ui.button('Verify Ownership via HTML'));
  await ui.settle();
  assert.match(ui.text(), /Waiting for approval\. You can add your ad code now\./);
  assert.equal(ui.button('Ask for approval'), undefined);
});
