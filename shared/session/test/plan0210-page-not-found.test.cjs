const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const web = path.resolve(__dirname, '../../../web');
const read = (file) => fs.readFileSync(path.join(web, file), 'utf8');

test('a wrong address keeps the menu on every site, and policy pages have it too', () => {
  for (const app of ['ads', 'auth', 'billing']) {
    assert.match(read(`${app}/src/app/not-found.tsx`), /<PublicPage><PageNotFound/, app);
    for (const page of ['terms', 'privacy', 'cookies', 'ad-policy', 'refund-policy', 'data-deletion']) {
      const source = read(`${app}/src/app/${page}/page.tsx`);
      assert.match(source, /<PublicPage><LegalDocumentPage/, `${app}/${page}`);
      assert.match(source, /title: '[^']*CrimFig/, `${app}/${page}`);
    }
  }
});

test('every public picture has its ready-made sizes', () => {
  const folder = path.join(web, 'ads/public/img/marketing');
  const sources = read('ads/src/components/landing/LandingPage.tsx') + read('ads/src/app/about/AboutContent.tsx');
  const names = [...sources.matchAll(/(?:MarketingImage src="|image: ')([a-z-]+)/g)].map(([, name]) => name);
  assert.equal(names.length, 7);
  for (const name of names) for (const size of ['', '-828', '-1200']) assert.ok(fs.existsSync(path.join(folder, `${name}${size}.webp`)), name + size);
});
