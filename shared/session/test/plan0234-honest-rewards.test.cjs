const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const web = path.resolve(__dirname, '../../../web');
const read = file => fs.readFileSync(path.join(web, file), 'utf8');
const words = {};
vm.runInNewContext(ts.transpileModule(read('billing/src/lib/rewards-words.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: words, require });
const none = { availablePoints: 0, pendingPoints: 0, reservedPoints: 0, lifetimeEarned: 0, recentLedger: [], isSuspended: false };

test('Billing says points have not started, also when the server does not say', () => {
  assert.equal(words.showsPointsNotStarted({ ...none, paidEarningEnabled: true }), true);
  assert.equal(words.showsPointsNotStarted({ ...none, earningStarted: false }), true);
  assert.equal(words.showsPointsNotStarted({ ...none, earningStarted: true }), false);
});
test('somebody who has points, or whose account is on hold, still sees the full page', () => {
  for (const own of [{ availablePoints: 5 }, { pendingPoints: 5 }, { reservedPoints: 5 }, { lifetimeEarned: 5 }, { recentLedger: [{}] }, { isSuspended: true }])
    assert.equal(words.showsPointsNotStarted({ ...none, ...own }), false);
});
test('history shows words, never codes', () => {
  assert.equal(words.activityLabel('point_redemption_wallet', -1000), 'Points turned into ad money');
  assert.equal(words.activityLabel('some_new_code', 5), 'Points earned');
  assert.equal(words.activityLabel('some_new_code', -5), 'Points used');
  assert.equal(words.pointsStateLabel('redemption_reserved'), 'In use');
  assert.equal(words.pointsStateLabel('some_new_state'), 'Recorded');
});
test('Billing makes no promise about withdrawing or losing points, and prints no icon names', () => {
  const source = read('billing/src/components/console/RewardsHub.tsx');
  assert.doesNotMatch(source, /spend or withdraw|365 days|cash credit|badgeIcon|item\.activityCode\}|State: /);
  assert.match(source, /can’t withdraw it/);
});
