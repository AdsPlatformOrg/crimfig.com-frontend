// One Help page for all three sites (PLAN-0228): one set of answers, search on the device, and links that open.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { JSDOM } = require('jsdom');

const frontend = path.resolve(__dirname, '../../..');
function load(file, deps = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(frontend, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: name => deps[name] ?? require(name), window: global.window, process: { env: {} }, URLSearchParams });
  return exports;
}
const answers = load('shared/ui/help/answers.ts');
const { HELP_ANSWERS, HELP_TOPICS, findAnswers, topicFromHash } = answers;
const ids = query => Array.from(findAnswers(query), item => item.id);

test('search finds the answer for everyday words', () => {
  for (const [query, id] of [
    ['withdraw', 'withdraw-earnings'], ['How do I withdraw my money?', 'withdraw-added-money'], ['forgot password', 'forgot-password'], ['cannot login', 'forgot-password'],
    ['campaign not showing', 'campaign-not-showing'], ['website rejected', 'website-not-approved'], ['minimum budget', 'smallest-budget'], ['minimum withdrawal', 'smallest-withdrawal'],
    ['refund', 'refund'], ['FAUX clicks fake', 'invalid-clicks'], ['deposit not received', 'payment-not-arrived'], ['my payment is missing', 'payment-not-arrived'],
    ['2FA', 'authenticator'], ['delete account', 'delete-account'], ['exchange rate', 'which-rate'], ['ad slot empty', 'slot-not-showing'], ['account was hacked', 'someone-else'],
  ]) assert.ok(ids(query).slice(0, 4).includes(id), `${query}: ${ids(query)}`);
  for (const nothing of ['', '   ', 'zebra', '???', 'pizza recipe']) assert.deepEqual(ids(nothing), [], nothing);
});

test('every answer is short, in one topic, and every link opens a real page', () => {
  assert.equal(new Set(HELP_ANSWERS.map(item => item.id)).size, HELP_ANSWERS.length);
  const topics = HELP_TOPICS.map(topic => topic.id);
  for (const topic of topics) assert.ok(HELP_ANSWERS.some(item => item.topic === topic), topic);
  for (const item of HELP_ANSWERS) {
    assert.ok(topics.includes(item.topic), item.id);
    assert.ok(item.answer.length <= 200, `${item.id} is too long`);
    if (!item.link) continue;
    const app = path.join(frontend, 'web', item.link.app, 'src/app'), page = item.link.path.split(/[?#]/)[0].slice(1);
    const exists = fs.readdirSync(app, { recursive: true }).some(file => file.replaceAll('\\', '/').replace(/\([^/]+\)\//g, '') === `${page}/page.tsx`);
    // Billing serves all its signed-in pages from one file.
    assert.ok(exists || (item.link.app === 'billing' && Object.values(load('web/billing/src/lib/billing-tabs.ts').TAB_PATHS).includes(`/${page}`)), `${item.id}: ${item.link.path}`);
  }
});

test('the answers keep the agreed facts and give away nothing extra', () => {
  const answer = id => HELP_ANSWERS.find(item => item.id === id).answer;
  assert.match(answer('smallest-budget'), /^\$5 /);
  assert.equal(answer('smallest-withdrawal'), '$5.');
  assert.match(answer('withdraw-earnings'), /72 hours/);
  assert.match(answer('withdraw-added-money'), /after 7 days.*in naira, less the card fee/);
  assert.match(answer('refund'), /up to 30 days/);
  const all = HELP_ANSWERS.map(item => `${item.question} ${item.answer}`).join(' ');
  assert.doesNotMatch(all, /Paystack|database|API|server|score|fraud|\d+%|escrow|clearance|KYC/i);
});

test('the old FAQ addresses open the right topic', () => {
  assert.match(fs.readFileSync(path.join(frontend, 'web/ads/next.config.ts'), 'utf8'), /source: '\/faq', destination: '\/help'/);
  for (const [app, topic] of [['billing', 'money'], ['auth', 'account']]) {
    const gone = [];
    load(`web/${app}/src/app/faq/page.tsx`, {
      'next/navigation': { redirect: url => gone.push(url) }, '../../../../../shared/ui/origins': { helpUrl: () => 'https://staging-ads.crimfig.com/help' },
    }).default();
    assert.deepEqual(gone, [`https://staging-ads.crimfig.com/help#${topic}`]);
    assert.equal(topicFromHash(`#${topic}`), topic);
  }
  assert.equal(topicFromHash('#nothing'), null);
});

test('the page shows common questions, then a topic or a search, and sends nothing typed', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://ads.example.test/help#money' });
  const before = { window: global.window, document: global.document, act: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const sent = [];
  dom.window.fetch = (...given) => { sent.push(given); };
  const { HelpAnswers } = load('shared/ui/help/HelpAnswers.tsx', {
    './answers': answers, './HelpAnswers.module.css': { default: {} }, '../origins': { ecosystemOrigin: app => `https://${app}.example.test` },
  });
  const box = dom.window.document.getElementById('root');
  const root = require('react-dom/client').createRoot(box);
  const questions = () => [...box.querySelectorAll('summary')].map(node => node.textContent);
  const press = label => React.act(async () => [...box.querySelectorAll('button')].find(node => node.textContent === label).click());
  const type = text => React.act(async () => {
    const input = box.querySelector('input');
    Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set.call(input, text);
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  try {
    await React.act(async () => root.render(React.createElement(HelpAnswers, { messageHref: '#message' })));
    assert.equal(box.querySelector('h2').textContent, 'Money', 'the address chose the topic');
    await press('Money');
    assert.equal(box.querySelector('h2').textContent, 'Common questions');
    assert.deepEqual(questions(), Array.from(HELP_ANSWERS.filter(item => item.common), item => item.question));
    await press('Account');
    assert.equal(box.querySelector('[aria-pressed="true"]').textContent, 'Account');
    await type('my password 123');
    assert.match(box.querySelector('[role="status"]').textContent, /found$/);
    assert.ok(questions().includes('I forgot my password'));
    assert.equal(box.querySelector('[aria-pressed="true"]'), null);
    await type('zebra');
    assert.match(box.textContent, /We found no answer/);
    assert.equal(box.querySelector('a').getAttribute('href'), '#message');
    assert.deepEqual(sent, []);
    assert.equal(dom.window.location.href, 'https://ads.example.test/help#money');
  } finally {
    await React.act(async () => root.unmount());
    Object.assign(global, { window: before.window, document: before.document, IS_REACT_ACT_ENVIRONMENT: before.act });
    dom.window.close();
  }
});

test('the address of a problem page fills in the topic and item, and nothing else', () => {
  const { aboutFromAddress, titleFrom } = load('shared/ui/support/support-about.ts');
  const id = '11111111-1111-4111-8111-111111111111', read = search => { const found = aboutFromAddress(search); return found && { ...found }; };
  assert.deepEqual(read(`?workspace=promoter&about=slot:${id}`), { category: 'technical', kind: 'slot', item: `slot:${id}` });
  assert.deepEqual(read(`?about=campaign:${id}`), { category: 'campaign_moderation', kind: 'campaign', item: `campaign:${id}` });
  assert.deepEqual(read('?topic=account'), { category: 'account', kind: '', item: '' });
  for (const wrong of ['', '?about=campaign:1', `?about=user:${id}`, '?topic=refunds', `?about=campaign:${id}%20x`]) assert.equal(read(wrong), null, wrong);
  assert.equal(titleFrom('  My ad\n is  gone  '), 'My ad is gone');
  const long = titleFrom('My withdrawal from last week has still not reached my bank account and I need it today');
  assert.equal(long, 'My withdrawal from last week has still not reached my bank…');
  assert.equal(titleFrom('x'.repeat(500)).length, 61);
  assert.ok(titleFrom('😀'.repeat(80)).endsWith('😀…'));
});
