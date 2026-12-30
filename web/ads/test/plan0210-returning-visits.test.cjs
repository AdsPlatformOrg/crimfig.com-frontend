const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const lib = path.join(__dirname, '../src/lib');
const DAY = 86400000;

function storage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
  };
}

function load(name, globals = {}, required = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(lib, `${name}.ts`), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, process: { env: {} }, URL, ...globals, require: (id) => required[id] ?? {} });
  return exports;
}

const draft = (extra = {}) => JSON.stringify({ version: 1, savedAt: Date.now(), stacks: [], title: 'Shoe sale', changed: true, ...extra });

/** The real Ads session wiring around a pretend session. */
function session(localStorage) {
  let snapshot, changed;
  const drafts = load('campaign-draft', { localStorage });
  const { dashboardSession } = load('session', { localStorage, window: { location: { origin: 'https://ads.crimfig.com' } } }, {
    './campaign-draft': drafts,
    './signed-in-hint': { saveSignedInHint() {} },
    '../../../../shared/ui/origins': { ecosystemOrigin: () => 'https://auth.crimfig.com' },
    '@crimfig/session': { createSessionClient: () => ({ subscribe: (fn) => { changed = fn; }, getSnapshot: () => snapshot }) },
  });
  dashboardSession();
  return { drafts, becomes(next) { snapshot = next; changed(); } };
}

test('an unfinished campaign outlives a session that ran out, and sign-out erases it', () => {
  const store = storage();
  const { drafts, becomes } = session(store);
  store.setItem(drafts.DRAFT_PREFIX + 'user-a', draft());
  becomes({ status: 'anonymous', signOut: null });
  assert.equal(drafts.unfinishedCampaign(store, 'user-a').title, 'Shoe sale');
  for (const signOut of ['pending', 'complete', 'failed', 'remote']) {
    store.setItem(drafts.DRAFT_PREFIX + 'user-a', draft());
    becomes({ status: 'anonymous', signOut });
    assert.equal(store.length, 0, signOut);
  }
});

test('another account, a week or damage removes a kept draft, and nothing else is touched', () => {
  const store = storage();
  const { DRAFT_PREFIX, tidyCampaignDrafts } = load('campaign-draft');
  const put = (owner, value) => store.setItem(DRAFT_PREFIX + owner, value);
  put('user-a', draft());
  put('user-a:campaign:2', draft());
  put('user-a:old:1', draft({ savedAt: Date.now() - 8 * DAY }));
  put('user-a:broken:1', '{');
  put('user-ab', draft());
  put('user-b', draft());
  store.setItem('crimfig-theme', 'dark');
  tidyCampaignDrafts(store, 'user-a');
  assert.deepEqual(Array.from({ length: store.length }, (_, i) => store.key(i)), [DRAFT_PREFIX + 'user-a', DRAFT_PREFIX + 'user-a:campaign:2', 'crimfig-theme']);
});

test('only real work is offered again or warned about', () => {
  const store = storage();
  const { DRAFT_PREFIX, unfinishedCampaign, signOutWarning } = load('campaign-draft', { localStorage: store });
  const check = (value) => { store.setItem(DRAFT_PREFIX + 'user-a', value); return [!!unfinishedCampaign(store, 'user-a'), !!signOutWarning()]; };
  assert.equal(signOutWarning(), null);
  assert.deepEqual(check(draft({ changed: false })), [false, false], 'opened and left alone');
  assert.deepEqual(check(draft({ title: '' })), [true, true], 'changed without a name');
  assert.deepEqual(check(draft({ changed: undefined })), [true, true], 'saved before this release, with a name');
  assert.deepEqual(check(draft({ changed: undefined, title: ' ' })), [false, false], 'saved before this release, empty');
  store.removeItem(DRAFT_PREFIX + 'user-a');
  store.setItem(DRAFT_PREFIX + 'user-a:campaign:2', draft());
  assert.equal(unfinishedCampaign(store, 'user-a'), null);
  assert.match(signOutWarning(), /Signing out erases it/);
});
