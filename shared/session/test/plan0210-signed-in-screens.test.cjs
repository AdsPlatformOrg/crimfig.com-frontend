const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const web = path.resolve(__dirname, '../../../web');
const read = (file) => fs.readFileSync(path.join(web, file), 'utf8');

test('Billing rewards need only the points, and promise nothing for referrals', () => {
  // Referral links opened no page and nothing counted them, so the offer must not come back on its own.
  const source = read('billing/src/components/console/RewardsHub.tsx') + read('billing/src/lib/rewards-api.ts');
  assert.match(source, /\/api\/v1\/rewards\/me/);
  assert.doesNotMatch(source, /referral|share-link/i);
});

test('AdStation offers a slot only when there is a website', () => {
  const source = read('ads/src/app/(workspace)/publisher/adstation/page.tsx');
  assert.match(source, /\{selected && <Button asChild><Link href=\{setup\}>Choose a slot/);
  assert.match(source, /publisher\/websites\?action=new">Add website/);
});
